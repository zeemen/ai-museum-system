/**
 * Turns a JSON.parse failure on an LLM response into an actionable message.
 *
 * The cause is taken from the provider's own stop reason, not inferred from the
 * parse error. That distinction matters: V8 reports "Unexpected end of JSON
 * input" whenever a document ends early, but "ended early" has several causes
 * with opposite fixes —
 *
 *   - finish_reason "length" / "MAX_TOKENS" → really did hit the output ceiling.
 *     Raise maxTokens or ask for less.
 *   - finish_reason "stop" → the model decided it was done and still emitted
 *     invalid JSON. Raising maxTokens changes nothing; retry, or the prompt is
 *     at fault.
 *   - no finish_reason at all → the stream ended without the provider saying
 *     why, which usually means the connection dropped.
 *
 * An earlier version of this file asserted "这是输出上限导致的" for every
 * premature end. On a 1350-character response against an 8192-token ceiling that
 * was plainly wrong and sent the user to adjust a setting that was not the
 * limiter. Where the cause is not known, this says so rather than guessing.
 */

const CONTEXT_CHARS = 60;
const TAIL_CHARS = 120;

function positionOf(error: unknown): number | null {
  if (!(error instanceof Error)) return null;
  const match = /at position (\d+)/.exec(error.message);
  return match ? Number(match[1]) : null;
}

function isPrematureEnd(error: unknown): boolean {
  return error instanceof Error && /Unexpected end of JSON input/.test(error.message);
}

/** The offending slice, with the failure point marked. */
function excerpt(raw: string, position: number): string {
  const start = Math.max(0, position - CONTEXT_CHARS);
  const end = Math.min(raw.length, position + CONTEXT_CHARS);
  return `${start > 0 ? "…" : ""}${raw.slice(start, position)}⟪✗⟫${raw.slice(position, end)}${end < raw.length ? "…" : ""}`;
}

/** Where the response gave out — the single most useful thing in a bug report. */
function tail(raw: string): string {
  const t = raw.slice(-TAIL_CHARS);
  return `${raw.length > TAIL_CHARS ? "…" : ""}${t}`;
}

const HIT_CEILING = new Set(["length", "max_tokens", "MAX_TOKENS"]);
const MODEL_STOPPED = new Set(["stop", "STOP", "end_turn"]);

/**
 * 供应商是否明说这次输出撞了 max_tokens。
 *
 * 导出是为了让非 JSON 的调用也能判定截断——07 的四路平台提示词是纯文本，
 * 用不上 describeJsonFailure，但同样不能把半截提示词当成品收下。
 */
export function hitOutputCeiling(finishReason: string | null | undefined): boolean {
  return !!finishReason && HIT_CEILING.has(finishReason);
}

/**
 * 这次解析失败，重新问一次模型有没有可能好转。
 *
 * 重试拿到的仍是模型的真实输出，不是模板顶替，所以与「出错也不回退」不冲突。
 * 但只有「模型偶发笔误」这一类值得重试；另外两类重试必然重蹈覆辙，还白烧一次
 * 调用、白等一次长响应：
 *
 *   - 空响应 → Key 失效／欠费／模型名写错，是配置问题，重试一百次也是空的。
 *   - 撞上限（finish_reason=length）→ 同样的参数再来一次同样会被截断。
 *     出路是调大 maxTokens 或减少展区/单元数，不是重试。
 *
 * 其余情况（模型正常收尾却写出非法 JSON）才返回 true。
 */
export function isRetryableJsonFailure(
  jsonStr: string,
  finishReason: string | null | undefined
): boolean {
  if (jsonStr.trim().length === 0) return false;
  if (hitOutputCeiling(finishReason)) return false;
  return true;
}

/**
 * Build the message thrown when a model response will not parse. There is no
 * fallback by design: a repaired or templated result looks like a successful
 * run and silently corrupts every downstream stage that reads this output.
 *
 * `finishReason` is the provider's own stop reason; pass null when unknown.
 */
export function describeJsonFailure(
  jsonStr: string,
  error: unknown,
  model: string,
  finishReason: string | null = null
): string {
  const reasonNote = finishReason ? `，finish_reason=${finishReason}` : "，未收到 finish_reason";
  const where = `（模型 ${model}，已接收 ${jsonStr.length} 字符${reasonNote}）`;

  // An empty response was not truncated — nothing ever arrived.
  if (jsonStr.trim().length === 0) {
    return (
      `模型没有返回任何内容${where}。请检查 API Key 是否有效、账户额度是否用尽，` +
      `以及接口地址和模型名是否填写正确，然后重试。`
    );
  }

  const position = positionOf(error);
  const endedEarly = isPrematureEnd(error) || (position !== null && position >= jsonStr.length - 1);

  // Malformed in the middle: length was never the issue, whatever the reason.
  //
  // 不在这里断言具体成因。早先这句写死「常见原因是字符串内的半角引号未转义」，
  // 而线上第一例真实故障是模型在 21656 字符处多闭了一层 `]`——括号配平错误，
  // 与引号无关。照着这句去查的人会被带偏。列出可能性、把摘录摆出来让人自己看，
  // 比替人下判断有用。
  if (!endedEarly && position !== null) {
    return (
      `模型返回的 JSON 在第 ${position} 个字符处格式有误${where}。` +
      `出错位置不在结尾，因此与输出上限无关——括号配平错误、字符串内引号未转义都会这样，` +
      `具体看下方摘录。这类是模型偶发笔误，重试通常即可。\n` +
      `出错位置附近：${excerpt(jsonStr, position)}`
    );
  }

  if (!endedEarly) {
    return (
      `模型返回的 JSON 无法解析${where}：${error instanceof Error ? error.message : String(error)}。` +
      `这通常是模型输出格式有误，重试一次即可。`
    );
  }

  // Ended early — now let the provider say why.
  if (finishReason && HIT_CEILING.has(finishReason)) {
    return (
      `模型输出达到 max_tokens 上限被截断${where}。` +
      `请调高 maxTokens，或改用输出上限更大的模型，也可以减少展区/单元数量后重试。\n` +
      `结尾处收到的内容：${tail(jsonStr)}`
    );
  }

  if (finishReason && MODEL_STOPPED.has(finishReason)) {
    return (
      `模型主动结束了输出，但返回的 JSON 不完整${where}。` +
      `这不是输出上限问题（调高 maxTokens 无效）——模型没写完就停了。请重试；` +
      `若反复出现，多半是提示词或输入资料让模型提前收尾。\n` +
      `结尾处收到的内容：${tail(jsonStr)}`
    );
  }

  if (finishReason) {
    return (
      `模型输出提前结束，JSON 不完整${where}。请根据该 finish_reason 排查（如内容被安全策略拦截等），然后重试。\n` +
      `结尾处收到的内容：${tail(jsonStr)}`
    );
  }

  return (
    `模型输出提前结束，JSON 不完整${where}。供应商未说明中断原因，通常是连接中断或响应被截流；` +
    `请重试一次。若稳定复现，再考虑调高 maxTokens 或更换模型。\n` +
    `结尾处收到的内容：${tail(jsonStr)}`
  );
}

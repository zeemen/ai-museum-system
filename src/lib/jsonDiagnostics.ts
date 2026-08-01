/**
 * Turns a JSON.parse failure on an LLM response into an actionable message.
 *
 * Two failures look the same from outside but need opposite fixes:
 *
 *   - Truncated by the output-token ceiling → raise maxTokens, or ask for less.
 *     V8 reports this as "Unexpected end of JSON input".
 *   - Malformed mid-document → the model wrote bad JSON, almost always an
 *     unescaped ASCII quote inside a Chinese string. Retrying is what helps;
 *     shrinking the request does nothing. V8 reports a position, e.g.
 *     "Expected ',' or '}' after property value in JSON at position 12380".
 *
 * Reporting every failure as truncation sends the investigation the wrong way,
 * so the two are separated here and the offending text is quoted inline — a bug
 * report then carries its own evidence instead of a 300-character prefix that
 * almost never contains the fault.
 */

const CONTEXT_CHARS = 60;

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

/**
 * Build the message thrown when a model response will not parse. There is no
 * fallback by design: a repaired or templated result looks like a successful
 * run and silently corrupts every downstream stage that reads this output.
 */
export function describeJsonFailure(jsonStr: string, error: unknown, model: string): string {
  const where = `（模型 ${model}，已接收 ${jsonStr.length} 字符）`;

  // V8 also says "Unexpected end of JSON input" for an empty string, but nothing
  // was truncated — the model returned no content at all. Telling the user to
  // raise maxTokens here sends them after the wrong problem.
  if (jsonStr.trim().length === 0) {
    return (
      `模型没有返回任何内容${where}。请检查 API Key 是否有效、账户额度是否用尽，` +
      `以及接口地址和模型名是否填写正确，然后重试。`
    );
  }

  const position = positionOf(error);
  const ranOut = isPrematureEnd(error) || (position !== null && position >= jsonStr.length - 1);

  if (ranOut) {
    return (
      `模型输出在结尾处被截断，JSON 不完整${where}。` +
      `这是输出上限导致的：请在「运行参数设置」中调高 maxTokens，或改用输出上限更大的模型，` +
      `也可以减少展区/单元数量后重试。`
    );
  }

  if (position === null) {
    return (
      `模型返回的 JSON 无法解析${where}：${error instanceof Error ? error.message : String(error)}。` +
      `这通常是模型输出格式有误，重试一次即可。`
    );
  }

  return (
    `模型返回的 JSON 在第 ${position} 个字符处格式有误${where}。` +
    `出错位置不在结尾，因此不是输出上限导致的——常见原因是字符串内的半角引号未转义。重试一次通常即可。\n` +
    `出错位置附近：${excerpt(jsonStr, position)}`
  );
}

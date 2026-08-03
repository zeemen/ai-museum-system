/**
 * 「向模型要一段 JSON，写坏了就重问」——这一层单独拎出来，是为了能被验证。
 *
 * 原先它是 runAgentStage 里的一个闭包，依赖 callLLM / db / 任务对象，只能靠
 * 「等模型哪天真写坏」来验证。而它恰恰是最不该靠运气验证的部分：重试几次、
 * 什么时候放弃、放弃时抛哪种错，每一条都决定用户看到的是自动恢复还是硬失败。
 * 把发请求这件事变成注入的 `call`，就能用假模型精确制造每一种失败序列。
 *
 * 设计前提没变：不修补、不套模板。重问一次拿到的依旧是模型的真实输出，没有
 * 任何伪造，所以重试不违反「出错也不回退」；被禁止的是拿预设内容顶替。
 */

import { describeJsonFailure, isRetryableJsonFailure } from "./jsonDiagnostics";

/**
 * 重试已用尽，且失败确属「模型把 JSON 写坏了」这一类。
 *
 * 与普通 Error 分开，是为了让上层能区分「换个打法还有救」（格式问题 → 改走
 * 分批生成）和「换什么打法都没用」（Key 失效、余额不足、撞输出上限）。
 */
export class JsonFormatFailure extends Error {}

/**
 * JSON 解析最多尝试几次（含首次）。
 *
 * 几万字符的嵌套 JSON 里夹着大量中文标点，模型偶发写坏括号或引号是常态而非
 * 异常。此前一次失败就把整份输出丢弃、让用户手工重点一次——这里把那步自动化。
 */
export const MAX_JSON_ATTEMPTS = 3;

/** 从模型响应里取出 JSON 主体：剥掉 ``` 围栏，以及前后可能夹带的说明文字。 */
export function extractJsonBlock(responseText: string): string {
  let jsonStr = responseText.trim();
  if (jsonStr.includes("```")) {
    const match = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (match) jsonStr = match[1].trim();
  }
  // 无论是否以 { 开头都裁一次。原先只在「不以 { 开头」时裁剪，于是
  // `{...}\n以上就是全部内容。` 这种响应会被整段送去解析并失败——白白触发
  // 一次重试，稳定复现时就是硬失败。响应本就干净时，这一步是恒等操作。
  const first = jsonStr.indexOf("{");
  const last = jsonStr.lastIndexOf("}");
  if (first >= 0 && last > first) jsonStr = jsonStr.slice(first, last + 1);
  return jsonStr;
}

export interface LlmJsonDeps {
  /** 发一次请求，返回原始文本和供应商给出的 finish_reason（拿不到时为 null）。 */
  call: (prompt: string) => Promise<{ text: string; finishReason: string | null }>;
  log: (text: string) => void;
  /** 决定重试后调用一次，供调用方把日志落库（agentRunner 传的是 db.saveTask）。 */
  onRetry?: (attempt: number) => void;
  /**
   * 解析成功后调用一次，交出这次请求的度量。
   *
   * 刻意不走 log：本函数在成功路径上保持安静是一条有断言保护的性质，度量该由
   * 调用方决定怎么呈现。加这个是为了让「模型漏写字段和输入规模有没有关系」
   * 这类问题下次能用数据回答，而不是靠推测——此前提示词长度与 finish_reason
   * 在成功时根本没被记录过。
   */
  onSuccess?: (meta: { attempts: number; promptChars: number; responseChars: number; finishReason: string | null }) => void;
  /** 只用于错误文案。 */
  model: string;
  maxAttempts?: number;
}

/**
 * 要一段 JSON，格式出错时自动重问。
 *
 * 抛出规则：
 *   - 格式问题且已试满 maxAttempts → JsonFormatFailure（上层可据此改走分批）
 *   - 空响应 / 撞输出上限 → 普通 Error，且**立即**抛出不重试：
 *     前者是 Key 失效或欠费，后者同参数重来必然同样被截断，重试只是白烧调用。
 */
export async function callJsonWithRetry(
  prompt: string,
  label: string,
  deps: LlmJsonDeps
): Promise<unknown> {
  const maxAttempts = deps.maxAttempts ?? MAX_JSON_ATTEMPTS;

  for (let attempt = 1; ; attempt++) {
    const { text, finishReason } = await deps.call(prompt);
    const jsonStr = extractJsonBlock(text);

    try {
      const parsed = JSON.parse(jsonStr);
      if (attempt > 1) deps.log(`✅ ${label}：第 ${attempt} 次尝试解析成功。`);
      deps.onSuccess?.({
        attempts: attempt,
        promptChars: prompt.length,
        responseChars: text.length,
        finishReason,
      });
      return parsed;
    } catch (e: unknown) {
      const detail = describeJsonFailure(jsonStr, e, deps.model, finishReason);
      const retriable = isRetryableJsonFailure(jsonStr, finishReason);

      if (!retriable || attempt >= maxAttempts) {
        const tried = attempt > 1 ? `\n（${label}：已自动重试 ${attempt - 1} 次，均未通过）` : "";
        const message = `${detail}${tried}`;
        if (retriable) throw new JsonFormatFailure(message);
        deps.log(`❌ ${message}`);
        throw new Error(message);
      }

      deps.log(`⚠️ ${label}：第 ${attempt} 次返回的 JSON 无法解析，正在重新生成（最多 ${maxAttempts} 次）：\n${detail}`);
      deps.onRetry?.(attempt);
    }
  }
}

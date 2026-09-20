/**
 * 模型输出上限（max_tokens）的唯一来源。
 *
 * ## 为什么值得单独成文件
 * 这张表错过三次，每次形状相同：供应商改了模型名，表没跟上，maxTokens 静默落回
 * 供应商默认的 8192——比真实上限低 47 倍。用户看到的却是「请调高 maxTokens」，
 * 而他根本调不动：代码在发请求前就把它钳死了。抽出来配上测试，加模型时漏登记会立刻红。
 *
 * ## 上限本质按「模型」而非「供应商」
 * 同一供应商不同模型差异极大：DeepSeek 供应商默认才 8192，而 V4 系列达 384K。
 *
 * 数据来源：DeepSeek 官方「模型 & 价格」页——
 * 「DeepSeek-V4-Flash 和 DeepSeek-V4-Pro 均支持 1M 上下文长度及最大 384K 输出长度」；
 * Create Chat Completion 接口：max_tokens 取值 1 ～ 384K(393216)。
 */

/** DeepSeek 当前可选模型，UI 下拉与上限表共用这一份，避免下拉给出表里没有的名字。 */
export const DEEPSEEK_MODELS = ["deepseek-flash", "deepseek-v4-pro"] as const;

/** 供应商默认上限：模型未登记时的保守回退值。 */
export const PROVIDER_MAX_TOKENS: Record<string, number> = {
  gemini: 8192,
  openai: 16384,
  deepseek: 8192,
  kimi: 8192,
  qwen: 8192,
};

/** 连供应商都不认识时的兜底。 */
export const DEFAULT_MAX_TOKENS = 8192;

/** 按模型登记的真实上限。键一律小写——resolveMaxTokensCap 按小写查表。 */
export const MODEL_MAX_TOKENS: Record<string, number> = {
  // 当前正式名。注意 384K 输出与 1M 上下文共用同一个信封，不能相加。
  "deepseek-flash": 384000,
  "deepseek-v4-pro": 384000,

  // 已停服但「仍被接受」的旧名：请求由 DeepSeek-V4.1-Flash 承接，按 Flash 计价。
  // 名字还能用，上限就不能按 8192 算，否则老项目会在无人察觉中降级 47 倍。
  "deepseek-v4-flash": 384000,
  "deepseek-v4-flash-vision-exp": 384000,
};

export interface MaxTokensCap {
  limit: number;
  /**
   * 这个数字从哪来。调用方据此判断要不要告警：
   * - "model"    按模型登记值，可信
   * - "provider" 该模型未登记，回退到供应商默认——很可能远低于真实上限
   * - "default"  连供应商都不认识
   */
  source: "model" | "provider" | "default";
}

/** 解析某「供应商+模型」允许的输出 max_tokens 上限（模型表优先，供应商兜底）。 */
export function resolveMaxTokensCap(provider: string, model: string): MaxTokensCap {
  const registered = MODEL_MAX_TOKENS[model.trim().toLowerCase()];
  if (registered !== undefined) return { limit: registered, source: "model" };

  const byProvider = PROVIDER_MAX_TOKENS[provider];
  if (byProvider !== undefined) return { limit: byProvider, source: "provider" };

  return { limit: DEFAULT_MAX_TOKENS, source: "default" };
}

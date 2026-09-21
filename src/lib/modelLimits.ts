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

export { DEEPSEEK_MODELS } from "./modelCatalog";

import { CATALOG_MAX_TOKENS } from "./modelCatalog";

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

/**
 * 不在下拉清单里、但仍被供应商接受的旧名。
 *
 * 名字还能用，上限就不能按供应商默认算，否则存着旧名的老项目会在无人察觉中
 * 降级——deepseek 的旧名若落回 8192，比真实上限低 47 倍。
 */
const LEGACY_MAX_TOKENS: Record<string, number> = {
  // 请求由 DeepSeek-V4.1-Flash 承接，按 Flash 计价
  "deepseek-v4-flash": 384000,
  "deepseek-v4-flash-vision-exp": 384000,
};

/**
 * 按模型登记的真实上限。键一律小写——resolveMaxTokensCap 按小写查表。
 *
 * 清单里声明了 maxOutputTokens 的模型自动进表，无需在两处各写一遍——
 * 「同一事实写两份然后漂移」正是这张表错过三次的原因。
 */
export const MODEL_MAX_TOKENS: Record<string, number> = {
  ...CATALOG_MAX_TOKENS,
  ...LEGACY_MAX_TOKENS,
};

export interface MaxTokensCap {
  limit: number;
  /**
   * 这个数字从哪来。调用方据此判断要不要告警：
   * - "model"    按内置表登记值，可信
   * - "live"     取自供应商自己的 /models 接口，最可信——比任何手工登记都新
   * - "provider" 该模型未登记且问不到，回退到供应商默认——很可能远低于真实上限
   * - "default"  连供应商都不认识
   */
  source: "model" | "live" | "provider" | "default";
}

/** 解析某「供应商+模型」允许的输出 max_tokens 上限（模型表优先，供应商兜底）。 */
export function resolveMaxTokensCap(provider: string, model: string): MaxTokensCap {
  const registered = MODEL_MAX_TOKENS[model.trim().toLowerCase()];
  if (registered !== undefined) return { limit: registered, source: "model" };

  const byProvider = PROVIDER_MAX_TOKENS[provider];
  if (byProvider !== undefined) return { limit: byProvider, source: "provider" };

  return { limit: DEFAULT_MAX_TOKENS, source: "default" };
}

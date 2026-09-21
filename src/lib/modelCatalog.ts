/**
 * 可选模型清单——UI 下拉与输出上限表的唯一来源。
 *
 * ## 为什么必须只有一份
 * 此前同一份清单在 admin/page.tsx、RunParamsPanel、UserHeader 里各写一遍，
 * 三份已经各自漂移：gemini 有的以 2.0-flash 打头、有的以 2.0-flash-exp 打头；
 * openai 第三项分别是 o1-mini / o3-mini / gpt-4-turbo；kimi 有的有 128k 有的没有。
 * 谁也不知道哪份是对的。
 *
 * ## maxOutputTokens 为什么是可选的
 * 只填**有官方文档依据**的值。缺省表示未核实——运行时会回退到供应商默认值
 * 并在日志中告警（见 agentRunner）。宁可回退加告警，也不要填一个猜来的数字：
 * deepseek-flash 那次就是表里没有、静默回退到 8192，比真实上限低 47 倍，
 * 而报错却让用户「调高 maxTokens」——他根本调不动。
 *
 * ## 这份清单会再次过期
 * 模型名的更替比任何人记得去改都快：DeepSeek 2026-07 改名，Gemini 整代
 * 端点关闭。真正的长久解法是调 provider 的 GET /models 拉取，但那需要
 * API Key、缓存与降级。在此之前，这里至少把"改一处"变成可能。
 *
 * 数据核对日期：2026-09-20，依据各家官方文档。
 */

export interface ModelEntry {
  id: string;
  /** 有官方依据的最大输出 token；缺省表示未核实。 */
  maxOutputTokens?: number;
  /** 能接受图片输入。 */
  vision?: boolean;
}

export interface ProviderEntry {
  id: string;
  /** 完整名称，用于设置页。 */
  label: string;
  /** 短名称，用于顶栏等窄处。 */
  shortLabel: string;
  models: ModelEntry[];
  /** 新建项目时的默认模型。必须是 models 里的某一项。 */
  defaultModel: string;
}

export const PROVIDERS: ProviderEntry[] = [
  {
    id: "gemini",
    label: "Google Gemini",
    shortLabel: "Gemini",
    // 2.0-flash / 2.0-flash-lite / 1.5-* 端点均已关闭，见 modelLimits 的 RETIRED_MODELS。
    models: [
      { id: "gemini-3.8-flash", vision: true },
      // 官方：1M 上下文、最大 65k 输出
      { id: "gemini-3.5-flash", vision: true, maxOutputTokens: 65_536 },
      { id: "gemini-3.1-flash-lite", vision: true },
    ],
    // 选 3.5-flash 作默认：官方标注 GA、stable、面向规模化生产
    defaultModel: "gemini-3.5-flash",
  },
  {
    id: "openai",
    label: "OpenAI",
    shortLabel: "OpenAI",
    // gpt-5.6 是别名，默认指向 gpt-5.6-sol
    models: [
      { id: "gpt-5.6", vision: true },
      { id: "gpt-5.6-terra", vision: true },
      { id: "gpt-5.6-luna", vision: true },
    ],
    defaultModel: "gpt-5.6",
  },
  {
    id: "deepseek",
    label: "DeepSeek",
    shortLabel: "DeepSeek",
    // 官方「模型 & 价格」：均为 1M 上下文、最大 384K 输出
    models: [
      { id: "deepseek-flash", maxOutputTokens: 384_000, vision: true },
      { id: "deepseek-v4-pro", maxOutputTokens: 384_000 },
    ],
    defaultModel: "deepseek-flash",
  },
  {
    id: "kimi",
    label: "月之暗面 Kimi",
    shortLabel: "Kimi",
    // 未经官方文档核对（Context7 无可用来源），沿用三处清单的并集
    models: [
      { id: "moonshot-v1-8k" },
      { id: "moonshot-v1-32k" },
      { id: "moonshot-v1-128k" },
      { id: "moonshot-v1-8k-vision-preview", vision: true },
    ],
    defaultModel: "moonshot-v1-32k",
  },
  {
    id: "qwen",
    label: "阿里通义千问",
    shortLabel: "通义千问",
    // 未经官方文档核对，沿用原清单
    models: [
      { id: "qwen-max" },
      { id: "qwen-plus" },
      { id: "qwen-turbo" },
      { id: "qwen-vl-max", vision: true },
      { id: "qwen-vl-plus", vision: true },
    ],
    defaultModel: "qwen-max",
  },
];

const byId = (id: string) => PROVIDERS.find((p) => p.id === id);
const fromEntries = <T,>(pairs: Array<[string, T]>): Record<string, T> =>
  Object.fromEntries(pairs) as Record<string, T>;

/** 文字模型下拉：全部模型（视觉模型也能处理纯文本）。 */
export const MODEL_PRESETS: Record<string, string[]> = fromEntries(
  PROVIDERS.map((p) => [p.id, p.models.map((m) => m.id)])
);

/** 视觉模型下拉：只列能接受图片输入的。 */
export const VISION_MODEL_PRESETS: Record<string, string[]> = fromEntries(
  PROVIDERS.map((p) => [p.id, p.models.filter((m) => m.vision).map((m) => m.id)])
);

export const PROVIDER_LABELS: Record<string, string> = fromEntries(
  PROVIDERS.map((p) => [p.id, p.label])
);

export const PROVIDER_SHORT_LABELS: Record<string, string> = fromEntries(
  PROVIDERS.map((p) => [p.id, p.shortLabel])
);

export const DEFAULT_MODEL: Record<string, string> = fromEntries(
  PROVIDERS.map((p) => [p.id, p.defaultModel])
);

/** 供 UserHeader 用的 { label, models } 结构。 */
export const MODEL_OPTIONS: Record<string, { label: string; models: string[] }> = fromEntries(
  PROVIDERS.map((p) => [p.id, { label: p.shortLabel, models: p.models.map((m) => m.id) }])
);

/** DeepSeek 可选模型。保留具名导出——它被多处直接引用。 */
export const DEEPSEEK_MODELS = byId("deepseek")!.models.map((m) => m.id);

/** 清单里所有声明了上限的模型 → 上限。未声明的不在此表，运行时回退并告警。 */
export const CATALOG_MAX_TOKENS: Record<string, number> = fromEntries(
  PROVIDERS.flatMap((p) =>
    p.models
      .filter((m) => typeof m.maxOutputTokens === "number")
      .map((m) => [m.id.toLowerCase(), m.maxOutputTokens!] as [string, number])
  )
);

/**
 * 从各家 /models 接口动态拉取可选模型清单。
 *
 * ## 为什么需要
 * 硬编码的清单已经过期两次：DeepSeek 于 2026-07 把 deepseek-chat 改名，
 * Gemini 关闭了 2.0 / 1.5 整代端点。人记得去改的速度赶不上模型更替的速度，
 * 而过期的后果不是报个错就完了——deepseek-flash 漏登记导致 maxTokens 静默
 * 落到 8192（真实上限的 1/47），报错还让用户去调一个他调不动的参数。
 *
 * ## 这个模块只管纯逻辑
 * 构造请求、解析响应、过滤对话模型。网络请求与缓存交给 /api/models 路由。
 * 这样过滤规则可以脱离网络直接断言——否则这部分永远测不到。
 *
 * ## Gemini 走原生接口而非 OpenAI 兼容层
 * 原生 /v1beta/models 额外返回 outputTokenLimit 与 supportedGenerationMethods：
 * 前者正好能自动修正上限表（gemini-3.5-flash 是 65k，而供应商默认才 8192），
 * 后者是「这是不是对话模型」的权威答案，比猜名字可靠。
 */

export interface DiscoveredModel {
  id: string;
  /** 目前只有 Gemini 原生接口提供。 */
  maxOutputTokens?: number;
}

export interface DiscoveryRequest {
  url: string;
  headers: Record<string, string>;
}

/** 各供应商的默认接口地址。与 agentRunner 的 DEFAULT_API_BASES 对应。 */
const DEFAULT_BASES: Record<string, string> = {
  openai: "https://api.openai.com/v1",
  deepseek: "https://api.deepseek.com",
  kimi: "https://api.moonshot.cn/v1",
  qwen: "https://dashscope.aliyuncs.com/compatible-mode/v1",
  gemini: "https://generativelanguage.googleapis.com",
};

const trimSlash = (s: string) => s.replace(/\/+$/, "");

/**
 * 构造拉取请求。拿不到密钥或不认识的供应商返回 null——
 * 与其拼一个必然失败的请求，不如让调用方直接回退到静态清单。
 */
export function discoveryRequestFor(
  provider: string,
  apiKey: string | undefined | null,
  apiBase?: string
): DiscoveryRequest | null {
  const key = apiKey?.trim();
  if (!key) return null;

  const base = trimSlash(apiBase?.trim() || DEFAULT_BASES[provider] || "");
  if (!base) return null;

  if (provider === "gemini") {
    // 密钥走专用请求头而不是 query string——URL 会进访问日志。
    return { url: `${base}/v1beta/models`, headers: { "x-goog-api-key": key } };
  }

  return { url: `${base}/models`, headers: { Authorization: `Bearer ${key}` } };
}

/** 非对话模型的名字特征。/models 会把嵌入、语音、画图、审核一并倒出来。 */
const NON_CHAT_PATTERNS = [
  "embedding", "embed",
  "whisper", "tts", "speech", "transcribe", "audio", "realtime",
  "dall-e", "image", "sora", "video",
  "moderation", "rerank", "guard",
  "davinci", "babbage", "curie", "ada",
];

/**
 * 按名字判断是不是对话模型。
 *
 * 只在供应商没给出权威字段时才用（Gemini 有 supportedGenerationMethods，
 * 就不该退回猜名字）。宁可漏掉个别边缘模型，也不要让下拉里混进几十个
 * 根本不能生成文案的条目。
 */
export function isChatModel(id: string): boolean {
  const lower = String(id ?? "").toLowerCase();
  if (!lower) return false;
  return !NON_CHAT_PATTERNS.some((p) => lower.includes(p));
}

interface OpenAiListShape { data?: unknown }
interface GeminiListShape { models?: unknown }

/** 解析响应。形状不符一律返回空数组——不能让一个意外的响应把整个下拉打挂。 */
export function parseDiscoveryResponse(provider: string, payload: unknown): DiscoveredModel[] {
  if (!payload || typeof payload !== "object") return [];

  const out: DiscoveredModel[] = [];
  const seen = new Set<string>();
  const push = (id: string, maxOutputTokens?: number) => {
    const trimmed = id.trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    out.push(maxOutputTokens ? { id: trimmed, maxOutputTokens } : { id: trimmed });
  };

  if (provider === "gemini") {
    const models = (payload as GeminiListShape).models;
    if (!Array.isArray(models)) return [];
    for (const m of models) {
      if (!m || typeof m !== "object") continue;
      const entry = m as { name?: unknown; outputTokenLimit?: unknown; supportedGenerationMethods?: unknown };
      if (typeof entry.name !== "string") continue;

      // 权威字段优先：它直接说明这个模型支不支持对话生成
      const methods = entry.supportedGenerationMethods;
      if (Array.isArray(methods) && !methods.includes("generateContent")) continue;

      const id = entry.name.replace(/^models\//, "");
      if (!isChatModel(id)) continue;
      const cap = typeof entry.outputTokenLimit === "number" && entry.outputTokenLimit > 0
        ? entry.outputTokenLimit
        : undefined;
      push(id, cap);
    }
    return out;
  }

  const data = (payload as OpenAiListShape).data;
  if (!Array.isArray(data)) return [];
  for (const m of data) {
    if (!m || typeof m !== "object") continue;
    const id = (m as { id?: unknown }).id;
    if (typeof id !== "string" || !isChatModel(id)) continue;
    push(id);
  }
  return out;
}

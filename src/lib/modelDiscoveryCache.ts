/**
 * 实时模型清单的进程内缓存，以及「实时上限」查询。
 *
 * ## 为什么要有这一层
 * 上限表已经错过三次，每次都是同一个形状：模型名变了、表没跟上，maxTokens
 * 静默落到供应商默认值。Gemini 原生接口会直接返回 outputTokenLimit——
 * 拿到它就不必再等人去手工登记。这是让上限表自我维护的那一步。
 *
 * ## 代价控制
 * 这个查询发生在 LLM 调用之前，必须便宜：
 *  - 只在模型**不在静态表里**（也就是本来就会判错）时才由调用方发起；
 *  - 成功与失败都缓存。供应商挂了却不缓存失败，等于让每次运行都去重试一遍；
 *  - 缓存键含密钥与接口地址：换了密钥或切到代理端点，旧结果不作数。
 *
 * ## 刻意不落盘
 * 这是随时可重新获取的派生数据。写进 db.json 只会让那个每次都要整体重写的
 * 文件更大，没有任何收益。
 */
import {
  discoveryRequestFor,
  parseDiscoveryResponse,
  type DiscoveredModel,
  type DiscoveryRequest,
} from "./modelDiscovery";
import { errorMessage } from "./errors";

/** 缓存时长。模型清单变动以周/月计，10 分钟足够新。 */
export const DISCOVERY_TTL_MS = 10 * 60 * 1000;

/** 单次拉取超时。供应商慢不能拖住 LLM 调用。 */
const FETCH_TIMEOUT_MS = 5000;

type Fetcher = (req: DiscoveryRequest) => Promise<unknown>;

interface Options {
  /** 注入用于测试；生产走真实 fetch。 */
  fetcher?: Fetcher;
  now?: number;
}

interface Entry {
  at: number;
  models: DiscoveredModel[];
}

const cache = new Map<string, Entry>();

/** 仅供测试与手动刷新使用。 */
export function clearDiscoveryCache(): void {
  cache.clear();
}

const defaultFetcher: Fetcher = async (req) => {
  const res = await fetch(req.url, {
    headers: req.headers,
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`接口返回 ${res.status}`);
  return res.json();
};

/**
 * 取某供应商的实时模型清单（带缓存）。
 *
 * 任何失败都返回空数组而不是抛错——调用方据此保持原有回退行为。
 */
export async function getProviderModels(
  provider: string,
  apiKey: string | undefined | null,
  apiBase?: string,
  opts: Options = {}
): Promise<DiscoveredModel[]> {
  const req = discoveryRequestFor(provider, apiKey, apiBase);
  if (!req) return []; // 没密钥／不认识的供应商：请求必然失败，不发

  // 密钥进缓存键：换了密钥，旧密钥拉到的清单不作数
  const key = `${provider} ${req.url} ${apiKey}`;
  const now = opts.now ?? Date.now();

  const hit = cache.get(key);
  if (hit && now - hit.at < DISCOVERY_TTL_MS) return hit.models;

  let models: DiscoveredModel[] = [];
  try {
    models = parseDiscoveryResponse(provider, await (opts.fetcher ?? defaultFetcher)(req));
  } catch (err) {
    console.warn(`[models] ${provider} 实时清单拉取失败:`, errorMessage(err));
    models = [];
  }

  // 失败（空数组）同样写入缓存：不缓存失败，供应商一挂就变成每次运行都重试
  cache.set(key, { at: now, models });
  return models;
}

/**
 * 查询某模型由供应商自己声明的输出上限。
 *
 * 查不到就返回 undefined，让调用方保持原有回退——没有依据就不给数字，
 * 填一个猜来的比回退更危险。
 */
export async function resolveLiveMaxTokens(
  provider: string,
  model: string,
  apiKey: string | undefined | null,
  apiBase?: string,
  opts: Options = {}
): Promise<number | undefined> {
  const wanted = String(model ?? "").trim().toLowerCase();
  if (!wanted) return undefined;

  const models = await getProviderModels(provider, apiKey, apiBase, opts);
  return models.find((m) => m.id.toLowerCase() === wanted)?.maxOutputTokens;
}

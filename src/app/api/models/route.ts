/**
 * 动态拉取各供应商当前可用的模型清单。
 *
 * 密钥只在服务端使用——绝不下发给浏览器，所以必须走这个路由而不是前端直连。
 *
 * 任何一步失败（没配密钥、网络不通、响应变形、供应商限流）都不报错，
 * 而是让该供应商回落到静态清单。下拉框宁可给出一份可能过期的清单，
 * 也不能因为一次拉取失败而变成空的、让人没法选模型。
 */
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { errorMessage } from "@/lib/errors";
import { PROVIDERS, MODEL_PRESETS } from "@/lib/modelCatalog";
import { discoveryRequestFor, parseDiscoveryResponse, type DiscoveredModel } from "@/lib/modelDiscovery";

export const runtime = "nodejs";

/** 缓存时长。模型清单变动以周/月计，10 分钟足够新，又不至于每次开页面都打外部接口。 */
const CACHE_TTL_MS = 10 * 60 * 1000;

/** 单次拉取的超时。供应商挂了不能让整个下拉跟着转圈。 */
const FETCH_TIMEOUT_MS = 8000;

interface CacheEntry {
  at: number;
  models: DiscoveredModel[];
}

// 进程内缓存。刻意不落 db.json——那个文件每次写都要整体重写，
// 而这是一份随时可重新获取的派生数据，没有持久化的价值。
const cache = new Map<string, CacheEntry>();

export interface ProviderModels {
  provider: string;
  models: string[];
  /** live：来自供应商接口；static：拉取失败或未配密钥，回落到内置清单。 */
  source: "live" | "static";
  /** 供应商给出的输出上限（目前只有 Gemini 提供）。 */
  maxOutputTokens?: Record<string, number>;
  /** 回落原因，仅用于界面提示，不含任何密钥信息。 */
  note?: string;
}

async function fetchProvider(provider: string): Promise<ProviderModels> {
  const fallback: ProviderModels = {
    provider,
    models: MODEL_PRESETS[provider] ?? [],
    source: "static",
  };

  try {
    const keys = db.getApiKeys();
    const apiKey = keys[provider as keyof typeof keys] as string | undefined;
    const apiBase = keys[`${provider}_base` as keyof typeof keys] as string | undefined;

    const req = discoveryRequestFor(provider, apiKey, apiBase);
    if (!req) return { ...fallback, note: "未配置 API Key" };

    const cached = cache.get(provider);
    const live = cached && Date.now() - cached.at < CACHE_TTL_MS
      ? cached.models
      : await (async () => {
          const res = await fetch(req.url, {
            headers: req.headers,
            signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
          });
          if (!res.ok) throw new Error(`接口返回 ${res.status}`);
          const parsed = parseDiscoveryResponse(provider, await res.json());
          cache.set(provider, { at: Date.now(), models: parsed });
          return parsed;
        })();

    // 拉到了但一个对话模型都没有，多半是响应结构变了——这种情况宁可用静态清单
    if (live.length === 0) return { ...fallback, note: "接口未返回可用的对话模型" };

    const caps: Record<string, number> = {};
    for (const m of live) if (m.maxOutputTokens) caps[m.id] = m.maxOutputTokens;

    return {
      provider,
      // 内置清单里的模型排在前面：它们经过人工核对，是更可信的推荐项
      models: [
        ...live.filter((m) => (MODEL_PRESETS[provider] ?? []).includes(m.id)).map((m) => m.id),
        ...live.filter((m) => !(MODEL_PRESETS[provider] ?? []).includes(m.id)).map((m) => m.id),
      ],
      source: "live",
      ...(Object.keys(caps).length ? { maxOutputTokens: caps } : {}),
    };
  } catch (err) {
    console.warn(`[models] ${provider} 清单拉取失败，回落静态清单:`, errorMessage(err));
    return { ...fallback, note: "拉取失败" };
  }
}

export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session.userId) return NextResponse.json({ error: "未登录" }, { status: 401 });

    const only = new URL(req.url).searchParams.get("provider");
    const targets = only ? [only] : PROVIDERS.map((p) => p.id);

    // 并发拉取：串行的话五家加起来最坏要等 40 秒
    const results = await Promise.all(targets.map(fetchProvider));
    return NextResponse.json({ providers: results });
  } catch (err: unknown) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}

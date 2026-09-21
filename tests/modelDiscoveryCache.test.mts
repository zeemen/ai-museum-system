// 实时上限的缓存与接入。
//
// 目标：让 MODEL_MAX_TOKENS 自我维护。Gemini 原生接口会返回 outputTokenLimit，
// 拿到就不必等人去手工登记——deepseek-flash 那次正是漏登记导致静默落到 8192。
//
// 代价控制是这个模块的重点：只在模型不在静态表里（也就是本来就会判错）时才
// 发请求；结果与失败都要缓存，否则每次运行都白打一次外部接口。
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODULE = pathToFileURL(path.join(HERE, "..", "src", "lib", "modelDiscoveryCache.ts")).href;
const { getProviderModels, resolveLiveMaxTokens, clearDiscoveryCache, DISCOVERY_TTL_MS } =
  await import(MODULE);

const GEMINI_PAYLOAD = {
  models: [
    { name: "models/gemini-3.5-flash", outputTokenLimit: 65536, supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-3.8-flash", outputTokenLimit: 131072, supportedGenerationMethods: ["generateContent"] },
  ],
};

/** 记账用的假 fetcher，便于断言「打了几次外部接口」。 */
function counting(payload: unknown, opts: { fail?: boolean } = {}) {
  const calls: string[] = [];
  const fetcher = async (req: { url: string }) => {
    calls.push(req.url);
    if (opts.fail) throw new Error("network down");
    return payload;
  };
  return { fetcher, calls };
}

test("首次拉取会打接口，同一 TTL 内复用缓存", async () => {
  clearDiscoveryCache();
  const { fetcher, calls } = counting(GEMINI_PAYLOAD);
  const a = await getProviderModels("gemini", "k", undefined, { fetcher });
  const b = await getProviderModels("gemini", "k", undefined, { fetcher });
  assert.equal(calls.length, 1, "第二次应命中缓存——每次运行都打一次外部接口是白烧");
  assert.deepEqual(a, b);
});

test("TTL 过期后重新拉取", async () => {
  clearDiscoveryCache();
  const { fetcher, calls } = counting(GEMINI_PAYLOAD);
  await getProviderModels("gemini", "k", undefined, { fetcher, now: 0 });
  await getProviderModels("gemini", "k", undefined, { fetcher, now: DISCOVERY_TTL_MS + 1 });
  assert.equal(calls.length, 2);
});

test("失败同样被缓存——供应商挂了不能让每次运行都去重试一遍", async () => {
  clearDiscoveryCache();
  const { fetcher, calls } = counting(null, { fail: true });
  assert.deepEqual(await getProviderModels("gemini", "k", undefined, { fetcher }), []);
  assert.deepEqual(await getProviderModels("gemini", "k", undefined, { fetcher }), []);
  assert.equal(calls.length, 1, "失败结果没被缓存，重试会拖慢每一次运行");
});

test("换了密钥就重新拉取——旧密钥的结果对新密钥不作数", async () => {
  clearDiscoveryCache();
  const { fetcher, calls } = counting(GEMINI_PAYLOAD);
  await getProviderModels("gemini", "key-a", undefined, { fetcher });
  await getProviderModels("gemini", "key-b", undefined, { fetcher });
  assert.equal(calls.length, 2);
});

test("换了接口地址也重新拉取（切到代理端点时清单可能不同）", async () => {
  clearDiscoveryCache();
  const { fetcher, calls } = counting(GEMINI_PAYLOAD);
  await getProviderModels("gemini", "k", "https://a.example.com", { fetcher });
  await getProviderModels("gemini", "k", "https://b.example.com", { fetcher });
  assert.equal(calls.length, 2);
});

test("没有密钥时直接返回空，不发请求", async () => {
  clearDiscoveryCache();
  const { fetcher, calls } = counting(GEMINI_PAYLOAD);
  assert.deepEqual(await getProviderModels("gemini", "", undefined, { fetcher }), []);
  assert.equal(calls.length, 0, "没密钥的请求必然失败，不该发出去");
});

// ── 接入上限判定 ────────────────────────────────────────────────────────
test("能从实时清单取到上限——这正是让上限表自我维护的那一步", async () => {
  clearDiscoveryCache();
  const { fetcher } = counting(GEMINI_PAYLOAD);
  const cap = await resolveLiveMaxTokens("gemini", "gemini-3.8-flash", "k", undefined, { fetcher });
  assert.equal(cap, 131072, "供应商自己报的上限，比任何手工登记都新");
});

test("模型不在实时清单里时返回 undefined，让调用方保持原有回退", async () => {
  clearDiscoveryCache();
  const { fetcher } = counting(GEMINI_PAYLOAD);
  assert.equal(
    await resolveLiveMaxTokens("gemini", "gemini-未知型号", "k", undefined, { fetcher }),
    undefined
  );
});

test("供应商不报上限时返回 undefined，而不是编一个", async () => {
  clearDiscoveryCache();
  // OpenAI 兼容接口只给 id，不给 outputTokenLimit
  const { fetcher } = counting({ data: [{ id: "deepseek-flash" }] });
  assert.equal(
    await resolveLiveMaxTokens("deepseek", "deepseek-flash", "k", undefined, { fetcher }),
    undefined,
    "没有依据就不给数字——填一个猜来的比回退更危险"
  );
});

test("大小写不影响匹配——两边都要归一化", async () => {
  clearDiscoveryCache();
  // 用户输入大写
  const { fetcher } = counting(GEMINI_PAYLOAD);
  assert.equal(await resolveLiveMaxTokens("gemini", "GEMINI-3.5-FLASH", "k", undefined, { fetcher }), 65536);

  // 供应商返回混合大小写。变异测试发现上一版只覆盖了「用户输入」这一侧：
  // 样本里 id 本来就是全小写，去掉 m.id.toLowerCase() 照样能匹配上。
  clearDiscoveryCache();
  const mixed = counting({
    models: [{ name: "models/Gemini-3.5-Flash", outputTokenLimit: 65536, supportedGenerationMethods: ["generateContent"] }],
  });
  assert.equal(
    await resolveLiveMaxTokens("gemini", "gemini-3.5-flash", "k", undefined, { fetcher: mixed.fetcher }),
    65536,
    "供应商返回的 id 若是混合大小写，也必须能匹配上"
  );
});

test("拉取失败时返回 undefined，绝不抛错——上限查询不能让整次运行失败", async () => {
  clearDiscoveryCache();
  const { fetcher } = counting(null, { fail: true });
  assert.equal(await resolveLiveMaxTokens("gemini", "gemini-3.5-flash", "k", undefined, { fetcher }), undefined);
});

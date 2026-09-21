// 从各家 /models 接口动态拉取可选模型。
//
// 为什么要做：硬编码的清单已经过期两次——DeepSeek 2026-07 改名，Gemini
// 整代端点关闭。人记得去改的速度赶不上模型更替的速度。
//
// 这个模块只做「构造请求」与「解析响应」两件纯逻辑，网络与缓存交给路由，
// 这样过滤规则能脱离网络单独断言。
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODULE = pathToFileURL(path.join(HERE, "..", "src", "lib", "modelDiscovery.ts")).href;
const { discoveryRequestFor, parseDiscoveryResponse, isChatModel } = await import(MODULE);

// ── 请求构造 ────────────────────────────────────────────────────────────
test("OpenAI 兼容的供应商统一用 {base}/models + Bearer", () => {
  for (const p of ["openai", "deepseek", "kimi", "qwen"]) {
    const req = discoveryRequestFor(p, "sk-test");
    assert.ok(req, `${p} 应能构造请求`);
    assert.match(req.url, /\/models$/, `${p} 的 URL 应以 /models 结尾`);
    assert.equal(req.headers.Authorization, "Bearer sk-test", p);
  }
});

test("Gemini 用原生接口——它额外给出 outputTokenLimit，正好解决上限表的问题", () => {
  const req = discoveryRequestFor("gemini", "AIza-test");
  assert.match(req.url, /\/v1beta\/models/);
  assert.equal(req.headers["x-goog-api-key"], "AIza-test", "Gemini 用专用头而非 Bearer");
  assert.ok(!req.url.includes("AIza-test"), "密钥不能出现在 URL 里——URL 会进日志");
});

test("自定义 base 会被采用（代理/私有端点）", () => {
  const req = discoveryRequestFor("openai", "k", "https://proxy.example.com/v1");
  assert.equal(req.url, "https://proxy.example.com/v1/models");
});

test("base 末尾多余的斜杠不会拼出 //models", () => {
  assert.equal(discoveryRequestFor("openai", "k", "https://x.com/v1/").url, "https://x.com/v1/models");
});

test("没有密钥就不构造请求——拉取必然失败，不如直接回退静态清单", () => {
  for (const key of ["", "   ", undefined, null]) {
    assert.equal(discoveryRequestFor("openai", key as undefined), null, JSON.stringify(key));
  }
});

test("不认识的供应商返回 null，而不是拼一个瞎猜的 URL", () => {
  assert.equal(discoveryRequestFor("some-new-vendor", "k"), null);
});

// ── 响应解析 ────────────────────────────────────────────────────────────
test("解析 OpenAI 形态的响应", () => {
  const got = parseDiscoveryResponse("deepseek", {
    object: "list",
    data: [{ id: "deepseek-flash", object: "model" }, { id: "deepseek-v4-pro", object: "model" }],
  });
  assert.deepEqual(got.map((m: { id: string }) => m.id), ["deepseek-flash", "deepseek-v4-pro"]);
});

test("解析 Gemini 形态：剥掉 models/ 前缀并带回输出上限", () => {
  const got = parseDiscoveryResponse("gemini", {
    models: [
      { name: "models/gemini-3.5-flash", outputTokenLimit: 65536, supportedGenerationMethods: ["generateContent"] },
      { name: "models/text-embedding-004", outputTokenLimit: 1, supportedGenerationMethods: ["embedContent"] },
    ],
  });
  assert.equal(got.length, 1, "只支持 embedContent 的模型不该进对话清单");
  assert.equal(got[0].id, "gemini-3.5-flash", "models/ 前缀要剥掉");
  assert.equal(got[0].maxOutputTokens, 65536, "上限要带回来——这正是做动态拉取的额外收益");
});

test("Gemini 的过滤依据是 supportedGenerationMethods，不是猜名字", () => {
  // 样本名字刻意不含任何可猜的特征（aqa 是真实存在的 Gemini 模型，只支持
  // generateAnswer）。变异测试发现上一版样本叫 "...-embedder"，光靠名字规则
  // 就被滤掉了，根本证明不了权威字段起没起作用。
  const got = parseDiscoveryResponse("gemini", {
    models: [
      { name: "models/aqa", supportedGenerationMethods: ["generateAnswer"] },
      { name: "models/gemini-3.5-flash", supportedGenerationMethods: ["generateContent"] },
    ],
  });
  assert.deepEqual(got.map((m: { id: string }) => m.id), ["gemini-3.5-flash"],
    "aqa 名字上看不出问题，只有 supportedGenerationMethods 能判定它不是对话模型");
});

test("没有 supportedGenerationMethods 字段时退回名字判断，而不是全丢掉", () => {
  const got = parseDiscoveryResponse("gemini", {
    models: [{ name: "models/gemini-9-future" }, { name: "models/text-embedding-9" }],
  });
  assert.deepEqual(got.map((m: { id: string }) => m.id), ["gemini-9-future"]);
});

test("响应形状不对时返回空数组，而不是抛错让整个下拉挂掉", () => {
  for (const bad of [null, undefined, {}, { data: "nope" }, { models: 42 }, [], "text"]) {
    assert.deepEqual(parseDiscoveryResponse("openai", bad), [], JSON.stringify(bad));
  }
});

test("缺 id / 空 id 的条目被丢弃", () => {
  const got = parseDiscoveryResponse("openai", { data: [{ id: "gpt-5.6" }, {}, { id: "" }, { id: "  " }] });
  assert.deepEqual(got.map((m: { id: string }) => m.id), ["gpt-5.6"]);
});

test("重复 id 只留一个", () => {
  const got = parseDiscoveryResponse("openai", { data: [{ id: "a" }, { id: "a" }, { id: "b" }] });
  assert.deepEqual(got.map((m: { id: string }) => m.id), ["a", "b"]);
});

// ── 对话模型过滤 ────────────────────────────────────────────────────────
test("非对话模型被滤掉——/models 会把嵌入、语音、画图全倒出来", () => {
  // 不过滤的话下拉里会混进几十个根本不能用来生成文案的模型
  for (const id of [
    "text-embedding-3-small", "text-embedding-004", "whisper-1", "tts-1-hd",
    "dall-e-3", "gpt-image-1", "omni-moderation-latest", "sora-2",
    "gpt-4o-audio-preview", "gpt-4o-realtime-preview", "gemini-3.1-flash-image",
    "qwen-rerank", "davinci-002",
  ]) {
    assert.equal(isChatModel(id), false, `${id} 不该出现在文案生成的下拉里`);
  }
});

test("对话模型不被误杀", () => {
  for (const id of [
    "gpt-5.6", "gpt-5.6-sol", "gpt-5.6-terra", "gpt-5.6-luna",
    "gemini-3.5-flash", "gemini-3.8-flash", "gemini-3.1-flash-lite",
    "deepseek-flash", "deepseek-v4-pro",
    "moonshot-v1-128k", "moonshot-v1-8k-vision-preview",
    "qwen-max", "qwen-vl-max",
  ]) {
    assert.equal(isChatModel(id), true, `${id} 是对话模型，不该被滤掉`);
  }
});

test("大小写不影响过滤", () => {
  assert.equal(isChatModel("TEXT-EMBEDDING-3-LARGE"), false);
  assert.equal(isChatModel("GPT-5.6"), true);
});

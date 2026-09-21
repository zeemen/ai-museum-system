// 模型清单的单一来源。
//
// 起因：同一份清单曾在 admin/page.tsx、RunParamsPanel、UserHeader 里各写一遍，
// 三份已各自漂移——gemini 打头项不同、openai 第三项三种写法、kimi 有的缺 128k。
// 谁也说不清哪份是对的。合并之后，这组测试守住它不再分裂、也不再自相矛盾。
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const mod = (n: string) => pathToFileURL(path.join(HERE, "..", "src", "lib", `${n}.ts`)).href;
const {
  PROVIDERS, MODEL_PRESETS, VISION_MODEL_PRESETS, MODEL_OPTIONS,
  PROVIDER_LABELS, PROVIDER_SHORT_LABELS, DEFAULT_MODEL, DEEPSEEK_MODELS, CATALOG_MAX_TOKENS,
} = await import(mod("modelCatalog"));
const { resolveMaxTokensCap, MODEL_MAX_TOKENS } = await import(mod("modelLimits"));

test("每个供应商的默认模型必须在自己的清单里", () => {
  // 默认值与清单分开写时最容易漂：RunParamsPanel 的默认曾是已过时的
  // deepseek-v4-flash，而下拉里已经换成了别的。
  for (const p of PROVIDERS) {
    assert.ok(p.models.some((m: { id: string }) => m.id === p.defaultModel),
      `${p.id} 的默认模型 ${p.defaultModel} 不在清单中`);
  }
});

test("模型 id 全局唯一——重复会让下拉出现两条一样的", () => {
  const all = PROVIDERS.flatMap((p: { models: { id: string }[] }) => p.models.map((m) => m.id));
  assert.equal(new Set(all).size, all.length, `存在重复：${all.join(", ")}`);
});

test("视觉清单是文字清单的子集（视觉模型也能处理纯文本，反之不然）", () => {
  for (const id of Object.keys(MODEL_PRESETS)) {
    for (const m of VISION_MODEL_PRESETS[id]) {
      assert.ok(MODEL_PRESETS[id].includes(m), `${m} 在视觉清单里却不在文字清单里`);
    }
  }
});

test("视觉清单必须真的排除非视觉模型——只断言子集是不够的", () => {
  // 变异测试发现的漏洞：把 filter 去掉后「子集」断言依然成立。
  // 视觉下拉若混入纯文本模型，用户选了它传图，只会拿回一次 API 报错。
  const textOnly = ["deepseek-v4-pro", "moonshot-v1-8k", "moonshot-v1-32k",
                    "moonshot-v1-128k", "qwen-max", "qwen-plus", "qwen-turbo"];
  const allVision = Object.values(VISION_MODEL_PRESETS).flat() as string[];
  for (const m of textOnly) {
    assert.ok(!allVision.includes(m), `${m} 不接受图片输入，不该出现在视觉下拉里`);
  }
  // 反向：已知的视觉模型必须在
  assert.ok(allVision.includes("gemini-3.5-flash"));
  assert.ok(allVision.includes("gpt-5.6"));
  assert.ok(allVision.includes("qwen-vl-max"));
});

test("三个界面拿到的是同一份清单，不可能再各自漂移", () => {
  for (const p of PROVIDERS) {
    assert.deepEqual(MODEL_OPTIONS[p.id].models, MODEL_PRESETS[p.id],
      `${p.id}：顶栏与设置页的清单不一致`);
    assert.equal(MODEL_OPTIONS[p.id].label, PROVIDER_SHORT_LABELS[p.id]);
  }
});

test("每个供应商都有完整名与短名", () => {
  for (const p of PROVIDERS) {
    assert.ok(PROVIDER_LABELS[p.id]?.length > 0, `${p.id} 缺完整名`);
    assert.ok(PROVIDER_SHORT_LABELS[p.id]?.length > 0, `${p.id} 缺短名`);
    assert.ok(DEFAULT_MODEL[p.id]?.length > 0, `${p.id} 缺默认模型`);
  }
});

test("声明了上限的模型自动进入上限表，无需两处各写一遍", () => {
  // 上限表错过三次，每次都是「同一事实写两份然后漂移」。现在它是派生出来的。
  for (const [id, cap] of Object.entries(CATALOG_MAX_TOKENS)) {
    assert.equal(MODEL_MAX_TOKENS[id], cap, `${id} 的上限没有从清单传导过去`);
    assert.equal(resolveMaxTokensCap("any", id).source, "model", `${id} 未被认作已登记`);
  }
});

test("已核实的上限值不会被悄悄改小", () => {
  assert.equal(resolveMaxTokensCap("deepseek", "deepseek-flash").limit, 384_000);
  assert.equal(resolveMaxTokensCap("deepseek", "deepseek-v4-pro").limit, 384_000);
  // 官方：gemini-3.5-flash 1M 上下文、最大 65k 输出
  assert.equal(resolveMaxTokensCap("gemini", "gemini-3.5-flash").limit, 65_536);
});

test("不在下拉里的旧名仍保留上限登记（老项目不能静默降级）", () => {
  for (const legacy of ["deepseek-v4-flash", "deepseek-v4-flash-vision-exp"]) {
    assert.equal(resolveMaxTokensCap("deepseek", legacy).limit, 384_000, legacy);
    assert.ok(!MODEL_PRESETS.deepseek.includes(legacy), `${legacy} 是旧名，不该出现在下拉里`);
  }
});

test("未核实上限的模型不瞎填，回退时能被识别出来并告警", () => {
  // 宁可回退加告警，也不要填猜来的数字——deepseek-flash 那次就是
  // 表里没有、静默回退到 8192，比真实上限低 47 倍。
  const cap = resolveMaxTokensCap("gemini", "gemini-3.8-flash");
  assert.equal(cap.source, "provider", "未核实的模型应走回退路径，调用方据此告警");
});

test("DEEPSEEK_MODELS 与清单保持一致（它被多处直接引用）", () => {
  assert.deepEqual(DEEPSEEK_MODELS, MODEL_PRESETS.deepseek);
});

test("已停服的模型名不得出现在任何下拉里", () => {
  const retired = [
    "deepseek-chat", "deepseek-reasoner",
    "gemini-2.0-flash", "gemini-2.0-flash-exp", "gemini-1.5-pro", "gemini-1.5-flash",
    "gpt-4o", "gpt-4o-mini", "gpt-4-turbo", "o1-mini", "o3-mini",
  ];
  const all = PROVIDERS.flatMap((p: { models: { id: string }[] }) => p.models.map((m) => m.id));
  for (const r of retired) {
    assert.ok(!all.includes(r), `${r} 端点已关闭，选了只会拿回一句语焉不详的报错`);
  }
});

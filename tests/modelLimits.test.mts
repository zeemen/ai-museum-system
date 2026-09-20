// 守住「输出上限表」与「下拉里能选到的模型」不再漂移。
//
// 这张表已经错过三次，每次都是同一个形状：模型名变了，表没跟上，
// 于是 maxTokens 悄悄落回供应商默认的 8192 —— 比真实上限低 47 倍 ——
// 用户拿到的却是一句「请调高 maxTokens」，而他根本无从调高（代码把它钳死了）。
//
// 最近一次线上故障：deepseek-flash（DeepSeek 当前正式名）未登记，
// 输出在 9046 字符处被 finish_reason=length 截断。
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODULE = pathToFileURL(path.join(HERE, "..", "src", "lib", "modelLimits.ts")).href;
const {
  resolveMaxTokensCap, DEEPSEEK_MODELS, MODEL_MAX_TOKENS,
  PROVIDER_MAX_TOKENS, DEFAULT_MAX_TOKENS,
} = await import(MODULE);

test("下拉里能选到的每个 DeepSeek 模型都必须登记了真实上限", () => {
  // 这条是防复发的关键：只要有人往下拉里加一个模型却忘了登记上限，
  // 这里立刻红，而不是等线上跑出一句误导性的「请调高 maxTokens」。
  for (const model of DEEPSEEK_MODELS) {
    const cap = resolveMaxTokensCap("deepseek", model);
    assert.equal(cap.source, "model",
      `${model} 未登记上限，会静默落回供应商默认 ${PROVIDER_MAX_TOKENS.deepseek}`);
  }
});

test("deepseek-flash 是当前正式名，上限 384K（线上这次被截断就是它漏登记）", () => {
  const cap = resolveMaxTokensCap("deepseek", "deepseek-flash");
  assert.equal(cap.limit, 384000);
  assert.equal(cap.source, "model");
});

test("已停服但仍被接受的旧名同样要登记，否则老项目会悄悄降级", () => {
  // 官方：deepseek-v4-flash / deepseek-v4-flash-vision-exp 仍被接受，
  // 请求由 V4.1-Flash 承接。名字还能用，上限就不能按 8192 算。
  for (const legacy of ["deepseek-v4-flash", "deepseek-v4-flash-vision-exp"]) {
    assert.equal(resolveMaxTokensCap("deepseek", legacy).limit, 384000, legacy);
  }
});

test("deepseek-v4-pro 上限 384K", () => {
  assert.equal(resolveMaxTokensCap("deepseek", "deepseek-v4-pro").limit, 384000);
});

test("未登记的模型回退到供应商默认，且明确标注来源是回退", () => {
  const cap = resolveMaxTokensCap("deepseek", "deepseek-some-future-model");
  assert.equal(cap.limit, PROVIDER_MAX_TOKENS.deepseek);
  assert.equal(cap.source, "provider", "必须能分辨这个数字是回退来的，调用方才能据此告警");
});

test("未知供应商回退到全局默认，来源标注为 default", () => {
  const cap = resolveMaxTokensCap("some-new-vendor", "whatever");
  assert.equal(cap.limit, DEFAULT_MAX_TOKENS);
  assert.equal(cap.source, "default");
});

test("模型名大小写与首尾空白不影响查表", () => {
  for (const raw of ["DeepSeek-Flash", "  deepseek-flash  ", "DEEPSEEK-FLASH"]) {
    assert.equal(resolveMaxTokensCap("deepseek", raw).limit, 384000, JSON.stringify(raw));
  }
});

test("登记表里的键必须是小写，否则查表永远命中不了", () => {
  for (const key of Object.keys(MODEL_MAX_TOKENS)) {
    assert.equal(key, key.toLowerCase(), `${key} 含大写，resolveMaxTokensCap 会查不到`);
  }
});

test("登记的上限都是正整数", () => {
  for (const [key, value] of Object.entries(MODEL_MAX_TOKENS)) {
    assert.ok(Number.isInteger(value) && (value as number) > 0, `${key} = ${value}`);
  }
});

// 分批生成的提示词装配：后续批次不再重复已消化的大纲原文。
//
// 成本背景：分批会把同一份提示词重发 ⌈部分数/2⌉ 次——20 个部分即 10 次。
// 实测【客户现有大纲原文】占注入正文的 86%，而它在第 1 趟就已经被消化成
// 「策展总纲」，且总纲由 buildChunkPrompt 单独带给每一批。再带一遍纯属重复计费。
//
// 这组测试要同时守住两件事：省下来了，且全局上下文一点没少。
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODULE = pathToFileURL(path.join(HERE, "..", "src", "lib", "curationChunked.ts")).href;
const { generateCurationInChunks, buildChunkPrompt, chunkRanges, AREAS_PER_CHUNK } = await import(MODULE);

const SKELETON = {
  name: "测试馆", theme: "测试主题", positioning: "测试定位",
  curationOutline: "【策展总纲】这是第 1 趟消化出来的总纲，后续每批都要看得见。",
  areas: [
    { id: "a1", title: "序厅" }, { id: "a2", title: "第二部分" },
    { id: "a3", title: "第三部分" }, { id: "a4", title: "尾厅" },
  ],
};

const FULL = "共同前缀。【客户现有大纲原文】:\n" + "原".repeat(50_000);
const SLIM = "共同前缀。【客户现有大纲原文】:\n（原文已在前一步消化为下方「策展总纲」，此处不再重复。）";

/** 跑一次分批，返回每次实际发出的提示词。 */
async function runCapturing(full: string, slim?: string) {
  const prompts: string[] = [];
  const callJson = async (prompt: string) => {
    prompts.push(prompt);
    return prompts.length === 1
      ? SKELETON
      : { areas: [{ id: "x", title: "t", content: "c" }] };
  };
  await generateCurationInChunks(full, {}, { callJson, log: () => {} }, slim);
  return prompts;
}

test("第 1 趟仍用完整提示词——总纲正是从原文消化出来的", async () => {
  const prompts = await runCapturing(FULL, SLIM);
  assert.ok(prompts[0].includes("原".repeat(100)),
    "第 1 趟必须看得见大纲原文，否则总纲无从谈起");
});

test("后续每一批都不再带原文", async () => {
  const prompts = await runCapturing(FULL, SLIM);
  assert.ok(prompts.length > 1, "应该有后续批次");
  for (const p of prompts.slice(1)) {
    assert.ok(!p.includes("原".repeat(100)), "后续批次仍然带着原文，没省下来");
  }
});

test("省略原文不等于丢掉全局——总纲与完整清单必须仍在每一批里", async () => {
  const prompts = await runCapturing(FULL, SLIM);
  for (const p of prompts.slice(1)) {
    assert.ok(p.includes("这是第 1 趟消化出来的总纲"), "策展总纲丢了，叙事主线就断了");
    assert.ok(p.includes("序厅") && p.includes("尾厅"), "完整部分清单丢了，批次之间就接不上");
    assert.ok(p.includes("测试主题"), "核心主题丢了");
  }
});

test("不传精简提示词时行为与改动前完全一致（可回退对照）", async () => {
  const prompts = await runCapturing(FULL);
  for (const p of prompts) {
    assert.ok(p.includes("原".repeat(100)), "未启用时应保持原样，每批都带原文");
  }
});

test("节省量随批次数放大——这正是优化的意义", async () => {
  const prompts = await runCapturing(FULL, SLIM);
  const chunkPrompts = prompts.slice(1);
  const withRepeat = await runCapturing(FULL);
  const before = withRepeat.slice(1).reduce((n, p) => n + p.length, 0);
  const after = chunkPrompts.reduce((n, p) => n + p.length, 0);
  assert.ok(after < before * 0.2,
    `后续批次总字数应大幅下降：${before.toLocaleString()} → ${after.toLocaleString()}`);
});

test("批次划分本身没被改动", () => {
  assert.deepEqual(chunkRanges(4, 2), [[0, 1], [2, 3]]);
  assert.deepEqual(chunkRanges(5, 2), [[0, 1], [2, 3], [4, 4]]);
  assert.equal(AREAS_PER_CHUNK, 2);
});

test("buildChunkPrompt 只点名本批要写的部分", () => {
  const p = buildChunkPrompt(SLIM, SKELETON, SKELETON.areas, 0, 1, {});
  assert.ok(p.includes('第 1 个部分「序厅」'), "应点名本批范围");
  assert.ok(p.includes("尾厅"), "清单里其余部分仍要可见（用于承接铺垫）");
  assert.match(p, /其余部分一概不要输出/);
});

// 覆盖 28c3e6a / eb2e9a0：版本表上限、版本号编号、只读缓存的新鲜度与引用隔离。
//
// db.ts 的 DATA_DIR 在模块加载时由 process.cwd() 决定，所以必须先切到临时目录
// 再动态 import——否则测试会写到仓库里真实的 data/db.json。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODULE = pathToFileURL(path.join(HERE, "..", "src", "lib", "db.ts")).href;

const TMP = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "museum-db-"));
fs.mkdirSync(path.join(TMP, "data"));
process.chdir(TMP);                       // 必须早于 import
const DB_FILE = path.join(TMP, "data", "db.json");
const { db } = await import(MODULE);

/** 版本上限生效时刻之前的时间戳——这部分历史永不应被自动淘汰。 */
const LEGACY_AT = "2026-06-01T00:00:00.000Z";
const VERSION_LIMIT = 30;

type Json = Record<string, unknown>;

function seed(extra: Json = {}) {
  fs.writeFileSync(DB_FILE, JSON.stringify({
    projects: [], files: [], tasks: [], outputs: [], model_configs: [],
    option_menus: [], review_feedbacks: [], export_artifacts: [],
    output_versions: [], api_keys: {}, users: [], ...extra,
  }, null, 2), "utf-8");
}

const anOutput = (content: unknown) => ({
  id: "out_p1_s", projectId: "p1", stage: "s", type: "config",
  content, isLocked: false, updatedAt: new Date().toISOString(),
});

test("版本上限只淘汰新增版本，生效前的历史一个不删", () => {
  const legacy = Array.from({ length: 35 }, (_, i) => ({
    id: `v_p1_s_${i + 1}`, projectId: "p1", stage: "s", version: i + 1,
    content: { n: i + 1 }, modifiedBy: "test", comment: "legacy",
    createdAt: LEGACY_AT,
  }));
  seed({ outputs: [anOutput({ n: 0 })], output_versions: legacy });

  for (let i = 1; i <= 40; i++) db.saveOutput(anOutput({ n: i }));

  const all = db.getOutputVersions("p1", "s");
  const old = all.filter((v: { createdAt: string }) => v.createdAt <= LEGACY_AT);
  const fresh = all.filter((v: { createdAt: string }) => v.createdAt > LEGACY_AT);

  assert.equal(old.length, 35, "生效前的历史版本不应被删除");
  assert.equal(fresh.length, VERSION_LIMIT, "新增版本应封顶");
});

test("淘汰后版本号与 id 仍然唯一（不能按 length 编号）", () => {
  const legacy = Array.from({ length: 35 }, (_, i) => ({
    id: `v_p1_s_${i + 1}`, projectId: "p1", stage: "s", version: i + 1,
    content: { n: i + 1 }, modifiedBy: "test", comment: "legacy",
    createdAt: LEGACY_AT,
  }));
  seed({ outputs: [anOutput({ n: 0 })], output_versions: legacy });

  for (let i = 1; i <= 40; i++) db.saveOutput(anOutput({ n: i }));

  const all = db.getOutputVersions("p1", "s");
  const ids = all.map((v: { id: string }) => v.id);
  const nums = all.map((v: { version: number }) => v.version);
  assert.equal(new Set(ids).size, ids.length, "id 不应重复");
  assert.equal(new Set(nums).size, nums.length, "version 不应重复");
});

test("写入后立即读到新值（缓存必须失效）", () => {
  seed({ projects: [{ id: "p1", name: "初始", areas: [], createdBy: "u1" }] });
  for (let i = 1; i <= 12; i++) {
    const p = db.getProject("p1");
    db.saveProject({ ...p, name: `改名-${i}` });
    assert.equal(db.getProject("p1").name, `改名-${i}`, `第 ${i} 次写后读应立即可见`);
  }
});

test("同一毫秒内的等长写入也不会读到过期缓存（写入即失效）", () => {
  // mtime + size 只能兜住「本进程之外的改动」。本进程连续两次写入若落在同一毫秒、
  // 且文件体积恰好相同，仅靠这两个字段无法区分新旧——所以写入方必须主动失效缓存。
  //
  // 把 mtime 钉死在一个固定的整毫秒值来确定性地复现那个窗口：整毫秒能被 utimes
  // 精确往返，而直接沿用真实 mtime 不行（APFS 的 mtimeMs 带亚毫秒小数，utimes
  // 会截断，缓存反而会「恰好」失效，让这条用例变成空跑）。
  const PINNED = new Date(1700000000000);

  seed({ projects: [{ id: "p1", name: "AAAA", areas: [], createdBy: "u1" }] });
  fs.utimesSync(DB_FILE, PINNED, PINNED);
  assert.equal(db.getProject("p1").name, "AAAA");        // 以 PINNED 填充缓存
  const before = fs.statSync(DB_FILE);

  db.saveProject({ id: "p1", name: "BBBB", areas: [], createdBy: "u1" });  // 等长 → size 不变
  fs.utimesSync(DB_FILE, PINNED, PINNED);                // mtime 也回到 PINNED
  const after = fs.statSync(DB_FILE);

  assert.equal(after.size, before.size, "前置条件：两次写入体积必须相同");
  assert.equal(after.mtimeMs, before.mtimeMs, "前置条件：mtime 必须完全一致");

  assert.equal(
    db.getProject("p1").name, "BBBB",
    "mtime 与 size 都未变化，只有写入时主动失效缓存才能读到新值"
  );
});

test("进程外直接改写 db.json 也能被读到（mtime 兜底）", () => {
  seed({ projects: [{ id: "p1", name: "缓存里的名字", areas: [], createdBy: "u1" }] });
  assert.equal(db.getProject("p1").name, "缓存里的名字");

  const raw = JSON.parse(fs.readFileSync(DB_FILE, "utf-8"));
  raw.projects[0].name = "被外部改成这样";
  fs.writeFileSync(DB_FILE, JSON.stringify(raw, null, 2), "utf-8");

  assert.equal(db.getProject("p1").name, "被外部改成这样", "不应读到过期缓存");
});

test("getter 返回深拷贝，调用方就地修改不污染缓存", () => {
  seed({
    projects: [{ id: "p1", name: "原始名称", status: "parsing", areas: [], createdBy: "u1" }],
    outputs: [anOutput({ deep: { v: 1 } })],
  });

  const a = db.getProject("p1");
  a.name = "被调用方改了";
  a.status = "已污染";
  const b = db.getProject("p1");
  assert.equal(b.name, "原始名称");
  assert.equal(b.status, "parsing");

  const o1 = db.getOutput("p1", "s");
  (o1.content as { deep: { v: number } }).deep.v = 999;
  const o2 = db.getOutput("p1", "s");
  assert.equal((o2.content as { deep: { v: number } }).deep.v, 1, "嵌套层级也必须是拷贝");
});

test("重复的只读访问不再反复解析整个文件", () => {
  // 这条用行为而不是计时来守住性能修复：模式检查若退回「每次读写都跑」，
  // 或只读缓存失效，都会表现为重新读取 db.json。计时断言不稳定，读取次数稳定。
  seed({ projects: [{ id: "p1", name: "x", areas: [], createdBy: "u1" }] });
  db.getProject("p1");   // 预热：seed 改了文件，这一次读取是应该发生的

  const target = fs.realpathSync(DB_FILE);
  const original = fs.readFileSync;
  const patchable = fs as unknown as { readFileSync: typeof fs.readFileSync };
  let reads = 0;
  patchable.readFileSync = ((...args: Parameters<typeof fs.readFileSync>) => {
    if (String(args[0]) === target || String(args[0]) === DB_FILE) reads++;
    return original(...args);
  }) as typeof fs.readFileSync;

  try {
    for (let i = 0; i < 10; i++) db.getProject("p1");
  } finally {
    patchable.readFileSync = original;
  }

  assert.equal(reads, 0, `10 次只读访问不应重新读取 db.json，实际读了 ${reads} 次`);
});

test("写入是原子的：完成后不留临时文件", () => {
  seed({ projects: [{ id: "p1", name: "x", areas: [], createdBy: "u1" }] });
  db.saveProject({ id: "p1", name: "y", areas: [], createdBy: "u1" });
  const leftovers = fs.readdirSync(path.join(TMP, "data")).filter((f) => f.endsWith(".tmp"));
  assert.deepEqual(leftovers, [], "不应残留 .tmp");
});

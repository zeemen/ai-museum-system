// 覆盖 28c3e6a 最要紧的一条：db.json 损坏时绝不能被空库覆盖。
//
// 旧实现在解析失败时直接 writeFileSync(INITIAL_DB)，而写入本身又不是原子的——
// 一次被中断的写入留下半截 JSON，下次启动就把全部项目数据清零。
//
// 单独一个测试文件是必需的：node --test 每个文件一个进程，而模式检查有每进程
// 一次的标记，必须在「尚未初始化」的干净进程里才能走到这条分支。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODULE = pathToFileURL(path.join(HERE, "..", "src", "lib", "db.ts")).href;

const TMP = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "museum-corrupt-"));
fs.mkdirSync(path.join(TMP, "data"));
process.chdir(TMP);
const DB_FILE = path.join(TMP, "data", "db.json");

// 模拟一次被中断的写入：合法 JSON 的前半截
const TRUNCATED = '{"projects":[{"id":"p1","name":"半截的项';
fs.writeFileSync(DB_FILE, TRUNCATED, "utf-8");

const { db } = await import(MODULE);

test("db.json 损坏时抛错，而不是返回空库", () => {
  assert.throws(() => db.getProjects(), /解析失败|JSON/);
});

test("db.json 损坏时文件原封不动，绝不被空库覆盖", () => {
  try { db.getProjects(); } catch { /* 上一条已断言过 */ }
  const after = fs.readFileSync(DB_FILE, "utf-8");
  assert.equal(after, TRUNCATED, "损坏的文件必须原样保留，交给人工处理");
});

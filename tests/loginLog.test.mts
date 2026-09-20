// 登录日志的存储行为：上限裁剪、最新在前、按用户回溯、旧库平滑升级。
//
// 上限不是洁癖：这个项目的库是单个 22MB 的 JSON 文件，每次写都要整体重写。
// output_versions 无界增长曾把项目详情拖到 990ms，登录日志不能再犯一次。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODULE = pathToFileURL(path.join(HERE, "..", "src", "lib", "db.ts")).href;

const TMP = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "museum-login-"));
fs.mkdirSync(path.join(TMP, "data"));
process.chdir(TMP);                       // 必须早于 import
const DB_FILE = path.join(TMP, "data", "db.json");
const { db } = await import(MODULE);

const LOGIN_LOG_LIMIT = 500;

type Json = Record<string, unknown>;

function seed(extra: Json = {}) {
  fs.writeFileSync(DB_FILE, JSON.stringify({
    projects: [], files: [], tasks: [], outputs: [], model_configs: [],
    option_menus: [], review_feedbacks: [], export_artifacts: [],
    output_versions: [], api_keys: {}, users: [], login_logs: [], ...extra,
  }, null, 2), "utf-8");
}

const aLogin = (i: number, userId = "u1", ip = "203.0.113.7") => ({
  id: `login_${i}`, userId, username: userId, ip,
  at: new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString(),
});

const readLogs = () => JSON.parse(fs.readFileSync(DB_FILE, "utf-8")).login_logs;

test("登录记录写进库里，字段原样保留", () => {
  seed();
  db.recordLogin({
    id: "login_x", userId: "u1", username: "admin", ip: "203.0.113.7",
    forwardedFor: "203.0.113.7, 10.0.0.1", userAgent: "Mozilla/5.0",
    at: "2026-01-01T00:00:00.000Z",
  });
  const logs = readLogs();
  assert.equal(logs.length, 1);
  assert.equal(logs[0].ip, "203.0.113.7");
  assert.equal(logs[0].forwardedFor, "203.0.113.7, 10.0.0.1", "转发链必须落库，否则无法辨别伪造");
  assert.equal(logs[0].userAgent, "Mozilla/5.0");
});

test("超过上限时淘汰最旧的，总数稳定在上限", () => {
  seed({ login_logs: Array.from({ length: LOGIN_LOG_LIMIT }, (_, i) => aLogin(i)) });
  db.recordLogin(aLogin(9999));

  const logs = readLogs();
  assert.equal(logs.length, LOGIN_LOG_LIMIT, "写入后总数不得超过上限");
  assert.equal(logs.at(-1).id, "login_9999", "新记录必须还在");
  assert.equal(logs.find((l: Json) => l.id === "login_0"), undefined, "最旧的一条应被淘汰");
  assert.equal(logs[0].id, "login_1", "淘汰的是最旧的，不是随机一条");
});

test("一次写入多余很多条时也裁到上限（不是只删一条）", () => {
  seed({ login_logs: Array.from({ length: LOGIN_LOG_LIMIT + 50 }, (_, i) => aLogin(i)) });
  db.recordLogin(aLogin(9999));
  assert.equal(readLogs().length, LOGIN_LOG_LIMIT);
});

test("读取时最新在前", () => {
  seed({ login_logs: [aLogin(1), aLogin(2), aLogin(3)] });
  const logs = db.getLoginLogs();
  assert.deepEqual(logs.map((l: Json) => l.id), ["login_3", "login_2", "login_1"]);
});

test("getLoginLogs 尊重 limit", () => {
  seed({ login_logs: Array.from({ length: 10 }, (_, i) => aLogin(i)) });
  assert.equal(db.getLoginLogs(3).length, 3);
  assert.equal(db.getLoginLogs(3)[0].id, "login_9", "截断的是旧的，留下的是最新的");
});

test("getLastLogin 取该用户最近一次，不串到别人头上", () => {
  seed({ login_logs: [
    aLogin(1, "u1", "1.1.1.1"),
    aLogin(2, "u2", "2.2.2.2"),
    aLogin(3, "u1", "3.3.3.3"),
    aLogin(4, "u2", "4.4.4.4"),
  ]});
  assert.equal(db.getLastLogin("u1").ip, "3.3.3.3");
  assert.equal(db.getLastLogin("u2").ip, "4.4.4.4");
  assert.equal(db.getLastLogin("u3"), undefined, "没登录过的用户返回 undefined，而不是别人的记录");
});

test("返回的是副本，改它不会污染缓存", () => {
  seed({ login_logs: [aLogin(1)] });
  db.getLoginLogs()[0].ip = "666.666.666.666";
  db.getLastLogin("u1").ip = "777.777.777.777";
  assert.equal(db.getLoginLogs()[0].ip, "203.0.113.7", "缓存被调用方改写了");
  assert.equal(db.getLastLogin("u1").ip, "203.0.113.7");
});

test("老库没有 login_logs 键也不炸（线上 db.json 就是这样）", () => {
  const legacy: Json = {
    projects: [], files: [], tasks: [], outputs: [], model_configs: [],
    option_menus: [], review_feedbacks: [], export_artifacts: [],
    output_versions: [], api_keys: {}, users: [],
  };
  fs.writeFileSync(DB_FILE, JSON.stringify(legacy, null, 2), "utf-8");

  assert.deepEqual(db.getLoginLogs(), []);
  assert.equal(db.getLastLogin("u1"), undefined);
  db.recordLogin(aLogin(1));
  assert.equal(readLogs().length, 1, "缺键的老库应被补上并正常写入");
});

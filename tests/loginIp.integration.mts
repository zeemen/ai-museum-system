// 登录 IP 审计的端到端行为：真实 HTTP 请求 → 请求头 → db.json 落库。
//
// 为什么必须走真服务：resolveClientIp 的入参是 Next 组装出来的 Headers，
// 单元测试里手搓的 Headers 证明不了「框架真的把 X-Forwarded-For 透传进了路由」。
// 这条链路只有打真请求才算验过。
//
// 数据安全：同 authz.integration.mts——服务进程 cwd 指向临时沙箱，
// 真实 data/db.json 全程不参与。
//
// 需要先 npm run build。运行：npm run test:integration
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import net from "node:net";
import path from "node:path";
import { spawn, type ChildProcess } from "node:child_process";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SECRET = "integration-test-secret-key-at-least-32-chars-long";
const USER_ID = "u_login";
const USERNAME = "loginuser";
const PASSWORD = "pw-for-test-only";

let server: ChildProcess | undefined;
let sandbox = "";
let base = "";

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const port = (srv.address() as net.AddressInfo).port;
      srv.close(() => resolve(port));
    });
  });
}

const dbFile = () => path.join(sandbox, "data", "db.json");
const readLogs = () => JSON.parse(fs.readFileSync(dbFile(), "utf-8")).login_logs ?? [];

function seedDb(dir: string, passwordHash: string) {
  fs.writeFileSync(path.join(dir, "data", "db.json"), JSON.stringify({
    projects: [], files: [], tasks: [], outputs: [], model_configs: [],
    option_menus: [], review_feedbacks: [], export_artifacts: [],
    output_versions: [], api_keys: {},
    users: [{
      id: USER_ID, username: USERNAME, passwordHash,
      role: "user", displayName: "登录测试用户", createdAt: new Date().toISOString(),
    }],
    login_logs: [],
  }, null, 2), "utf-8");
}

async function waitReady(url: string, tries = 60) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(1000) });
      if (res.status > 0) return;
    } catch { /* 还没起来 */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`服务在 ${tries * 0.5}s 内没有就绪，日志见 ${sandbox}/server.log`);
}

async function login(headers: Record<string, string>, password = PASSWORD) {
  const res = await fetch(base + "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ username: USERNAME, password }),
    signal: AbortSignal.timeout(20000),
  });
  return { status: res.status, cookie: res.headers.get("set-cookie") ?? "" };
}

before(async () => {
  if (!fs.existsSync(path.join(ROOT, ".next"))) {
    throw new Error("缺少 .next，请先运行 npm run build");
  }
  sandbox = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "museum-loginip-"));
  fs.mkdirSync(path.join(sandbox, "data"));
  fs.symlinkSync(path.join(ROOT, "node_modules"), path.join(sandbox, "node_modules"));
  fs.symlinkSync(path.join(ROOT, ".next"), path.join(sandbox, ".next"));
  for (const f of ["package.json", "next.config.ts"]) {
    if (fs.existsSync(path.join(ROOT, f))) fs.copyFileSync(path.join(ROOT, f), path.join(sandbox, f));
  }
  seedDb(sandbox, await bcrypt.hash(PASSWORD, 10));

  const port = await freePort();
  base = `http://127.0.0.1:${port}`;
  const log = fs.openSync(path.join(sandbox, "server.log"), "a");
  server = spawn(
    process.execPath,
    [path.join(ROOT, "node_modules", "next", "dist", "bin", "next"), "start", "--port", String(port), "--hostname", "127.0.0.1"],
    {
      cwd: sandbox,   // ← 服务进程的 cwd 指向沙箱，不是仓库根目录
      stdio: ["ignore", log, log],
      env: { ...process.env, NODE_ENV: "production", SESSION_SECRET: SECRET, PORT: String(port) },
    },
  );
  await waitReady(base + "/login");
});

after(() => {
  server?.kill("SIGTERM");
  if (sandbox) fs.rmSync(sandbox, { recursive: true, force: true });
});

test("登录成功后写入一条带 IP 的审计记录", async () => {
  const before = readLogs().length;
  const res = await login({ "X-Forwarded-For": "203.0.113.42" });
  assert.equal(res.status, 200, "登录本身应成功");

  const logs = readLogs();
  assert.equal(logs.length, before + 1, "应恰好新增一条");
  const last = logs.at(-1);
  assert.equal(last.ip, "203.0.113.42", "X-Forwarded-For 必须真的透传到路由并落库");
  assert.equal(last.userId, USER_ID);
  assert.equal(last.username, USERNAME);
  assert.ok(!Number.isNaN(Date.parse(last.at)), "at 应是合法时间戳");
});

test("多跳转发链：取最左段为 IP，同时原样留档整条链", async () => {
  await login({ "X-Forwarded-For": "198.51.100.9, 10.0.0.1, 10.0.0.2" });
  const last = readLogs().at(-1);
  assert.equal(last.ip, "198.51.100.9");
  assert.equal(last.forwardedFor, "198.51.100.9, 10.0.0.1, 10.0.0.2",
    "只存 ip 分不清真伪，必须留链路");
});

test("登录失败不写日志（否则匿名请求就能反复触发整库重写）", async () => {
  const before = readLogs().length;
  const res = await login({ "X-Forwarded-For": "203.0.113.99" }, "wrong-password");
  assert.equal(res.status, 401);
  assert.equal(readLogs().length, before, "失败登录不得落库");
});

test("拿不到任何转发头时记 unknown，而不是空串或漏写整条记录", async () => {
  const before = readLogs().length;
  await login({});
  const logs = readLogs();
  assert.equal(logs.length, before + 1, "拿不到 IP 也要记下这次登录");
  // 本地直连时 Next 自身可能带上回环地址，只要不是空串/缺字段即可
  assert.ok(typeof logs.at(-1).ip === "string" && logs.at(-1).ip.length > 0);
});

test("伪造的转发头不会被写成合法 IP", async () => {
  await login({ "X-Forwarded-For": "<script>alert(1)</script>" });
  const last = readLogs().at(-1);
  assert.equal(last.ip, "unknown", "垃圾值必须落成 unknown，不能原样进审计日志");
});

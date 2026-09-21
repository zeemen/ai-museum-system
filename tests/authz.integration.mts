// 覆盖 d048cbd / a5bd81c 的 HTTP 行为：登录守卫与项目按创建者隔离。
//
// 为什么不是单元测试：authz.ts 经 session.ts 依赖 next/headers，纯 node 进程里
// import 不起来。这里改为起真正的构建产物、打真实请求来验证。
//
// 数据安全：next start 必须在能看到 .next 的目录下运行，而 db.ts 的 DATA_DIR 取
// 自 process.cwd()——直接在仓库根目录跑就会读写真实的 data/db.json。所以这里在
// 临时目录里搭一个沙箱（软链 node_modules 与 .next，放一份合成的 db.json），
// 让服务进程的 cwd 指向沙箱，真实数据全程不参与。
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
import { sealData } from "iron-session";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SECRET = "integration-test-secret-key-at-least-32-chars-long";

const ADMIN_ID = "u_admin";
const USER_ID = "u_plain";
const PROJ_ADMIN = "p_admin";     // 管理员创建
const PROJ_USER = "p_user";       // 普通用户创建
const FILE_OF_ADMIN = "f_admin";  // 挂在管理员项目下

let server: ChildProcess | undefined;
let sandbox = "";
let base = "";
let adminCookie = "";
let userCookie = "";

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

function seedDb(dir: string) {
  const now = new Date().toISOString();
  const project = (id: string, name: string, createdBy: string) => ({
    id, name, type: "", theme: "", scale: "", style: "", areaCount: 0, areas: [],
    restrictions: "", status: "parsing", createdAt: now, createdBy,
  });
  fs.writeFileSync(path.join(dir, "data", "db.json"), JSON.stringify({
    projects: [
      project(PROJ_ADMIN, "管理员的项目", ADMIN_ID),
      project(PROJ_USER, "普通用户的项目", USER_ID),
    ],
    files: [{
      id: FILE_OF_ADMIN, projectId: PROJ_ADMIN, name: "机密图纸.pdf", path: "",
      type: "file", size: 1, status: "success", createdAt: now,
    }],
    tasks: [],
    // 导出用例需要策划大纲——exporter 没有大纲会直接拒绝（这是既有的前置校验）
    outputs: [{
      id: `out_${PROJ_ADMIN}_curation`, projectId: PROJ_ADMIN, stage: "curation",
      type: "outline", isLocked: false, updatedAt: now,
      content: {
        name: "管理员的项目", theme: "测试主题", positioning: "测试定位",
        curationOutline: "策展大纲", styleDesc: "现代简约",
        areas: [{
          id: "a1", title: "第一部分", style: "现代", content: "部分内容",
          units: [{
            id: "u1", title: "单元一", style: "现代", content: "单元内容",
            subPartitions: [{ id: "s1", title: "组一", style: "现代", content: "组内容" }],
          }],
        }],
      },
    }],
    model_configs: [], option_menus: [],
    review_feedbacks: [], export_artifacts: [], output_versions: [], api_keys: {},
    users: [
      { id: ADMIN_ID, username: "admin", passwordHash: "x", role: "admin", displayName: "管理员", createdAt: now },
      { id: USER_ID, username: "user", passwordHash: "x", role: "user", displayName: "普通用户", createdAt: now },
    ],
  }, null, 2), "utf-8");
}

const cookieFor = (userId: string, username: string, role: string) =>
  sealData({ userId, username, role, displayName: username },
    { password: SECRET, ttl: 60 * 60 * 24 });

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

/** 带 cookie 的请求；只关心状态码与文本。 */
async function call(method: string, pathname: string, cookie?: string, body?: unknown) {
  const res = await fetch(base + pathname, {
    method,
    headers: {
      ...(cookie ? { Cookie: `museum_session=${cookie}` } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  return { status: res.status, text: await res.text() };
}

before(async () => {
  if (!fs.existsSync(path.join(ROOT, ".next"))) {
    throw new Error("缺少 .next，请先运行 npm run build");
  }
  sandbox = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "museum-authz-"));
  fs.mkdirSync(path.join(sandbox, "data"));
  fs.symlinkSync(path.join(ROOT, "node_modules"), path.join(sandbox, "node_modules"));
  fs.symlinkSync(path.join(ROOT, ".next"), path.join(sandbox, ".next"));
  for (const f of ["package.json", "next.config.ts"]) {
    if (fs.existsSync(path.join(ROOT, f))) fs.copyFileSync(path.join(ROOT, f), path.join(sandbox, f));
  }
  seedDb(sandbox);

  const port = await freePort();
  base = `http://127.0.0.1:${port}`;
  const log = fs.openSync(path.join(sandbox, "server.log"), "a");
  server = spawn(
    process.execPath,
    [path.join(ROOT, "node_modules", "next", "dist", "bin", "next"), "start", "--port", String(port), "--hostname", "127.0.0.1"],
    {
      cwd: sandbox,   // ← 关键：服务进程的 cwd 指向沙箱，不是仓库根目录
      stdio: ["ignore", log, log],
      env: { ...process.env, NODE_ENV: "production", SESSION_SECRET: SECRET, PORT: String(port) },
    },
  );
  await waitReady(base + "/login");

  adminCookie = await cookieFor(ADMIN_ID, "admin", "admin");
  userCookie = await cookieFor(USER_ID, "user", "user");
});

after(() => {
  server?.kill("SIGTERM");
  if (sandbox) fs.rmSync(sandbox, { recursive: true, force: true });
});

test("未登录：列表与详情都拒绝", async () => {
  assert.equal((await call("GET", "/api/projects")).status, 401);
  assert.equal((await call("GET", `/api/projects/${PROJ_ADMIN}`)).status, 401);
});

test("非所有者读他人项目：一律 404（不能泄露项目是否存在）", async () => {
  const r = await call("GET", `/api/projects/${PROJ_ADMIN}`, userCookie);
  assert.equal(r.status, 404);
});

test("非所有者的各类写入与导出全部被拒", async () => {
  const cases: Array<[string, string, unknown?]> = [
    ["PATCH", `/api/projects/${PROJ_ADMIN}`, { name: "被改名" }],
    ["DELETE", `/api/projects/${PROJ_ADMIN}`],
    ["POST", `/api/projects/${PROJ_ADMIN}/files`, { name: "塞进去的文件" }],
    ["GET", `/api/projects/${PROJ_ADMIN}/export?format=excel`],
    ["POST", `/api/projects/${PROJ_ADMIN}/run-agent`, { stage: "curation" }],
    ["PATCH", `/api/projects/${PROJ_ADMIN}/outputs`, { stage: "curation", content: {} }],
  ];
  for (const [method, url, body] of cases) {
    const r = await call(method, url, userCookie, body);
    assert.equal(r.status, 404, `${method} ${url} 应为 404，实际 ${r.status}`);
  }
});

test("非所有者调用 SSE 接口：以 SSE 形态回拒绝", async () => {
  const r = await call("POST", `/api/projects/${PROJ_ADMIN}/fill-gap`, userCookie,
    { level: "area", context: {} });
  assert.match(r.text, /项目不存在/);
});

test("越权尝试之后，目标项目依然完好", async () => {
  const r = await call("GET", `/api/projects/${PROJ_ADMIN}`, adminCookie);
  assert.equal(r.status, 200);
  assert.match(r.text, /管理员的项目/, "名称不应被越权的 PATCH 改掉");
});

test("列表按归属过滤：普通用户只看见自己的", async () => {
  const r = await call("GET", "/api/projects", userCookie);
  const list = JSON.parse(r.text) as Array<{ id: string }>;
  assert.deepEqual(list.map((p) => p.id), [PROJ_USER]);
});

test("管理员可见全部项目，并能打开他人项目", async () => {
  const list = JSON.parse((await call("GET", "/api/projects", adminCookie)).text) as unknown[];
  assert.equal(list.length, 2);
  assert.equal((await call("GET", `/api/projects/${PROJ_USER}`, adminCookie)).status, 200);
});

test("所有者可以正常读写自己的项目", async () => {
  assert.equal((await call("GET", `/api/projects/${PROJ_USER}`, userCookie)).status, 200);
  const r = await call("PATCH", `/api/projects/${PROJ_USER}`, userCookie, { name: "改成新名字" });
  assert.equal(r.status, 200);
  assert.match((await call("GET", `/api/projects/${PROJ_USER}`, userCookie)).text, /改成新名字/);
});

test("新建项目会记下创建者，且只对本人与管理员可见", async () => {
  const created = await call("POST", "/api/projects", userCookie, { name: "新建的项目" });
  assert.equal(created.status, 200);
  const proj = JSON.parse(created.text) as { id: string; createdBy: string };
  assert.equal(proj.createdBy, USER_ID);

  const mine = JSON.parse((await call("GET", "/api/projects", userCookie)).text) as Array<{ id: string }>;
  assert.ok(mine.some((p) => p.id === proj.id), "创建者应能看到");

  const asAdmin = JSON.parse((await call("GET", "/api/projects", adminCookie)).text) as Array<{ id: string }>;
  assert.ok(asAdmin.some((p) => p.id === proj.id), "管理员应能看到");
});

test("Excel 导出仍能生成可被解析的工作簿（守住 SheetJS 升级）", async () => {
  // xlsx 从 0.18.5 升到 0.20.3 是为了修两个 CVE，但导出路径用的就是这个库。
  // 这里不只看状态码，还要把导出的字节重新读回来，确认真的是有效工作簿。
  const res = await fetch(base + `/api/projects/${PROJ_ADMIN}/export?format=excel`, {
    headers: { Cookie: `museum_session=${adminCookie}` },
    signal: AbortSignal.timeout(30000),
  });
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type") ?? "", /spreadsheetml\.sheet/);

  const bytes = Buffer.from(await res.arrayBuffer());
  assert.ok(bytes.length > 0, "导出不应为空");
  assert.equal(bytes.subarray(0, 4).toString("binary"), "PK\x03\x04", "xlsx 必须是 ZIP");

  const XLSX = await import("xlsx");
  const wb = XLSX.read(bytes, { type: "buffer" });
  assert.ok(wb.SheetNames.length > 0, "工作簿至少要有一个表");
});

test("Word 导出仍能生成文件", async () => {
  const res = await fetch(base + `/api/projects/${PROJ_ADMIN}/export`, {
    headers: { Cookie: `museum_session=${adminCookie}` },
    signal: AbortSignal.timeout(30000),
  });
  assert.equal(res.status, 200);
  const bytes = Buffer.from(await res.arrayBuffer());
  assert.equal(bytes.subarray(0, 4).toString("binary"), "PK\x03\x04", "docx 也是 ZIP");
});

test("不能借自己的项目路径删掉别人项目下的文件", async () => {
  // 覆盖 a5bd81c 顺带修的那条：DELETE 此前不校验文件是否属于该项目。
  const r = await call("DELETE", `/api/projects/${PROJ_USER}/files?fileId=${FILE_OF_ADMIN}`, userCookie);
  assert.equal(r.status, 404, "跨项目删除应被拒绝");

  const still = await call("GET", `/api/projects/${PROJ_ADMIN}`, adminCookie);
  assert.match(still.text, /机密图纸/, "他人项目的文件必须还在");
});

// ── 上传配额：必须在服务端拦 ─────────────────────────────────────────
//
// 客户端那句 if (file.size > MAX_UPLOAD_BYTES) 只是 UI 提示，直接打接口就能绕过。
// 而正文会被注入提示词并按生成批次重复发送，放进来的每个字都会乘上批次数计费——
// 所以这道闸只有在服务端才算数。
test("超出单文件上限的请求被服务端拒绝（绕过界面也没用）", async () => {
  const res = await fetch(`${base}/api/projects/${PROJ_ADMIN}/files`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: `museum_session=${adminCookie}` },
    body: JSON.stringify({ name: "巨大.docx", size: 20 * 1024, type: "file", docTypeLabel: "单元资料" }),
  });
  assert.equal(res.status, 413);
  const body = await res.json();
  assert.match(body.error, /单个文件/);
});

test("超出项目正文上限的请求被拒绝，并回报已用/上限", async () => {
  const res = await fetch(`${base}/api/projects/${PROJ_ADMIN}/files`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: `museum_session=${adminCookie}` },
    body: JSON.stringify({
      name: "超长大纲.txt", size: 300, type: "file", docTypeLabel: "单元资料",
      parsedText: "字".repeat(250_000),
    }),
  });
  assert.equal(res.status, 413);
  const body = await res.json();
  assert.match(body.error, /正文/);
  assert.ok(body.usage, "必须回报用量，界面才能显示「已用 / 上限」");
});

test("限额内的上传正常通过，并回报算上本次的用量", async () => {
  const res = await fetch(`${base}/api/projects/${PROJ_ADMIN}/files`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: `museum_session=${adminCookie}` },
    body: JSON.stringify({
      name: "正常资料.txt", size: 5, type: "file", docTypeLabel: "单元资料",
      parsedText: "内容".repeat(100),
    }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.usage.textChars >= 200, true, `用量应含本次的 200 字，实际 ${body.usage.textChars}`);
});

// ── 模型清单动态拉取 ─────────────────────────────────────────────────
//
// 这个设计的核心承诺是「永不给出空下拉」：没配密钥、接口挂了、响应变形，
// 任何一种情况都必须回落到内置清单。沙箱里本来就没有任何 API Key，
// 正好是验证降级路径的现成条件。
test("未登录不能拉模型清单（会触发带密钥的外部请求）", async () => {
  const res = await fetch(`${base}/api/models`, { signal: AbortSignal.timeout(20000) });
  assert.equal(res.status, 401);
});

test("没有 API Key 时回落到内置清单，而不是返回空下拉", async () => {
  const res = await fetch(`${base}/api/models`, {
    headers: { Cookie: `museum_session=${adminCookie}` },
    signal: AbortSignal.timeout(30000),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(Array.isArray(body.providers), "应返回 providers 数组");
  assert.equal(body.providers.length, 5, "五家供应商都要有结果");

  for (const p of body.providers) {
    assert.ok(p.models.length > 0, `${p.provider} 的清单是空的——下拉会没东西可选`);
    assert.equal(p.source, "static", `${p.provider} 无密钥时应标记为内置清单`);
  }
});

test("回落时如实标注原因，且不泄露任何密钥信息", async () => {
  const res = await fetch(`${base}/api/models`, {
    headers: { Cookie: `museum_session=${adminCookie}` },
    signal: AbortSignal.timeout(30000),
  });
  const raw = JSON.stringify(await res.json());
  assert.match(raw, /未配置 API Key/);
  assert.ok(!/sk-|Bearer|AIza/.test(raw), "响应里不得出现任何疑似密钥的片段");
});

test("可按 provider 单独拉取", async () => {
  const res = await fetch(`${base}/api/models?provider=deepseek`, {
    headers: { Cookie: `museum_session=${adminCookie}` },
    signal: AbortSignal.timeout(30000),
  });
  const body = await res.json();
  assert.equal(body.providers.length, 1);
  assert.equal(body.providers[0].provider, "deepseek");
  assert.ok(body.providers[0].models.includes("deepseek-flash"));
});

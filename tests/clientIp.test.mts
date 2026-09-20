// 登录 IP 记录的取值规则。
//
// 这里的每条断言都对应一个真实风险：
//  - x-forwarded-for 的**最左**一段是客户端可以自己写的，代理只会往后追加。
//    所以既要取它（那是唯一能拿到真实客户端地址的位置），又必须把原始链路一起留档，
//    否则日志里一个漂亮的 IP 根本分不清是真的还是伪造的。
//  - header 长度不设上限，等于让匿名请求往 22MB 的 db.json 里塞任意大的字符串。
//  - 取不到就得是 unknown，绝不能把垃圾字符串当 IP 存进审计日志。
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODULE = pathToFileURL(path.join(HERE, "..", "src", "lib", "clientIp.ts")).href;
const { resolveClientIp, MAX_IP_LENGTH, MAX_CHAIN_LENGTH } = await import(MODULE);

const h = (o: Record<string, string>) => new Headers(o);

test("x-forwarded-for 取最左一段（代理往右追加，最左才是客户端）", () => {
  const r = resolveClientIp(h({ "x-forwarded-for": "203.0.113.7, 10.0.0.1, 10.0.0.2" }));
  assert.equal(r.ip, "203.0.113.7");
});

test("原始转发链完整留档，伪造才可审计", () => {
  const raw = "1.2.3.4, 198.51.100.9";
  const r = resolveClientIp(h({ "x-forwarded-for": raw }));
  assert.equal(r.ip, "1.2.3.4");
  assert.equal(r.forwardedFor, raw, "链路必须原样保留：只看 ip 字段无法分辨 1.2.3.4 是不是客户端自己写的");
});

test("单段转发链不重复留档（没有可审计的额外信息）", () => {
  const r = resolveClientIp(h({ "x-forwarded-for": "203.0.113.7" }));
  assert.equal(r.ip, "203.0.113.7");
  assert.equal(r.forwardedFor, undefined);
});

test("没有 x-forwarded-for 时回退 x-real-ip，再回退 cf-connecting-ip", () => {
  assert.equal(resolveClientIp(h({ "x-real-ip": "198.51.100.5" })).ip, "198.51.100.5");
  assert.equal(resolveClientIp(h({ "cf-connecting-ip": "198.51.100.6" })).ip, "198.51.100.6");
  assert.equal(
    resolveClientIp(h({ "x-real-ip": "198.51.100.5", "cf-connecting-ip": "198.51.100.6" })).ip,
    "198.51.100.5",
    "x-real-ip 优先级高于 cf-connecting-ip"
  );
});

test("IPv4-mapped IPv6 归一化成 IPv4（同一个人不该在日志里呈现两种写法）", () => {
  assert.equal(resolveClientIp(h({ "x-forwarded-for": "::ffff:203.0.113.7" })).ip, "203.0.113.7");
  assert.equal(resolveClientIp(h({ "x-forwarded-for": "::FFFF:203.0.113.7" })).ip, "203.0.113.7");
});

test("去掉端口与方括号", () => {
  assert.equal(resolveClientIp(h({ "x-forwarded-for": "203.0.113.7:51234" })).ip, "203.0.113.7");
  assert.equal(resolveClientIp(h({ "x-forwarded-for": "[2001:db8::1]:443" })).ip, "2001:db8::1");
  assert.equal(resolveClientIp(h({ "x-forwarded-for": "[2001:db8::1]" })).ip, "2001:db8::1");
});

test("IPv6 原样保留（不能被当成带端口的 IPv4 砍掉尾段）", () => {
  assert.equal(resolveClientIp(h({ "x-forwarded-for": "2001:db8::1" })).ip, "2001:db8::1");
  assert.equal(resolveClientIp(h({ "x-forwarded-for": "::1" })).ip, "::1");
});

test("非法值不写进审计日志，跳到下一个来源", () => {
  const r = resolveClientIp(h({ "x-forwarded-for": "not-an-ip, <script>", "x-real-ip": "198.51.100.5" }));
  assert.equal(r.ip, "198.51.100.5", "垃圾的最左段不能被当成 IP 记下来");
});

test("全部来源都取不到时是 unknown，不是空串", () => {
  assert.equal(resolveClientIp(h({})).ip, "unknown");
  assert.equal(resolveClientIp(h({ "x-forwarded-for": "   ,  " })).ip, "unknown");
  assert.equal(resolveClientIp(h({ "x-forwarded-for": "banana" })).ip, "unknown");
});

test("超长 header 被截断：匿名请求不能往 db.json 里塞任意大的字符串", () => {
  const huge = new Array(5000).fill("203.0.113.7").join(", ");
  const r = resolveClientIp(h({ "x-forwarded-for": huge }));
  assert.equal(r.ip, "203.0.113.7");
  assert.ok(r.forwardedFor!.length <= MAX_CHAIN_LENGTH, `留档链路应 <= ${MAX_CHAIN_LENGTH}，实际 ${r.forwardedFor!.length}`);
});

test("超长单段不会被当成合法 IP 存下来", () => {
  const r = resolveClientIp(h({ "x-forwarded-for": "2".repeat(MAX_IP_LENGTH + 50) }));
  assert.equal(r.ip, "unknown");
});

test("User-Agent 一并截断留档", () => {
  const r = resolveClientIp(h({ "x-forwarded-for": "203.0.113.7", "user-agent": "M".repeat(1000) }));
  assert.ok(r.userAgent!.length <= 200, `UA 应被截断，实际 ${r.userAgent!.length}`);
  assert.equal(resolveClientIp(h({})).userAgent, undefined);
});

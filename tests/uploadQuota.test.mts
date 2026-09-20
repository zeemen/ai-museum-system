// 项目级上传配额。
//
// 目的是控制 token 成本。成本的构成：上传资料的正文被注入提示词，
// 而分批生成会把同一份提示词重发 ⌈部分数/2⌉ 次——20 个部分就是 10 次。
// 所以正文字数是真正的乘数项，字节数只是粗筛。
//
// 阈值有依据而非拍脑袋：buildCurationPrompt 对每类资料截断在 256k 字符，
// 超出部分本来就进不了提示词，传了也是白传。
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODULE = pathToFileURL(path.join(HERE, "..", "src", "lib", "uploadQuota.ts")).href;
const {
  checkUpload, usageOf,
  MAX_FILE_KB, MAX_PROJECT_KB, MAX_PROJECT_TEXT_CHARS,
} = await import(MODULE);

const f = (size: number, text = "") => ({ size, parsedText: text });

test("空项目：用量为零", () => {
  assert.deepEqual(usageOf([]), { kb: 0, textChars: 0 });
});

test("用量把字节与正文分开统计（两者关系很弱，不能互相代替）", () => {
  // 扫描版 PDF：10MB 却抽不出字；纯文本：几百 KB 却全是字。
  const u = usageOf([f(10 * 1024, ""), f(500, "字".repeat(50_000))]);   // KB
  assert.equal(u.kb, 10 * 1024 + 500);
  assert.equal(u.textChars, 50_000);
});

test("正文按字符数算，不是字节数（中文一个字 3 字节，按字节会凭空严三倍）", () => {
  assert.equal(usageOf([f(0, "中文测试")]).textChars, 4);
});

test("缺字段的历史记录不会让统计崩掉", () => {
  const u = usageOf([{}, { size: 100 }, { parsedText: "abc" }, { size: null, parsedText: null }]);
  assert.equal(u.kb, 100);
  assert.equal(u.textChars, 3);
});

test("单个文件超过单文件上限：直接拒收", () => {
  const r = checkUpload([], { size: MAX_FILE_KB + 1, textChars: 0 });
  assert.equal(r.ok, false);
  assert.match(r.reason, /单个文件/);
});

test("正好等于单文件上限：放行（别把边界卡错一位）", () => {
  assert.equal(checkUpload([], { size: MAX_FILE_KB, textChars: 0 }).ok, true);
});

test("项目正文累计超限时拒收，并说清已用多少、本次多少", () => {
  const existing = [f(0, "字".repeat(MAX_PROJECT_TEXT_CHARS - 1_000))];
  const r = checkUpload(existing, { size: 10, textChars: 5_000 });
  assert.equal(r.ok, false);
  assert.match(r.reason, /正文/);
  // 提示必须可执行：只说「超限」而不给数字，用户不知道要删多少
  // 上限数字要出现在提示里；带不带千分位都算（带逗号对用户更易读）
  assert.match(r.reason, new RegExp(MAX_PROJECT_TEXT_CHARS.toLocaleString("en-US").replace(/,/g, ",?")));
  assert.match(r.reason, /5,?000|5000/);
});

test("正文累计正好顶到上限：放行", () => {
  const existing = [f(0, "字".repeat(MAX_PROJECT_TEXT_CHARS - 100))];
  assert.equal(checkUpload(existing, { size: 0, textChars: 100 }).ok, true);
});

test("项目字节累计超限时拒收", () => {
  const existing = [f(MAX_PROJECT_KB - 100, "")];
  const r = checkUpload(existing, { size: 400, textChars: 0 });
  assert.equal(r.ok, false);
  assert.match(r.reason, /容量|字节|MB/);
});

test("两项都在限内：放行，并回报本次之后的用量", () => {
  const r = checkUpload([f(1000, "abc")], { size: 500, textChars: 7 });
  assert.equal(r.ok, true);
  assert.deepEqual(r.usage, { kb: 1500, textChars: 10 },
    "回报的应是「算上本次」的用量，界面才能直接显示");
});

test("删掉资料后用量随之回落——配额不是只增不减的计数器", () => {
  const before = usageOf([f(1000, "abcde"), f(2000, "xyz")]);
  const after = usageOf([f(2000, "xyz")]);
  assert.equal(before.textChars, 8);
  assert.equal(after.textChars, 3);
  assert.ok(after.kb < before.kb);
});

test("上限值本身要站得住：正文上限不超过提示词的注入上限", () => {
  // 注入上限是每类 256,000 字符。项目上限若高于它，多出来的部分
  // 只会被静默截断——等于让用户传了个寂寞，还占着配额。
  const PROMPT_INJECTION_CAP = 256_000;
  assert.ok(MAX_PROJECT_TEXT_CHARS <= PROMPT_INJECTION_CAP,
    `正文上限 ${MAX_PROJECT_TEXT_CHARS} 超过了注入上限 ${PROMPT_INJECTION_CAP}`);
  assert.ok(MAX_FILE_KB <= MAX_PROJECT_KB, "单文件上限不该高于项目上限");
});

test("size 字段的单位是 KB —— 按字节理解会让配额宽松 1024 倍", () => {
  // FileAsset.size 全链路存的是 KB（客户端发 Math.round(file.size/1024)，
  // 界面显示 "X KB"）。这条防止有人把常量改回字节。
  assert.equal(MAX_FILE_KB, 10 * 1024, "10MB 用 KB 表示应是 10240");
  assert.equal(MAX_PROJECT_KB, 50 * 1024, "50MB 用 KB 表示应是 51200");

  // 一个 10MB 的文件在这里的取值是 10240，应当恰好卡在单文件上限
  assert.equal(checkUpload([], { size: 10 * 1024, textChars: 0 }).ok, true);
  assert.equal(checkUpload([], { size: 10 * 1024 + 1, textChars: 0 }).ok, false);
});

test("客户端只拿到字数也能算出同样的用量（正文不必下发给浏览器）", () => {
  const server = usageOf([{ size: 10, parsedText: "字".repeat(1234) }]);
  const client = usageOf([{ size: 10, textChars: 1234 }]);
  assert.deepEqual(client, server, "两种输入必须得出同一个用量，否则界面显示与服务端判定会对不上");
});

test("同时给了正文和字数时以正文为准（服务端才是权威）", () => {
  const u = usageOf([{ size: 0, parsedText: "abc", textChars: 99999 }]);
  assert.equal(u.textChars, 3, "客户端报来的计数不能盖过服务端手里的真实正文");
});

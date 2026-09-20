// 已知泄露口令的识别。
//
// 这条链路的意义：admin123 曾出现在线上可下载的 JS 包里，必须当作已泄露。
// 而代码改不了已有账号的密码，只能在「有人用它登录成功」的那一刻当场报警。
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODULE = pathToFileURL(path.join(HERE, "..", "src", "lib", "weakPasswords.ts")).href;
const { isCompromisedPassword } = await import(MODULE);

test("本项目真实泄露过的口令必须被识别", () => {
  assert.equal(isCompromisedPassword("admin123"), true,
    "这串口令曾出现在公开 JS 包里，是本次整改的起点");
});

test("大小写与首尾空白不影响判定（暴露程度并无区别）", () => {
  for (const p of ["Admin123", "ADMIN123", "  admin123  ", "AdMiN123"]) {
    assert.equal(isCompromisedPassword(p), true, JSON.stringify(p));
  }
});

test("几个最经典的默认口令一并拦下", () => {
  for (const p of ["admin", "123456", "password", "12345678", "admin888"]) {
    assert.equal(isCompromisedPassword(p), true, p);
  }
});

test("正常口令不被误报——名单短才敢直接报警", () => {
  for (const p of ["a-strong-operator-password", "admin1234", "Admin123!", "123456789", "zeemen2026"]) {
    assert.equal(isCompromisedPassword(p), false, p);
  }
});

test("空值不报警，也不抛错", () => {
  for (const p of [undefined, null, ""]) {
    assert.equal(isCompromisedPassword(p as undefined), false, String(p));
  }
});

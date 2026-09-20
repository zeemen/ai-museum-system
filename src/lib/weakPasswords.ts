/**
 * 已知泄露／默认口令的识别。
 *
 * ## 起因
 * 本项目的种子口令 admin / admin123 曾同时出现在三个公开位置：源码、
 * 公开仓库、以及**线上可直接下载的 JS 包**（登录页把它写在了页面正文里）。
 * 那串口令必须当作已泄露处理。
 *
 * 但代码改不了已有账号的密码——ensureSeedAdmin 只在库为空时运行。所以真正
 * 需要的是：**任何人用这串口令登录成功时，系统必须当场喊出来**，而不是
 * 指望有人记得去改。
 *
 * ## 为什么在登录时判断而不是存库时
 * 密码只以 bcrypt 哈希存储，事后无从得知原文。唯一能拿到明文的时刻就是
 * 登录校验这一瞬间。所以判断必须发生在这里，且明文用完即弃、不落任何地方。
 */

/**
 * 已知不可再用的口令。
 *
 * 刻意只收本项目真实泄露过的与几个最经典的默认值——这不是通用弱口令字典，
 * 而是一份「确定已经公开」的名单。名单短才敢直接报警而不误伤。
 */
const COMPROMISED = new Set([
  "admin123",   // 本项目种子口令，曾出现在公开 JS 包中
  "admin",
  "123456",
  "password",
  "12345678",
  "admin888",
]);

/**
 * 这个口令是否已知泄露。
 *
 * 大小写不敏感：Admin123 与 admin123 的暴露程度没有区别。
 */
export function isCompromisedPassword(password: string | undefined | null): boolean {
  if (!password) return false;
  return COMPROMISED.has(password.trim().toLowerCase());
}

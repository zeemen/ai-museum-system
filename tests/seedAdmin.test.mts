// 初始管理员密码的来源规则。
//
// 起因：种子密码 "admin123" 与用户名一起硬编码在**公开仓库**里，而站点是公网可达的。
// 库为空时（全新部署、或 db.json 丢失后重建）任何人都能拿这两行直接登进管理员。
//
// 规则：密码只能来自环境变量，或当场随机生成——代码里不留任何可登录的字面量。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, "..");
const MODULE = pathToFileURL(path.join(ROOT, "src", "lib", "seedAdmin.ts")).href;
const { resolveSeedPassword, MIN_SEED_PASSWORD_LENGTH, GENERATED_PASSWORD_LENGTH } = await import(MODULE);

test("配了环境变量就用它，原样不改", () => {
  const r = resolveSeedPassword({ SEED_ADMIN_PASSWORD: "a-strong-operator-password" });
  assert.equal(r.password, "a-strong-operator-password");
  assert.equal(r.source, "env");
});

test("没配就当场随机生成，并标明来源", () => {
  const r = resolveSeedPassword({});
  assert.equal(r.source, "generated");
  assert.ok(r.password.length >= GENERATED_PASSWORD_LENGTH,
    `生成的密码太短：${r.password.length}`);
});

test("每次生成都不同——这才叫随机，否则等于换了个地方硬编码", () => {
  const seen = new Set<string>();
  for (let i = 0; i < 50; i++) seen.add(resolveSeedPassword({}).password);
  assert.equal(seen.size, 50, "出现了重复，生成逻辑不是真随机");
});

test("环境变量是空白时视同没配，不会生成一个空密码的管理员", () => {
  // 注意最后一项：长度够但全是空格。短空白会被长度校验顺带挡下，
  // 唯独「够长的空白」只有 trim 能挡——变异测试就是在这里发现漏洞的。
  for (const blank of ["", "   ", "\t\n", " ".repeat(MIN_SEED_PASSWORD_LENGTH + 2)]) {
    const r = resolveSeedPassword({ SEED_ADMIN_PASSWORD: blank });
    assert.equal(r.source, "generated", JSON.stringify(blank));
    assert.ok(r.password.trim().length > 0);
  }
});

test("环境变量首尾空白被去掉——env 很容易带上换行或空格", () => {
  const r = resolveSeedPassword({ SEED_ADMIN_PASSWORD: "  a-strong-operator-password\n" });
  assert.equal(r.source, "env");
  assert.equal(r.password, "a-strong-operator-password",
    "带着空白存进哈希，运维照着面板里的值输入就会登不进去");
});

test("环境变量太弱时忽略它并改用随机密码，而不是照单全收", () => {
  const weak = "a".repeat(MIN_SEED_PASSWORD_LENGTH - 1);
  const r = resolveSeedPassword({ SEED_ADMIN_PASSWORD: weak });
  assert.equal(r.source, "generated", "弱口令不该被用在公网可达的管理员账号上");
  assert.equal(r.rejectedWeakEnv, true, "必须能让调用方知道「你配的被忽略了」并给出提示");
  assert.notEqual(r.password, weak);
});

test("刚好达到下限的环境变量可以用（别把边界卡错一位）", () => {
  const ok = "a".repeat(MIN_SEED_PASSWORD_LENGTH);
  const r = resolveSeedPassword({ SEED_ADMIN_PASSWORD: ok });
  assert.equal(r.source, "env");
  assert.equal(r.password, ok);
});

test("生成的密码只含 URL-safe 字符，避免转录时被引号/转义坑掉", () => {
  for (let i = 0; i < 20; i++) {
    assert.match(resolveSeedPassword({}).password, /^[A-Za-z0-9_-]+$/);
  }
});

test("仓库里不得再出现可直接登录的种子密码字面量", () => {
  // 这条直接钉住本次问题本身：密码回到源码里就立刻红。
  // 登录页尤其要盯：它会被打进**公开可下载的 JS 包**，
  // 写在这里等于对所有访客公示管理员口令——比写在源码里更糟。
  for (const rel of [
    "src/app/api/auth/login/route.ts",
    "src/lib/seedAdmin.ts",
    "src/app/login/page.tsx",
  ]) {
    const src = fs.readFileSync(path.join(ROOT, rel), "utf-8");
    assert.ok(!src.includes("admin123"), `${rel} 里又出现了 admin123`);
    // 形如 const XXX_PASSWORD = "字面量" 的赋值一律不允许
    assert.doesNotMatch(src, /PASSWORD\s*=\s*["'][^"']+["']/,
      `${rel} 里有硬编码的密码字面量`);
  }
});

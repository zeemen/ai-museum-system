// 覆盖 d048cbd：生产环境缺少 / 不合格的 SESSION_SECRET 必须拒绝启动。
// 这条守卫拦的是「回落到仓库内公开默认值、任何人都能伪造管理员会话」。
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODULE = pathToFileURL(path.join(HERE, "..", "src", "lib", "sessionConfig.ts")).href;
const { resolveSessionPassword } = await import(MODULE);

/** 仓库内公开的开发默认值——生产环境必须明确拒绝它。 */
const PUBLIC_FALLBACK = "museum-ai-system-default-secret-key-32chars";

// Next.js 把 process.env.NODE_ENV 标成只读，测试里需要临时改写它。
const env = process.env as Record<string, string | undefined>;

function withEnv(nodeEnv: string, secret: string | undefined, run: () => void) {
  const prevEnv = env.NODE_ENV;
  const prevSecret = env.SESSION_SECRET;
  try {
    env.NODE_ENV = nodeEnv;
    if (secret === undefined) delete env.SESSION_SECRET;
    else env.SESSION_SECRET = secret;
    run();
  } finally {
    env.NODE_ENV = prevEnv;
    if (prevSecret === undefined) delete env.SESSION_SECRET;
    else env.SESSION_SECRET = prevSecret;
  }
}

test("生产环境未设置 SESSION_SECRET 时抛错", () => {
  withEnv("production", undefined, () => {
    assert.throws(() => resolveSessionPassword(), /SESSION_SECRET/);
  });
});

test("生产环境 SESSION_SECRET 为空白时抛错（不能当成已设置）", () => {
  withEnv("production", "   ", () => {
    assert.throws(() => resolveSessionPassword(), /SESSION_SECRET/);
  });
});

test("生产环境 SESSION_SECRET 短于 32 字符时抛错", () => {
  withEnv("production", "a".repeat(31), () => {
    assert.throws(() => resolveSessionPassword(), /过短/);
  });
});

test("生产环境沿用仓库内公开默认值时抛错", () => {
  withEnv("production", PUBLIC_FALLBACK, () => {
    assert.throws(() => resolveSessionPassword(), /公开的开发默认值/);
  });
});

test("生产环境提供合格密钥时原样返回", () => {
  const good = "x".repeat(48);
  withEnv("production", good, () => {
    assert.equal(resolveSessionPassword(), good);
  });
});

test("开发环境未设置时回落，保证 npm run dev 零配置", () => {
  withEnv("development", undefined, () => {
    const pwd = resolveSessionPassword();
    assert.equal(pwd, PUBLIC_FALLBACK);
    assert.ok(pwd.length >= 32, "iron-session 要求至少 32 字符");
  });
});

test("开发环境提供了密钥时优先用它", () => {
  withEnv("development", "dev-secret-that-is-long-enough-000000", () => {
    assert.equal(resolveSessionPassword(), "dev-secret-that-is-long-enough-000000");
  });
});

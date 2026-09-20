// Edge-safe iron-session config shared by the proxy/middleware (Edge runtime)
// and the server-side session helper. Keep this module free of `next/headers`,
// `fs`, and `db` imports so it can run in the Edge runtime.
import type { SessionOptions } from "iron-session";

// iron-session refuses passwords shorter than this.
const MIN_SECRET_LENGTH = 32;

// Dev-only fallback. It is committed to this repo, so it is public knowledge
// and MUST never reach production — anyone holding it can forge a session
// cookie, including an admin one. `resolveSessionPassword` enforces that.
const DEV_FALLBACK_PASSWORD = "museum-ai-system-default-secret-key-32chars";

const HOW_TO_GENERATE = "生成方式：openssl rand -base64 32";

export const SESSION_COOKIE_NAME = "museum_session";

const SESSION_COOKIE_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

function isProduction() {
  return process.env.NODE_ENV === "production";
}

/**
 * Resolve the session secret, refusing to run insecurely in production.
 *
 * In production, throws when SESSION_SECRET is missing, too short, or still the
 * public dev fallback. In development it falls back so `npm run dev` needs no
 * setup.
 */
export function resolveSessionPassword(): string {
  const raw = process.env.SESSION_SECRET?.trim() ?? "";

  if (!isProduction()) {
    return raw !== "" ? raw : DEV_FALLBACK_PASSWORD;
  }

  if (raw === "") {
    throw new Error(
      `生产环境必须设置 SESSION_SECRET（至少 ${MIN_SECRET_LENGTH} 个字符）。` +
        `未设置时会回落到仓库内公开的开发默认密钥，任何人都能据此伪造管理员会话。${HOW_TO_GENERATE}`
    );
  }
  if (raw.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `SESSION_SECRET 过短：当前 ${raw.length} 个字符，至少需要 ${MIN_SECRET_LENGTH}。${HOW_TO_GENERATE}`
    );
  }
  if (raw === DEV_FALLBACK_PASSWORD) {
    throw new Error(
      `SESSION_SECRET 仍是仓库内公开的开发默认值，生产环境禁止使用。${HOW_TO_GENERATE}`
    );
  }
  return raw;
}

/**
 * Build the iron-session options.
 *
 * Resolved per call rather than at module load, so that merely importing this
 * module during `next build` never throws. The guard instead fires at server
 * start (`src/instrumentation.ts`) and again on every actual session use.
 */
export function getSessionOptions(): SessionOptions {
  return {
    cookieName: SESSION_COOKIE_NAME,
    password: resolveSessionPassword(),
    cookieOptions: {
      secure: isProduction(),
      httpOnly: true,
      sameSite: "lax",
      maxAge: SESSION_COOKIE_MAX_AGE,
    },
  };
}

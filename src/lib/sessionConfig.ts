// Edge-safe iron-session config shared by the proxy/middleware (Edge runtime)
// and the server-side session helper. Keep this module free of `next/headers`,
// `fs`, and `db` imports so it can run in the Edge runtime.
import type { SessionOptions } from "iron-session";

// Dev-only fallback (>= 32 chars, required by iron-session). Set SESSION_SECRET
// in production. Use `||` (not `??`) so a blank `SESSION_SECRET=` in .env.local
// still falls back instead of being passed through as an empty password.
const DEV_FALLBACK_PASSWORD = "museum-ai-system-default-secret-key-32chars";

export const SESSION_PASSWORD =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim() !== ""
    ? process.env.SESSION_SECRET
    : DEV_FALLBACK_PASSWORD;

export const SESSION_COOKIE_NAME = "museum_session";

export const SESSION_OPTIONS: SessionOptions = {
  cookieName: SESSION_COOKIE_NAME,
  password: SESSION_PASSWORD,
  cookieOptions: {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  },
};

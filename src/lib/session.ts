import { getIronSession, SessionOptions } from "iron-session";
import { cookies } from "next/headers";
import type { UserRole } from "./db";

export interface SessionData {
  userId: string;
  username: string;
  role: UserRole;
  displayName: string;
}

const SESSION_OPTIONS: SessionOptions = {
  cookieName: "museum_session",
  // Set SESSION_SECRET env var in production (at least 32 chars)
  password: process.env.SESSION_SECRET ?? "museum-ai-system-default-secret-key-32chars",
  cookieOptions: {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  },
};

export async function getSession() {
  return getIronSession<SessionData>(await cookies(), SESSION_OPTIONS);
}

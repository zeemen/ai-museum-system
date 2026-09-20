import { getIronSession } from "iron-session";
import { cookies } from "next/headers";
import type { UserRole } from "./db";
import { getSessionOptions } from "./sessionConfig";

export interface SessionData {
  userId: string;
  username: string;
  role: UserRole;
  displayName: string;
}

export async function getSession() {
  return getIronSession<SessionData>(await cookies(), getSessionOptions());
}

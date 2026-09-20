// Per-project access control.
//
// Membership is by creator: a project belongs to the user who created it, and
// administrators can reach everything. Every project-scoped route must run
// `authorizeProject` before touching project data — `middleware.ts` only proves
// that *someone* is logged in, not that this project is theirs.
import { NextResponse } from "next/server";
import { db, type Project } from "./db";
import { getSession, type SessionData } from "./session";

export type ProjectDenial = "unauthenticated" | "not_found";

/**
 * Outcome of an access check.
 *
 * Deliberately not a discriminated union: this project compiles with
 * `strict: false`, and without `strictNullChecks` TypeScript cannot narrow one,
 * so `project` would be unusable at every call site. Read it as:
 * `denied` non-null means refused and nothing else is meaningful; `denied` null
 * means allowed and `project` / `session` are populated.
 */
export interface ProjectAuthz {
  /** Ready-made JSON refusal. Non-null means the route must return it now. */
  denied: NextResponse | null;
  /** Why it was refused, for routes that phrase their own refusal (SSE). */
  reason: ProjectDenial | null;
  /** The authorized project — already loaded, so routes need no second read. */
  project: Project | null;
  session: SessionData | null;
}

/** Administrators reach every project; everyone else only their own. */
export function canAccessProject(
  project: Project,
  session: Pick<SessionData, "userId" | "role">
): boolean {
  return session.role === "admin" || project.createdBy === session.userId;
}

function refuse(reason: ProjectDenial): ProjectAuthz {
  const denied =
    reason === "unauthenticated"
      ? NextResponse.json({ error: "未登录" }, { status: 401 })
      : NextResponse.json({ error: "Project not found" }, { status: 404 });
  return { denied, reason, project: null, session: null };
}

/**
 * Resolve the project for the current session.
 *
 * A project that exists but belongs to someone else is refused as `not_found`,
 * identically to one that never existed, so that project ids cannot be probed
 * one by one.
 */
export async function authorizeProject(projectId: string): Promise<ProjectAuthz> {
  const session = await getSession();
  if (!session.userId) return refuse("unauthenticated");

  const project = db.getProject(projectId);
  if (!project || !canAccessProject(project, session)) {
    return refuse("not_found");
  }
  return { denied: null, reason: null, project, session };
}

/** Refusal text, for routes that answer over SSE and wrap it themselves. */
export function denialMessage(reason: ProjectDenial): string {
  return reason === "unauthenticated" ? "未登录。" : "项目不存在。";
}

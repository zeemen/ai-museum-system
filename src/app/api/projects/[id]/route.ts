import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { errorMessage } from "@/lib/errors";
import { authorizeProject } from "@/lib/authz";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const auth = await authorizeProject(id);
    if (auth.denied) return auth.denied;
    const project = auth.project;

    // Bundle files, tasks, outputs, and feedbacks
    const files = db.getProjectFiles(id);
    const tasks = db.getProjectTasks(id);
    const outputs = db.getProjectOutputs(id);
    const feedbacks = db.getFeedbacks(id);
    const exports = db.getExportArtifacts(id);

    return NextResponse.json({
      project,
      files,
      tasks,
      outputs,
      feedbacks,
      exports
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const auth = await authorizeProject(id);
    if (auth.denied) return auth.denied;
    const project = auth.project;
    const body = (await req.json()) as Record<string, unknown>;
    const EDITABLE_FIELDS = [
      "name", "type", "theme", "scale", "style", "restrictions",
      "client", "location", "budget", "deadline", "targetAudience", "purpose",
      "sourceDocTypes", "exhibitionArea", "tempArea", "functionalArea",
    ] as const;
    const updates: Record<string, unknown> = {};
    for (const field of EDITABLE_FIELDS) {
      if (field in body) {
        updates[field] = body[field];
      }
    }
    const updated = { ...project, ...updates };
    db.saveProject(updated);
    return NextResponse.json(updated);
  } catch (err: unknown) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const auth = await authorizeProject(id);
    if (auth.denied) return auth.denied;
    const success = db.deleteProject(id);
    if (!success) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}

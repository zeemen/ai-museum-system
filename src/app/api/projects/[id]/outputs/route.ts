import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { errorMessage } from "@/lib/errors";
import { authorizeProject } from "@/lib/authz";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const auth = await authorizeProject(id);
    if (auth.denied) return auth.denied;
    const { stage, content } = await req.json();
    if (!stage || content === undefined) {
      return NextResponse.json({ error: "stage and content are required" }, { status: 400 });
    }
    const existing = db.getOutput(id, stage);
    const record = existing
      ? { ...existing, content, updatedAt: new Date().toISOString() }
      : {
          id: `out_${id}_${stage}`,
          projectId: id,
          stage,
          type: "config",
          content,
          isLocked: false,
          updatedAt: new Date().toISOString(),
        };
    db.saveOutput(record);
    return NextResponse.json(record);
  } catch (err: unknown) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}

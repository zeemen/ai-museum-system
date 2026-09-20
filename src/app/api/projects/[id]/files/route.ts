import { NextRequest, NextResponse } from "next/server";
import { db, FileAsset } from "@/lib/db";
import { errorMessage } from "@/lib/errors";
import { authorizeProject } from "@/lib/authz";

interface FileUploadBody {
  name?: string;
  size?: number;
  docTypeLabel?: string;
  url?: string;
  type?: string;
  parsedText?: string;
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const auth = await authorizeProject(id);
    if (auth.denied) return auth.denied;
    const project = auth.project;

    const body = (await req.json()) as FileUploadBody;
    const { name, size, docTypeLabel, url, type, parsedText } = body;

    const file: FileAsset = {
      id: `file_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      projectId: id,
      name: name ?? url ?? "unknown",
      path: "",
      type: type ?? (url ? "url" : "file"),
      size: size ?? 0,
      docTypeLabel: docTypeLabel ?? undefined,
      url: url ?? undefined,
      parsedText: parsedText && parsedText.trim() ? parsedText : undefined,
      status: "success",
      createdAt: new Date().toISOString(),
    };

    db.saveFile(file);

    // Sync project.sourceDocTypes
    if (docTypeLabel) {
      const current = new Set(project.sourceDocTypes ?? []);
      current.add(docTypeLabel);
      db.saveProject({ ...project, sourceDocTypes: Array.from(current) });
    }

    return NextResponse.json(file);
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
    const url = new URL(req.url);
    const fileId = url.searchParams.get("fileId");
    if (!fileId) return NextResponse.json({ error: "fileId required" }, { status: 400 });

    const files = db.getProjectFiles(id);
    const target = files.find((f) => f.id === fileId);
    // 此前无论 target 是否属于本项目都照删，可跨项目删除他人文件。
    if (!target) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    db.deleteFile(fileId);

    // Remove docTypeLabel from sourceDocTypes if no other file uses it
    if (target?.docTypeLabel) {
      const project = db.getProject(id);
      if (project) {
        const remaining = db.getProjectFiles(id);
        const stillUsed = remaining.some((f) => f.docTypeLabel === target.docTypeLabel);
        if (!stillUsed) {
          db.saveProject({
            ...project,
            sourceDocTypes: (project.sourceDocTypes ?? []).filter(
              (t) => t !== target.docTypeLabel
            ),
          });
        }
      }
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}

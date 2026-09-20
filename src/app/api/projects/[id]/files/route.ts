import { NextRequest, NextResponse } from "next/server";
import { db, FileAsset } from "@/lib/db";
import { errorMessage } from "@/lib/errors";
import { authorizeProject } from "@/lib/authz";
import { deleteImage, isStorableImage, saveImage } from "@/lib/fileStore";
import { checkUpload } from "@/lib/uploadQuota";

interface FileUploadBody {
  name?: string;
  size?: number;
  docTypeLabel?: string;
  url?: string;
  type?: string;
  parsedText?: string;
  /**
   * 图片的 data URL（data:image/png;base64,...）。仅用于传输——
   * 服务端解码后写到卷上，db.json 里只留路径，不存这串 base64。
   */
  imageDataUrl?: string;
  mimeType?: string;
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
    const { name, size, docTypeLabel, url, type, parsedText, imageDataUrl, mimeType } = body;

    // 配额在服务端拦。客户端那道 size 判断只是 UI 提示，直接打接口就能绕过，
    // 而正文会被注入提示词并按批次重复发送——放进来的每个字都会乘上批次数计费。
    const quota = checkUpload(db.getProjectFiles(id), {
      size: size ?? 0,
      textChars: (parsedText ?? "").length,
    });
    if (!quota.ok) {
      return NextResponse.json({ error: quota.reason, usage: quota.usage }, { status: 413 });
    }

    const fileId = `file_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    // 图片落盘，db 里只记相对路径。解析失败不阻断上传——文件记录本身仍然有意义
    // （资料清单要登记「业主提供了哪些材料」），只是拿不到图给视觉模型看。
    let imagePath: string | undefined;
    if (imageDataUrl && isStorableImage(mimeType)) {
      const comma = imageDataUrl.indexOf(",");
      if (comma > 0) {
        try {
          imagePath = saveImage(id, fileId, mimeType!, Buffer.from(imageDataUrl.slice(comma + 1), "base64"));
        } catch (err) {
          console.error("[files] 图片落盘失败:", errorMessage(err));
        }
      }
    }

    const file: FileAsset = {
      id: fileId,
      projectId: id,
      name: name ?? url ?? "unknown",
      path: "",
      type: type ?? (url ? "url" : "file"),
      size: size ?? 0,
      docTypeLabel: docTypeLabel ?? undefined,
      url: url ?? undefined,
      parsedText: parsedText && parsedText.trim() ? parsedText : undefined,
      imagePath,
      mimeType: imagePath ? mimeType : undefined,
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

    // 带上用量，界面可即时刷新「已用 / 上限」而不必再拉一次列表
    return NextResponse.json({ ...file, usage: quota.usage });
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

    deleteImage(target.imagePath);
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

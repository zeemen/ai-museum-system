import { NextRequest, NextResponse } from "next/server";
import { db, FileAsset } from "@/lib/db";
import { errorMessage } from "@/lib/errors";
import { authorizeProject } from "@/lib/authz";
import { deleteImage, isStorableImage, saveImage, saveUpload } from "@/lib/fileStore";
import { isStorableUpload, isArchiveOnly } from "@/lib/drawingFormats";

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

    const fileId = `file_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    // 图片落盘，db 里只记相对路径。解析失败不阻断上传——文件记录本身仍然有意义
    // （资料清单要登记「业主提供了哪些材料」），只是拿不到图给视觉模型看。
    let imagePath: string | undefined;
    const uploadName = name ?? "";
    // 两条落盘路径：
    //  - 扩展名在图纸白名单里（含 .dwg/.dxf/.svg）→ 按扩展名存。浏览器对 CAD
    //    不给 MIME，只能认名字。这些格式现有模型读不了，但必须留下原件，
    //    否则将来换上能识读它们的模型时，历史图纸是空的。
    //  - 否则退回按 MIME 判断的图片路径，保持既有行为不变。
    if (imageDataUrl) {
      const comma = imageDataUrl.indexOf(",");
      if (comma > 0) {
        const bytes = Buffer.from(imageDataUrl.slice(comma + 1), "base64");
        try {
          if (isStorableUpload(uploadName)) {
            imagePath = saveUpload(id, fileId, uploadName, bytes);
          } else if (isStorableImage(mimeType)) {
            imagePath = saveImage(id, fileId, mimeType!, bytes);
          }
        } catch (err) {
          // 落盘失败不阻断上传：资料清单仍需登记「业主提供了哪些材料」。
          console.error("[files] 原件落盘失败:", errorMessage(err));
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
      // 现有模型读不了、纯归档的格式打个标，界面据此如实告知用户。
      archiveOnly: imagePath && isArchiveOnly(uploadName) ? true : undefined,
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

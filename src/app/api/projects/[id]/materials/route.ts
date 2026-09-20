// 设计面板参考资料里的图片存取。
//
// 与建筑图纸走同一套：图片落到卷上，配置里只存相对路径。此前这些图片是 base64
// 直接塞进配置、再随配置写进 db.json 的——那会把单文件 JSON 库撑大，而每次写盘
// 都要序列化整份内容。
import { NextRequest, NextResponse } from "next/server";
import { authorizeProject } from "@/lib/authz";
import { deleteImage, isStorableImage, saveImage } from "@/lib/fileStore";
import { errorMessage } from "@/lib/errors";

interface MaterialUploadBody {
  /** data:image/png;base64,... —— 仅用于传输，服务端解码后落盘。 */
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

    const { imageDataUrl, mimeType } = (await req.json()) as MaterialUploadBody;
    if (!imageDataUrl || !isStorableImage(mimeType)) {
      return NextResponse.json({ error: "缺少图片或类型不受支持" }, { status: 400 });
    }
    const comma = imageDataUrl.indexOf(",");
    if (comma <= 0) {
      return NextResponse.json({ error: "图片数据格式不正确" }, { status: 400 });
    }

    const fileId = `mat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const imagePath = saveImage(id, fileId, mimeType as string, Buffer.from(imageDataUrl.slice(comma + 1), "base64"));
    return NextResponse.json({ imagePath, mimeType });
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

    const imagePath = new URL(req.url).searchParams.get("path");
    // 只允许删本项目目录下的文件——否则拿别人的路径来调这个接口就能删他人的图。
    if (!imagePath || !imagePath.startsWith(`uploads/${id}/`)) {
      return NextResponse.json({ error: "路径不属于该项目" }, { status: 400 });
    }
    deleteImage(imagePath);
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}

// Extract plain text from an uploaded outline document (txt/md/json/csv, docx, pdf).
// docx → mammoth, pdf → unpdf. Used by the curation "现有大纲整合优化" upload.
import { NextRequest, NextResponse } from "next/server";
import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";
import { errorMessage } from "@/lib/errors";
import { isPlainTextFile, PARSEABLE_HINT } from "@/lib/uploadFormats";

export const runtime = "nodejs";

const MAX_BYTES = 10 * 1024 * 1024; // 10MB — keep in sync with the client hint

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "未收到文件" }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: `文件过大（最大 ${Math.round(MAX_BYTES / 1024 / 1024)}MB）` },
        { status: 413 }
      );
    }

    const name = file.name;
    let text = "";

    if (isPlainTextFile(name)) {
      text = await file.text();
    } else if (/\.docx$/i.test(name)) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const result = await mammoth.extractRawText({ buffer });
      text = result.value;
    } else if (/\.pdf$/i.test(name)) {
      const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
      const extracted = await extractText(pdf, { mergePages: true });
      text = Array.isArray(extracted.text) ? extracted.text.join("\n") : extracted.text;
    } else if (/\.docx?$/i.test(name)) {
      return NextResponse.json(
        { error: "暂不支持旧版 .doc，请另存为 .docx 或 PDF 后再上传" },
        { status: 415 }
      );
    } else {
      return NextResponse.json(
        { error: `不支持的文件格式，可解析的类型为 ${PARSEABLE_HINT}` },
        { status: 415 }
      );
    }

    text = text.trim();
    if (!text) {
      return NextResponse.json(
        { error: "未能从文件中提取到文本（可能是扫描版/纯图片 PDF），请改用可复制的文档或直接粘贴" },
        { status: 422 }
      );
    }

    return NextResponse.json({ text });
  } catch (err: unknown) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}

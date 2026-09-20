// Extract plain text from an uploaded outline document (txt/md/json/csv, docx, pdf, epub, xlsx).
// docx → mammoth, pdf → unpdf, epub → lib/epubText, xlsx → lib/xlsxText. Used by the curation "现有大纲整合优化" upload.
import { NextRequest, NextResponse } from "next/server";
import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";
import { errorMessage } from "@/lib/errors";
import { isPlainTextFile, PARSEABLE_HINT } from "@/lib/uploadFormats";
import { extractEpubText } from "@/lib/epubText";
import { extractXlsxText } from "@/lib/xlsxText";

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
    } else if (/\.epub$/i.test(name)) {
      try {
        text = await extractEpubText(Buffer.from(await file.arrayBuffer()));
      } catch {
        // 解包或解析失败：文件损坏、不是真正的 EPUB、或带 DRM 加密。
        // 不要让它落到兜底的 500「服务器内部错误」——那对用户毫无指向性。
        return NextResponse.json(
          { error: "EPUB 解析失败（文件可能损坏或带 DRM 加密），请改用无加密的 EPUB，或另存为 PDF 后上传" },
          { status: 422 }
        );
      }
    } else if (/\.xlsx$/i.test(name)) {
      try {
        text = extractXlsxText(Buffer.from(await file.arrayBuffer()));
      } catch {
        return NextResponse.json(
          { error: "Excel 解析失败（文件可能损坏或带密码保护），请另存为 .csv 后上传" },
          { status: 422 }
        );
      }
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

// 从 EPUB 电子书里抽取纯文本。
//
// EPUB 实质是一个 ZIP：META-INF/container.xml 指向 OPF，OPF 的 spine 决定章节顺序，
// 章节本身是 XHTML。这些解析交给 `epub` 包（它接受 Buffer，不需要落盘——本项目的
// 上传接口全程在内存里处理，不写临时文件）。这里只负责把章节 HTML 转成纯文本。
import EPub from "epub";

/** 单本书最多抽取的字符数，避免一本几百页的书把上下文撑爆。 */
const MAX_CHARS = 500_000;

/**
 * 把章节 HTML 压成纯文本：块级标签转换行，其余标签直接去掉。
 *
 * 导出是为了能直接对它下断言。epub 包的 getChapter() 本身已经会剥掉 script/style，
 * 所以这里的同类处理走不到——只测整条管线的话，这几行永远不会被验证到。
 */
export function htmlToText(html: string): string {
  return html
    .replace(/<\s*(script|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|li|tr)\s*>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * 按 spine 顺序抽取全书正文。
 *
 * 单个章节解析失败不会中断整本书——EPUB 里混入坏章节并不罕见，能读多少读多少，
 * 比整本报错对用户更有用。全书一个字都读不出时返回空串，由调用方决定怎么提示。
 */
export async function extractEpubText(input: Buffer): Promise<string> {
  const epub = new EPub(input);
  await epub.parse();

  const parts: string[] = [];
  let total = 0;

  for (const chapter of epub.flow) {
    if (!chapter?.id) continue;
    let html: string;
    try {
      html = await epub.getChapter(chapter.id);
    } catch {
      continue; // 坏章节跳过，继续读后面的
    }
    const text = htmlToText(html);
    if (!text) continue;

    parts.push(text);
    total += text.length;
    if (total >= MAX_CHARS) break;
  }

  return parts.join("\n\n").slice(0, MAX_CHARS).trim();
}

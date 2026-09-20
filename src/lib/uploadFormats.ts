// 能被 /api/parse-document 抽取出文本的文件类型——单一事实来源。
//
// 解析接口、上传控件的 accept、客户端的预判断此前各写各的正则，结果漂移成了
// 一个静默的坑：项目资料中心允许选 .xlsx/.pptx/图片（实际读不出任何内容），
// 却没有列出 .txt/.md/.json/.csv（实际读得出）。都从这里取值就不会再错开。

/** 纯文本类：直接按 UTF-8 读。 */
export const PLAIN_TEXT_EXTENSIONS = ["txt", "md", "markdown", "json", "csv", "text"];

/** 富文档：docx 走 mammoth，pdf 走 unpdf，epub/xlsx 走各自的取文本模块。 */
export const RICH_DOC_EXTENSIONS = ["docx", "pdf", "epub", "xlsx"];

/** 全部可抽取文本的扩展名。 */
export const PARSEABLE_EXTENSIONS = [...PLAIN_TEXT_EXTENSIONS, ...RICH_DOC_EXTENSIONS];

/** 可解析类型的 accept 串，供 <input type="file"> 使用。 */
export const PARSEABLE_ACCEPT = PARSEABLE_EXTENSIONS.map((e) => `.${e}`).join(",");

/** 给用户看的可解析类型说明。 */
export const PARSEABLE_HINT = ".txt / .md / .json / .csv / .docx / .pdf / .epub / .xlsx";

function extensionOf(filename: string): string {
  const parts = String(filename).split(".");
  return parts.length > 1 ? parts.pop()!.toLowerCase() : "";
}

export function isPlainTextFile(filename: string): boolean {
  return PLAIN_TEXT_EXTENSIONS.includes(extensionOf(filename));
}

/** 这个文件传上去之后，正文能不能真的被读出来。 */
export function isParseableFile(filename: string): boolean {
  return PARSEABLE_EXTENSIONS.includes(extensionOf(filename));
}

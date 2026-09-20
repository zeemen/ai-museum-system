/**
 * 建筑图纸的格式分类——单一事实来源。
 *
 * ## 为什么要分成两张白名单
 * 「能不能存」和「能不能送给模型」是两件事，混成一件两头都会错：
 *
 *  - 只按「模型能不能读」决定存不存 → .dwg/.dxf 被整份丢弃。等将来换上能识读
 *    CAD 的模型，历史图纸一片空白，用户当初那些上传全白费了。
 *  - 只按「是不是图片」决定送不送 → .svg 有正经的 image/* MIME，于是被当图片
 *    发给视觉模型；但各家官方支持列表里都没有 SVG（Gemini 文档明确写的是
 *    PNG / JPEG / WEBP / HEIC / HEIF），换回来的是一次 API 报错而不是识图。
 *
 * 所以：**存盘白名单要宽，送模型白名单要窄**。
 */

/**
 * 单次调用最多附带的图纸张数。
 * 多模态调用里每张图都计入 token 与费用，一次塞十几张既贵又容易超限，
 * 也无助于模型抓住重点。放在这个纯常量模块里，客户端组件可以安全引用。
 */
export const MAX_DRAWINGS_PER_CALL = 6;

/** 视觉模型能直接识读的位图格式（取各家官方支持列表的交集）。 */
export const VISION_EXTENSIONS = ["png", "jpg", "jpeg", "webp", "gif"];

/** 扩展名 → 送给模型时声明的 MIME。 */
export const VISION_MIME: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
};

/**
 * 当前没有模型能识读、但必须原样留存的图纸格式。
 *
 * 留存的意义全在将来：等切换到能理解 CAD / 矢量图的模型时，
 * 这些原件可以直接拿来用，不必让用户把历史图纸重传一遍。
 */
export const ARCHIVE_EXTENSIONS = ["dwg", "dxf", "svg"];

/** 全部会被落到卷上的扩展名。 */
export const STORABLE_EXTENSIONS = [...VISION_EXTENSIONS, ...ARCHIVE_EXTENSIONS];

/**
 * 图纸上传控件的 accept 串。
 * 含 .pdf 是有意的：它不落盘，但走文本解析能抽出图签、说明等文字。
 */
export const DRAWING_ACCEPT = [...STORABLE_EXTENSIONS.map((e) => `.${e}`), ".pdf"].join(",");

function extensionOf(filename: string): string {
  const base = String(filename).split(/[\\/]/).pop() ?? "";
  const parts = base.split(".");
  return parts.length > 1 ? parts.pop()!.toLowerCase() : "";
}

/** 这个文件能不能直接喂给视觉模型。 */
export function isVisionReadable(filename: string | undefined): boolean {
  return !!filename && VISION_EXTENSIONS.includes(extensionOf(filename));
}

/** 只能先存着、现有模型还读不了的图纸格式。 */
export function isArchiveOnly(filename: string | undefined): boolean {
  return !!filename && ARCHIVE_EXTENSIONS.includes(extensionOf(filename));
}

/** 这个文件要不要把原始字节落到卷上。 */
export function isStorableUpload(filename: string | undefined): boolean {
  return !!filename && STORABLE_EXTENSIONS.includes(extensionOf(filename));
}

/**
 * 按扩展名推出送模型用的 MIME；读不了的格式返回 undefined。
 *
 * 刻意不用浏览器上报的 file.type：它对 .dwg 常常是空字符串，
 * 对同一种图片也可能给出不同写法。落盘路径的扩展名是我们自己写的，才可靠。
 */
export function visionMimeFor(filename: string | undefined): string | undefined {
  return filename ? VISION_MIME[extensionOf(filename)] : undefined;
}

/** 落盘用的扩展名；不在白名单内返回 undefined。 */
export function storableExtensionOf(filename: string | undefined): string | undefined {
  if (!filename) return undefined;
  const ext = extensionOf(filename);
  return STORABLE_EXTENSIONS.includes(ext) ? ext : undefined;
}

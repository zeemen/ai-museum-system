// 把项目里的建筑图纸取成可以喂给视觉模型的图像。
//
// 图纸此前只登记了文件名，内容一概丢弃——而空间设计恰恰最需要它。
// 现在图片存在卷上（lib/fileStore），这里按需读回、转 base64 交给多模态模型。
import { db } from "./db";
import { readImage } from "./fileStore";
import { ARCH_DRAWING_LABEL } from "./docCategories";
import { isVisionReadable, visionMimeFor, MAX_DRAWINGS_PER_CALL } from "./drawingFormats";

export { MAX_DRAWINGS_PER_CALL };
import type { LLMImage } from "./agentRunner";



/** 读取该项目已存盘的建筑图纸。文件缺失的条目直接跳过，不影响其余图纸。 */
export function loadArchDrawings(projectId: string): LLMImage[] {
  // 只取视觉模型真能识读的格式。.dwg/.dxf/.svg 同样存在卷上，但各家官方
  // 支持列表里都没有它们，硬送过去换回的是一次 API 报错而不是识图。
  // 等将来换上能读懂它们的模型，把格式加进 VISION_EXTENSIONS 即可，原件都还在。
  const candidates = db
    .getProjectFiles(projectId)
    .filter((f) => f.docTypeLabel === ARCH_DRAWING_LABEL && isVisionReadable(f.imagePath));

  const images: LLMImage[] = [];
  for (const file of candidates.slice(0, MAX_DRAWINGS_PER_CALL)) {
    const bytes = readImage(file.imagePath as string);
    if (!bytes) continue; // 记录还在但磁盘文件没了——跳过，不要让整次运行失败
    // MIME 由我们自己写下的扩展名推导，不用浏览器上报的 file.type
    const mimeType = visionMimeFor(file.imagePath) ?? file.mimeType;
    if (!mimeType) continue;
    images.push({ base64: bytes.toString("base64"), mimeType });
  }
  return images;
}

/**
 * 该项目有没有可用的图纸图像——只查元数据，不读磁盘。
 *
 * 选模型时要用它：调用会不会附带图像，决定走视觉模型还是文字模型，
 * 而这一步没必要为此把几 MB 的图片读进内存。
 */
export function hasArchDrawings(projectId: string): boolean {
  // 与 loadArchDrawings 用同一条判定：只有 .dwg 的项目不该被切到视觉模型，
  // 否则换来的是一次「声称带图、实际一张都没带」的昂贵空调用。
  return db
    .getProjectFiles(projectId)
    .some((f) => f.docTypeLabel === ARCH_DRAWING_LABEL && isVisionReadable(f.imagePath));
}

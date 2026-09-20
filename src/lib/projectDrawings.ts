// 把项目里的建筑图纸取成可以喂给视觉模型的图像。
//
// 图纸此前只登记了文件名，内容一概丢弃——而空间设计恰恰最需要它。
// 现在图片存在卷上（lib/fileStore），这里按需读回、转 base64 交给多模态模型。
import { db } from "./db";
import { readImage } from "./fileStore";
import { ARCH_DRAWING_LABEL } from "./docCategories";
import type { LLMImage } from "./agentRunner";

/**
 * 单次调用最多附带的图纸张数。
 * 图纸按上传顺序取前几张：多模态调用里每张图都要计入 token 与费用，
 * 一次塞十几张既贵又容易超限，也无助于模型抓住重点。
 */
export const MAX_DRAWINGS_PER_CALL = 6;

/** 读取该项目已存盘的建筑图纸。文件缺失的条目直接跳过，不影响其余图纸。 */
export function loadArchDrawings(projectId: string): LLMImage[] {
  const candidates = db
    .getProjectFiles(projectId)
    .filter((f) => f.docTypeLabel === ARCH_DRAWING_LABEL && f.imagePath && f.mimeType);

  const images: LLMImage[] = [];
  for (const file of candidates.slice(0, MAX_DRAWINGS_PER_CALL)) {
    const bytes = readImage(file.imagePath as string);
    if (!bytes) continue; // 记录还在但磁盘文件没了——跳过，不要让整次运行失败
    images.push({ base64: bytes.toString("base64"), mimeType: file.mimeType as string });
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
  return db
    .getProjectFiles(projectId)
    .some((f) => f.docTypeLabel === ARCH_DRAWING_LABEL && !!f.imagePath && !!f.mimeType);
}

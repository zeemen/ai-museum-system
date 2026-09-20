// 设计面板「参考资料」的上传处理（客户端）。
//
// 6 个面板此前各抄了一份一模一样的 handleFile，且都把图片 base64 内联进配置、
// 随配置写进 db.json。这里收口成一处，并把图片改为先传到卷上、配置里只留路径。
import type { UploadedMaterial } from "./designMatchTypes";

export const MATERIAL_ACCEPT = ".txt,.md,.markdown,.json,.csv,.text,.png,.jpg,.jpeg,.webp";
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 图片上限 4MB
const IMAGE_EXT_RE = /\.(png|jpe?g|webp)$/i;

function isImageFile(file: File): boolean {
  return file.type.startsWith("image/") || IMAGE_EXT_RE.test(file.name);
}

function readAs(file: File, mode: "text" | "dataUrl"): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("文件读取失败，请重试或改为粘贴内容。"));
    if (mode === "dataUrl") reader.readAsDataURL(file);
    else reader.readAsText(file);
  });
}

/**
 * 校验并读取一个参考资料文件。
 *
 * 文本直接读进配置；图片先 POST 到项目的 materials 接口落到卷上，
 * 配置里只留 imagePath。校验不通过时抛出可直接展示给用户的错误信息。
 */
export async function readMaterialFile(file: File, projectId: string): Promise<UploadedMaterial> {
  const accepted = new RegExp(`(${MATERIAL_ACCEPT.replace(/\./g, "\\.").replace(/,/g, "|")})$`, "i");
  if (!accepted.test(file.name)) {
    throw new Error("暂仅支持 .txt / .md / .json / .csv 等文本文件与 png/jpg/webp 图片。Word、PDF、Excel 请先导出/复制为文本后再上传。");
  }

  if (!isImageFile(file)) {
    return { name: file.name, text: await readAs(file, "text") };
  }

  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("图片过大，请上传小于 4MB 的图片。");
  }

  const dataUrl = await readAs(file, "dataUrl");
  const res = await fetch(`/api/projects/${projectId}/materials`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ imageDataUrl: dataUrl, mimeType: file.type || "image/png" }),
  });
  if (!res.ok) {
    throw new Error(`图片上传失败：${(await res.text()).slice(0, 120)}`);
  }
  const { imagePath, mimeType } = (await res.json()) as { imagePath: string; mimeType: string };
  return { name: file.name, text: "", imagePath, mimeType };
}

/** 从配置里移除图片资料时，把卷上的文件也删掉，避免越攒越多。 */
export async function deleteMaterialImage(projectId: string, imagePath: string | undefined): Promise<void> {
  if (!imagePath) return;
  try {
    await fetch(`/api/projects/${projectId}/materials?path=${encodeURIComponent(imagePath)}`, { method: "DELETE" });
  } catch {
    /* 删不掉不该阻断用户把这条资料从列表里移除 */
  }
}

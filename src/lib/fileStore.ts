// 上传图片的磁盘存储。
//
// 图片不进 db.json：那是个单文件 JSON 库，每次写盘都要把整份内容重新序列化，
// 几张 4MB 的图纸就能把它从 22MB 推到 40MB 以上，把刚优化过的读写重新拖慢。
// 这里只把二进制落到卷上（Dockerfile 已把 /app/data 挂成持久卷），
// db.json 里仅保留相对路径。
import fs from "fs";
import path from "path";
import { storableExtensionOf } from "./drawingFormats";

const DATA_DIR = path.join(process.cwd(), "data");
const UPLOAD_DIR = path.join(DATA_DIR, "uploads");

/** 允许存盘的图片类型 → 扩展名。不在表里的一律不落盘。 */
const IMAGE_MIME_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
};

export function isStorableImage(mimeType: string | undefined): boolean {
  return !!mimeType && mimeType.toLowerCase() in IMAGE_MIME_EXT;
}

/**
 * 校验并拼出存储路径。
 *
 * projectId / fileId 都来自请求，必须挡住 `../` 之类的穿越：只允许这两段是
 * 「字母数字下划线连字符」，并在最后复核拼出来的绝对路径确实位于 uploads 目录内。
 */
function resolveStoredPath(projectId: string, fileId: string, ext: string): string {
  const safe = /^[A-Za-z0-9_-]+$/;
  if (!safe.test(projectId) || !safe.test(fileId)) {
    throw new Error("非法的项目或文件标识");
  }
  const full = path.join(UPLOAD_DIR, projectId, `${fileId}.${ext}`);
  const root = path.join(UPLOAD_DIR, projectId);
  if (!full.startsWith(root + path.sep)) throw new Error("路径越界");
  return full;
}

/** 相对 data/ 的路径，存进 db.json 的就是这个值。 */
export function relativeStoredPath(projectId: string, fileId: string, mimeType: string): string {
  const ext = IMAGE_MIME_EXT[mimeType.toLowerCase()];
  return path.posix.join("uploads", projectId, `${fileId}.${ext}`);
}

function writeStored(projectId: string, fileId: string, ext: string, bytes: Buffer): string {
  const full = resolveStoredPath(projectId, fileId, ext);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, bytes);
  return path.posix.join("uploads", projectId, `${fileId}.${ext}`);
}

/** 按 MIME 落盘图片，返回相对路径。mimeType 不在白名单时抛错。 */
export function saveImage(projectId: string, fileId: string, mimeType: string, bytes: Buffer): string {
  const ext = IMAGE_MIME_EXT[mimeType.toLowerCase()];
  if (!ext) throw new Error(`不支持的图片类型：${mimeType}`);
  return writeStored(projectId, fileId, ext, bytes);
}

/**
 * 按文件名扩展名落盘图纸原件，返回相对路径。
 *
 * 与 saveImage 的区别在于「凭什么判断」：图纸里有 .dwg/.dxf 这类浏览器
 * 根本不给 MIME 的格式（file.type 是空字符串），只能认扩展名。
 * 存这些当前读不了的格式是有意的——将来换上能识读它们的模型时，
 * 历史图纸才不用让用户重传一遍。
 */
export function saveUpload(projectId: string, fileId: string, filename: string, bytes: Buffer): string {
  const ext = storableExtensionOf(filename);
  if (!ext) throw new Error(`不支持的图纸格式：${filename}`);
  return writeStored(projectId, fileId, ext, bytes);
}

/** 按 db 里存的相对路径读回来；文件不存在返回 undefined，调用方据此跳过。 */
export function readImage(relPath: string): Buffer | undefined {
  const full = path.join(DATA_DIR, relPath);
  const root = path.join(DATA_DIR, "uploads");
  if (!full.startsWith(root + path.sep)) return undefined;
  try {
    return fs.readFileSync(full);
  } catch {
    return undefined;
  }
}

/** 删除文件记录时连带清掉磁盘文件。失败不抛——删不掉一张图不该阻断删除操作。 */
export function deleteImage(relPath: string | undefined): void {
  if (!relPath) return;
  const full = path.join(DATA_DIR, relPath);
  const root = path.join(DATA_DIR, "uploads");
  if (!full.startsWith(root + path.sep)) return;
  try {
    fs.unlinkSync(full);
  } catch {
    /* 已经不在了，或没有权限——都不影响记录本身被删掉 */
  }
}

/** 删除项目时清掉它的整个上传目录，避免图片永远留在卷上。 */
export function deleteProjectImages(projectId: string): void {
  const safe = /^[A-Za-z0-9_-]+$/;
  if (!safe.test(projectId)) return;
  const dir = path.join(UPLOAD_DIR, projectId);
  if (!dir.startsWith(UPLOAD_DIR + path.sep)) return;
  try {
    fs.rmSync(dir, { recursive: true, force: true });
  } catch {
    /* 清不掉不该阻断项目删除 */
  }
}

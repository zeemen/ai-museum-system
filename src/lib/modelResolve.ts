// Server-side model resolution. Precedence (user-first, decided 2026-06):
//   1. Per-user run-params selection for the call's kind (文字/视觉), where kind
//      is "visual" when the uploaded materials carry images, else "text".
//      The user only picks provider + model; the API key is sourced server-side
//      from the per-provider key store (admin/env) and never sent to the client.
//   2. Admin global text/visual model (db.getModelSelection) as fallback.
//   3. undefined → caller falls back to per-stage config / local mock.
import { db } from "./db";
import type { ApiKeyStore } from "./db";
import type { ModelOverride, LLMImage } from "./agentRunner";
import type { UploadedMaterial } from "./designMatchTypes";
import { readImage } from "./fileStore";

/**
 * 取出图片类参考资料，转成可发给模型的图像。
 *
 * 新上传的图片存在卷上、配置里只留 imagePath，这里按需读回；imageBase64 是早期
 * 直接内联进配置的写法，仍然兼容。磁盘文件缺失的条目跳过，不影响其余图片。
 */
export function materialsToImages(materials?: UploadedMaterial[]): LLMImage[] {
  const images: LLMImage[] = [];
  for (const m of materials ?? []) {
    const mimeType = m.mimeType ?? "image/png";
    if (m.imagePath) {
      const bytes = readImage(m.imagePath);
      if (bytes) images.push({ base64: bytes.toString("base64"), mimeType });
      continue;
    }
    if (m.imageBase64) images.push({ base64: m.imageBase64, mimeType });
  }
  return images;
}

/** One model config as sent over the wire by RunParamsPanel (per category). */
export interface RunModelConfigWire {
  provider?: string;
  modelName?: string;
  apiKey?: string;
  apiBase?: string;
}

export interface RunModelBody {
  /** Per-user 文字模型 selection. */
  textModel?: RunModelConfigWire;
  /** Per-user 视觉模型 selection. */
  visualModel?: RunModelConfigWire;
  // Legacy flat fields (pre-split clients). Treated as applying to any kind.
  provider?: string;
  modelName?: string;
  apiKey?: string;
  apiBase?: string;
}

/**
 * Resolve a user-picked config into a usable override. The user supplies only
 * provider + model; the API key is taken from an explicit body field (legacy /
 * per-discipline override) or, failing that, from the server-side per-provider
 * key store. Returns undefined when provider/model is missing or no key exists.
 */
function toOverride(cfg: RunModelConfigWire | undefined, keys: ApiKeyStore): ModelOverride | undefined {
  if (!cfg || !cfg.provider || !cfg.modelName) return undefined;
  const provider = cfg.provider;
  const serverKey = keys[provider as keyof ApiKeyStore] as string | undefined;
  const serverBase = keys[`${provider}_base` as keyof ApiKeyStore] as string | undefined;
  const apiKey = cfg.apiKey || serverKey || "";
  if (!apiKey) return undefined;
  return { provider, modelName: cfg.modelName, apiKey, apiBase: cfg.apiBase || serverBase || undefined };
}

/**
 * Resolve the model for a call (see precedence above).
 */
export function resolveModelOverride(
  body: RunModelBody,
  materials?: UploadedMaterial[],
  /**
   * 本次调用是否还会附带 materials 之外的图像（例如建筑图纸）。
   * 不传会导致「有图纸但没有专业参考资料」的项目被判成纯文字调用，
   * 结果把图片发给了文字模型。
   */
  hasOtherImages = false
): ModelOverride | undefined {
  const kind = hasOtherImages || materialsToImages(materials).length > 0 ? "visual" : "text";
  const keys = db.getApiKeys();

  // 1. Per-user selection for this kind (fall back to legacy flat fields).
  //    Key is sourced server-side from the per-provider store.
  const legacy: RunModelConfigWire = { provider: body.provider, modelName: body.modelName, apiKey: body.apiKey, apiBase: body.apiBase };
  const user = toOverride(kind === "visual" ? body.visualModel : body.textModel, keys) ?? toOverride(legacy, keys);
  if (user) return user;

  // 2. Admin global model for this kind.
  const sel = db.getModelSelection(kind);
  if (sel) {
    return { provider: sel.provider, modelName: sel.model, apiKey: sel.apiKey, apiBase: sel.apiBase || undefined };
  }

  // 3. Caller falls back to per-stage config / local mock.
  return undefined;
}

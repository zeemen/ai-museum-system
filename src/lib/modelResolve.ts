// Server-side model resolution. Precedence (user-first, decided 2026-06):
//   1. Per-user run-params selection for the call's kind (文字/视觉), where kind
//      is "visual" when the uploaded materials carry images, else "text".
//   2. Admin global text/visual model (db.getModelSelection) as fallback.
//   3. undefined → caller falls back to per-stage config / local mock.
import { db } from "./db";
import type { ModelOverride, LLMImage } from "./agentRunner";
import type { UploadedMaterial } from "./designMatchTypes";

/** Extract the image materials as LLM image parts (filters out text-only ones). */
export function materialsToImages(materials?: UploadedMaterial[]): LLMImage[] {
  return (materials ?? [])
    .filter((m) => !!m.imageBase64)
    .map((m) => ({ base64: m.imageBase64 as string, mimeType: m.mimeType ?? "image/png" }));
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

/** A config is usable only when provider + model + key are all present. */
function toOverride(cfg?: RunModelConfigWire): ModelOverride | undefined {
  if (cfg && cfg.provider && cfg.modelName && cfg.apiKey) {
    return { provider: cfg.provider, modelName: cfg.modelName, apiKey: cfg.apiKey, apiBase: cfg.apiBase || undefined };
  }
  return undefined;
}

/**
 * Resolve the model for a call (see precedence above).
 */
export function resolveModelOverride(
  body: RunModelBody,
  materials?: UploadedMaterial[]
): ModelOverride | undefined {
  const kind = materialsToImages(materials).length > 0 ? "visual" : "text";

  // 1. Per-user selection for this kind (fall back to legacy flat fields).
  const legacy = toOverride({ provider: body.provider, modelName: body.modelName, apiKey: body.apiKey, apiBase: body.apiBase });
  const user = toOverride(kind === "visual" ? body.visualModel : body.textModel) ?? legacy;
  if (user) return user;

  // 2. Admin global model for this kind.
  const sel = db.getModelSelection(kind);
  if (sel) {
    return { provider: sel.provider, modelName: sel.model, apiKey: sel.apiKey, apiBase: sel.apiBase || undefined };
  }

  // 3. Caller falls back to per-stage config / local mock.
  return undefined;
}

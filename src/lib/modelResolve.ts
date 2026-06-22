// Server-side model resolution: pick the global 文字/视觉 model by whether a
// call's uploaded materials contain images, then fall back to an explicit
// per-run override from the request body (RunParamsPanel).
import { db } from "./db";
import type { ModelOverride, LLMImage } from "./agentRunner";
import type { UploadedMaterial } from "./designMatchTypes";

/** Extract the image materials as LLM image parts (filters out text-only ones). */
export function materialsToImages(materials?: UploadedMaterial[]): LLMImage[] {
  return (materials ?? [])
    .filter((m) => !!m.imageBase64)
    .map((m) => ({ base64: m.imageBase64 as string, mimeType: m.mimeType ?? "image/png" }));
}

export interface RunModelBody {
  provider?: string;
  modelName?: string;
  apiKey?: string;
  apiBase?: string;
}

/**
 * Resolve the model for a call. Precedence:
 *  1. Global text/visual model (by whether materials carry images) — primary driver.
 *  2. Explicit per-run override from the request body (RunParamsPanel).
 *  3. undefined → caller falls back to per-stage config / local mock.
 */
export function resolveModelOverride(
  body: RunModelBody,
  materials?: UploadedMaterial[]
): ModelOverride | undefined {
  const kind = materialsToImages(materials).length > 0 ? "visual" : "text";
  const sel = db.getModelSelection(kind);
  if (sel) {
    return { provider: sel.provider, modelName: sel.model, apiKey: sel.apiKey, apiBase: sel.apiBase || undefined };
  }
  if (body.provider && body.modelName && body.apiKey) {
    return { provider: body.provider, modelName: body.modelName, apiKey: body.apiKey, apiBase: body.apiBase ?? undefined };
  }
  return undefined;
}

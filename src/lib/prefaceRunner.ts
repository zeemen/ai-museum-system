// 04 序厅设计 · AI 出图描述优化（确定性 seed → 可选 LLM 润色）
import { db, ApiKeyStore } from "./db";
import { callLLM, AgentStreamCallback, ModelOverride } from "./agentRunner";
import {
  buildPrefacePrompt, buildDefaultPrefaceDesignConfig, type PrefaceDesignConfig,
} from "./prefaceDesignOptions";
import { normalizeAreaArchCondition } from "./archConditionOptions";
import type { CurationData } from "./curationTypes";

export interface PrefaceOptimizeResult {
  cn: string;
  en: string;
  usedLLM: boolean;
  updatedAt: string;
}

function extractJson(responseText: string): string {
  let s = responseText.trim();
  if (s.includes("```")) {
    const m = s.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (m) s = m[1].trim();
  }
  if (!s.startsWith("{")) {
    const a = s.indexOf("{"); const b = s.lastIndexOf("}");
    if (a >= 0 && b > a) s = s.slice(a, b + 1);
  }
  return s;
}

function styleSummary(projectId: string): string {
  const g = db.getOutput(projectId, "global_style_desc")?.content;
  if (typeof g === "string" && g.trim()) return g;
  const s = db.getOutput(projectId, "exhibition_style")?.content;
  return s ? (typeof s === "string" ? s : JSON.stringify(s)) : "";
}

function buildOptimizePrompt(cn: string, en: string): string {
  return `你是一位专业的展馆序厅 AIGC 提示词工程师。下面是某序厅按固定模板拼接的中英双语出图提示词，请在不丢失任何设计要素（序厅类型/一句话立意/层高补偿/视线焦点/主形象墙/光环境色温与对比度/质感）的前提下做润色与去重，使其更连贯、更适合直接出图。英文若已带 --ar/--v 等引擎参数必须保留在末尾。

【中文提示词】
${cn}

【英文提示词】
${en}

【输出格式】只返回 JSON，不要任何解释或 Markdown 代码块：
{
  "cn": "...",
  "en": "..."
}`;
}

export async function runPrefaceOptimize(
  projectId: string,
  configOverride?: PrefaceDesignConfig,
  modelOverride?: ModelOverride,
  onStream?: AgentStreamCallback,
): Promise<PrefaceOptimizeResult> {
  const curationOutput = db.getOutput(projectId, "curation");
  if (!curationOutput?.content) throw new Error("策划大纲尚未生成，请先完成 Stage 01");
  const curation = curationOutput.content as CurationData;
  const area0 = (curation?.areas ?? [])[0] ?? null;

  const museumText = `${curation?.name ?? ""} ${curation?.theme ?? ""} ${curation?.positioning ?? ""}`;
  const config: PrefaceDesignConfig =
    configOverride
    ?? (db.getOutput(projectId, "preface_design_config")?.content as PrefaceDesignConfig | undefined)
    ?? buildDefaultPrefaceDesignConfig(curation, museumText);

  const arch = db.getOutput(projectId, "arch_condition")?.content as
    | { areas?: Record<string, unknown> }
    | undefined;
  const rawCond = area0?.id ? arch?.areas?.[area0.id] : undefined;
  const archCond = rawCond ? normalizeAreaArchCondition(rawCond) : undefined;

  const emit = (type: "log" | "chunk", text: string) => onStream?.({ type, text });

  const seed = buildPrefacePrompt(config, area0, archCond, styleSummary(projectId), museumText);
  emit("log", "[序厅] 出图描述优化启动");

  let cn = seed.cn;
  let en = seed.en;
  let usedLLM = false;

  if (modelOverride?.apiKey) {
    const keys = db.getApiKeys();
    const effectiveKeys: ApiKeyStore = {
      ...keys,
      [modelOverride.provider]: modelOverride.apiKey,
      ...(modelOverride.apiBase ? { [`${modelOverride.provider}_base`]: modelOverride.apiBase } : {}),
    };
    emit("log", `[序厅] 调用 ${modelOverride.provider} / ${modelOverride.modelName}...`);
    const systemPrompt = `你是一位专业的 AIGC 提示词工程师，只返回标准 JSON，不加任何解释或 Markdown 格式。`;
    const userPrompt = buildOptimizePrompt(seed.cn, seed.en);
    const onToken = onStream ? (chunk: string) => emit("chunk", chunk) : undefined;

    const responseText = await callLLM(
      modelOverride.provider, modelOverride.modelName,
      systemPrompt, userPrompt, 0.6, 1600, effectiveKeys, onToken,
    );
    try {
      const parsed = JSON.parse(extractJson(responseText)) as { cn?: string; en?: string };
      cn = parsed.cn?.trim() || seed.cn;
      en = parsed.en?.trim() || seed.en;
      usedLLM = true;
      emit("log", "[序厅] ✅ 优化完成");
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      emit("log", `[序厅] ⚠️ JSON 解析失败，使用确定性结果。原因: ${msg}`);
    }
  } else {
    emit("log", "[序厅] 未配置 API Key，使用确定性结果");
  }

  return { cn, en, usedLLM, updatedAt: new Date().toISOString() };
}

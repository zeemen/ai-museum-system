import { db, ApiKeyStore } from "./db";
import { callLLM, AgentStreamCallback, ModelOverride } from "./agentRunner";
import type { CurationData } from "./curationTypes";
import {
  resolveBoards, buildBoardPrompt, buildSeriesPrompt, engineSuffix,
  buildDefaultTitleDesignConfig, type TitleView, type TitleDesignConfig,
} from "./titleBoardOptions";

const SERIES_KEY = "__series__";

export interface TitleOptimizeResult {
  key: string; // `${boardKey}|${view}`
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
    const a = s.indexOf("{");
    const b = s.lastIndexOf("}");
    if (a >= 0 && b > a) s = s.slice(a, b + 1);
  }
  return s;
}

function buildOptimizePrompt(cn: string, en: string): string {
  return `你是一位专业的展馆主题板 AIGC 提示词工程师。下面是某主题板按固定模板拼接的中英双语出图提示词，请在不丢失任何设计要素（立体字工艺/材质/安装/字体/版式/主色/底纹/编号/尺寸/标题）的前提下做润色与去重，使其更连贯、更适合直接出图。标题中的双引号必须原样保留；英文若已带 --ar/--v 等引擎参数必须保留在末尾。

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

export async function runTitleBoardOptimize(
  projectId: string,
  boardKey: string,
  view: TitleView,
  modelOverride?: ModelOverride,
  onStream?: AgentStreamCallback,
): Promise<TitleOptimizeResult> {
  const curationOutput = db.getOutput(projectId, "curation");
  if (!curationOutput?.content) throw new Error("策划大纲尚未生成，请先完成 Stage 01");
  const curationData = curationOutput.content as CurationData;

  const config: TitleDesignConfig =
    (db.getOutput(projectId, "title_design_config")?.content as TitleDesignConfig | undefined) ?? buildDefaultTitleDesignConfig(curationData);

  const emit = (type: "log" | "chunk", text: string) => onStream?.({ type, text });

  // 确定性种子
  let seed: { cn: string; en: string };
  if (view === "series") {
    seed = buildSeriesPrompt(curationData, config);
  } else {
    const board = resolveBoards(curationData, config).find(b => b.key === boardKey);
    if (!board) throw new Error(`主题板 ${boardKey} 未找到`);
    seed = buildBoardPrompt(board, config, view);
  }
  const enSeed = engineSuffix(seed.en, config.tool);
  const key = `${boardKey}|${view}`;
  emit("log", `[标题板] 优化启动 (${view})`);

  let cn = seed.cn;
  let en = enSeed;
  let usedLLM = false;

  if (modelOverride?.apiKey) {
    const keys = db.getApiKeys();
    const effectiveKeys: ApiKeyStore = {
      ...keys,
      [modelOverride.provider]: modelOverride.apiKey,
      ...(modelOverride.apiBase ? { [`${modelOverride.provider}_base`]: modelOverride.apiBase } : {}),
    };
    emit("log", `[标题板] 调用 ${modelOverride.provider} / ${modelOverride.modelName}...`);
    const systemPrompt = `你是一位专业的 AIGC 提示词工程师，只返回标准 JSON，不加任何解释或 Markdown 格式。`;
    const userPrompt = buildOptimizePrompt(seed.cn, enSeed);
    const onToken = onStream ? (chunk: string) => emit("chunk", chunk) : undefined;

    const responseText = await callLLM(
      modelOverride.provider, modelOverride.modelName,
      systemPrompt, userPrompt, 0.6, 2000, effectiveKeys, onToken,
    );
    try {
      const parsed = JSON.parse(extractJson(responseText)) as { cn?: string; en?: string };
      cn = parsed.cn?.trim() || seed.cn;
      en = parsed.en?.trim() || enSeed;
      usedLLM = true;
      emit("log", `[标题板] ✅ 优化完成`);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      emit("log", `[标题板] ⚠️ JSON 解析失败，使用确定性结果。原因: ${msg}`);
    }
  } else {
    emit("log", `[标题板] 未配置 API Key，使用确定性结果`);
  }

  return { key, cn, en, usedLLM, updatedAt: new Date().toISOString() };
}

export { SERIES_KEY };

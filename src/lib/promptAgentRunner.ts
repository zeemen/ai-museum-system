import { db, ApiKeyStore } from "./db";
import { callLLM, AgentStreamCallback, ModelOverride } from "./agentRunner";
import type { CurationData, CurationArea } from "./curationTypes";
import { describeJsonFailure } from "./jsonDiagnostics";

export interface AreaParts {
  part1: string;
  part2: string;
  part3: string;
  part4: string;
  part5: string;
  part6: string;
}

export interface AreaEngines {
  midjourney: string;
  stable_diffusion: string;
  dalle: string;
  jimeng: string;
}

export interface AreaPromptOutput {
  areaId: string;
  areaTitle: string;
  parts: AreaParts;
  engines: AreaEngines;
  updatedAt: string;
}

function extractAreaContent(spaceData: Record<string, unknown>, disciplineId: string, areaId: string): string {
  const disciplineData = spaceData?.[disciplineId];
  if (!disciplineData) return "";

  // New hierarchical format: spaceData[disciplineId][areaId].content
  if (!Array.isArray(disciplineData)) {
    const areaData = (disciplineData as Record<string, { content?: string }>)[areaId];
    if (areaData?.content) return areaData.content;
    return "";
  }

  // Fallback old flat array format
  const found = (disciplineData as Array<{ area_id: string; text?: string }>).find((x) => x.area_id === areaId);
  return found?.text ?? "";
}

function buildAreaParts(area: CurationArea, spaceData: Record<string, unknown>): AreaParts {
  return {
    part1: `部分"${area.title}"（风格: ${area.style}）：${(area.content ?? "").slice(0, 200)}`,
    part2: extractAreaContent(spaceData, "master_design", area.id),
    part3: extractAreaContent(spaceData, "exhibit_design", area.id),
    part4: extractAreaContent(spaceData, "wall_design", area.id),
    part5: extractAreaContent(spaceData, "digital_design", area.id),
    part6: extractAreaContent(spaceData, "lighting_design", area.id),
  };
}

function buildLLMPrompt(area: CurationArea, parts: AreaParts): string {
  return `你是一位专业的 AIGC 效果图提示词工程师，负责为展馆效果图生成精准的多引擎提示词。

【部分信息】
部分名称：${area.title}
整体风格：${area.style}

【6 Part 设计要素】
Part 1 策展内容：${parts.part1}
Part 2 空间总体设计：${parts.part2.slice(0, 200)}
Part 3 展品陈列：${parts.part3.slice(0, 200)}
Part 4 展立面：${parts.part4.slice(0, 200)}
Part 5 多媒体互动：${parts.part5.slice(0, 200)}
Part 6 灯光照明：${parts.part6.slice(0, 200)}

【任务】
基于上述 6 Part 要素，分别生成 4 个 AIGC 图像生成引擎的提示词：

1. **Midjourney**：英文，末尾附加 --ar 16:9 --v 6 参数，强调光影、材质、空间感，80-120词
2. **Stable Diffusion**：英文，逗号分隔关键词格式，适合 SD 正向提示词，60-100词
3. **DALL-E 3**：英文自然语言描述句，完整描述空间视觉效果，50-80词
4. **即梦（Jimeng）**：中文提示词，适合中国风格审美，强调意境与细节，50-80字

【输出格式】
只返回 JSON，不加任何解释或 Markdown 代码块：
{
  "midjourney": "...",
  "stable_diffusion": "...",
  "dalle": "...",
  "jimeng": "..."
}`;
}

export async function runPromptArea(
  projectId: string,
  areaId: string,
  modelOverride?: ModelOverride,
  onStream?: AgentStreamCallback
): Promise<AreaPromptOutput> {
  const project = db.getProject(projectId);
  if (!project) throw new Error("Project not found");

  const curationOutput = db.getOutput(projectId, "curation");
  if (!curationOutput?.content) throw new Error("策划大纲尚未生成，请先完成 Stage 01");

  const spaceOutput = db.getOutput(projectId, "space_design");
  const spaceData = (spaceOutput?.content ?? {}) as Record<string, unknown>;

  const curationData = curationOutput.content as CurationData;
  const areas: CurationArea[] = curationData.areas ?? [];
  const area = areas.find((a: CurationArea) => a.id === areaId);
  if (!area) throw new Error(`部分 ${areaId} 未找到`);

  const emit = (type: "log" | "chunk", text: string) => onStream?.({ type, text });

  emit("log", `[${area.title}] Prompt 子Agent 启动`);

  const parts = buildAreaParts(area, spaceData);
  emit("log", `[${area.title}] 6 Part 要素提取完成`);

  const keys = db.getApiKeys();
  const hasOverride = !!modelOverride?.apiKey;

  let engines: AreaEngines;

  if (hasOverride) {
    const effectiveKeys: ApiKeyStore = {
      ...keys,
      [modelOverride!.provider]: modelOverride!.apiKey,
      ...(modelOverride!.apiBase ? { [`${modelOverride!.provider}_base`]: modelOverride!.apiBase } : {}),
    };

    emit("log", `[${area.title}] 调用 ${modelOverride!.provider} / ${modelOverride!.modelName}...`);

    const systemPrompt = `你是一位专业的 AIGC 效果图提示词工程师，只返回标准 JSON，不加任何解释或 Markdown 格式。`;
    const userPrompt = buildLLMPrompt(area, parts);
    const onToken = onStream ? (chunk: string) => emit("chunk", chunk) : undefined;

    let finishReason: string | null = null;
    const responseText = await callLLM(
      modelOverride!.provider, modelOverride!.modelName,
      systemPrompt, userPrompt,
      0.7, 4000, effectiveKeys, onToken, undefined,
      (meta) => { finishReason = meta.finishReason; }
    );

    let jsonStr = responseText.trim();
    if (jsonStr.includes("```")) {
      const m = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (m) jsonStr = m[1].trim();
    }
    if (!jsonStr.startsWith("{")) {
      const first = jsonStr.indexOf("{");
      const last = jsonStr.lastIndexOf("}");
      if (first >= 0 && last > first) jsonStr = jsonStr.slice(first, last + 1);
    }

    try {
      engines = JSON.parse(jsonStr) as AreaEngines;
      emit("log", `[${area.title}] ✅ 引擎提示词解析成功`);
    } catch (e: unknown) {
      // Template prompts used to be merged into prompt_integration here, so a
      // failed area looked identical to a generated one in the saved output.
      const detail = `[${area.title}] ${describeJsonFailure(jsonStr, e, modelOverride!.modelName, finishReason)}`;
      emit("log", `❌ ${detail}`);
      throw new Error(detail);
    }
  } else {
    const detail = `[${area.title}] 未配置 API Key，无法生成提示词。请在「运行参数设置」中填写 API Key 后重试。`;
    emit("log", `❌ ${detail}`);
    throw new Error(detail);
  }

  const areaOutput: AreaPromptOutput = {
    areaId,
    areaTitle: area.title,
    parts,
    engines,
    updatedAt: new Date().toISOString(),
  };

  // Merge into shared prompt_integration output keyed by areaId
  const existing = db.getOutput(projectId, "prompt_integration");
  const merged: Record<string, unknown> = { ...((existing?.content ?? {}) as Record<string, unknown>), [areaId]: areaOutput };
  db.saveOutput({
    id: `out_${projectId}_prompt_integration`,
    projectId,
    stage: "prompt_integration",
    type: "prompts",
    content: merged,
    isLocked: false,
    updatedAt: new Date().toISOString(),
  });

  // Mark project completed when all areas have prompts
  const completedCount = areas.filter((a: CurationArea) => merged[a.id]).length;
  if (completedCount === areas.length) {
    const p = db.getProject(projectId);
    if (p) { p.status = "completed"; db.saveProject(p); }
  }

  return areaOutput;
}

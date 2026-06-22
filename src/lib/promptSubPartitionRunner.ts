import { db, ApiKeyStore } from "./db";
import { callLLM, AgentStreamCallback, ModelOverride } from "./agentRunner";
import { effectiveSubPartitions } from "./effectiveSubPartitions";
import type { CurationData, CurationArea, CurationUnit } from "./curationTypes";
import {
  buildBaseComponents,
  assemblePromptComponents,
  assembleEnBase,
  CAMERA_ANGLES,
  type CameraAngleId,
  type DesignConfigs,
  type SpaceOut,
} from "./promptAssembler";
import type { ArchConditionConfig } from "./archConditionOptions";
import type { AreaSizeConfig } from "./areaSizeTypes";
import type { ExhibitionStyleConfig } from "./exhibitionStyleOptions";
import type { TitleDesignConfig } from "./titleBoardOptions";
import type { ExhibitItemConfig } from "./exhibitItemOptions";
import type { WallDesignConfig } from "./wallDesignOptions";
import type { CeilingDesignConfig } from "./ceilingDesignOptions";
import type { LightingDesignConfig } from "./lightingDesignOptions";
import type { MultimediaDesignConfig } from "./multimediaDesignOptions";
import { PROMPT_INTEGRATION_EXPERT_SKILL, NEG_DEFAULT } from "./promptIntegrationSkill";

// ─── Types ──────────────────────────────────────────────────────────────────

/**
 * 平台感知的多引擎提示词。midjourney/jimeng 为必有字段（向后兼容旧合成结果与确定性降级）；
 * nanoBanana/gptImage 仅在 LLM 平台感知合成时产出，UI 条件渲染。
 */
export interface SpEngines {
  midjourney: string;
  jimeng: string;
  nanoBanana?: string;
  gptImage?: string;
}

/** 单个子分区（含「单元视同子分区」）的最终制作效果图提示词。 */
export interface SpSynthResult {
  areaId: string;
  unitId: string;
  spId: string;
  spTitle: string;
  isUnitWhole: boolean;
  deterministicCn: string; // 确定性拼接（中文完整 prompt）
  enBase: string; // 英文引擎基底（内部种子，不展示）
  cnNarrative: string; // 中文润色叙述
  engines: SpEngines;
  recommend?: string; // 推荐首选平台 + 一句理由（仅 LLM 合成时）
  negative?: string; // 适配负向词
  usedLLM: boolean;
  updatedAt: string;
}

export interface SpSynthParams {
  cameraAngle?: CameraAngleId;
  resolution?: string;
  aspectRatio?: string;
  modelOverride?: ModelOverride;
}

export function spKey(areaId: string, unitId: string, spId: string): string {
  return `${areaId}/${unitId}/${spId}`;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function loadConfigs(projectId: string): DesignConfigs {
  return {
    exhibitionStyle: (db.getOutput(projectId, "exhibition_style")?.content as ExhibitionStyleConfig | undefined) ?? null,
    titleDesign: (db.getOutput(projectId, "title_design_config")?.content as TitleDesignConfig | undefined) ?? null,
    exhibitConfig: (db.getOutput(projectId, "exhibit_item_config")?.content as ExhibitItemConfig | undefined) ?? null,
    wallConfig: (db.getOutput(projectId, "wall_design_config")?.content as WallDesignConfig | undefined) ?? null,
    ceilingConfig: (db.getOutput(projectId, "ceiling_design_config")?.content as CeilingDesignConfig | undefined) ?? null,
    lightingConfig: (db.getOutput(projectId, "lighting_design_config")?.content as LightingDesignConfig | undefined) ?? null,
    multimediaConfig: (db.getOutput(projectId, "multimedia_design_config")?.content as MultimediaDesignConfig | undefined) ?? null,
  };
}

function templateEngines(cnBlock: string, enBase: string): SpEngines {
  const mj = /--ar\s/.test(enBase) ? `${enBase} --v 6` : `${enBase} --ar 16:9 --v 6`;
  return {
    midjourney: mj,
    jimeng: cnBlock,
  };
}

function buildSynthPrompt(spTitle: string, cnBlock: string, enBase: string, aspectRatio: string): string {
  return `下面是子分区「${spTitle}」按固定结构整合的全部设计要素，15 段结构为：
展区类型 + 主题分类 + 建筑空间结构 + 展示风格类型 + 内容描述 + 布展内容 + 分区标题板 + 展墙立面设计 + 展品展项陈列设计 + 展平面设计 + 数字多媒体展项设计 + 灯光照明设计 + 镜头视角 + 画面分辨率 + 画面比例。
（这 15 段映射到你「七层结构」的：空间锚定/布局动线/展陈主体/材质肌理/照明氛围/视角构图/输出规格。）
画面比例 = ${aspectRatio}（Midjourney 后缀与即梦末尾的 --ar 均用此值）。

【按结构整合的中文要素（各段以【…】标注）】
${cnBlock}

【英文引擎基底（内部种子，仅供改写参考，不要原样照抄）】
${enBase}

【任务】严格保留上述 15 段结构信息，按你的平台适配规则，为本子分区分别重排出四个平台各自最优的提示词，并给出推荐首选平台与负向词。分区标题板文字必须带双引号原样保留；不得遗漏风格/展项/灯光/镜头/分辨率/画幅。按【输出契约】只返回 JSON。`;
}

function extractJson(responseText: string): string {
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
  return jsonStr;
}

// ─── Runner ──────────────────────────────────────────────────────────────────

export async function runPromptSubPartition(
  projectId: string,
  areaId: string,
  unitId: string,
  spId: string,
  params: SpSynthParams = {},
  onStream?: AgentStreamCallback,
): Promise<SpSynthResult> {
  const project = db.getProject(projectId);
  if (!project) throw new Error("Project not found");

  const curationOutput = db.getOutput(projectId, "curation");
  if (!curationOutput?.content) throw new Error("策划大纲尚未生成，请先完成 Stage 01");

  const curationData = curationOutput.content as CurationData;
  const areas: CurationArea[] = curationData.areas ?? [];
  const area = areas.find((a: CurationArea) => a.id === areaId);
  if (!area) throw new Error(`展区 ${areaId} 未找到`);
  const unit = (area.units ?? []).find((u: CurationUnit) => u.id === unitId);
  if (!unit) throw new Error(`单元 ${unitId} 未找到`);
  const effSp = effectiveSubPartitions(unit).find((s) => s.id === spId);
  if (!effSp) throw new Error(`子分区 ${spId} 未找到`);

  const emit = (type: "log" | "chunk", text: string) => onStream?.({ type, text });
  emit("log", `[${effSp.title}] Prompt 合成启动`);

  const spaceOut = (db.getOutput(projectId, "space_design")?.content ?? {}) as SpaceOut;
  const archCondition = (db.getOutput(projectId, "arch_condition")?.content as ArchConditionConfig | undefined) ?? null;
  const areaConfig = (db.getOutput(projectId, "space_config")?.content as AreaSizeConfig | undefined) ?? null;
  const configs = loadConfigs(projectId);
  const museumType = project.type ?? "博物馆展厅";
  const cameraAngle = params.cameraAngle ?? CAMERA_ANGLES[0].id;
  const resolution = params.resolution ?? "4K";
  const aspectRatio = params.aspectRatio ?? "16:9";

  const { components, styleEn } = buildBaseComponents({
    area, unit, effSp, spaceOut, archCondition, areaConfig, museumType, configs, cameraAngle, resolution, aspectRatio,
  });
  const deterministicCn = assemblePromptComponents(components);
  const enBase = assembleEnBase(components, styleEn);
  emit("log", `[${effSp.title}] 已整合 02/03/04 要素`);

  const keys = db.getApiKeys();
  const override = params.modelOverride;
  const hasOverride = !!override?.apiKey;

  let cnNarrative = deterministicCn;
  let engines = templateEngines(deterministicCn, enBase);
  let recommend: string | undefined;
  let negative: string | undefined = NEG_DEFAULT;
  let usedLLM = false;

  if (hasOverride && override) {
    const effectiveKeys: ApiKeyStore = {
      ...keys,
      [override.provider]: override.apiKey,
      ...(override.apiBase ? { [`${override.provider}_base`]: override.apiBase } : {}),
    };
    emit("log", `[${effSp.title}] 集成专家 skill 平台改写中（${override.provider} / ${override.modelName}）...`);

    const systemPrompt = PROMPT_INTEGRATION_EXPERT_SKILL;
    const userPrompt = buildSynthPrompt(effSp.title, deterministicCn, enBase, aspectRatio);
    const onToken = onStream ? (chunk: string) => emit("chunk", chunk) : undefined;

    const responseText = await callLLM(
      override.provider, override.modelName,
      systemPrompt, userPrompt,
      0.7, 5000, effectiveKeys, onToken,
    );

    try {
      const parsed = JSON.parse(extractJson(responseText)) as Partial<SpEngines> & {
        cnNarrative?: string;
        recommend?: string;
        negative?: string;
      };
      cnNarrative = parsed.cnNarrative?.trim() || deterministicCn;
      engines = {
        midjourney: parsed.midjourney?.trim() || engines.midjourney,
        jimeng: parsed.jimeng?.trim() || engines.jimeng,
        nanoBanana: parsed.nanoBanana?.trim() || undefined,
        gptImage: parsed.gptImage?.trim() || undefined,
      };
      recommend = parsed.recommend?.trim() || undefined;
      negative = parsed.negative?.trim() || NEG_DEFAULT;
      usedLLM = true;
      emit("log", `[${effSp.title}] ✅ 四平台合成完成`);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      emit("log", `[${effSp.title}] ⚠️ JSON 解析失败，使用确定性结果。原因: ${msg}`);
    }
  } else {
    emit("log", `[${effSp.title}] 未配置 API Key，使用确定性拼接结果`);
  }

  const result: SpSynthResult = {
    areaId, unitId, spId,
    spTitle: effSp.title,
    isUnitWhole: effSp.isUnitWhole,
    deterministicCn, enBase,
    cnNarrative,
    engines, recommend, negative, usedLLM,
    updatedAt: new Date().toISOString(),
  };

  // 写入 prompt_integration.content.subPartitions[key]，与旧 per-area 结果隔离命名空间。
  const existing = db.getOutput(projectId, "prompt_integration");
  const prevContent = (existing?.content ?? {}) as Record<string, unknown>;
  const prevSps = (prevContent.subPartitions ?? {}) as Record<string, SpSynthResult>;
  db.saveOutput({
    id: `out_${projectId}_prompt_integration`,
    projectId,
    stage: "prompt_integration",
    type: "prompts",
    content: { ...prevContent, subPartitions: { ...prevSps, [spKey(areaId, unitId, spId)]: result } },
    isLocked: false,
    updatedAt: new Date().toISOString(),
  });

  return result;
}

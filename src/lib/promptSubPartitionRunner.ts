import { db, ApiKeyStore } from "./db";
import { callLLM, AgentStreamCallback, ModelOverride } from "./agentRunner";
import { effectiveSubPartitions } from "./effectiveSubPartitions";
import { isCurationFullySynthesized } from "./curationCompletion";
import type { CurationData, CurationArea, CurationUnit } from "./curationTypes";
import {
  buildBaseComponents,
  areaIndexOf,
  assemblePromptComponents,
  STRUCTURED_PARTS,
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
import type { GraphicDesignConfig } from "./graphicDesignOptions";
import type { CeilingDesignConfig } from "./ceilingDesignOptions";
import type { LightingDesignConfig } from "./lightingDesignOptions";
import type { MultimediaDesignConfig } from "./multimediaDesignOptions";
import type { PrefaceDesignConfig } from "./prefaceDesignOptions";
import { PROMPT_INTEGRATION_EXPERT_SKILL, NEG_DEFAULT } from "./promptIntegrationSkill";
import { describeJsonFailure, hitOutputCeiling } from "./jsonDiagnostics";
import {
  loadPlatformSkill,
  PLATFORM_LABELS,
  RENDER_PLATFORMS,
  type RenderPlatform,
} from "./promptSkills";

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

/**
 * 每个平台这一段文本是怎么来的。
 *
 * 没有它，「模型没跑」「模型跑挂了」「模型跑出来就长这样」在界面上是同一个样子——
 * 旧实现在解析失败时把模板拼接当成合成结果存了下去，用户无从分辨。
 */
export interface SpEngineStatus {
  source: "llm" | "template";
  /** 仅失败时存在，原样保留模型/网络的报错，便于排查。 */
  error?: string;
}

/** 旧合成结果没有这个字段，UI 按「未合成」呈现即可。 */
export type SpEngineStatusMap = Partial<Record<RenderPlatform, SpEngineStatus>>;

/** 单个组（含「单元视同组」）的最终制作效果图提示词。 */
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
  engineStatus?: SpEngineStatusMap;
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
    prefaceDesign: (db.getOutput(projectId, "preface_design_config")?.content as PrefaceDesignConfig | undefined) ?? null,
    titleDesign: (db.getOutput(projectId, "title_design_config")?.content as TitleDesignConfig | undefined) ?? null,
    exhibitConfig: (db.getOutput(projectId, "exhibit_item_config")?.content as ExhibitItemConfig | undefined) ?? null,
    wallConfig: (db.getOutput(projectId, "wall_design_config")?.content as WallDesignConfig | undefined) ?? null,
    graphicConfig: (db.getOutput(projectId, "graphic_design_config")?.content as GraphicDesignConfig | undefined) ?? null,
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

/**
 * 结构化设计要素——四个平台调用与统筹调用共用同一份素材，只有末尾任务不同。
 *
 * 段名从 STRUCTURED_PARTS 推导，不再手写：原先那份手写清单已经和实际拼接漂开了
 * （列了并不存在的「展平面设计」，又漏掉了「顶部设计」）。
 */
function buildElementsBlock(spTitle: string, cnBlock: string, enBase: string, aspectRatio: string): string {
  const structure = STRUCTURED_PARTS.map((p) => p.label).join(" + ");
  return `下面是组「${spTitle}」按固定结构整合的全部设计要素，${STRUCTURED_PARTS.length} 段结构为：
${structure}。
（其中「序厅设计」仅序厅所在部分有；空段已自动省略，未出现即表示该项无配置。）
画面比例 = ${aspectRatio}。

【按结构整合的中文要素（各段以【…】标注）】
${cnBlock}

【英文引擎基底（内部种子，仅供改写参考，不要原样照抄）】
${enBase}`;
}

/**
 * 单平台任务：只要一段纯文本。
 *
 * 刻意不要求 JSON——单平台只有一个字段，套一层 JSON 只是凭空多一个解析失败面；
 * 而写法规则全部来自该平台自己的 skill（system prompt），这里不再重复任何平台规则，
 * 否则就成了两套规则打架。
 */
function buildPlatformPrompt(
  platform: RenderPlatform,
  spTitle: string,
  cnBlock: string,
  enBase: string,
  aspectRatio: string,
): string {
  return `${buildElementsBlock(spTitle, cnBlock, enBase, aspectRatio)}

【任务】严格按你在 skill 中掌握的 ${PLATFORM_LABELS[platform]} 写法，把以上要素改写成该平台最优的一条效果图提示词。
要求：完整保留上述各段的信息，不得遗漏风格/展项/灯光/镜头/画幅；分区标题板文字必须带双引号原样保留。
【输出】只输出提示词正文本身。不要解释、不要前后缀说明、不要 Markdown 代码块、不要重复标题。`;
}

/** 统筹任务：跨平台的中文叙述 / 推荐 / 负向词，平台改写已由四次单平台调用负责。 */
function buildOverviewPrompt(spTitle: string, cnBlock: string, enBase: string, aspectRatio: string): string {
  return `${buildElementsBlock(spTitle, cnBlock, enBase, aspectRatio)}

（这些段映射到你「七层结构」的：空间锚定/布局动线/展陈主体/材质肌理/照明氛围/视角构图/输出规格。）

【任务】不要产出任何具体平台的提示词（那部分另有专门流程）。只做三件事：写出中文完整结构化提示词、推荐首选平台并给一句理由、给出适配的英文负向词。按【输出契约】只返回 JSON。`;
}

/** 模型常自作主张裹一层代码块或加一句「好的，这是…」。 */
function cleanPlatformOutput(raw: string): string {
  let text = raw.trim();

  const fenced = /```(?:[a-zA-Z]*)\s*([\s\S]*?)```/.exec(text);
  if (fenced) text = fenced[1].trim();

  // 只削掉开头那一行客套话，且必须以冒号收尾——避免误伤正文首句。
  text = text.replace(/^(?:好的|以下|下面|这是|Here(?:'s| is))[^\n]{0,40}[:：]\s*\n+/i, "");

  return text.trim();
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

function errorMessage(reason: unknown): string {
  return reason instanceof Error ? reason.message : String(reason);
}

interface LlmSynthesisParams {
  override: NonNullable<ModelOverride>;
  keys: ApiKeyStore;
  templates: SpEngines;
  spTitle: string;
  deterministicCn: string;
  enBase: string;
  aspectRatio: string;
  emit: (type: "log" | "chunk", text: string) => void;
  streaming: boolean;
}

interface LlmSynthesisResult {
  cnNarrative: string;
  engines: SpEngines;
  engineStatus: SpEngineStatusMap;
  recommend?: string;
  negative?: string;
  usedLLM: boolean;
}

/**
 * 五路并行：四个平台各用自己的 skill 改写一次，外加一次跨平台统筹。
 *
 * 为什么不是一次调用出四个平台：四种提示词哲学互相冲突（MJ 是关键词权重 + --参数，
 * 即梦是中文三段式，Nano Banana 要整段叙事，GPT Image 要规格说明书式结构），
 * 塞进同一次生成只会互相稀释——这正是旧的手写合并 skill 的问题。
 * 并行发出，墙钟时间约等于一次调用，代价是 token 约 ×4。
 */
async function runLlmSynthesis(params: LlmSynthesisParams): Promise<LlmSynthesisResult> {
  const { override, keys, templates, spTitle, deterministicCn, enBase, aspectRatio, emit, streaming } = params;

  const effectiveKeys: ApiKeyStore = {
    ...keys,
    [override.provider]: override.apiKey,
    ...(override.apiBase ? { [`${override.provider}_base`]: override.apiBase } : {}),
  };
  emit("log", `[${spTitle}] 四平台 skill 改写中（${override.provider} / ${override.modelName}）...`);

  const platformCalls = RENDER_PLATFORMS.map(async (platform) => {
    let finishReason: string | null = null;
    const text = await callLLM(
      override.provider, override.modelName,
      loadPlatformSkill(platform),
      buildPlatformPrompt(platform, spTitle, deterministicCn, enBase, aspectRatio),
      0.7, 5000, effectiveKeys, undefined, undefined,
      (meta) => { finishReason = meta.finishReason; },
    );
    const cleaned = cleanPlatformOutput(text);

    // 平台提示词是纯文本，用不上 describeJsonFailure，但同样不能把半截收下：
    // 一条被砍断的提示词照样能贴进出图工具，只是画面缺了后半段的信息。
    if (hitOutputCeiling(finishReason)) {
      throw new Error(
        `输出达到 max_tokens 上限被截断（已接收 ${cleaned.length} 字符，finish_reason=${finishReason}）。`
        + `请调高 maxTokens 或改用输出上限更大的模型。`
      );
    }
    if (!cleaned) {
      throw new Error(
        `模型没有返回任何内容（模型 ${override.modelName}`
        + `${finishReason ? `，finish_reason=${finishReason}` : "，未收到 finish_reason"}）。`
        + `请检查 API Key 是否有效、额度是否用尽，以及接口地址与模型名是否正确。`
      );
    }
    return cleaned;
  });

  let overviewFinish: string | null = null;
  const overviewCall = callLLM(
    override.provider, override.modelName,
    PROMPT_INTEGRATION_EXPERT_SKILL,
    buildOverviewPrompt(spTitle, deterministicCn, enBase, aspectRatio),
    0.7, 5000, effectiveKeys,
    // 只回传统筹这一路的增量：四路并行的 token 交错在一起没有可读性。
    streaming ? (chunk: string) => emit("chunk", chunk) : undefined,
    undefined,
    (meta) => { overviewFinish = meta.finishReason; },
  );

  const [platformResults, overviewResult] = await Promise.all([
    Promise.allSettled(platformCalls),
    Promise.allSettled([overviewCall]).then((settled) => settled[0]),
  ]);

  const perPlatform = RENDER_PLATFORMS.map((platform, i) => ({ platform, settled: platformResults[i] }));

  for (const { platform, settled } of perPlatform) {
    if (settled.status === "rejected") {
      emit("log", `[${spTitle}] ❌ ${PLATFORM_LABELS[platform]} 失败：${errorMessage(settled.reason)}`);
    }
  }

  const failed = perPlatform.filter(({ settled }) => settled.status === "rejected");
  if (failed.length === RENDER_PLATFORMS.length) {
    // 四路全挂是 Key / 网络 / 模型层面的问题，不是个别平台的偶发。此时若静默存下一份
    // 模板结果，就等于把一次彻底的失败伪装成一次成功的合成。
    throw new Error(
      `组「${spTitle}」四个平台全部改写失败：${errorMessage(
        (failed[0].settled as PromiseRejectedResult).reason
      )}`
    );
  }

  emit("log",
    failed.length === 0
      ? `[${spTitle}] ✅ 四平台合成完成`
      : `[${spTitle}] ⚠️ 完成 ${RENDER_PLATFORMS.length - failed.length}/${RENDER_PLATFORMS.length} 个平台`
  );

  // 失败的平台保留模板文本（midjourney/jimeng 类型上必填），但状态标成 template + error，
  // 由 UI 明确显示这一格没被优化过以及原因——不拿模板冒充合成结果。
  const engines: SpEngines = {
    ...templates,
    ...Object.fromEntries(
      perPlatform
        .filter(({ settled }) => settled.status === "fulfilled")
        .map(({ platform, settled }) => [platform, (settled as PromiseFulfilledResult<string>).value])
    ),
  };

  const engineStatus = Object.fromEntries(
    perPlatform.map(({ platform, settled }) => [
      platform,
      settled.status === "fulfilled"
        ? { source: "llm" as const }
        : { source: "template" as const, error: errorMessage(settled.reason) },
    ])
  ) as SpEngineStatusMap;

  const overview = parseOverview(overviewResult, deterministicCn, spTitle, override.modelName, overviewFinish, emit);

  return { ...overview, engines, engineStatus, usedLLM: failed.length < RENDER_PLATFORMS.length };
}

/** 统筹一路失败不致命——四个平台的提示词才是主产物，这里退回确定性拼接并说明原因。 */
function parseOverview(
  settled: PromiseSettledResult<string>,
  deterministicCn: string,
  spTitle: string,
  model: string,
  finishReason: string | null,
  emit: (type: "log" | "chunk", text: string) => void,
): { cnNarrative: string; recommend?: string; negative?: string } {
  if (settled.status === "rejected") {
    emit("log", `[${spTitle}] ⚠️ 统筹调用失败：${errorMessage(settled.reason)}`);
    return { cnNarrative: deterministicCn, negative: NEG_DEFAULT };
  }

  const jsonStr = extractJson(settled.value);
  try {
    const parsed = JSON.parse(jsonStr) as {
      cnNarrative?: string;
      recommend?: string;
      negative?: string;
    };
    return {
      cnNarrative: parsed.cnNarrative?.trim() || deterministicCn,
      recommend: parsed.recommend?.trim() || undefined,
      negative: parsed.negative?.trim() || NEG_DEFAULT,
    };
  } catch (e: unknown) {
    // 与 agentRunner / spaceAgentRunner 同一套诊断：能区分「真撞上限」「模型自己
    // 停了但 JSON 不完整」「没收到 finish_reason」，而不是笼统一句解析失败。
    emit("log", `[${spTitle}] ⚠️ 统筹结果解析失败：${describeJsonFailure(jsonStr, e, model, finishReason)}`);
    return { cnNarrative: deterministicCn, negative: NEG_DEFAULT };
  }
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
  if (!area) throw new Error(`部分 ${areaId} 未找到`);
  const unit = (area.units ?? []).find((u: CurationUnit) => u.id === unitId);
  if (!unit) throw new Error(`单元 ${unitId} 未找到`);
  const effSp = effectiveSubPartitions(unit).find((s) => s.id === spId);
  if (!effSp) throw new Error(`组 ${spId} 未找到`);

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

  const { components, styleEn, titleBoardEn } = buildBaseComponents({
    area, unit, effSp, spaceOut, archCondition, areaConfig, museumType, configs, cameraAngle, resolution, aspectRatio,
    areaIndex: areaIndexOf(curationData, area.id),
  });
  const deterministicCn = assemblePromptComponents(components);
  const enBase = assembleEnBase(components, styleEn, titleBoardEn);
  emit("log", `[${effSp.title}] 已整合 01/02/03/05/06 要素${components.prefaceDesign ? " + 04 序厅设计" : ""}`);

  const keys = db.getApiKeys();
  const override = params.modelOverride;
  const hasOverride = !!override?.apiKey;

  const templates = templateEngines(deterministicCn, enBase);

  const synth = hasOverride && override
    ? await runLlmSynthesis({
        override,
        keys,
        templates,
        spTitle: effSp.title,
        deterministicCn,
        enBase,
        aspectRatio,
        emit,
        streaming: !!onStream,
      })
    : {
        cnNarrative: deterministicCn,
        engines: templates,
        engineStatus: Object.fromEntries(
          RENDER_PLATFORMS.map((p) => [p, { source: "template" as const }])
        ) as SpEngineStatusMap,
        recommend: undefined,
        negative: NEG_DEFAULT,
        usedLLM: false,
      };

  if (!hasOverride) emit("log", `[${effSp.title}] 未配置 API Key，使用确定性拼接结果`);

  const result: SpSynthResult = {
    areaId, unitId, spId,
    spTitle: effSp.title,
    isUnitWhole: effSp.isUnitWhole,
    deterministicCn, enBase,
    ...synth,
    updatedAt: new Date().toISOString(),
  };

  // 写入 prompt_integration.content.subPartitions[key]，与旧 per-area 结果隔离命名空间。
  const existing = db.getOutput(projectId, "prompt_integration");
  const prevContent = (existing?.content ?? {}) as Record<string, unknown>;
  const prevSps = (prevContent.subPartitions ?? {}) as Record<string, SpSynthResult>;
  const nextSps = { ...prevSps, [spKey(areaId, unitId, spId)]: result };
  db.saveOutput({
    id: `out_${projectId}_prompt_integration`,
    projectId,
    stage: "prompt_integration",
    type: "prompts",
    content: { ...prevContent, subPartitions: nextSps },
    isLocked: false,
    updatedAt: new Date().toISOString(),
  });

  // 全部有效组合成完毕才归档。会双向同步：若之后 01 重新生成、多出新的组，
  // 期望集合随之变大，这里会把状态退回 "prompting"，不让归档标记停留在过期结论上。
  const nextStatus = isCurationFullySynthesized(curationData, Object.keys(nextSps), spKey) ? "completed" : "prompting";
  if (project.status !== nextStatus) {
    project.status = nextStatus;
    db.saveProject(project);
  }

  return result;
}

import { db, ApiKeyStore } from "./db";
import { callLLM, AgentStreamCallback, ModelOverride } from "./agentRunner";
import { buildHierarchyText } from "./spaceAgentRunner";
import { materialsToImages } from "./modelResolve";
import type { AreaSizeConfig } from "./areaSizeTypes";
import type { SpaceConditionConfig } from "./spaceConditionOptions";
import type { ArchConditionConfig } from "./archConditionOptions";
import type { StyleDescConfig } from "./styleDescTypes";
import { effectiveSubPartitions } from "./effectiveSubPartitions";
import { errorMessage } from "./errors";
import type { CurationData } from "./curationTypes";
import {
  type MatchGroup, type UploadedMaterial,
  formatMaterialsForPrompt, optionLibraryText, buildMatchSkeleton, buildUnitMatchSkeleton, sanitizeMatchNode,
} from "./designMatchTypes";

import { EXHIBIT_GROUPS, buildDefaultExhibitItemConfig } from "./exhibitItemOptions";
import { WALL_GROUPS, buildDefaultWallDesignConfig } from "./wallDesignOptions";
import { GRAPHIC_GROUPS, buildDefaultGraphicDesignConfig } from "./graphicDesignOptions";
import { LIGHTING_GROUPS, buildDefaultLightingDesignConfig } from "./lightingDesignOptions";
import { MULTIMEDIA_GROUPS, buildDefaultMultimediaDesignConfig } from "./multimediaDesignOptions";
import { CEILING_GROUPS, buildDefaultCeilingDesignConfig } from "./ceilingDesignOptions";

// 04 展示设计各子 Agent 的「AI 智能匹配」统一实现：综合前序输出（布展大纲 /
// 展示空间条件 / 部分风格设定）与用户上传资料，为每个有效组（单元未细分则按
// 单元整体）自动匹配菜单库配置参数，供用户复核 / 微调。

// 各子 Agent 配置结构：areas → units →（组级）subPartitions / （单元级）字段本身。
// 节点字段各异且粒度不一（单元级学科 unit 值即为配置本身，组级 unit 值含
// subPartitions 子表），故内层用 unknown 以兼容全部具体 Config 类型，写入时按粒度收窄。
interface DesignConfig {
  areas: Record<string, { units: Record<string, unknown> }>;
  materials?: UploadedMaterial[];
}

// 组级 unit 节点形状（写入组匹配结果时使用）。
type MatchValues = Record<string, string[] | string>;
interface SubPartitionUnitNode {
  subPartitions: Record<string, MatchValues>;
}

// 匹配粒度：默认按组；顶部设计等「只划分到单元」的学科按单元。
type MatchGranularity = "subpartition" | "unit";

interface MatchDescriptor {
  roleLabel: string;     // 专家身份描述（如「展品展项陈列」）
  logLabel: string;      // 日志前缀（如「展品展项」）
  materialsLabel: string; // 上传资料类别（如「展品展项清单」）
  groups: MatchGroup[];
  buildDefaultConfig: (curationData: CurationData) => DesignConfig;
  granularity?: MatchGranularity; // 缺省 = subpartition
  guidance?: string;     // 该学科专属设计准则，追加到系统提示词（仅本学科生效，不污染其它学科）
}

// 顶部（天花）设计准则——移植自「部分顶部设计师」skill 的黄金律与匹配逻辑。
const CEILING_GUIDANCE = `【顶部设计准则（第五立面）】
- 顶·墙·地三选一做主角：若墙/展品/地面已够丰富，顶部应"消失"（平整石膏板/裸顶涂黑）；空间偏简洁时顶部才挺身成主角（异形/灯线网格/藻井/全 LED 屏）。永远只 1 个绝对焦点，不堆砌。
- 层高是硬约束（务必尊重单元净空层高 ceilingH）：<3m 别选藻井/满吊跌级（压抑）；3–4.5m 仅平顶+灯槽+局部跌级；4.5–6m 可跌级/折面/拱形/简化藻井；>6m 才放完整穹顶/大装置/完整传统藻井。层高不足用浅色+灯槽反光、格栅不做满来"撑"。
- 古建等级与对位：藻井/和玺彩画仅用于最高礼制位（神位/镇馆之宝正上方）；民居地域顶要"对得上"（徽派月梁、苏式轩顶、北方椽望，勿混搭）；无真文物/非皇家场合勿僭越藻井。
- 顶呼应叙事：序厅→穹顶/悬浮顶（仪式向上）；主展厅→静谧背景（格栅/平顶让焦点落展品）；沉浸区→包裹（LED 屏/投影/藻井）；过渡→线性流动（带状顶引导动线）。
- 造价占比 15–25% 为健康，机电（喷淋/烟感/风口/检修口、最小下吊约 200mm）须与造型协调。
- 选型先过层高门槛，再按"馆类型 + 地域 + 层高 + 预算"取最契合者；务必尊重 02 已定的单元层高与顶部说明。`;

const DESCRIPTORS: Record<string, MatchDescriptor> = {
  exhibit_design: {
    roleLabel: "展品展项陈列", logLabel: "展品展项", materialsLabel: "展品展项清单",
    groups: EXHIBIT_GROUPS, buildDefaultConfig: buildDefaultExhibitItemConfig,
  },
  wall_design: {
    roleLabel: "展立面（展墙）", logLabel: "展立面", materialsLabel: "展立面参考资料 / 材质样册",
    groups: WALL_GROUPS, buildDefaultConfig: buildDefaultWallDesignConfig,
  },
  graphic_design: {
    roleLabel: "展示平面图形", logLabel: "展示平面", materialsLabel: "平面 / 版式 / VI 参考资料",
    groups: GRAPHIC_GROUPS, buildDefaultConfig: buildDefaultGraphicDesignConfig,
  },
  lighting_design: {
    roleLabel: "灯光照明", logLabel: "灯光照明", materialsLabel: "灯光 / 点位 / 照明参考资料",
    groups: LIGHTING_GROUPS, buildDefaultConfig: buildDefaultLightingDesignConfig,
  },
  digital_design: {
    roleLabel: "多媒体互动展项", logLabel: "多媒体互动", materialsLabel: "多媒体 / 技术 / 设备参考资料",
    groups: MULTIMEDIA_GROUPS, buildDefaultConfig: buildDefaultMultimediaDesignConfig,
  },
  ceiling_design: {
    roleLabel: "顶部（天花/吊顶）造型", logLabel: "顶部设计", materialsLabel: "顶部 / 天花参考资料",
    guidance: CEILING_GUIDANCE,
    groups: CEILING_GROUPS, buildDefaultConfig: buildDefaultCeilingDesignConfig,
    granularity: "unit",
  },
};

export function supportsAutoMatch(disciplineId: string): boolean {
  return disciplineId in DESCRIPTORS;
}

async function runDesignAutoMatch(
  projectId: string,
  descriptor: MatchDescriptor,
  modelOverride: ModelOverride | undefined,
  areaConfig?: AreaSizeConfig,
  spaceCondition?: SpaceConditionConfig,
  archCondition?: ArchConditionConfig,
  styleDescConfig?: StyleDescConfig,
  materials?: UploadedMaterial[],
  globalStyleDesc?: string,
  onStream?: AgentStreamCallback
): Promise<DesignConfig> {
  if (!modelOverride?.apiKey) {
    throw new Error("AI 智能匹配需要配置模型 API Key，请先在运行参数中填写。");
  }

  const project = db.getProject(projectId);
  if (!project) throw new Error("Project not found");
  const curationOutput = db.getOutput(projectId, "curation");
  if (!curationOutput?.content) throw new Error("策划大纲尚未生成，请先完成 Stage 01");
  const curationData = curationOutput.content as CurationData;

  const emit = (type: "log" | "chunk", text: string) => onStream?.({ type, text });
  emit("log", `[${descriptor.logLabel}·AI匹配] 启动，综合布展大纲 / 空间条件 / 风格设定 / 上传资料...`);

  const keys = db.getApiKeys();
  const effectiveKeys = {
    ...keys,
    [modelOverride.provider]: modelOverride.apiKey,
    ...(modelOverride.apiBase ? { [`${modelOverride.provider}_base`]: modelOverride.apiBase } : {}),
  } as ApiKeyStore;

  const name        = curationData.name ?? "展馆";
  const theme       = curationData.theme ?? "";
  const positioning = curationData.positioning ?? "";
  const isUnitLevel = descriptor.granularity === "unit";
  const nodeWord    = isUnitLevel ? "单元" : "组";
  const hierarchyText = buildHierarchyText(curationData, areaConfig, spaceCondition, archCondition, styleDescConfig);
  const skeleton    = isUnitLevel
    ? buildUnitMatchSkeleton(curationData, descriptor.groups)
    : buildMatchSkeleton(curationData, descriptor.groups);
  const libraryText = optionLibraryText(descriptor.groups);
  const materialsText = formatMaterialsForPrompt(materials);
  const materialsBlock = materialsText
    ? `\n【用户上传的${descriptor.materialsLabel}（须优先据此匹配）】\n${materialsText}\n`
    : "";
  const styleNote = globalStyleDesc?.trim()
    ? `\n【整体风格细节描述（全局偏好）】\n${globalStyleDesc.trim()}\n`
    : "";

  const ruleLine = descriptor.groups
    .map((g) => `${g.title}(${g.field},${g.max === 1 ? "1" : "≤" + g.max})`)
    .join("、");

  const unitNote = isUnitLevel
    ? `（注意：本学科「只划分到单元」，每个单元给出一套配置，单元下各组共享，以保持空间整体连贯）`
    : "";
  const systemPrompt = `你是一位顶级博物馆${descriptor.roleLabel}策划专家。你的任务是：依据每个部分/单元/组的内容大纲、布展大纲、展示空间条件与部分风格设定，并结合用户上传的资料，从给定的菜单库中为每个${nodeWord}挑选最合适的配置参数（仅返回选项 id）${unitNote}。只返回标准 JSON，不加任何解释或 Markdown 代码块。${descriptor.guidance ? "\n\n" + descriptor.guidance : ""}`;

  const userPrompt = `【展馆信息】
名称：${name} | 主题：${theme} | 定位：${positioning}
${materialsBlock}${styleNote}
【三级策展架构（含内容大纲 / 布展大纲 / 空间条件 / 风格调性）】
${hierarchyText}

【可选菜单库（务必只使用下列选项 id）】
${libraryText}

【匹配规则】
- 为「JSON 骨架」中出现的每一个${nodeWord}匹配配置：${ruleLine}。${isUnitLevel ? "本学科按单元统一配置，单元下各组共享同一套，请综合该单元各组内容给出最连贯的选择。" : ""}
- 选择须紧扣该节点的内容大纲与布展大纲，并与部分风格调性、空间条件协调；优先采纳上传资料中的诉求。
- 数组元素只能是上面菜单库中的选项 id（如 "${descriptor.groups[0]?.options[0]?.id ?? "ID-1"}"），不得自造 id；超出数量上限的请取最契合的若干项。
- custom 字段填写该${nodeWord}需特别说明、但菜单未覆盖的设定需求（可为空字符串）。
- 不要遗漏任何${nodeWord}，严格使用骨架中的 areaId / unitId${isUnitLevel ? "" : " / 组 id"} 作为键。

【输出规范】只返回 JSON，结构严格如下（值替换为实际选择）：
${skeleton}`;

  const onToken = onStream ? (chunk: string) => emit("chunk", chunk) : undefined;
  emit("log", `[${descriptor.logLabel}·AI匹配] 调用 ${modelOverride.provider} / ${modelOverride.modelName}...`);
  const responseText = await callLLM(
    modelOverride.provider, modelOverride.modelName,
    systemPrompt, userPrompt,
    0.4, 8000, effectiveKeys, onToken, materialsToImages(materials)
  );

  let jsonStr = responseText.trim();
  if (jsonStr.includes("```")) {
    const m = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (m) jsonStr = m[1].trim();
  }
  if (!jsonStr.startsWith("{")) {
    const first = jsonStr.indexOf("{"), last = jsonStr.lastIndexOf("}");
    if (first >= 0 && last > first) jsonStr = jsonStr.slice(first, last + 1);
  }

  // LLM 返回的匹配 JSON（结构未受信任）：areas → units → (subPartitions →) 原始匹配节点。
  interface ParsedUnitNode {
    subPartitions?: Record<string, Record<string, unknown>>;
    [field: string]: unknown;
  }
  interface ParsedMatch {
    areas?: Record<string, { units?: Record<string, ParsedUnitNode> }>;
  }
  let parsed: ParsedMatch;
  try {
    parsed = JSON.parse(jsonStr);
    emit("log", `[${descriptor.logLabel}·AI匹配] ✅ 解析成功，正在校验选项...`);
  } catch (e: unknown) {
    throw new Error(`AI 匹配结果解析失败：${errorMessage(e)}`);
  }

  // 以默认骨架为基底，逐节点写入经校验的选择（保证结构完整、id 合法）。
  const config = descriptor.buildDefaultConfig(curationData);
  for (const area of curationData.areas ?? []) {
    for (const unit of area.units ?? []) {
      if (isUnitLevel) {
        // 单元级：整套写在单元节点上，单元下各组共享。
        const raw = parsed?.areas?.[area.id]?.units?.[unit.id];
        if (raw) {
          config.areas[area.id].units[unit.id] = sanitizeMatchNode(raw, descriptor.groups);
        }
        continue;
      }
      for (const sp of effectiveSubPartitions(unit)) {
        const raw = parsed?.areas?.[area.id]?.units?.[unit.id]?.subPartitions?.[sp.id];
        if (raw) {
          (config.areas[area.id].units[unit.id] as SubPartitionUnitNode).subPartitions[sp.id] =
            sanitizeMatchNode(raw, descriptor.groups);
        }
      }
    }
  }
  if (materials?.length) config.materials = materials;

  emit("log", `[${descriptor.logLabel}·AI匹配] 完成，已生成各${nodeWord}配置，请复核或微调。`);
  return config;
}

export async function runSubAgentAutoMatch(
  projectId: string,
  disciplineId: string,
  modelOverride: ModelOverride | undefined,
  areaConfig?: AreaSizeConfig,
  spaceCondition?: SpaceConditionConfig,
  archCondition?: ArchConditionConfig,
  styleDescConfig?: StyleDescConfig,
  materials?: UploadedMaterial[],
  globalStyleDesc?: string,
  onStream?: AgentStreamCallback
): Promise<DesignConfig> {
  const descriptor = DESCRIPTORS[disciplineId];
  if (!descriptor) throw new Error(`暂不支持该子 Agent 的 AI 匹配：${disciplineId}`);
  return runDesignAutoMatch(
    projectId, descriptor, modelOverride,
    areaConfig, spaceCondition, archCondition, styleDescConfig,
    materials, globalStyleDesc, onStream
  );
}

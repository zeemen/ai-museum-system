import { db, ApiKeyStore } from "./db";
import { callLLM, AgentStreamCallback, ModelOverride } from "./agentRunner";
import { getMethodology } from "./methodologies";
import { materialsToImages } from "./modelResolve";
import { errorMessage } from "./errors";
import type { CurationData, CurationArea, CurationUnit, CurationSubPartition, CurationExhibit } from "./curationTypes";
import type { AreaSizeConfig } from "./areaSizeTypes";
import type { SpaceConditionConfig } from "./spaceConditionOptions";
import { formatConditionForPrompt } from "./spaceConditionOptions";
import type { ArchConditionConfig } from "./archConditionOptions";
import { formatArchConditionForPrompt } from "./archConditionOptions";
import type { StyleDescConfig } from "./styleDescTypes";
import { getNodeStyleText } from "./styleDescTypes";
import type { ExhibitItemConfig } from "./exhibitItemOptions";
import { formatExhibitForPrompt } from "./exhibitItemOptions";
import { formatMaterialsForPrompt } from "./designMatchTypes";
import type { WallDesignConfig } from "./wallDesignOptions";
import { formatWallForPrompt } from "./wallDesignOptions";
import type { LightingDesignConfig } from "./lightingDesignOptions";
import { formatLightingForPrompt } from "./lightingDesignOptions";
import type { MultimediaDesignConfig } from "./multimediaDesignOptions";
import { formatMultimediaForPrompt } from "./multimediaDesignOptions";
export { SPACE_DISCIPLINES, type DisciplineId } from "./spaceDisciplines";
import { SPACE_DISCIPLINES, DisciplineId } from "./spaceDisciplines";

export interface SpaceNodeOutput   { content: string }
export interface SpaceUnitOutput   extends SpaceNodeOutput { subPartitions: Record<string, SpaceNodeOutput> }
export interface SpaceAreaOutput   extends SpaceNodeOutput { units: Record<string, SpaceUnitOutput> }
export interface SpaceSubAgentOutput {
  discipline: DisciplineId;
  areas: Record<string, SpaceAreaOutput>;
  updatedAt: string;
}

const DISCIPLINE_INSTRUCTIONS: Record<DisciplineId, string> = {
  master_design:  "空间总体布局与流线规划，包含净高、开间进深尺寸、参观流线宽度与走向、空间序列节奏、功能分区关系、天花/地面/隔断选材及整体氛围基调。",
  exhibit_design: "展品展项陈列设计，包含展柜类型与尺寸规格、重点展项设备类型、展台/底座设计、实物/模型陈列方式、核心互动体验装置的外观与结构形式。",
  wall_design:    "展立面材质与造型设计，包含墙体主材料（名称、颜色、纹理、工艺参数）、造型语言（线条/肌理/浮雕）、墙面分隔模数、细节节点与特色造型墙设计说明。",
  digital_design: "多媒体互动系统设计，包含影像/投影系统（设备规格、分辨率、台数与融合方式）、互动感应系统（传感器类型、交互逻辑）、声音系统及特效技术（全息/AR/裸眼3D）。",
  lighting_design:"灯光照明设计，包含基础照度（lux）与色温（K）参数、重点照明方式（射灯角度/显指Ra）、特效动态光（呼吸/追色/渐变）、灯具安装方式、特殊场景灯光描述。",
};

// ─── Shared hierarchy / skeleton builders ─────────────────────────────────────
//
// 每个节点（展区/单元/子分区）均向子 Agent 提供两份大纲作为输入：
//   · contentOutline = 内容大纲（展示内容与叙事要点）
//   · content        = 布展大纲（布展、陈列与空间形式要求）
// 子 Agent 必须逐节点对应并落实这两份大纲。

type SpConfigFormatter = (areaId: string, unitId: string, spId: string) => string;

interface HierarchyOptions {
  showExhibits?: boolean;          // master_design / 通用规程在展区级展示 ★重点展项
  spConfig?: SpConfigFormatter;    // 子分区级专项配置行（展品/展立面/平面/灯光/多媒体）
}

// 渲染单个节点的「内容大纲 / 布展大纲」输入块
function nodeOutlineBlock(node: { content?: string; contentOutline?: string }, indent: string, max: number): string {
  const co = (node?.contentOutline ?? "").trim();
  const ct = (node?.content ?? "").trim();
  const lines: string[] = [];
  if (co) lines.push(`${indent}内容大纲: ${co.slice(0, max)}`);
  if (ct) lines.push(`${indent}布展大纲: ${ct.slice(0, max)}`);
  return lines.length ? "\n" + lines.join("\n") : "";
}

export function buildHierarchyText(
  curationData: CurationData,
  areaConfig?: AreaSizeConfig,
  spaceCondition?: SpaceConditionConfig,
  archCondition?: ArchConditionConfig,
  styleDescConfig?: StyleDescConfig,
  opts: HierarchyOptions = {}
): string {
  const areas: CurationArea[] = curationData.areas ?? [];
  return areas.map((area: CurationArea) => {
    const areaSize    = areaConfig?.areas[area.id]?.area;
    const areaSizeStr = areaSize ? `面积${areaSize}m²` : "";
    const areaCond    = spaceCondition?.areas[area.id];
    const condStr     = areaCond ? formatConditionForPrompt(areaCond) : "";
    const areaArch    = archCondition?.areas[area.id];
    const archStr     = areaArch ? `建筑条件: ${formatArchConditionForPrompt(areaArch)}` : "";
    const areaStyleNode = styleDescConfig?.areas[area.id]?.style;
    const areaStyleText = areaStyleNode ? getNodeStyleText(areaStyleNode) : "";
    const areaStyleStr  = areaStyleText ? `风格调性: ${areaStyleText.slice(0, 200)}` : "";
    const contextLine   = [areaSizeStr, condStr, archStr, areaStyleStr].filter(Boolean).join(" | ");

    const exhibitLines = opts.showExhibits
      ? (area.exhibits ?? []).map((ex: CurationExhibit) =>
          `    ★ 重点展项"${ex.title}"：${(ex.content ?? "").slice(0, 80)}`
        ).join("\n")
      : "";

    const unitLines = (area.units ?? []).map((unit: CurationUnit) => {
      const unitSize      = areaConfig?.areas[area.id]?.units[unit.id]?.area;
      const unitSizeStr   = unitSize ? ` ${unitSize}m²` : "";
      const unitStyleNode = styleDescConfig?.areas[area.id]?.units[unit.id]?.style;
      const unitStyleText = unitStyleNode ? getNodeStyleText(unitStyleNode) : "";
      const unitStyleStr  = unitStyleText ? ` 风格: ${unitStyleText.slice(0, 100)}` : "";

      const realSps: CurationSubPartition[] = unit.subPartitions ?? [];
      const spLines = realSps.map((sp: CurationSubPartition) => {
        const spSize      = areaConfig?.areas[area.id]?.units[unit.id]?.subPartitions[sp.id]?.area;
        const spSizeStr   = spSize ? ` ${spSize}m²` : "";
        const spStyleNode = styleDescConfig?.areas[area.id]?.units[unit.id]?.subPartitions[sp.id];
        const spStyleText = spStyleNode ? getNodeStyleText(spStyleNode) : "";
        const spStyleStr  = spStyleText ? ` 风格: ${spStyleText.slice(0, 80)}` : "";
        const cfgStr      = opts.spConfig ? opts.spConfig(area.id, unit.id, sp.id) : "";
        return `      · [${sp.id}]"${sp.title}"${spSizeStr}${spStyleStr}${cfgStr}${nodeOutlineBlock(sp, "        ", 120)}`;
      }).join("\n");

      // 单元未细分子分区时，该单元视同子分区：专项配置注入到单元行（id=单元 id）。
      const unitCfgStr = realSps.length === 0 && opts.spConfig
        ? opts.spConfig(area.id, unit.id, unit.id)
        : "";

      return `    ▸ [${unit.id}]"${unit.title}"${unitSizeStr}${unitStyleStr}${unitCfgStr}${nodeOutlineBlock(unit, "      ", 150)}${spLines ? "\n" + spLines : ""}`;
    }).join("\n");

    return `  【展区 ${area.id}】"${area.title}" 整体风格:${area.style}
  条件参数: ${contextLine || "无特殊参数"}${nodeOutlineBlock(area, "  ", 200)}
${exhibitLines ? exhibitLines + "\n" : ""}${unitLines}`;
  }).join("\n\n");
}

function buildJsonSkeleton(curationData: CurationData): string {
  const areas: CurationArea[] = curationData.areas ?? [];
  return "{\n" + areas.map((area: CurationArea) => {
    const unitEntries = (area.units ?? []).map((unit: CurationUnit) => {
      const spEntries = (unit.subPartitions ?? []).map((sp: CurationSubPartition) =>
        `          "${sp.id}": { "content": "..." }`
      ).join(",\n");
      return `      "${unit.id}": {\n        "content": "...",\n        "subPartitions": {\n${spEntries}\n        }\n      }`;
    }).join(",\n");
    return `  "${area.id}": {\n    "content": "...",\n    "units": {\n${unitEntries}\n    }\n  }`;
  }).join(",\n") + "\n}";
}

function totalAreaLineOf(areaConfig?: AreaSizeConfig): string {
  return areaConfig?.totalExhibitionArea ? `总布展面积：${areaConfig.totalExhibitionArea}m²\n` : "";
}

// 内容/布展大纲对应要求 — 注入到每个子 Agent 提示词，强约束逐节点落实
const OUTLINE_CONTRACT = `【内容大纲 / 布展大纲 对应要求（强约束）】
上述每个展区/单元/子分区均附「内容大纲」（展示内容与叙事要点）与「布展大纲」（布展、陈列与空间形式要求）。你的专项设计必须逐一对应、落实到每个节点的内容大纲与布展大纲，做到：内容不偏离、布展形式不冲突、层级一一对应、不遗漏任何节点。`;

// ─── Specialized prompt for master_design ─────────────────────────────────────

function buildMasterDesignPrompt(
  curationData: CurationData,
  areaConfig?: AreaSizeConfig,
  spaceCondition?: SpaceConditionConfig,
  archCondition?: ArchConditionConfig,
  styleDescConfig?: StyleDescConfig
): string {
  const name        = curationData.name        ?? "展馆";
  const theme       = curationData.theme       ?? "";
  const positioning = curationData.positioning ?? "";

  const hierarchyText = buildHierarchyText(curationData, areaConfig, spaceCondition, archCondition, styleDescConfig, { showExhibits: true });
  const jsonSkeleton  = buildJsonSkeleton(curationData);
  const totalAreaLine = totalAreaLineOf(areaConfig);

  return `你是一位资深展馆主案设计师，为展馆"${name}"制定各展区/单元/子分区的空间设计方案文字描述。

【展馆信息】
名称：${name} | 主题：${theme} | 定位：${positioning}
${totalAreaLine}
【三级策展架构与设计约束】
${hierarchyText}

${OUTLINE_CONTRACT}

【生成任务说明】
你的输出将直接作为效果图生成提示词的「空间设计部分」，须综合运用以上所有输入维度（建筑条件、面积分配、布展形态、风格调性、策展内容），为每个层级撰写可视化、参数化的空间设计描述。

【各层级输出要求】
- 展区 content（≥300字）：完整描述整体空间布局逻辑与动线组织方式、主材料体系（含品名、规格、工艺）、净高/开间尺寸、天花/地面/隔断界面处理、主要功能分区关系、整体光环境基调与特色氛围节点；描述应连贯成段，可直接作为空间效果图提示词使用
- 单元 content（≥150字）：描述该单元的空间形式特征、材质界面、陈设与展具构成方式、局部光环境、与相邻单元的关系及过渡方式
- 子分区 content（≥100字）：聚焦于微空间造型特征、材质细节、光环境描述，以及该分区在整体叙事序列中的空间角色

【输出规范】
- 只返回JSON，不加任何解释或Markdown代码块
- 描述需具体可视化，避免泛泛而谈，必须包含材质名称、尺寸数值、色调描述

【JSON结构（严格照此格式）】
${jsonSkeleton}`;
}

// ─── Specialized prompt for exhibit_design ────────────────────────────────────

function buildExhibitDesignPrompt(
  curationData: CurationData,
  areaConfig?: AreaSizeConfig,
  spaceCondition?: SpaceConditionConfig,
  archCondition?: ArchConditionConfig,
  styleDescConfig?: StyleDescConfig,
  exhibitConfig?: ExhibitItemConfig
): string {
  const name        = curationData.name        ?? "展馆";
  const theme       = curationData.theme       ?? "";
  const positioning = curationData.positioning ?? "";

  const hierarchyText = buildHierarchyText(curationData, areaConfig, spaceCondition, archCondition, styleDescConfig, {
    spConfig: (a, u, s) => {
      const cfg = exhibitConfig?.areas[a]?.units[u]?.subPartitions[s];
      return cfg ? `\n          展品展项配置: ${formatExhibitForPrompt(cfg)}` : "";
    },
  });
  const jsonSkeleton  = buildJsonSkeleton(curationData);
  const totalAreaLine = totalAreaLineOf(areaConfig);
  const materialsText = formatMaterialsForPrompt(exhibitConfig?.materials);
  const materialsBlock = materialsText
    ? `\n【用户上传的展品展项清单 / 参考资料（须优先采纳并落实到对应展区/单元/子分区）】\n${materialsText}\n`
    : "";

  return `你是一位顶级博物馆展品展项陈列设计师，为展馆"${name}"制定各展区/单元/子分区的展品陈列方案与展柜设计说明。

【展馆信息】
名称：${name} | 主题：${theme} | 定位：${positioning}
${totalAreaLine}${materialsBlock}
【三级策展架构与展品展项配置】
${hierarchyText}

${OUTLINE_CONTRACT}

【生成任务说明】
你的输出将直接作为效果图生成提示词的「展品展项部分」，须综合运用以上所有输入维度（用户选定的陈列方式、展品类型、展柜载体、氛围情绪、照明方案、多媒体介入），为每个层级撰写专业、可视化的展品陈列设计方案。

【各层级输出要求】
- 展区 content（≥200字）：整体展品陈列方案，包含主要展品类别与组合关系、核心陈列语法、展柜布局与视线节奏、整体氛围调性与灯光基调；须以"可视化描述"方式输出，适合用于效果图生成
- 单元 content（≥150字）：该单元的展品组合与展柜设计，包含展柜类型/尺寸规格、重点展品陈列方式、展台底座材质与高度、局部照明与氛围营造、多媒体装置（如有）的形式说明
- 子分区 content（≥100字）：依据用户选定的展品展项配置，描述该分区的展柜具体形式、展品摆放细节、灯光处理方式及多媒体介入手段；措辞须具体可视化，含材质名称、尺寸参数与色调描述

【输出规范】
- 只返回JSON，不加任何解释或Markdown代码块
- 描述需专业具体，必须体现用户选定的陈列方式、展柜类型与照明方案

【JSON结构（严格照此格式）】
${jsonSkeleton}`;
}

// ─── Specialized prompt for wall_design ──────────────────────────────────────

function buildWallDesignPrompt(
  curationData: CurationData,
  areaConfig?: AreaSizeConfig,
  spaceCondition?: SpaceConditionConfig,
  archCondition?: ArchConditionConfig,
  styleDescConfig?: StyleDescConfig,
  wallConfig?: WallDesignConfig
): string {
  const name        = curationData.name        ?? "展馆";
  const theme       = curationData.theme       ?? "";
  const positioning = curationData.positioning ?? "";

  const hierarchyText = buildHierarchyText(curationData, areaConfig, spaceCondition, archCondition, styleDescConfig, {
    spConfig: (a, u, s) => {
      const cfg = wallConfig?.areas[a]?.units[u]?.subPartitions[s];
      return cfg ? `\n          展立面配置: ${formatWallForPrompt(cfg)}` : "";
    },
  });
  const jsonSkeleton  = buildJsonSkeleton(curationData);
  const totalAreaLine = totalAreaLineOf(areaConfig);
  const materialsText = formatMaterialsForPrompt(wallConfig?.materials);
  const materialsBlock = materialsText
    ? `\n【用户上传的展立面参考资料 / 材质样册（须优先采纳并落实到对应展区/单元/子分区）】\n${materialsText}\n`
    : "";

  return `你是一位顶级博物馆展立面（展墙）设计师，为展馆"${name}"制定各展区/单元/子分区的展墙材质、造型与版式设计方案。

【展馆信息】
名称：${name} | 主题：${theme} | 定位：${positioning}
${totalAreaLine}${materialsBlock}
【三级策展架构与展立面配置】
${hierarchyText}

${OUTLINE_CONTRACT}

【生成任务说明】
你的输出将直接作为效果图生成提示词的「展立面部分」，须综合运用以上所有输入维度（用户选定的造型结构、主材质、辅材肌理、层次版式、灯光整合、氛围情绪），为每个层级撰写专业、可视化的展墙设计方案。

【各层级输出要求】
- 展区 content（≥200字）：整体展立面设计方案，包含主材料体系（品名、颜色、规格、工艺参数）、造型语言与模数关系、版式分区逻辑、灯光基调与特色造型墙设计；须以"可视化描述"方式输出，适合用于效果图生成
- 单元 content（≥150字）：该单元的展墙设计，包含墙面材质组合与收边细节、版式层次构成方式、嵌入展品/屏幕的处理方式、局部灯光与氛围营造
- 子分区 content（≥100字）：依据用户选定的展立面配置，描述该分区展墙的造型结构、材质细节、版式处理与灯光方案；措辞须具体可视化，含材质名称、尺寸参数与色调描述

【输出规范】
- 只返回JSON，不加任何解释或Markdown代码块
- 描述需专业具体，必须体现用户选定的造型形式、材质组合与灯光方案

【JSON结构（严格照此格式）】
${jsonSkeleton}`;
}

// ─── Specialized prompt for lighting_design ───────────────────────────────────

function buildLightingDesignPrompt(
  curationData: CurationData,
  areaConfig?: AreaSizeConfig,
  spaceCondition?: SpaceConditionConfig,
  archCondition?: ArchConditionConfig,
  styleDescConfig?: StyleDescConfig,
  lightingConfig?: LightingDesignConfig
): string {
  const name        = curationData.name        ?? "展馆";
  const theme       = curationData.theme       ?? "";
  const positioning = curationData.positioning ?? "";

  const hierarchyText = buildHierarchyText(curationData, areaConfig, spaceCondition, archCondition, styleDescConfig, {
    spConfig: (a, u, s) => {
      const cfg = lightingConfig?.areas[a]?.units[u]?.subPartitions[s];
      return cfg ? `\n          灯光照明配置: ${formatLightingForPrompt(cfg)}` : "";
    },
  });
  const jsonSkeleton  = buildJsonSkeleton(curationData);
  const totalAreaLine = totalAreaLineOf(areaConfig);
  const materialsText = formatMaterialsForPrompt(lightingConfig?.materials);
  const materialsBlock = materialsText
    ? `\n【用户上传的灯光 / 点位 / 照明参考资料（须优先采纳并落实到对应展区/单元/子分区）】\n${materialsText}\n`
    : "";

  return `你是一位顶级博物馆展馆灯光照明设计师，为展馆"${name}"制定各展区/单元/子分区的专业照明方案。

【展馆信息】
名称：${name} | 主题：${theme} | 定位：${positioning}
${totalAreaLine}${materialsBlock}
【三级策展架构与灯光照明配置】
${hierarchyText}

${OUTLINE_CONTRACT}

【生成任务说明】
你的输出将直接作为效果图生成提示词的「灯光照明部分」，须综合运用以上所有输入维度（用户选定的环境光层次、重点照明方式、氛围光手法、灯具形态、色温显色品质、特殊照明技法、氛围情绪），为每个层级撰写专业、可视化的照明设计方案。

【各层级输出要求】
- 展区 content（≥200字）：整体照明设计方案，包含环境照度（lux参数）与色温（K参数）体系、重点照明方式（射灯角度/光束角/显色指数Ra）、氛围光手法（灯带/灯槽/特效光）、灯具类型与安装方式、特殊场景照明描述；须以"可视化描述"方式输出，适合用于效果图生成
- 单元 content（≥150字）：该单元的照明设计，包含照度层次分配、重点展品照明处理、灯具安装细节、色温一致性控制、局部特殊效果照明描述
- 子分区 content（≥100字）：依据用户选定的灯光照明配置，描述该分区的具体照度参数、灯具型号类型、光束角度、色温显色参数及特殊照明技法；措辞须具体可视化，含lux数值、色温K值与Ra显色指数

【输出规范】
- 只返回JSON，不加任何解释或Markdown代码块
- 描述需专业具体，必须体现用户选定的环境光层次、照明方式与特殊技法参数

【JSON结构（严格照此格式）】
${jsonSkeleton}`;
}

// ─── Specialized prompt for digital_design (multimedia) ───────────────────────

function buildMultimediaDesignPrompt(
  curationData: CurationData,
  areaConfig?: AreaSizeConfig,
  spaceCondition?: SpaceConditionConfig,
  archCondition?: ArchConditionConfig,
  styleDescConfig?: StyleDescConfig,
  multimediaConfig?: MultimediaDesignConfig
): string {
  const name        = curationData.name        ?? "展馆";
  const theme       = curationData.theme       ?? "";
  const positioning = curationData.positioning ?? "";

  const hierarchyText = buildHierarchyText(curationData, areaConfig, spaceCondition, archCondition, styleDescConfig, {
    spConfig: (a, u, s) => {
      const cfg = multimediaConfig?.areas[a]?.units[u]?.subPartitions[s];
      return cfg ? `\n          多媒体展项配置: ${formatMultimediaForPrompt(cfg)}` : "";
    },
  });
  const jsonSkeleton  = buildJsonSkeleton(curationData);
  const totalAreaLine = totalAreaLineOf(areaConfig);
  const materialsText = formatMaterialsForPrompt(multimediaConfig?.materials);
  const materialsBlock = materialsText
    ? `\n【用户上传的多媒体 / 技术 / 设备参考资料（须优先采纳并落实到对应展区/单元/子分区）】\n${materialsText}\n`
    : "";

  return `你是一位顶级博物馆多媒体互动展项设计师，为展馆"${name}"制定各展区/单元/子分区的多媒体展项系统设计方案。

【展馆信息】
名称：${name} | 主题：${theme} | 定位：${positioning}
${totalAreaLine}${materialsBlock}
【三级策展架构与多媒体展项配置】
${hierarchyText}

${OUTLINE_CONTRACT}

【生成任务说明】
你的输出将直接作为效果图生成提示词的「多媒体展项部分」，须综合运用以上所有输入维度（用户选定的影像显示载体、投影互动类型、沉浸空间形式、XR虚拟现实方式、AI智能交互、机械装置类型、氛围情绪），为每个层级撰写专业、可视化的多媒体展项系统设计方案。

【各层级输出要求】
- 展区 content（≥200字）：整体多媒体展项系统方案，包含主要展项类型选择逻辑、技术集成方式、空间叙事配合关系、互动流线设计、核心技术规格参数（屏幕尺寸/分辨率/投影流明/追踪精度）、氛围整体基调；须以"可视化描述"方式输出，适合用于效果图生成
- 单元 content（≥150字）：该单元的多媒体展项设计，包含具体展项类型与安装方式、交互逻辑流程、技术规格说明、与相邻单元的联动关系、内容更新维护考虑
- 子分区 content（≥100字）：依据用户选定的多媒体展项配置，描述该分区的具体展项形式、技术实现方式、交互体验描述、设备布局与观众体验流程；措辞须具体可视化，含设备规格、交互方式与体验氛围描述

【输出规范】
- 只返回JSON，不加任何解释或Markdown代码块
- 描述需专业具体，必须体现用户选定的展项类型、技术方案与交互逻辑

【JSON结构（严格照此格式）】
${jsonSkeleton}`;
}

// ─── Generic discipline prompt ─────────────────────────────────────────────────

function buildPrompt(disciplineId: DisciplineId, curationData: CurationData, areaConfig?: AreaSizeConfig, spaceCondition?: SpaceConditionConfig, archCondition?: ArchConditionConfig, styleDescConfig?: StyleDescConfig): string {
  const discipline = SPACE_DISCIPLINES.find(d => d.id === disciplineId)!;
  const name        = curationData.name        ?? "展馆";
  const theme       = curationData.theme       ?? "";
  const positioning = curationData.positioning ?? "";

  const hierarchyText = buildHierarchyText(curationData, areaConfig, spaceCondition, archCondition, styleDescConfig, { showExhibits: true });
  const jsonSkeleton  = buildJsonSkeleton(curationData);
  const totalAreaLine = totalAreaLineOf(areaConfig);

  return `你是一位资深的展馆${discipline.role}，参与展馆"${name}"的展陈设计。

【展馆基础信息】
名称：${name} | 主题：${theme} | 定位：${positioning}
${totalAreaLine}
【策展三级架构（含面积分配）】
${hierarchyText}

${OUTLINE_CONTRACT}

【你的专项设计任务】
针对上述每个展区、每个展示单元、每个三级子分区，分别提供详细的「${DISCIPLINE_INSTRUCTIONS[disciplineId]}」

【输出规范】
- 展区 content：不少于200字，须包含具体技术参数、材料名称或数值尺寸
- 单元 content：不少于150字，描述该单元的专项设计方案
- 子分区 content：不少于100字，落地描述该分区的设计细节
- 只返回JSON，不加任何解释或Markdown代码块

【JSON结构（严格照此格式）】
${jsonSkeleton}`;
}

function buildMockAreas(curationData: CurationData, label: string): Record<string, SpaceAreaOutput> {
  const result: Record<string, SpaceAreaOutput> = {};
  for (const area of (curationData.areas ?? [])) {
    const units: Record<string, SpaceUnitOutput> = {};
    for (const unit of (area.units ?? [])) {
      const subPartitions: Record<string, SpaceNodeOutput> = {};
      for (const sp of (unit.subPartitions ?? [])) {
        subPartitions[sp.id] = {
          content: `${label}设计（${sp.title}）：该子分区的${label}专项说明，涵盖材质选型、尺寸参数、工艺节点与视觉效果定义，确保与"${sp.style}"风格设定高度吻合。`,
        };
      }
      units[unit.id] = {
        content: `${label}设计（${unit.title}）：该展示单元的${label}整体方案，结合"${unit.style}"风格进行专项设计，明确空间尺度控制、界面材质处理与功能分区布局逻辑。`,
        subPartitions,
      };
    }
    result[area.id] = {
      content: `${label}设计（${area.title}）：该展区${label}总体方案，以"${area.style}"为核心风格语言，从宏观流线到细节节点进行系统性设计，确保空间氛围与展示主题高度统一、技术实施路径清晰可落地。`,
      units,
    };
  }
  return result;
}

export async function runSpaceSubAgent(
  projectId: string,
  disciplineId: DisciplineId,
  modelOverride?: ModelOverride,
  onStream?: AgentStreamCallback,
  areaConfig?: AreaSizeConfig,
  spaceCondition?: SpaceConditionConfig,
  archCondition?: ArchConditionConfig,
  styleDescConfig?: StyleDescConfig,
  exhibitConfig?: ExhibitItemConfig,
  wallConfig?: WallDesignConfig,
  lightingConfig?: LightingDesignConfig,
  multimediaConfig?: MultimediaDesignConfig,
  globalStyleDesc?: string
): Promise<SpaceSubAgentOutput> {
  const project = db.getProject(projectId);
  if (!project) throw new Error("Project not found");

  const curationOutput = db.getOutput(projectId, "curation");
  if (!curationOutput?.content) throw new Error("策划大纲尚未生成，请先完成 Stage 01");

  const curationData = curationOutput.content as CurationData;
  const discipline   = SPACE_DISCIPLINES.find(d => d.id === disciplineId)!;
  const emit = (type: "log" | "chunk", text: string) => onStream?.({ type, text });

  emit("log", `[${discipline.label}] 子Agent 启动 — ${discipline.role}`);

  const keys = db.getApiKeys();
  const hasOverride       = !!modelOverride?.apiKey;
  const effectiveProvider = hasOverride ? modelOverride!.provider : "";
  const effectiveModel    = hasOverride ? modelOverride!.modelName : "";
  const effectiveKeys     = hasOverride
    ? ({
        ...keys,
        [modelOverride!.provider]: modelOverride!.apiKey,
        ...(modelOverride!.apiBase ? { [`${modelOverride!.provider}_base`]: modelOverride!.apiBase } : {}),
      } as ApiKeyStore)
    : keys;

  let areas: Record<string, SpaceAreaOutput>;

  if (hasOverride) {
    emit("log", `[${discipline.label}] 调用 ${effectiveProvider} / ${effectiveModel}...`);

    const systemPrompt =
      disciplineId === "master_design"
        ? `你是一位资深展馆主案设计师，擅长将建筑条件、策展内容与风格美学融合为可落地的空间设计方案，输出内容兼具文学性与技术参数，可直接用于效果图生成提示词。只返回标准JSON，不加任何解释或Markdown格式。`
        : disciplineId === "exhibit_design"
        ? `你是一位顶级博物馆展品展项陈列设计师，依据用户选定的陈列方式、展柜类型、照明方案等配置，生成专业可视化的展品陈列设计描述，可直接用于效果图生成提示词。只返回标准JSON，不加任何解释或Markdown格式。`
        : disciplineId === "wall_design"
        ? `你是一位顶级博物馆展立面（展墙）设计师，依据用户选定的造型结构、主材质、辅材肌理、层次版式、灯光整合等配置，生成专业可视化的展墙设计描述，可直接用于效果图生成提示词。只返回标准JSON，不加任何解释或Markdown格式。`
        : disciplineId === "lighting_design"
        ? `你是一位顶级博物馆展馆灯光照明设计师，依据用户选定的环境光层次、重点照明方式、氛围光手法、灯具形态、色温显色品质、特殊照明技法等配置，生成专业可视化的照明设计描述，含lux/K/Ra等技术参数，可直接用于效果图生成提示词。只返回标准JSON，不加任何解释或Markdown格式。`
        : disciplineId === "digital_design"
        ? `你是一位顶级博物馆多媒体互动展项设计师，依据用户选定的影像显示载体、投影互动类型、沉浸空间形式、XR体验方式、AI智能交互、机械装置类型等配置，生成专业可视化的多媒体展项系统设计描述，含技术规格参数与交互逻辑，可直接用于效果图生成提示词。只返回标准JSON，不加任何解释或Markdown格式。`
        : `你是一位资深展馆${discipline.role}，只返回标准JSON，不加任何解释或Markdown格式。`;
    const userPrompt =
      disciplineId === "master_design"
        ? buildMasterDesignPrompt(curationData, areaConfig, spaceCondition, archCondition, styleDescConfig)
        : disciplineId === "exhibit_design"
        ? buildExhibitDesignPrompt(curationData, areaConfig, spaceCondition, archCondition, styleDescConfig, exhibitConfig)
        : disciplineId === "wall_design"
        ? buildWallDesignPrompt(curationData, areaConfig, spaceCondition, archCondition, styleDescConfig, wallConfig)
        : disciplineId === "lighting_design"
        ? buildLightingDesignPrompt(curationData, areaConfig, spaceCondition, archCondition, styleDescConfig, lightingConfig)
        : disciplineId === "digital_design"
        ? buildMultimediaDesignPrompt(curationData, areaConfig, spaceCondition, archCondition, styleDescConfig, multimediaConfig)
        : buildPrompt(disciplineId, curationData, areaConfig, spaceCondition, archCondition, styleDescConfig);

    // Global「整体风格细节描述」— overall aesthetic preference applied across every level
    const styleNote = globalStyleDesc?.trim()
      ? `【整体风格细节描述（全局设计偏好，须贯穿所有展区/单元/子分区）】\n${globalStyleDesc.trim()}\n\n`
      : "";
    const finalUserPrompt = styleNote + userPrompt;
    const onToken      = onStream ? (chunk: string) => emit("chunk", chunk) : undefined;

    // 专项方法论 skill（随代码打包），注入系统提示词以提升专业度与一致性。
    const methodology = getMethodology(disciplineId);
    if (methodology) emit("log", `[${discipline.label}] 已加载方法论 skill（${methodology.length} 字）`);
    const systemPromptFinal = methodology
      ? `${systemPrompt}\n\n【专业方法论（务必内化并贯穿全程）】\n${methodology}`
      : systemPrompt;

    const disciplineMaterials =
      disciplineId === "exhibit_design" ? exhibitConfig?.materials
      : disciplineId === "wall_design" ? wallConfig?.materials
      : disciplineId === "lighting_design" ? lightingConfig?.materials
      : disciplineId === "digital_design" ? multimediaConfig?.materials
      : undefined;
    const responseText = await callLLM(
      effectiveProvider, effectiveModel,
      systemPromptFinal, finalUserPrompt,
      0.7, 12000, effectiveKeys, onToken, materialsToImages(disciplineMaterials)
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

    try {
      areas = JSON.parse(jsonStr);
      emit("log", `[${discipline.label}] ✅ 解析成功`);
    } catch (e: unknown) {
      emit("log", `[${discipline.label}] ⚠️ JSON解析失败，使用模板数据。原因: ${errorMessage(e)}`);
      areas = buildMockAreas(curationData, discipline.label);
    }
  } else {
    emit("log", `[${discipline.label}] 未配置 API Key，使用本地模板数据`);
    await new Promise(r => setTimeout(r, 600));
    areas = buildMockAreas(curationData, discipline.label);
    emit("log", `[${discipline.label}] 模板数据加载完成`);
  }

  // Merge into the shared space_design output
  const existing    = db.getOutput(projectId, "space_design");
  const merged: Record<string, unknown> = { ...((existing?.content ?? {}) as Record<string, unknown>), [disciplineId]: areas };
  db.saveOutput({
    id: `out_${projectId}_space_design`,
    projectId,
    stage: "space_design",
    type: "spatial",
    content: merged,
    isLocked: false,
    updatedAt: new Date().toISOString(),
  });

  // Mark project as "prompting" when all 6 disciplines have been run
  const completedCount = SPACE_DISCIPLINES.filter(d => merged[d.id]).length;
  if (completedCount === SPACE_DISCIPLINES.length) {
    const p = db.getProject(projectId);
    if (p) { p.status = "prompting"; db.saveProject(p); }
  }

  return { discipline: disciplineId, areas, updatedAt: new Date().toISOString() };
}

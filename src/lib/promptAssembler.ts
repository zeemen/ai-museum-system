// Client-safe — no server imports
import type { ArchConditionConfig } from "./archConditionOptions";
import { ARCH_DIMENSIONS, findArchOption, normalizeAreaArchCondition } from "./archConditionOptions";
import type { AreaSizeConfig } from "./areaSizeTypes";
import { effectiveSubPartitions, type EffectiveSubPartition } from "./effectiveSubPartitions";
import type { CurationData, CurationArea, CurationUnit } from "./curationTypes";
import { buildStylePrompt, formatZoneStyleForPrompt, findCategory, type ExhibitionStyleConfig } from "./exhibitionStyleOptions";
import { formatExhibitForPrompt, type ExhibitItemConfig } from "./exhibitItemOptions";
import { formatWallForPrompt, type WallDesignConfig } from "./wallDesignOptions";
import { formatCeilingForPrompt, type CeilingDesignConfig } from "./ceilingDesignOptions";
import { formatLightingForPrompt, type LightingDesignConfig } from "./lightingDesignOptions";
import { formatMultimediaForPrompt, type MultimediaDesignConfig } from "./multimediaDesignOptions";
import { titleBoardForIntegration, type TitleDesignConfig } from "./titleBoardOptions";
import { formatPrefaceForPrompt, type PrefaceDesignConfig } from "./prefaceDesignOptions";
import { formatGraphicForPrompt, type GraphicDesignConfig } from "./graphicDesignOptions";

// ─── Camera angle & aspect ratio options ──────────────────────────────────────

export const CAMERA_ANGLES = [
  { id: "eye_level",  label: "正视角透视",  en: "eye-level interior perspective, straight-on view" },
  { id: "wide_angle", label: "广角全景",    en: "wide-angle interior panoramic view, 24mm lens" },
  { id: "overhead",   label: "俯视全景",    en: "aerial top-down exhibition overview, bird's-eye view" },
  { id: "close_up",   label: "人眼近景",    en: "close-up human eye level view, standing person POV" },
  { id: "diagonal",   label: "45°斜角透视", en: "45-degree diagonal perspective, dynamic composition" },
] as const;

export const ASPECT_RATIOS = [
  { id: "16:9",  label: "16:9 宽屏" },
  { id: "4:3",   label: "4:3 标准" },
  { id: "1:1",   label: "1:1 方形" },
  { id: "3:2",   label: "3:2 摄影" },
  { id: "21:9",  label: "21:9 宽幅" },
] as const;

export const RESOLUTIONS = [
  { id: "2K", label: "2K 标清", en: "2K resolution" },
  { id: "4K", label: "4K 高清", en: "4K ultra resolution" },
  { id: "8K", label: "8K 超清", en: "8K ultra-detailed resolution" },
] as const;

export type ResolutionId = typeof RESOLUTIONS[number]["id"];

export type CameraAngleId = typeof CAMERA_ANGLES[number]["id"];

// ─── Interfaces ────────────────────────────────────────────────────────────────

// 组效果图（结构化）prompt 的固定 16 段结构，来源见注释。
export interface PromptComponents {
  areaCategory:      string; // 1 部分类型 (03)
  areaSubtype:       string; // 2 主题分类 (03)
  buildingStructure: string; // 3 建筑空间结构 (02)
  prefaceDesign:     string; // 3a 序厅设计 (04) — 仅序厅所在部分非空
  ceilingDesign:     string; // 3b 顶部设计 (05 顶部造型库)
  styleType:         string; // 4 展示风格类型 (03)
  contentOutline:    string; // 5 内容文字描述 (01 内容大纲)
  layoutContent:     string; // 6 布展内容 (01 布展大纲)
  titleBoard:        string; // 7 (子)分区标题板 (05，带引号)
  // 8–12：06 展示设计。每段 = 菜单选项 + 该学科子 Agent 的专项文本（见 designSegment）。
  wallDesign:        string; // 8  展(墙)立面设计 (06 wall_design)
  exhibitDesign:     string; // 9  展品展项陈列设计 (06 exhibit_design)
  graphicDesign:     string; // 10 展示平面设计 (06 graphic_design)
  multimediaDesign:  string; // 11 数字多媒体展项设计 (06 digital_design)
  lighting:          string; // 12 部分灯光照明设计 (06 lighting_design)
  cameraAngle:       string; // 13 镜头视角
  resolution:        string; // 14 画面分辨率
  aspectRatio:       string; // 15 画面比例
}

export interface PromptRow {
  areaId:    string;
  areaTitle: string;
  unitId:    string;
  unitTitle: string;
  spId:      string;
  spTitle:   string;
  isUnitWhole: boolean;
  components: PromptComponents;
  styleEn:    string;
  assembled:  string;
}

/** 确定性拼接的双语结果：中文逐字段（可编辑）+ 英文引擎基底所需的英文片段。 */
export interface PromptComponentsBilingual {
  components: PromptComponents;
  styleEn:    string;
  /** 标题板的英文版。components.titleBoard 是中文，不能直接进英文基底。 */
  titleBoardEn: string;
}

/** 03 展示风格 + 04 序厅设计 + 05 标题板 + 06 展示设计五个子 agent 的持久化配置集合。 */
export interface DesignConfigs {
  exhibitionStyle:  ExhibitionStyleConfig | null;
  prefaceDesign:    PrefaceDesignConfig | null;
  titleDesign:      TitleDesignConfig | null;
  exhibitConfig:    ExhibitItemConfig | null;
  wallConfig:       WallDesignConfig | null;
  graphicConfig:    GraphicDesignConfig | null;
  ceilingConfig:    CeilingDesignConfig | null;
  lightingConfig:   LightingDesignConfig | null;
  multimediaConfig: MultimediaDesignConfig | null;
}

// 网格仅提供出图渲染控制（镜头/分辨率/画幅）作为可手动覆盖项；
// 其余各段（部分类型/主题分类/建筑空间/序厅设计/风格/内容/布展/标题板/四类设计+灯光）
// 由 buildBaseComponents 按来源自动整合，并交由 AI 合成优化，不在网格中编辑。
export const COMPONENT_META: { key: keyof PromptComponents; label: string }[] = [
  { key: "cameraAngle", label: "镜头视角" },
  { key: "resolution",  label: "画面分辨率" },
  { key: "aspectRatio", label: "画面比例" },
];

export const DISCIPLINE_CHIPS = [
  { discipline: "master_design",   label: "总体", colorOn: "bg-slate-500/20 border-slate-500/40 text-slate-300",   colorOff: "bg-white/3 border-white/8 text-gray-700" },
  { discipline: "exhibit_design",  label: "展品", colorOn: "bg-purple-500/20 border-purple-500/40 text-purple-300", colorOff: "bg-white/3 border-white/8 text-gray-700" },
  { discipline: "wall_design",     label: "立面", colorOn: "bg-amber-500/20 border-amber-500/40 text-amber-300",   colorOff: "bg-white/3 border-white/8 text-gray-700" },
  { discipline: "graphic_design", label: "平面", colorOn: "bg-rose-500/20 border-rose-500/40 text-rose-300",     colorOff: "bg-white/3 border-white/8 text-gray-700" },
  { discipline: "lighting_design", label: "灯光", colorOn: "bg-yellow-500/20 border-yellow-500/40 text-yellow-300",colorOff: "bg-white/3 border-white/8 text-gray-700" },
  { discipline: "digital_design",  label: "多媒", colorOn: "bg-cyan-500/20 border-cyan-500/40 text-cyan-300",      colorOff: "bg-white/3 border-white/8 text-gray-700" },
] as const;

// ─── Helpers ──────────────────────────────────────────────────────────────────

// space_design 输出的嵌套形状：学科 → 部分 → 单元 → 组，每级带 content。
interface SpaceSpNode { content?: string }
interface SpaceUnitNode { content?: string; subPartitions?: Record<string, SpaceSpNode> }
interface SpaceAreaNode { content?: string; units?: Record<string, SpaceUnitNode> }
export type SpaceOut = Record<string, Record<string, SpaceAreaNode>>;

function spContent(spaceOut: SpaceOut, disc: string, areaId: string, unitId: string, spId: string): string {
  return spaceOut?.[disc]?.[areaId]?.units?.[unitId]?.subPartitions?.[spId]?.content ?? "";
}

function unitContent(spaceOut: SpaceOut, disc: string, areaId: string, unitId: string): string {
  return spaceOut?.[disc]?.[areaId]?.units?.[unitId]?.content ?? "";
}

function areaContent(spaceOut: SpaceOut, disc: string, areaId: string): string {
  return spaceOut?.[disc]?.[areaId]?.content ?? "";
}

/** 06 专项子 Agent 文本注入长度上限（组级 ≥100 字，取其要点即可）。 */
const AGENT_TEXT_MAX = 180;

/** 该组最具体的一级专项文本：组 → 单元 → 部分。06 面板的一致性校验也复用此回落。 */
export function disciplineText(spaceOut: SpaceOut, disc: string, areaId: string, unitId: string, spId: string): string {
  return spContent(spaceOut, disc, areaId, unitId, spId)
    || unitContent(spaceOut, disc, areaId, unitId)
    || areaContent(spaceOut, disc, areaId);
}

/**
 * 一个展示设计段 = 菜单选项 + 该学科子 Agent 写的专项设计文本。
 *
 * 两者互补且缺一不可：菜单给的是分类词（「陈列方式: 独立展柜」），子 Agent 文本
 * 才有材料名称、工艺参数与数值尺寸（子 Agent 的输出规范明确要求）。
 *
 * 此前这里只取菜单，而菜单默认全空（buildDefault*Config 用 EMPTY_SP），
 * 于是「跑完 06 四个子 Agent 却没手动勾菜单」时，展品/立面/灯光/多媒体
 * 四段在 07 里全是空的——06 的实际产出一个字都没进提示词。
 */
function designSegment(menu: string, agentText: string): string {
  const flat = agentText.replace(/\s+/g, " ").trim();
  // 截断处补省略号：否则半句话看着像一份完整规格。
  const spec = flat.length > AGENT_TEXT_MAX ? `${trim(flat, AGENT_TEXT_MAX)}…` : flat;

  if (menu && spec) return `${menu} ‖ 专项设计：${spec}`;
  return menu || (spec ? `专项设计：${spec}` : "");
}

function trim(text: string, max: number): string {
  if (!text) return "";
  return text.length > max ? text.slice(0, max) : text;
}

function archBuildingDesc(archCondition: ArchConditionConfig | null, areaId: string): string {
  const raw = archCondition?.areas[areaId];
  if (!raw) return "";
  const s = normalizeAreaArchCondition(raw);
  const parts: string[] = [`层高${(s.ceilingH / 100).toFixed(1)}m`];
  for (const dim of ARCH_DIMENSIONS) {
    for (const id of s[dim.key]) {
      const o = findArchOption(id);
      if (o) parts.push(o.zh);
    }
  }
  const d = s.dims;
  if (d && d.w != null && d.d != null) parts.push(`平面 ${d.w}×${d.d}m`);
  return parts.join("；");
}

// ─── Single-SP component builder ─────────────────────────────────────────────

/** 读取某组在某学科配置中的状态（五个配置共享此嵌套结构）。 */
function cfgSp<T>(
  cfg: { areas: Record<string, { units: Record<string, { subPartitions: Record<string, T> }> }> } | null,
  areaId: string,
  unitId: string,
  spId: string,
): T | undefined {
  return cfg?.areas?.[areaId]?.units?.[unitId]?.subPartitions?.[spId];
}

export interface BuildBaseParams {
  area:          CurationArea;
  unit:          CurationUnit;
  effSp:         EffectiveSubPartition;
  spaceOut:      SpaceOut;
  archCondition: ArchConditionConfig | null;
  areaConfig:    AreaSizeConfig | null;
  museumType:    string;
  configs:       DesignConfigs;
  cameraAngle:   CameraAngleId;
  resolution:    string;
  aspectRatio:   string;
  /**
   * 本部分在大纲中的序号，由调用方从 curationData 求得。两处需要它：
   *
   *  · 04 序厅设计是全局单份配置（描述 areas[0]），序号为 0 即序厅——不这样限定，
   *    序厅立意会被灌进每个展区。
   *  · 05 标题板的部分主色/母题在 areaStyles 缺该部分时按序号回退。此前这里没传，
   *    默认吃 0，导致大纲新增展区（05 未重存）时 07 取的颜色与 05 面板不一致。
   */
  areaIndex: number;
}

/** 部分在大纲中的序号；-1 表示不在大纲里。序厅 = 序号 0（全库约定，见 prefaceAdvisor.ts）。 */
export function areaIndexOf(curationData: CurationData | null | undefined, areaId: string): number {
  return curationData?.areas?.findIndex((a) => a.id === areaId) ?? -1;
}

export function buildBaseComponents(params: BuildBaseParams): PromptComponentsBilingual {
  const { area, unit, effSp, spaceOut, archCondition, areaConfig, configs, cameraAngle, resolution, aspectRatio } = params;
  const archDesc   = archBuildingDesc(archCondition, area.id);
  const spM2       = areaConfig?.areas[area.id]?.units?.[unit.id]?.subPartitions?.[effSp.id]?.area;
  const spMaster   = spContent(spaceOut, "master_design", area.id, unit.id, effSp.id);
  const areaMaster = areaContent(spaceOut, "master_design", area.id);
  const camEn      = CAMERA_ANGLES.find(c => c.id === cameraAngle)?.en ?? cameraAngle;
  const resId      = RESOLUTIONS.find(r => r.id === resolution)?.id ?? resolution;

  // 03 展示风格：部分类型(category)、主题分类(subtype)、风格类型(8 维)、英文种子。
  const es        = configs.exhibitionStyle;
  const zone      = es?.zones?.[area.id];
  const category  = zone ? (findCategory(zone.category)?.cn ?? "") : "";
  const subtype   = zone?.subtype ?? "";
  const styleType = zone ? formatZoneStyleForPrompt(zone) : (area.style ?? "");
  const styleFull = zone && es ? buildStylePrompt(zone, es.tool, effSp.content) : null;
  const styleEn   = styleFull && styleFull.en !== "—" ? styleFull.en : (area.style ?? "");

  // 02 建筑空间结构：建筑条件 + 展示面积 + 总体设计空间内容。
  const buildingStructure = [
    archDesc,
    spM2 ? `展示面积${spM2}m²` : "",
    trim(spMaster || areaMaster, 150),
  ].filter(Boolean).join("；");

  // 04 序厅设计：全局单份配置，只灌给序厅本身——其余展区带上序厅立意只会跑偏。
  const prefaceDesign = params.areaIndex === 0 && configs.prefaceDesign
    ? formatPrefaceForPrompt(configs.prefaceDesign)
    : "";

  // 06 展示设计：五个子 agent 的组配置 → format*ForPrompt（菜单+自定义）。
  const exState = cfgSp(configs.exhibitConfig,    area.id, unit.id, effSp.id);
  const waState = cfgSp(configs.wallConfig,       area.id, unit.id, effSp.id);
  // 顶部设计只划分到单元：单元下各组共享单元的顶部设计（延续不单独配置）。
  const ceState = configs.ceilingConfig?.areas?.[area.id]?.units?.[unit.id];
  const grState = cfgSp(configs.graphicConfig,    area.id, unit.id, effSp.id);
  const liState = cfgSp(configs.lightingConfig,   area.id, unit.id, effSp.id);
  const mmState = cfgSp(configs.multimediaConfig, area.id, unit.id, effSp.id);

  const titleBoard = titleBoardForIntegration(configs.titleDesign, area, unit, effSp, Math.max(0, params.areaIndex));

  const components: PromptComponents = {
    areaCategory:      category,
    areaSubtype:       subtype,
    buildingStructure,
    prefaceDesign,
    ceilingDesign:     ceState ? formatCeilingForPrompt(ceState) : "",
    styleType,
    contentOutline:    trim(effSp.contentOutline ?? "", 200),
    layoutContent:     trim(effSp.content ?? "", 200),
    titleBoard:        titleBoard.cn,
    wallDesign:        designSegment(waState ? formatWallForPrompt(waState) : "",
                                     disciplineText(spaceOut, "wall_design", area.id, unit.id, effSp.id)),
    exhibitDesign:     designSegment(exState ? formatExhibitForPrompt(exState) : "",
                                     disciplineText(spaceOut, "exhibit_design", area.id, unit.id, effSp.id)),
    graphicDesign:     designSegment(grState ? formatGraphicForPrompt(grState) : "",
                                     disciplineText(spaceOut, "graphic_design", area.id, unit.id, effSp.id)),
    // 学科 id 是 digital_design，配置叫 multimediaConfig——两边命名历史不同。
    multimediaDesign:  designSegment(mmState ? formatMultimediaForPrompt(mmState) : "",
                                     disciplineText(spaceOut, "digital_design", area.id, unit.id, effSp.id)),
    lighting:          designSegment(liState ? formatLightingForPrompt(liState) : "",
                                     disciplineText(spaceOut, "lighting_design", area.id, unit.id, effSp.id)),
    cameraAngle:       camEn,
    resolution:        resId,
    aspectRatio,
  };
  return { components, styleEn, titleBoardEn: titleBoard.en };
}

// ─── Main assembler ───────────────────────────────────────────────────────────

/** 组效果图（结构化）prompt 的固定段顺序与中文标签——提示词里的结构说明也由此推导。 */
export const STRUCTURED_PARTS: { key: keyof PromptComponents; label: string }[] = [
  { key: "areaCategory",      label: "部分类型" },
  { key: "areaSubtype",       label: "主题分类" },
  { key: "buildingStructure", label: "建筑空间结构" },
  { key: "prefaceDesign",     label: "序厅设计" },
  { key: "ceilingDesign",     label: "顶部设计" },
  { key: "styleType",         label: "展示风格类型" },
  { key: "contentOutline",    label: "内容描述" },
  { key: "layoutContent",     label: "布展内容" },
  { key: "titleBoard",        label: "分区标题板" },
  { key: "wallDesign",        label: "展墙立面设计" },
  { key: "exhibitDesign",     label: "展品展项陈列设计" },
  { key: "graphicDesign",     label: "展示平面设计" },
  { key: "multimediaDesign",  label: "数字多媒体展项设计" },
  { key: "lighting",          label: "灯光照明设计" },
  { key: "cameraAngle",       label: "镜头视角" },
  { key: "resolution",        label: "画面分辨率" },
  { key: "aspectRatio",       label: "画面比例" },
];

/** 按固定段顺序拼接为结构化中文提示词（空段跳过）。 */
export function assemblePromptComponents(c: PromptComponents): string {
  return STRUCTURED_PARTS
    .map(({ key, label }) => {
      const v = c[key];
      return v ? `【${label}】${v}` : "";
    })
    .filter(Boolean)
    .join(" ");
}

/**
 * 英文引擎基底：以 03 风格的英文段为主，附标题板、镜头、分辨率与画幅。供 LLM 合成种子。
 *
 * titleBoardEn 必须由调用方传入——components.titleBoard 是中文，直接拼进来会让
 * 这段英文种子里夹着一整段中文（含 HSL 数值与字体名）。
 */
export function assembleEnBase(c: PromptComponents, styleEn: string, titleBoardEn: string): string {
  const hasAr = /--ar\s/.test(styleEn);
  const resEn = RESOLUTIONS.find(r => r.id === c.resolution)?.en ?? "";
  return [
    styleEn,
    titleBoardEn,
    c.cameraAngle,
    resEn,
    !hasAr && c.aspectRatio ? `--ar ${c.aspectRatio}` : "",
  ].filter(Boolean).join(", ");
}

export interface BuildRowsParams {
  curationData:  CurationData;
  spaceOut:      SpaceOut;
  archCondition: ArchConditionConfig | null;
  areaConfig:    AreaSizeConfig | null;
  museumType:    string;
  configs:       DesignConfigs;
  cameraAngle:   CameraAngleId;
  resolution:    string;
  aspectRatio:   string;
}

export function buildPromptRows(params: BuildRowsParams): PromptRow[] {
  const { curationData, spaceOut, archCondition, areaConfig, museumType, configs, cameraAngle, resolution, aspectRatio } = params;
  const rows: PromptRow[] = [];
  const areas: CurationArea[] = curationData?.areas ?? [];

  for (const [areaIndex, area] of areas.entries()) {
    for (const unit of (area.units ?? [])) {
      for (const effSp of effectiveSubPartitions(unit)) {
        const { components, styleEn } = buildBaseComponents({
          area, unit, effSp, spaceOut, archCondition, areaConfig, museumType, configs, cameraAngle, resolution, aspectRatio,
          areaIndex,
        });
        rows.push({
          areaId: area.id, areaTitle: area.title,
          unitId: unit.id, unitTitle: unit.title,
          spId:   effSp.id, spTitle:  effSp.title,
          isUnitWhole: effSp.isUnitWhole,
          components,
          styleEn,
          assembled: assemblePromptComponents(components),
        });
      }
    }
  }

  return rows;
}

/** 某组在该学科是否已有可用配置文本（用于面板 chip 点亮）。 */
export function hasConfigDiscipline(c: PromptComponents, discipline: string): boolean {
  switch (discipline) {
    case "master_design":  return !!c.buildingStructure;
    case "exhibit_design": return !!c.exhibitDesign;
    case "wall_design":    return !!c.wallDesign;
    case "graphic_design": return !!c.graphicDesign;
    case "lighting_design":return !!c.lighting;
    case "digital_design": return !!c.multimediaDesign;
    default:               return false;
  }
}

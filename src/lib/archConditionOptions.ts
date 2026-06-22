// Client-safe — no server imports
//
// 各展区「建筑条件」参数菜单 —— 参考《空间结构 AIGC 提示词生成器 v2》的空间结构维度。
// 层高改为数值参数（步长 10cm，默认 400cm）；空间要素收录 5 类维度：
// 垂直关系 / 平面形态 / 窗（墙面围合采光） / 顶（天花屋顶） / 地（地面形态）。
// 该配置只设定到「展区」层级；展区下的单元、子分区自动延续展区的建筑条件参数。
import type { CurationData } from "./curationTypes";

export interface ArchConditionOption {
  id: string;
  label: string; // 短标签（chip 显示）
  zh: string; // 完整描述短语（注入 AI 提示词）
}

export type ArchDimKey =
  | "vertical"
  | "window"
  | "top"
  | "floor";

export interface ArchDimension {
  key: ArchDimKey;
  title: string; // 分组标题（含编号）
  hint: string; // 分组提示
  maxSelect: number;
  options: ArchConditionOption[];
}

// ── 层高（数值参数，单位 cm） ──────────────────────────────────────────────────
export const DEFAULT_CEILING_H = 400; // cm
export const CEILING_H_STEP = 10; // cm
export const CEILING_H_MIN = 200; // cm
export const CEILING_H_MAX = 2000; // cm（20m，教堂级体量）

// ── 平面尺寸（数值参数，单位 m，宽 × 进深） ────────────────────────────────────
export const DEFAULT_SCREEN_W = 8; // m
export const DEFAULT_SCREEN_D = 6; // m
export const SCREEN_DIM_STEP = 0.5; // m
export const SCREEN_DIM_MIN = 0.5; // m
export const SCREEN_DIM_MAX = 100; // m

// ① 垂直关系 · 剖面（多选，最多 3）
const VERTICAL_OPTIONS: ArchConditionOption[] = [
  { id: "V1", label: "单层平整", zh: "单层平整地坪" },
  { id: "V2", label: "双层挑空", zh: "高耸双层挑空中庭" },
  { id: "V3", label: "多层通高", zh: "三层以上垂直通高" },
  { id: "V4", label: "半层错层", zh: "半层错位的错层设计" },
  { id: "V5", label: "二层夹层", zh: "俯瞰主厅的二层夹层" },
  { id: "V6", label: "下沉区", zh: "主厅下沉两阶的下沉区" },
  { id: "V7", label: "抬升平台", zh: "抬升三阶的中央平台" },
  { id: "V8", label: "阶梯退台", zh: "阶梯式退台" },
  { id: "V9", label: "多层环廊", zh: "围绕中庭的多层环廊" },
  { id: "V10", label: "开放楼梯", zh: "主厅可见的开放楼梯" },
  { id: "V11", label: "悬浮夹层", zh: "悬浮夹层 / 悬挑平台" },
  { id: "V12", label: "中庭连桥", zh: "跨越中庭的连桥" },
  { id: "V13", label: "渐进序列", zh: "渐进序列空间，前厅→序厅→主厅→尾厅" },
];

// ② 窗 · 墙面围合与采光（多选，最多 2）—— 由原「围合与开放」的墙面/玻璃部分拆出
const WINDOW_OPTIONS: ArchConditionOption[] = [
  { id: "E1", label: "四面全围合", zh: "四面全围合实墙、无外窗" },
  { id: "E2", label: "三实一玻", zh: "三面实墙，一面落地玻璃采光" },
  { id: "E3", label: "四面玻璃", zh: "四面玻璃幕墙通透采光" },
  { id: "E4", label: "两侧开窗", zh: "两侧对外开窗采光" },
  { id: "E5", label: "格栅漏窗", zh: "格栅 / 漏窗半通透采光" },
  { id: "E15", label: "渗透性边界", zh: "渗透性边界，内外模糊" },
];

// ③ 顶 · 天花屋顶形态（多选，最多 2）—— 由原「围合与开放」的顶部部分拆出
const TOP_OPTIONS: ArchConditionOption[] = [
  { id: "E9", label: "平顶", zh: "平整吊顶" },
  { id: "E6", label: "条形天窗", zh: "顶部条形天窗采光" },
  { id: "E7", label: "圆形天窗", zh: "顶部圆形采光天井" },
  { id: "E8", label: "全玻璃顶", zh: "全玻璃顶 / 玻璃中庭" },
  { id: "E10", label: "斜顶单坡", zh: "斜屋顶 / 单坡屋顶" },
  { id: "E16", label: "人字顶", zh: "人字坡屋架 / A 字形屋顶" },
  { id: "E11", label: "拱顶", zh: "拱顶 / 桶拱顶" },
  { id: "E12", label: "穹顶", zh: "穹顶" },
  { id: "E17", label: "网架顶", zh: "钢网架 / 球节点网架顶" },
  { id: "E18", label: "桁架外露", zh: "工业桁架外露顶" },
  { id: "E19", label: "木梁露明", zh: "露明木梁 / 木构屋架顶" },
  { id: "E20", label: "弧形曲面顶", zh: "弧形 / 曲面流线吊顶" },
  { id: "E21", label: "锯齿采光顶", zh: "锯齿形天窗采光顶" },
  { id: "E22", label: "折板顶", zh: "折板 / 折面造型顶" },
  { id: "E23", label: "膜结构顶", zh: "张拉膜 / 膜结构顶" },
  { id: "E13", label: "藻井井字梁", zh: "藻井 / 井字梁顶" },
  { id: "E24", label: "格栅吊顶", zh: "开放式格栅吊顶" },
  { id: "E14", label: "参数化吊顶", zh: "参数化下吊造型顶" },
  { id: "E25", label: "软膜发光顶", zh: "软膜 / 透光发光顶" },
  { id: "E26", label: "镜面顶", zh: "镜面反射吊顶" },
  { id: "E27", label: "星空顶", zh: "光纤星空顶 / 点光繁星顶" },
  { id: "E28", label: "管线裸顶", zh: "工业管线裸露顶 / loft 风裸顶" },
];

// ④ 地 · 地面形态（多选，最多 2）—— 以材质为主，兼顾特殊地面形态
const FLOOR_OPTIONS: ArchConditionOption[] = [
  { id: "G1", label: "大理石", zh: "抛光大理石地面" },
  { id: "G2", label: "花岗岩", zh: "花岗岩石材地面" },
  { id: "G3", label: "青石板", zh: "青石板 / 石板铺地" },
  { id: "G4", label: "瓷砖", zh: "瓷砖 / 釉面砖地面" },
  { id: "G5", label: "仿古方砖", zh: "仿古方砖铺地" },
  { id: "G6", label: "青砖", zh: "青砖墁地" },
  { id: "G7", label: "水磨石", zh: "水磨石 terrazzo 地面" },
  { id: "G8", label: "木地板", zh: "实木 / 木纹地板" },
  { id: "G9", label: "塑胶地面", zh: "PVC / 塑胶卷材地面" },
  { id: "G10", label: "防静电地板", zh: "架空防静电地板" },
  { id: "G11", label: "整铺地毯", zh: "整铺 / 拼接地毯" },
  { id: "G12", label: "架空地台", zh: "架空抬高地台" },
  { id: "G13", label: "下沉地坑", zh: "局部下沉地坑展区" },
  { id: "G14", label: "玻璃地面", zh: "玻璃地面 / 玻璃栈道" },
  { id: "G15", label: "镜面地面", zh: "高反射镜面地面" },
  { id: "G16", label: "防腐木栈道", zh: "防腐木栈道 / 步道" },
  { id: "G17", label: "互动地面", zh: "发光 / 互动感应地面" },
];

export const ARCH_DIMENSIONS: ArchDimension[] = [
  { key: "vertical", title: "① 垂直关系 · 剖面", hint: "多选 1-3", maxSelect: 3, options: VERTICAL_OPTIONS },
  { key: "window", title: "② 窗 · 墙面围合采光", hint: "多选 1-2", maxSelect: 2, options: WINDOW_OPTIONS },
  { key: "top", title: "③ 顶 · 天花屋顶", hint: "多选 1-2", maxSelect: 2, options: TOP_OPTIONS },
  { key: "floor", title: "④ 地 · 地面形态", hint: "多选 1-2", maxSelect: 2, options: FLOOR_OPTIONS },
];

// 全部选项扁平索引（按 id 反查）
const ALL_OPTIONS_BY_ID: Record<string, ArchConditionOption> = Object.fromEntries(
  ARCH_DIMENSIONS.flatMap((d) => d.options).map((o) => [o.id, o]),
);

export function findArchOption(id: string): ArchConditionOption | undefined {
  return ALL_OPTIONS_BY_ID[id];
}

// 旧「围合与开放」E-id → 新 窗/顶 维度的归属（用于迁移旧数据）
const WINDOW_ID_SET = new Set(WINDOW_OPTIONS.map((o) => o.id));
const TOP_ID_SET = new Set(TOP_OPTIONS.map((o) => o.id));

// 平面尺寸（宽 × 进深，单位 m）
export interface ArchDims {
  w?: number; // 平面宽 m
  d?: number; // 平面进深 m
}

export interface AreaArchConditionState {
  ceilingH: number; // 层高 cm，默认 400
  vertical: string[];
  window: string[];
  top: string[];
  floor: string[];
  dims?: ArchDims;
}

export function emptyAreaArchCondition(): AreaArchConditionState {
  return {
    ceilingH: DEFAULT_CEILING_H,
    vertical: [], window: [], top: [], floor: [],
    dims: { w: DEFAULT_SCREEN_W, d: DEFAULT_SCREEN_D },
  };
}

function clampCeilingH(v: number): number {
  if (!Number.isFinite(v)) return DEFAULT_CEILING_H;
  const stepped = Math.round(v / CEILING_H_STEP) * CEILING_H_STEP;
  return Math.min(CEILING_H_MAX, Math.max(CEILING_H_MIN, stepped));
}

// 兼容旧数据：缺失维度补空数组；旧「围合与开放(enclosure)」按 id 归并到新 窗/顶；
// 旧「层高锚定(scale)」为多选无法转数值，丢弃后落到默认层高。
export function normalizeAreaArchCondition(raw: unknown): AreaArchConditionState {
  const base = emptyAreaArchCondition();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Record<string, unknown>;

  // 层高数值
  const ch = typeof r.ceilingH === "number" ? r.ceilingH
    : typeof r.ceilingH === "string" ? Number(r.ceilingH)
    : NaN;
  if (Number.isFinite(ch)) base.ceilingH = clampCeilingH(ch);

  // 新维度数组
  for (const dim of ARCH_DIMENSIONS) {
    const v = r[dim.key];
    if (Array.isArray(v)) base[dim.key] = v.filter((x): x is string => typeof x === "string");
  }

  // 迁移旧 enclosure → 窗/顶（仅当新字段为空时）
  if (Array.isArray(r.enclosure)) {
    const old = (r.enclosure as unknown[]).filter((x): x is string => typeof x === "string");
    if (base.window.length === 0) base.window = old.filter((id) => WINDOW_ID_SET.has(id));
    if (base.top.length === 0) base.top = old.filter((id) => TOP_ID_SET.has(id));
  }

  if (r.dims && typeof r.dims === "object") {
    const d = r.dims as Record<string, unknown>;
    const num = (v: unknown, fallback: number): number => {
      const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
      return Number.isFinite(n) ? n : fallback;
    };
    base.dims = { w: num(d.w, DEFAULT_SCREEN_W), d: num(d.d, DEFAULT_SCREEN_D) };
  }
  return base;
}

export function buildDefaultArchConditionConfig(curationData: CurationData | null | undefined): ArchConditionConfig {
  const areas: Record<string, AreaArchConditionState> = {};
  for (const area of curationData?.areas ?? []) {
    areas[area.id] = emptyAreaArchCondition();
  }
  return { areas };
}

export interface ArchConditionConfig {
  areas: Record<string, AreaArchConditionState>;
}

export function countAreaArchCondition(condition: AreaArchConditionState): number {
  // 层高与平面尺寸为带默认值的常驻参数，不计入「已设定」计数；仅统计多选维度。
  return ARCH_DIMENSIONS.reduce((sum, dim) => sum + (condition[dim.key]?.length ?? 0), 0);
}

// 层高 cm → "x.x m" 文案
export function ceilingHToMeterLabel(cm: number): string {
  return `${(cm / 100).toFixed(1)}m`;
}

export function formatArchConditionForPrompt(condition: AreaArchConditionState): string {
  const parts: string[] = [`层高 ${ceilingHToMeterLabel(condition.ceilingH)}`];
  for (const dim of ARCH_DIMENSIONS) {
    for (const id of condition[dim.key] ?? []) {
      const o = findArchOption(id);
      if (o) parts.push(`[${id}]${o.zh}`);
    }
  }
  const d = condition.dims;
  if (d && d.w != null && d.d != null) parts.push(`平面 ${d.w}×${d.d}m`);
  return parts.join(" | ");
}

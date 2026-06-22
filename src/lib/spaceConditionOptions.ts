// Client-safe — no server imports
//
// 各部分「布展形态与观众动线」参数菜单 —— 综合 5 份《部分布局类型》参考文档
// (Kimi / Grok / Claude / Chatgpt / Qwen) 提炼为两个正交维度：
//   · C1 部分布展形态 —— 空间组织/布局类型（如何排布展示空间）
//   · C2 观众动线     —— 流线组织方式（观众如何流动）
import type { CurationData } from "./curationTypes";

export interface ConditionOption {
  id: string;
  label: string; // 短标签（chip 显示）
  desc: string; // 简要说明（tooltip）
  zh: string; // 完整描述短语（注入 AI 提示词）
  en: string;
  divider?: string; // 可选：在该选项前插入一条分组小标题/分割线
}

// C1 部分布展形态（布局类型）—— 最多选 2
export const C1_OPTIONS: ConditionOption[] = [
  { id: "C1-1", divider: "组织布局", label: "线性串联", desc: "单一主路径，顺序推进，一进一出不分叉", zh: "线性串联布局，单一主路径按叙事顺序推进，一进一出不分叉", en: "Linear sequential layout, single path" },
  { id: "C1-2", label: "主线支线", desc: "主线保证叙事，沿线设支线供深度探索", zh: "主线加支线布局，主线保证叙事完整，沿线设支线节点供深度探索", en: "Main route with optional branches" },
  { id: "C1-3", label: "放射枢纽", desc: "中庭/核心向四周辐射多个分区", zh: "放射枢纽布局，以中庭或核心展项为枢纽向四周辐射多个独立分区", en: "Radial hub-and-spoke layout" },
  { id: "C1-4", label: "环形回字", desc: "绕行一周，起点终点重合", zh: "环形回字布局，动线沿外圈绕行一周、起点终点重合，可环绕中央核心展项", en: "Loop / circular layout around a core" },
  { id: "C1-5", label: "串联套房", desc: "房间套房间，门洞对景递进", zh: "串联套房(enfilade)布局，展厅一间套一间，前室出口即后室入口，门洞对景递进", en: "Enfilade room-to-room suite" },
  { id: "C1-6", label: "矩阵网格", desc: "规整柱网模数，棋盘式单元", zh: "矩阵网格布局，按统一柱网模数划分标准化展示单元，棋盘式可任意进入", en: "Grid / matrix modular layout" },
  { id: "C1-7", label: "岛屿散点", desc: "大空间散点布置展项岛", zh: "岛屿散点布局，大空间内散点布置独立展项岛，观众自主探索", en: "Island / scattered exhibit clusters" },
  { id: "C1-8", label: "自由开放", desc: "弱化隔墙，软分区通透流动", zh: "自由开放布局，弱化实体隔墙，以灯光、地面材质与展具软分区，空间通透流动", en: "Free-flow open plan with soft zoning" },
  { id: "C1-9", label: "剧场叙事", desc: "序-发展-高潮-尾声，沉浸戏剧序列", zh: "剧场叙事布局，按序章→发展→高潮→尾声组织沉浸式戏剧化空间序列", en: "Theatrical narrative sequence" },
  { id: "C1-10", label: "复合混合", desc: "多种布局组合，过渡节点清晰", zh: "复合混合布局，多种布局组合(如序厅放射＋主厅线性＋尾厅自由)，过渡节点清晰", en: "Hybrid composite layout" },
  // —— 平面形态（拓扑形状）：由原「建筑条件·平面形态」并入；几何平面形状，不重复已有的环形/串联/放射 ——
  { id: "C1-11", label: "狭长矩形", desc: "向远处延伸的狭长矩形，纵深感强", zh: "狭长矩形平面，空间向远处延伸、纵深感强", en: "Elongated rectangular plan", divider: "平面形状" },
  { id: "C1-12", label: "方形对称", desc: "方形对称中央布局", zh: "方形对称平面，中央对称布局", en: "Square symmetrical plan" },
  { id: "C1-13", label: "圆形圆厅", desc: "圆形圆厅，放射几何", zh: "圆形圆厅平面，放射状几何", en: "Circular rotunda plan" },
  { id: "C1-14", label: "L 形两翼", desc: "L 形，两翼在转角相接", zh: "L 形平面，两翼在转角相接", en: "L-shaped two-wing plan" },
  { id: "C1-15", label: "T / 十字形", desc: "T 形 / 十字形布局", zh: "T 形 / 十字形平面", en: "T / cruciform plan" },
  { id: "C1-16", label: "椭圆弧形", desc: "椭圆 / 弧形流动平面", zh: "椭圆 / 弧形流动平面", en: "Elliptical / curved plan" },
  { id: "C1-17", label: "不规则多边", desc: "多边形不规则，墙体非正交", zh: "不规则多边形平面，墙体非正交", en: "Irregular polygonal plan" },
  { id: "C1-18", label: "盒中盒", desc: "内部独立体量，盒中盒", zh: "盒中盒平面，内部独立体量", en: "Box-in-box plan" },
];

// C2 观众动线（流线组织）—— 最多选 2
export const C2_OPTIONS: ConditionOption[] = [
  { id: "C2-1", label: "单向强引导", desc: "强制单向，顺序可控，叙事完整", zh: "单向强引导动线，强制单向流动、严格控制参观顺序，叙事完整", en: "One-way guided circulation" },
  { id: "C2-2", label: "双向自选", desc: "并联走道，观众自选参观顺序", zh: "双向自选动线，公共走道并联各部分，观众自由选择参观顺序", en: "Two-way optional circulation" },
  { id: "C2-3", label: "闭环回游", desc: "绕行闭环，避免死角与逆行", zh: "闭环回游动线，闭合流线绕行一周回到起点，避免死角与逆行", en: "Closed-loop circulation" },
  { id: "C2-4", label: "放射往返", desc: "枢纽出发，看完折回再去下一区", zh: "放射往返动线，从中央枢纽进入各分区、参观完退回枢纽再前往下一区", en: "Hub-and-return circulation" },
  { id: "C2-5", label: "自由漫游", desc: "无固定路径，地图式自主探索", zh: "自由漫游动线，无固定路径、地图式自主探索，参观自由度高", en: "Free-roaming circulation" },
  { id: "C2-6", label: "节奏收放", desc: "窄道转开阔，压缩与释放交替", zh: "节奏收放动线，窄道转开阔交替，以压缩与释放形成参观节奏", en: "Compression-release rhythm" },
  { id: "C2-7", label: "折返串联", desc: "逐间通过，门洞过渡翻页递进", zh: "折返串联动线，逐间串联通过，门洞过渡形成翻页式递进", en: "Room-to-room sequential flow" },
  { id: "C2-8", label: "主次疏散分级", desc: "主动线+支线+疏散三级分流", zh: "主次分级动线，主参观动线、自由支线与应急疏散动线三级分流组织", en: "Tiered primary / secondary / egress flow" },
  { id: "C2-9", label: "无障碍通畅", desc: "主通道净宽≥2.4m，无台阶", zh: "无障碍通畅动线，主通道净宽≥2.4米、主要流线无台阶、轮椅通道≥1.2米", en: "Barrier-free circulation, ≥2.4m aisles" },
];

export interface AreaConditionState {
  c1: string[]; // 布展形态
  c2: string[]; // 观众动线
}

export interface SpaceConditionConfig {
  areas: Record<string, AreaConditionState>;
}

export function emptyAreaCondition(): AreaConditionState {
  return { c1: [], c2: [] };
}

export function buildDefaultSpaceConditionConfig(curationData: CurationData | null | undefined): SpaceConditionConfig {
  const areas = curationData?.areas ?? [];
  const areasConfig: Record<string, AreaConditionState> = {};
  for (const area of areas) {
    areasConfig[area.id] = emptyAreaCondition();
  }
  return { areas: areasConfig };
}

export function formatConditionForPrompt(condition: AreaConditionState): string {
  const fmt = (ids: string[] | undefined, options: ConditionOption[]) =>
    (ids ?? [])
      .map((id) => {
        const opt = options.find((o) => o.id === id);
        return opt ? `[${id}]${opt.zh}` : id;
      })
      .join("、");

  const formPart = fmt(condition.c1, C1_OPTIONS);
  const flowPart = fmt(condition.c2, C2_OPTIONS);
  const parts: string[] = [];
  if (formPart) parts.push(`形态: ${formPart}`);
  if (flowPart) parts.push(`动线: ${flowPart}`);
  return parts.join("；");
}

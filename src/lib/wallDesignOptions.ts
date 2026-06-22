import { effectiveSubPartitions } from "./effectiveSubPartitions";
import type { MatchGroup, UploadedMaterial } from "./designMatchTypes";
import type { CurationData } from "./curationTypes";

export type { UploadedMaterial } from "./designMatchTypes";

export interface WallOption {
  id: string;
  label: string;
  desc: string;
  zh: string;
}

// WA — 展墙造型结构 (max 2)
export const WA_OPTIONS: WallOption[] = [
  // 基础平面形态
  { id: "WA-1",  label: "标准直墙",    desc: "垂直平面，规整模数化",           zh: "标准垂直平面展墙，规整模数化，适合连续图文叙事" },
  { id: "WA-2",  label: "L型转折",     desc: "双面展墙，前后错位层次感",       zh: "L型转折双面展墙，前后错位层次，形成视线引导与空间节奏" },
  { id: "WA-3",  label: "U型围合",     desc: "半围合内向聚焦，仪式感",         zh: "U型半围合展墙，内向聚焦，形成独立叙事单元的仪式感" },
  { id: "WA-4",  label: "弧形/单曲面", desc: "流动柔和，引导观众方向",         zh: "单曲弧线柔和展墙，流动引导方向，适合自然生态等主题" },
  { id: "WA-5",  label: "S型/双曲面",  desc: "有机波浪动态，沉浸感强",         zh: "S型双曲波浪展墙，有机动态，视觉张力强，适合沉浸叙事" },
  { id: "WA-6",  label: "参数化曲面",  desc: "算法生成非线性，科技未来感",     zh: "参数化非线性曲面展墙，算法生成，现代科技感，定制化形态" },
  // 立体凹凸形态
  { id: "WA-7",  label: "壁龛嵌入",    desc: "内凹框景300mm，与墙体整合",     zh: "壁龛内凹框景展墙，深度300mm，展品与墙体一体化，仪式感强" },
  { id: "WA-8",  label: "阶梯退台",    desc: "三级层次进退，序列节奏感",       zh: "阶梯退台层次展墙，三级进退，形成视觉节奏与空间序列感" },
  { id: "WA-9",  label: "几何切割",    desc: "斜切锐角转折，力量感",           zh: "几何斜切块面展墙，锐角转折，结构力量感，适合革命军事主题" },
  { id: "WA-10", label: "悬浮脱开",    desc: "底部悬空轻盈，背光漂浮",         zh: "悬浮脱开轻盈展墙，底部悬空离地，配合背光产生漂浮感" },
  { id: "WA-11", label: "折线锯齿",    desc: "动态节奏张力，视觉起伏",         zh: "折线锯齿节奏展墙，动态张力，视觉起伏，适合科技工业主题" },
  { id: "WA-12", label: "前后咬合错位",desc: "板块咬合虚实对比，层次丰富",     zh: "前后板块咬合错位展墙，虚实对比，层次丰富，叙事深度强" },
  // 特殊空间形态
  { id: "WA-13", label: "通透格栅",    desc: "隔而不断漏景，通透借景",         zh: "通透格栅漏景展墙，隔而不断，空间渗透，诱发探索欲望" },
  { id: "WA-14", label: "场景复原围合",desc: "顶地墙一体，沉浸情境还原",       zh: "场景复原围合式展墙，顶地墙一体化，冻结历史时空，沉浸代入" },
  { id: "WA-15", label: "通高形象墙",  desc: "8米纵向崇高，纪念碑感",         zh: "通高8米纪念形象墙，纵向崇高感，庄严纪念，视觉震撼" },
  // 功能复合形态
  { id: "WA-16", label: "模块化可换",  desc: "600×1200卡扣，灵活可拆卸",     zh: "模块化600×1200卡扣展墙，可拆卸更换，适应内容频繁更新" },
  { id: "WA-17", label: "多媒体融合",  desc: "图文屏幕融合，内嵌75寸屏",     zh: "图文与数字屏幕融合展墙，内嵌大屏与饰面齐平，数实融合" },
  { id: "WA-18", label: "双面独立",    desc: "正反两面可展示，空间通透",       zh: "双面独立展墙，正反两面均可展示，空间通透，视线穿透" },
];

// WB — 主材质（大面积基底）(max 1)
export const WB_OPTIONS: WallOption[] = [
  { id: "WB-1", label: "深色天然石材", desc: "花岗岩/青石干挂火烧面",           zh: "深色花岗岩青石板材干挂，火烧面粗粝，永恒厚重，纪念性" },
  { id: "WB-2", label: "浅色人造石",   desc: "白色人造石/水磨石，均匀现代",     zh: "白色人造石水磨石，均匀现代感，纯净底色突出图文与展品" },
  { id: "WB-3", label: "阳极氧化铝板", desc: "哑光银/香槟金，科技光泽",         zh: "阳极氧化铝板，哑光银或香槟金，精密冷峻，科技未来质感" },
  { id: "WB-4", label: "耐候锈蚀钢板", desc: "斑驳时间感，历史工业气质",        zh: "耐候锈蚀钢板，斑驳自然氧化，时间积淀感，历史工业气质" },
  { id: "WB-5", label: "胡桃木饰面",   desc: "开放漆木纹，温暖人文质感",        zh: "胡桃木饰面板，开放漆木纹清晰，温暖人文质感，手作气息" },
  { id: "WB-6", label: "清水混凝土",   desc: "木模板肌理，当代极简力量感",      zh: "清水混凝土，木模板孔洞肌理，当代极简力量感，安藤风格" },
  { id: "WB-7", label: "艺术涂料/微水泥",desc: "手工批刮无缝，当代高级感",    zh: "艺术涂料或微水泥，手工批刮无缝一体，细腻哑光，高级当代感" },
  { id: "WB-8", label: "博物馆乳胶漆", desc: "85%哑光高显色，通用安全",        zh: "博物馆级乳胶漆，85%反光率哑光，高显色无干扰，图文清晰" },
];

// WC — 辅材/肌理点缀 (max 2)
export const WC_OPTIONS: WallOption[] = [
  { id: "WC-1", label: "做旧铜板",   desc: "氧化绿锈镶嵌，历史文明感",         zh: "做旧铜板镶嵌，氧化绿锈自然感，历史文明厚度，精致收边" },
  { id: "WC-2", label: "拉丝不锈钢", desc: "精密冷峻，工业科技感",             zh: "拉丝不锈钢，精密冷峻，科技工业感，适合现代科技主题" },
  { id: "WC-3", label: "穿孔铝板",   desc: "参数化图案，通透轻盈",             zh: "穿孔铝板参数化图案，通透轻盈，背光效果极佳，科技感强" },
  { id: "WC-4", label: "夯土/生土",  desc: "原始粗粝，地域文化感",             zh: "生土涂料夯土肌理，原始质朴粗粝，地域文化厚度，遗址感" },
  { id: "WC-5", label: "竹编/麻绳",  desc: "手工温度装饰，非遗质感",           zh: "竹编麻绳肌理装饰，手工温度非遗质感，自然材质生态气息" },
  { id: "WC-6", label: "丝绒/软包",  desc: "柔软吸音华贵，珍藏氛围",           zh: "丝绒软包或麻布绷框，柔软吸音，华贵珍藏感，文物保护氛围" },
  { id: "WC-7", label: "超白玻璃",   desc: "通透悬浮，内外借景",               zh: "超白夹胶玻璃，通透悬浮感，实现立面内外借景与空间渗透" },
  { id: "WC-8", label: "磨砂亚克力", desc: "半透明朦胧，内透发光",             zh: "磨砂亚克力，半透明朦胧感，背光内透发光，科技梦幻气质" },
];

// WD — 立面层次与图文版式 (max 2)
export const WD_OPTIONS: WallOption[] = [
  // 层次构造
  { id: "WD-1", label: "单层平面",      desc: "图文直接贴附，简洁通透",         zh: "单层平面图文直接贴附，简洁通透，最大化展示内容" },
  { id: "WD-2", label: "五层展墙系统",  desc: "造型+基层+图文+展品+灯光完整体系",zh: "五层展墙系统：造型层+基层+图文层+展品层+灯光层，专业完整" },
  { id: "WD-3", label: "立体壁龛层",    desc: "150-600mm深度，展品嵌入",       zh: "立体壁龛层叠，150至600mm深度层次，展品深度嵌入立面" },
  { id: "WD-4", label: "多媒体嵌入层",  desc: "屏幕与饰面齐平，数实融合",       zh: "多媒体嵌入层，屏幕与饰面完全齐平，数字内容与物理材质融合" },
  // 图文版式
  { id: "WD-5", label: "中轴对称",      desc: "庄重排版，标题居中仪式感",       zh: "中轴对称庄重排版，标题居中，仪式感强，适合纪念性空间" },
  { id: "WD-6", label: "时间轴线性",    desc: "横向时间节点，线性叙事",         zh: "横向时间轴节点排版，线性叙事，适合通史陈列与发展历程" },
  { id: "WD-7", label: "满版场景",      desc: "满版背景压字，无边界沉浸",       zh: "满版场景背景压字，无边界沉浸感，图像主导强视觉冲击力" },
  { id: "WD-8", label: "语录大字报",    desc: "极简气场，大字留白冲击力",       zh: "语录大字报极简排版，大字气场留白，精神力量冲击力强烈" },
  { id: "WD-9", label: "模块化卡片",    desc: "等距网格，灵活内容组合",         zh: "模块化等距卡片网格排版，灵活组合，适合多展品多信息展示" },
];

// WE — 灯光整合方案 (max 2)
export const WE_OPTIONS: WallOption[] = [
  { id: "WE-1", label: "低暗环境光",   desc: "50lux神秘暗调，展品自发光",      zh: "极低环境光50lux，暗调神秘，展品成为发光焦点" },
  { id: "WE-2", label: "柔和环境光",   desc: "150lux静谧均匀，舒适阅读",       zh: "柔和环境光150lux，静谧均匀，舒适阅读，适合文献展" },
  { id: "WE-3", label: "明亮环境光",   desc: "300lux通透明亮，儿童科普型",     zh: "均匀环境光300lux，明亮通透，适合科技馆儿童馆" },
  { id: "WE-4", label: "窄束重点光",   desc: "10°精准聚焦，博物馆级照明",     zh: "10度窄光束精准聚焦重点照明，博物馆级，凸显核心展品" },
  { id: "WE-5", label: "洗墙均匀光",   desc: "无阴影渐变，凸显材质",           zh: "洗墙灯均匀照亮立面，无阴影渐变过渡，凸显材质肌理" },
  { id: "WE-6", label: "暗藏线性灯带", desc: "轮廓光勾勒悬浮感",               zh: "暗藏阴角线性灯带，勾勒展墙轮廓，悬浮感，结构感强" },
  { id: "WE-7", label: "掠射肌理光",   desc: "侧光低角度，强化材质凹凸",       zh: "掠射灯低角度侧光，强化展墙材质凹凸肌理，戏剧性阴影" },
  { id: "WE-8", label: "2700K暖黄光",  desc: "温馨怀旧，人文历史氛围",         zh: "2700K暖黄光色温，温馨怀旧感，适合人文历史非遗主题" },
  { id: "WE-9", label: "4000K冷白光",  desc: "理性现代，科技精密感",           zh: "4000K冷白光色温，理性现代感，适合科技馆产业馆" },
];

// WF — 氛围情绪 (max 1)
export const WF_OPTIONS: WallOption[] = [
  { id: "WF-1", label: "庄严神圣", desc: "殿堂仪式感，静谧肃穆",               zh: "庄严神圣静谧，殿堂仪式感，暗场聚光，纪念性空间气质" },
  { id: "WF-2", label: "厚重历史", desc: "文明积淀，时间沉淀感",               zh: "厚重历史时间沉淀，文明积淀感，材质斑驳，叙事层次丰富" },
  { id: "WF-3", label: "神秘探索", desc: "考古现场感，发现与揭秘",             zh: "神秘探索未知，考古现场感，低照度，诱发好奇与探索欲" },
  { id: "WF-4", label: "崇高史诗", desc: "纪念碑性，红色史诗力量",             zh: "崇高史诗纪念碑性，红色力量，高耸垂直，精神震撼" },
  { id: "WF-5", label: "理性精密", desc: "数据秩序，实验室精密感",             zh: "理性精密实验室感，数据秩序，冷白光，高信息密度展示" },
  { id: "WF-6", label: "未来冷峻", desc: "数字科技界面，未来感",               zh: "未来冷峻科技感，数字界面，金属光泽，前沿科技视觉语言" },
  { id: "WF-7", label: "温暖人文", desc: "手作烟火气，匠心温度",               zh: "温暖人文烟火气，匠心手作温度，木质暖光，亲近生活感" },
  { id: "WF-8", label: "极简留白", desc: "白盒子美术馆，纯粹克制",             zh: "极简留白神圣感，白盒子美术馆气质，纯粹克制，展品主导" },
  { id: "WF-9", label: "沉浸包裹", desc: "超现实边界消融，全包裹",             zh: "沉浸包裹超现实感，边界消融，360度连续立面，全感官叙事" },
];

// ─── Types ────────────────────────────────────────────────────────────────────

export interface SubPartitionWallState {
  wa: string[];
  wb: string[];
  wc: string[];
  wd: string[];
  we: string[];
  wf: string[];
  custom?: string;
}

export interface UnitWallNode {
  subPartitions: Record<string, SubPartitionWallState>;
}

export interface AreaWallNode {
  units: Record<string, UnitWallNode>;
}

export interface WallDesignConfig {
  areas: Record<string, AreaWallNode>;
  materials?: UploadedMaterial[];
}

const EMPTY_SP: SubPartitionWallState = { wa: [], wb: [], wc: [], wd: [], we: [], wf: [] };

// 配置组描述（字段 / 标题 / 最大可选数 / 菜单库），供面板与 AI 匹配共用。
export const WALL_GROUPS: MatchGroup[] = [
  { field: "wa", title: "造型结构", max: 2, options: WA_OPTIONS },
  { field: "wb", title: "主材质",   max: 1, options: WB_OPTIONS },
  { field: "wc", title: "辅材肌理", max: 2, options: WC_OPTIONS },
  { field: "wd", title: "层次版式", max: 2, options: WD_OPTIONS },
  { field: "we", title: "灯光整合", max: 2, options: WE_OPTIONS },
  { field: "wf", title: "氛围情绪", max: 1, options: WF_OPTIONS },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function buildDefaultWallDesignConfig(curationData: CurationData | null | undefined): WallDesignConfig {
  const areas = curationData?.areas ?? [];
  const result: Record<string, AreaWallNode> = {};
  for (const area of areas) {
    const units: Record<string, UnitWallNode> = {};
    for (const unit of area.units ?? []) {
      const subPartitions: Record<string, SubPartitionWallState> = {};
      for (const sp of effectiveSubPartitions(unit)) {
        subPartitions[sp.id] = { ...EMPTY_SP };
      }
      units[unit.id] = { subPartitions };
    }
    result[area.id] = { units };
  }
  return { areas: result };
}

export function formatWallForPrompt(state: SubPartitionWallState): string {
  const findOption = (opts: WallOption[], id: string) => opts.find(o => o.id === id);
  const parts: string[] = [];

  const wa = state.wa.map(id => findOption(WA_OPTIONS, id)?.zh).filter(Boolean) as string[];
  const wb = state.wb.map(id => findOption(WB_OPTIONS, id)?.zh).filter(Boolean) as string[];
  const wc = state.wc.map(id => findOption(WC_OPTIONS, id)?.zh).filter(Boolean) as string[];
  const wd = state.wd.map(id => findOption(WD_OPTIONS, id)?.zh).filter(Boolean) as string[];
  const we = state.we.map(id => findOption(WE_OPTIONS, id)?.zh).filter(Boolean) as string[];
  const wf = state.wf.map(id => findOption(WF_OPTIONS, id)?.zh).filter(Boolean) as string[];

  if (wa.length) parts.push(`造型结构: ${wa.join("、")}`);
  if (wb.length) parts.push(`主材质: ${wb.join("、")}`);
  if (wc.length) parts.push(`辅材肌理: ${wc.join("、")}`);
  if (wd.length) parts.push(`层次版式: ${wd.join("、")}`);
  if (we.length) parts.push(`灯光整合: ${we.join("、")}`);
  if (wf.length) parts.push(`氛围情绪: ${wf.join("、")}`);
  if (state.custom?.trim()) parts.push(`自定义需求: ${state.custom.trim()}`);

  return parts.join(" | ");
}

export function hasAnyWall(config: WallDesignConfig): boolean {
  return Object.values(config.areas).some(area =>
    Object.values(area.units).some(unit =>
      Object.values(unit.subPartitions).some(sp =>
        sp.wa.length > 0 || sp.wb.length > 0 || sp.wc.length > 0 ||
        sp.wd.length > 0 || sp.we.length > 0 || sp.wf.length > 0
      )
    )
  );
}

export function countWallSelections(config: WallDesignConfig): number {
  let count = 0;
  for (const area of Object.values(config.areas)) {
    for (const unit of Object.values(area.units)) {
      for (const sp of Object.values(unit.subPartitions)) {
        count += sp.wa.length + sp.wb.length + sp.wc.length +
                 sp.wd.length + sp.we.length + sp.wf.length;
      }
    }
  }
  return count;
}

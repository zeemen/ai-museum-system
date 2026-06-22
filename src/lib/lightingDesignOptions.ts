import { effectiveSubPartitions } from "./effectiveSubPartitions";
import type { MatchGroup, UploadedMaterial } from "./designMatchTypes";
import type { CurationData } from "./curationTypes";

export type { UploadedMaterial } from "./designMatchTypes";

export interface LightingOption {
  id: string;
  label: string;
  desc: string;
  zh: string;
}

// LA — 环境光层次 (max 1)
export const LA_OPTIONS: LightingOption[] = [
  { id: "LA-1", label: "极暗≤30lux",    desc: "神秘暗场，展品自发光效果",           zh: "极低环境光≤30lux，神秘暗场，展品成为自发光焦点，戏剧性光影叙事" },
  { id: "LA-2", label: "暗调50-80lux",  desc: "低环境光暗调神秘，历史沉浸感",       zh: "低环境光50-80lux，暗调神秘，适合文物展柜与历史沉浸叙事空间" },
  { id: "LA-3", label: "柔和100-150lux",desc: "柔和静谧，舒适阅读型",               zh: "柔和环境光100-150lux，静谧均匀，适合图文展墙阅读与人文历史展区" },
  { id: "LA-4", label: "均匀200-300lux",desc: "明亮通透，科教儿童型",               zh: "均匀环境光200-300lux，明亮通透，适合科技馆儿童馆互动体验区" },
  { id: "LA-5", label: "明亮300-500lux",desc: "高亮现代，产业科技旗舰感",           zh: "高环境光300-500lux，现代明亮，适合产业馆企业旗舰展厅品牌展" },
  { id: "LA-6", label: "动态叙事变化",  desc: "随叙事内容动态调节照度",             zh: "动态环境光随叙事渐变，开场暗收场亮，沉浸剧场式叙事节奏控制" },
];

// LB — 重点照明方式 (max 2)
export const LB_OPTIONS: LightingOption[] = [
  { id: "LB-1",  label: "10°窄束聚焦",  desc: "精准聚焦文物，博物馆级",             zh: "10度窄光束精准聚焦，博物馆级重点照明，用于镇馆之宝与核心文物" },
  { id: "LB-2",  label: "24°中束展品",  desc: "中光束展品照明，均匀立体",           zh: "24度中光束展品照明，均匀还原立体感，适合雕塑模型器物照明" },
  { id: "LB-3",  label: "洗墙均匀光",   desc: "均匀照亮墙面，图文无阴影",           zh: "洗墙灯均匀照亮立面，无阴影渐变过渡，适合大幅图文展墙与书画照明" },
  { id: "LB-4",  label: "掠射肌理光",   desc: "侧向低角度凸显材质纹理",             zh: "掠射光低角度侧向照射，强化石材木材肌理凹凸感，戏剧性阴影效果" },
  { id: "LB-5",  label: "顶部圣光",     desc: "15°顶部垂直照射，神圣感",            zh: "顶部15度垂直圣光照射，神圣庄严感，适合雕塑纪念碑纪念馆核心展项" },
  { id: "LB-6",  label: "底部上照",     desc: "底部向上打光，悬浮漂浮感",           zh: "底部向上照射，展品呈现神秘悬浮漂浮效果，适合透明展台与装置艺术" },
  { id: "LB-7",  label: "背光轮廓",     desc: "背光勾勒剪影轮廓，戏剧感",           zh: "背光从后方勾勒展品轮廓剪影，戏剧性轮廓光，适合雕塑与装置背景塑形" },
  { id: "LB-8",  label: "追光戏剧",     desc: "舞台追光单点移动聚焦",               zh: "追光灯舞台级单点移动聚焦，戏剧表演感，适合行进式叙事与动态展演" },
  { id: "LB-9",  label: "三点立体光",   desc: "三灯位消除阴影，立体丰富",           zh: "三灯位立体照明消除阴影，主光侧光补光，完整还原展品立体形态" },
  { id: "LB-10", label: "无重点仅氛围", desc: "无定向重点光，纯氛围弥散",           zh: "无定向重点照明，仅依靠氛围漫射光，适合纯沉浸体验与多媒体投影区" },
];

// LC — 氛围光手法 (max 2)
export const LC_OPTIONS: LightingOption[] = [
  { id: "LC-1", label: "暗藏线性灯带", desc: "阴角灯带勾勒空间造型轮廓",            zh: "暗藏阴角线性灯带，无眩光勾勒展墙与展具造型轮廓，结构感与悬浮感强" },
  { id: "LC-2", label: "地脚引导灯带", desc: "地面灯带引导观众动线",                zh: "地脚灯带沿流线暗藏，低位引导观众动线，安全与氛围兼顾" },
  { id: "LC-3", label: "天花反光灯槽", desc: "天花灯槽间接漫射，柔和无影",          zh: "天花灯槽反光间接照明，柔和漫射全无眩光，高雅静谧的背景光环境" },
  { id: "LC-4", label: "彩色氛围点缀", desc: "低亮度彩色光局部点缀",                zh: "低亮度彩色氛围灯局部点缀，非主光源，强化主题色彩情绪与视觉层次" },
  { id: "LC-5", label: "星空点阵灯",   desc: "天花星空点阵，梦幻浪漫感",            zh: "天花星空点阵氛围灯，繁星感仰望体验，适合宇宙主题与沉浸式夜空场景" },
  { id: "LC-6", label: "无氛围纯功能", desc: "无辅助氛围光，纯功能照明",            zh: "无额外氛围辅光，仅保留功能性照明，极简纯粹，展品本身即空间焦点" },
];

// LD — 灯具形态安装 (max 2)
export const LD_OPTIONS: LightingOption[] = [
  { id: "LD-1",  label: "轨道射灯",     desc: "博物馆级轨道系统，主力灯具",         zh: "专业博物馆轨道射灯系统，位置可调，防眩格栅配件，是展厅最主力灯具" },
  { id: "LD-2",  label: "嵌入式筒灯",   desc: "嵌顶防眩，基础环境照明",             zh: "嵌入式防眩光筒灯，隐藏于天花，提供基础均匀环境照明，层高受限首选" },
  { id: "LD-3",  label: "线性洗墙灯",   desc: "线性LED洗墙，连续均匀覆盖",          zh: "线性LED洗墙灯，非对称配光蝙蝠翼曲线，连续均匀照亮展墙，无暗区" },
  { id: "LD-4",  label: "暗藏灯带槽",   desc: "暗藏灯带灯槽，隐光可见氛围",         zh: "暗藏线性LED灯带灯槽，见光不见灯，提供轮廓氛围光与间接漫射照明" },
  { id: "LD-5",  label: "光纤冷光源",   desc: "光纤零紫外，文物最高保护级",         zh: "光纤冷光源系统，光源发热端完全分离，零紫外零红外，最高文物保护级别" },
  { id: "LD-6",  label: "大面积面板灯", desc: "软光面板灯，均匀弥散无阴影",         zh: "大面积软光LED面板灯，均匀弥散无阴影，适合儿童馆科技馆开放区照明" },
  { id: "LD-7",  label: "图案GOBO灯",   desc: "GOBO图案投影灯，光雕空间",           zh: "GOBO图案投影灯，将图案光影投射于地面墙面，光雕空间叙事，沉浸感强" },
  { id: "LD-8",  label: "吊杆射灯",     desc: "吊杆可调高度射灯，灵活补光",         zh: "吊杆射灯高度可调，适合挑高空间与大型装置灵活补光定位" },
  { id: "LD-9",  label: "无可见灯具",   desc: "完全隐藏光源，只见光不见灯",         zh: "光源完全隐藏不可见，只见光不见灯，极致简洁纯净的空间视觉呈现" },
  { id: "LD-10", label: "自然天光",     desc: "侧高窗过滤自然光，日光感",           zh: "从高侧窗引入过滤自然光，日光漫射感，美术馆级自然光展览体验" },
];

// LE — 色温与显色品质 (max 1)
export const LE_OPTIONS: LightingOption[] = [
  { id: "LE-1", label: "2700K暖黄/Ra95",  desc: "烛光暖调，历史文化非遗专属",       zh: "2700K暖黄光Ra95，烛光怀旧感，温暖人文，适合历史博物馆非遗传统文化展" },
  { id: "LE-2", label: "3000K暖白/Ra98",  desc: "博物馆级暖白，文物最高还原",       zh: "3000K暖白光Ra98博物馆级显色，文物色彩最高还原，R9≥90红色正确呈现" },
  { id: "LE-3", label: "3500K中性/Ra95",  desc: "中性暖调，高品质人文展馆",         zh: "3500K中性暖光Ra95，色彩自然平衡，适合人文艺术馆书画展精品展馆" },
  { id: "LE-4", label: "4000K中白/Ra90",  desc: "现代中性白，科技产业标准级",       zh: "4000K中性白光Ra90，现代理性，准确还原材质本色，适合科技馆产业展馆" },
  { id: "LE-5", label: "5000K冷白/Ra85",  desc: "冷调精密感，未来科技氛围",         zh: "5000K冷白光Ra85，冷峻精密，科技未来感，适合军事科技数字主题展馆" },
  { id: "LE-6", label: "动态色温可调",    desc: "2700K-5000K叙事渐变调色",          zh: "动态色温2700K-5000K渐变可调，根据叙事内容自动切换，沉浸剧场专属" },
  { id: "LE-7", label: "全彩RGB动态",     desc: "RGBW全彩沉浸变色，元宇宙感",      zh: "全彩RGBW动态变色，任意色域无极调节，沉浸式体验空间元宇宙专属配置" },
  { id: "LE-8", label: "单色氛围光",      desc: "蓝/红单色氛围，主题强烈",          zh: "单色蓝光或红光氛围，强烈主题色彩情绪，适合特定主题沉浸区域氛围渲染" },
];

// LF — 特殊照明技法 (max 3)
export const LF_OPTIONS: LightingOption[] = [
  { id: "LF-1",  label: "强明暗对比",   desc: "伦勃朗式戏剧性明暗chiaroscuro",    zh: "强烈明暗对比Chiaroscuro，伦勃朗式戏剧性光影，展品从黑暗中脱颖而出" },
  { id: "LF-2",  label: "边缘渐晕",     desc: "光斑边缘柔和渐晕，自然过渡",        zh: "边缘渐晕柔和光斑效果，光斑中心高亮边缘自然衰减，高雅精致无生硬感" },
  { id: "LF-3",  label: "光影几何切割", desc: "遮光叶片切割光束，几何投影",        zh: "遮光扇叶精准切割光束边界，形成锐利几何光影投影，空间雕刻感强烈" },
  { id: "LF-4",  label: "蜂窝防眩UGR≤16",desc: "蜂窝格栅防眩，博物馆无眩光标准",  zh: "蜂窝防眩格栅配件，统一眩光值UGR≤16，博物馆级无眩光标准保护眼睛" },
  { id: "LF-5",  label: "可调焦变焦",   desc: "现场调节光斑大小角度适配展品",      zh: "可调焦变焦聚光灯，现场调节光束角度适配不同尺寸展品，精准灵活定位" },
  { id: "LF-6",  label: "人体感应触发", desc: "无人暗场有人激活，节能互动",        zh: "人体感应触发照明，无观众时暗场节能，观众接近时自动激活展品照明" },
  { id: "LF-7",  label: "烛光摇曳模拟", desc: "暖光摇曳模拟烛火，历史情境",        zh: "暖光摇曳烛光效果模拟，历史情境还原，非遗手工艺与传统文化主题专属" },
  { id: "LF-8",  label: "天光顶照模拟", desc: "模拟自然天光从顶部漫入",            zh: "模拟自然天光顶照，渐变蓝白光从天棚漫入，自然博物馆生态主题适配" },
  { id: "LF-9",  label: "365nm紫外荧光", desc: "紫外线激发荧光材料，神秘发光",     zh: "365nm紫外荧光照射，激发荧光材料发光，神秘探索感，考古地质主题专属" },
  { id: "LF-10", label: "镜面倒影延伸", desc: "镜面地面水面反射光延伸空间",        zh: "镜面地面或水面灯光倒影延伸，光影无限延伸感，沉浸空间专属视觉魔法" },
  { id: "LF-11", label: "体积光丁达尔", desc: "雾气或粉尘散射光束，神圣感",        zh: "体积光丁达尔效应，雾气粒子散射光束可见，神圣感空间戏剧性光柱效果" },
  { id: "LF-12", label: "雾幕穿透光",   desc: "雾幕介质中穿透光束，幻境感",        zh: "雾幕投影介质中穿透光束，光在雾气中漫射形成幻境感，沉浸体验专属" },
];

// LG — 氛围情绪 (max 1)
export const LG_OPTIONS: LightingOption[] = [
  { id: "LG-1",  label: "庄严神圣",  desc: "殿堂静谧，暗场聚光纪念感",   zh: "庄严神圣静谧，暗场中聚光灯照射核心展品，殿堂级博物馆礼仪感" },
  { id: "LG-2",  label: "神秘探索",  desc: "考古暗场，诱发好奇探索欲",   zh: "神秘探索未知，低照度暗场中局部点亮，诱发观众好奇心与探索欲望" },
  { id: "LG-3",  label: "崇高史诗",  desc: "纪念碑性，红色史诗震撼感",   zh: "崇高史诗纪念碑性，顶光垂直照射，庄严宏大，精神震撼，红色主题专属" },
  { id: "LG-4",  label: "理性精密",  desc: "实验室冷白，精密数据感",     zh: "理性精密实验室感，冷白均匀光，精准无感情，工程科学理性气质呈现" },
  { id: "LG-5",  label: "温暖人文",  desc: "烟火手作温度，人文关怀感",   zh: "温暖人文烟火气，暖黄光柔和漫射，手作温度与人文关怀，非遗民俗专属" },
  { id: "LG-6",  label: "未来冷峻",  desc: "科技界面，冷光数字感",       zh: "未来冷峻科技感，冷白或蓝光，数字界面感，精密前沿科技主题展专属" },
  { id: "LG-7",  label: "沉浸包裹",  desc: "超现实边界消融，全包裹感",   zh: "沉浸包裹超现实感，360度光色包裹，边界消融，观众成为光影的一部分" },
  { id: "LG-8",  label: "极简留白",  desc: "白盒子纯粹，展品独自发声",   zh: "极简留白神圣感，白盒子美术馆纯净光环境，无干扰，让展品独自发声" },
  { id: "LG-9",  label: "紧张警示",  desc: "冷硬红光，警觉戒备情绪",     zh: "紧张警示冷峻感，冷色或红色点缀，廉政警示国防军事教育主题专属" },
  { id: "LG-10", label: "欢乐活泼",  desc: "明亮多彩，儿童游戏感",       zh: "欢乐活泼明亮，高照度暖色彩色光，儿童馆研学馆护眼友好欢乐气氛" },
];

// ─── Types ────────────────────────────────────────────────────────────────────

export interface SubPartitionLightingState {
  la: string[];
  lb: string[];
  lc: string[];
  ld: string[];
  le: string[];
  lf: string[];
  lg: string[];
  custom?: string;
}

export interface UnitLightingNode {
  subPartitions: Record<string, SubPartitionLightingState>;
}

export interface AreaLightingNode {
  units: Record<string, UnitLightingNode>;
}

export interface LightingDesignConfig {
  areas: Record<string, AreaLightingNode>;
  materials?: UploadedMaterial[];
}

const EMPTY_SP: SubPartitionLightingState = {
  la: [], lb: [], lc: [], ld: [], le: [], lf: [], lg: [],
};

// 配置组描述（字段 / 标题 / 最大可选数 / 菜单库），供面板与 AI 匹配共用。
export const LIGHTING_GROUPS: MatchGroup[] = [
  { field: "la", title: "环境光层次",   max: 1, options: LA_OPTIONS },
  { field: "lb", title: "重点照明方式", max: 2, options: LB_OPTIONS },
  { field: "lc", title: "氛围光手法",   max: 2, options: LC_OPTIONS },
  { field: "ld", title: "灯具形态安装", max: 2, options: LD_OPTIONS },
  { field: "le", title: "色温显色品质", max: 1, options: LE_OPTIONS },
  { field: "lf", title: "特殊照明技法", max: 3, options: LF_OPTIONS },
  { field: "lg", title: "氛围情绪",     max: 1, options: LG_OPTIONS },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function buildDefaultLightingDesignConfig(curationData: CurationData | null | undefined): LightingDesignConfig {
  const areas = curationData?.areas ?? [];
  const result: Record<string, AreaLightingNode> = {};
  for (const area of areas) {
    const units: Record<string, UnitLightingNode> = {};
    for (const unit of area.units ?? []) {
      const subPartitions: Record<string, SubPartitionLightingState> = {};
      for (const sp of effectiveSubPartitions(unit)) {
        subPartitions[sp.id] = { ...EMPTY_SP };
      }
      units[unit.id] = { subPartitions };
    }
    result[area.id] = { units };
  }
  return { areas: result };
}

export function formatLightingForPrompt(state: SubPartitionLightingState): string {
  const find = (opts: LightingOption[], id: string) => opts.find(o => o.id === id);
  const parts: string[] = [];

  const la = state.la.map(id => find(LA_OPTIONS, id)?.zh).filter(Boolean) as string[];
  const lb = state.lb.map(id => find(LB_OPTIONS, id)?.zh).filter(Boolean) as string[];
  const lc = state.lc.map(id => find(LC_OPTIONS, id)?.zh).filter(Boolean) as string[];
  const ld = state.ld.map(id => find(LD_OPTIONS, id)?.zh).filter(Boolean) as string[];
  const le = state.le.map(id => find(LE_OPTIONS, id)?.zh).filter(Boolean) as string[];
  const lf = state.lf.map(id => find(LF_OPTIONS, id)?.zh).filter(Boolean) as string[];
  const lg = state.lg.map(id => find(LG_OPTIONS, id)?.zh).filter(Boolean) as string[];

  if (la.length) parts.push(`环境光层次: ${la.join("、")}`);
  if (lb.length) parts.push(`重点照明: ${lb.join("、")}`);
  if (lc.length) parts.push(`氛围光手法: ${lc.join("、")}`);
  if (ld.length) parts.push(`灯具形态: ${ld.join("、")}`);
  if (le.length) parts.push(`色温显色: ${le.join("、")}`);
  if (lf.length) parts.push(`特殊技法: ${lf.join("、")}`);
  if (lg.length) parts.push(`氛围情绪: ${lg.join("、")}`);
  if (state.custom?.trim()) parts.push(`自定义需求: ${state.custom.trim()}`);

  return parts.join(" | ");
}

export function hasAnyLighting(config: LightingDesignConfig): boolean {
  return Object.values(config.areas).some(area =>
    Object.values(area.units).some(unit =>
      Object.values(unit.subPartitions).some(sp =>
        sp.la.length > 0 || sp.lb.length > 0 || sp.lc.length > 0 ||
        sp.ld.length > 0 || sp.le.length > 0 || sp.lf.length > 0 || sp.lg.length > 0
      )
    )
  );
}

export function countLightingSelections(config: LightingDesignConfig): number {
  let count = 0;
  for (const area of Object.values(config.areas)) {
    for (const unit of Object.values(area.units)) {
      for (const sp of Object.values(unit.subPartitions)) {
        count += sp.la.length + sp.lb.length + sp.lc.length +
                 sp.ld.length + sp.le.length + sp.lf.length + sp.lg.length;
      }
    }
  }
  return count;
}

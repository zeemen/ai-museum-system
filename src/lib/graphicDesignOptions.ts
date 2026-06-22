import { effectiveSubPartitions } from "./effectiveSubPartitions";
import type { MatchGroup, UploadedMaterial } from "./designMatchTypes";
import type { CurationData } from "./curationTypes";

export type { UploadedMaterial } from "./designMatchTypes";

export interface GraphicOption {
  id: string;
  label: string;
  desc: string;
  zh: string;
}

// GPA — 平面版式范式 (max 1)
export const GPA_OPTIONS: GraphicOption[] = [
  { id: "GPA-1",  label: "中轴对称",    desc: "庄重仪式感，标题居中叙事",         zh: "中轴对称庄重版式，标题居中，两侧图文均匀分布，仪式感强，适合纪念馆历史馆" },
  { id: "GPA-2",  label: "左右分割",    desc: "图文并置，骨骼网格标准型",         zh: "左右分割骨骼网格，图像与文字并置对应，标准图文叙事，视觉节奏清晰" },
  { id: "GPA-3",  label: "时间轴线性",  desc: "横向时间节点，历史编年叙事",       zh: "横向时间轴节点排版，线性历史叙事，里程碑标注，适合通史陈列与历程展示" },
  { id: "GPA-4",  label: "模块化卡片",  desc: "等距网格重复，数据群像矩阵",       zh: "模块化等距卡片网格，信息矩阵重复单元，适合数据展示、人物群像、成就列举" },
  { id: "GPA-5",  label: "满版场景",    desc: "全出血背景压字，无边界沉浸",       zh: "满版场景背景图压字排版，无边界沉浸感，图像主导，文字叠加，视觉冲击力强" },
  { id: "GPA-6",  label: "语录大字报",  desc: "极简单标题留白，纪念力量感",       zh: "语录大字报极简版式，巨大标题气场，大面积留白，精神力量感，纪念碑性强" },
  { id: "GPA-7",  label: "数据仪表盘",  desc: "图表信息可视化，科技数据型",       zh: "数据仪表盘信息图表版式，柱状图折线图环形图组合，数据可视化，科技感精密" },
  { id: "GPA-8",  label: "焦点放射",    desc: "核心图像放射环绕，视觉聚焦",       zh: "焦点放射环绕排版，核心图像居中，辅助信息放射状分布，视线聚焦感强烈" },
  { id: "GPA-9",  label: "文献档案",    desc: "密集多栏排版，学术档案质感",       zh: "文献档案密集多栏排版，高信息密度，学术严谨感，适合文献展档案展史料陈列" },
  { id: "GPA-10", label: "场景融合",    desc: "无边框叙事融合，沉浸文旅型",       zh: "场景融合无边界排版，图文与空间背景融为一体，沉浸感强，适合文旅体验馆" },
];

// GPB — 字体气质 (max 1)
export const GPB_OPTIONS: GraphicOption[] = [
  { id: "GPB-1", label: "宋体/衬线",  desc: "思源宋体书卷气，人文典雅",   zh: "思源宋体衬线字体，书卷气排版，人文典雅气质，适合历史博物馆非遗文化展" },
  { id: "GPB-2", label: "黑体/无衬线",desc: "思源黑体现代理性，干净清晰", zh: "思源黑体无衬线字体，现代理性排版，干净清晰，适合科技馆产业馆城市规划馆" },
  { id: "GPB-3", label: "书法/碑刻",  desc: "手笔碑刻气势，点睛大字",    zh: "书法体碑刻感大标题，手笔气势磅礴，点睛大字效果，适合纪念馆党建馆语录墙" },
  { id: "GPB-4", label: "等宽/科技",  desc: "DIN等宽参数化，精密数字感", zh: "DIN等宽参数化字体，几何数字感，精密工业气质，适合科技馆数字展数据图表" },
  { id: "GPB-5", label: "圆体/卡通",  desc: "圆角卡通友好，活泼亲切感",  zh: "圆体卡通友好字体，圆角柔和，活泼亲切，适合儿童馆研学馆互动知识部分" },
  { id: "GPB-6", label: "手写/人文",  desc: "手写温度烟火气，匠心质感",  zh: "手写体人文温度排版，手作烟火气息，匠心质感，适合非遗手工艺民俗主题展" },
];

// GPC — 信息密度与图文比例 (max 1)
export const GPC_OPTIONS: GraphicOption[] = [
  { id: "GPC-1", label: "留白神圣",  desc: "30:20:50 极简神圣，图稀文少留白大",  zh: "留白神圣极简排版，30%图像20%文字50%留白，纯粹克制，神圣感，适合美术馆" },
  { id: "GPC-2", label: "图像主导",  desc: "60:20:20 图主导，视觉冲击为先",     zh: "图像主导版式，60%大图20%文字20%辅助，视觉冲击为先，情感感染力强" },
  { id: "GPC-3", label: "图文平衡",  desc: "40:40:20 图文各半，叙事阅读均衡",   zh: "图文平衡40:40:20版式，图像与文字对等，兼顾视觉与阅读，标准叙事展墙" },
  { id: "GPC-4", label: "文字主导",  desc: "20:60:20 文主导，学术档案密集",     zh: "文字主导20:60:20版式，密集正文为核心，学术档案质感，适合文献史料展" },
  { id: "GPC-5", label: "数据可视化",desc: "50:30:20 图表+数据，信息密集可视",  zh: "数据可视化50:30:20版式，图表与数据为主，信息密集可读，适合成就展数据展" },
  { id: "GPC-6", label: "极密档案",  desc: "多栏密集满版，档案馆文献感",        zh: "极密档案多栏满版排版，最大化信息密度，档案馆文献感，严谨学术气质" },
];

// GPD — 色彩主调 (max 1)
export const GPD_OPTIONS: GraphicOption[] = [
  { id: "GPD-1", label: "暖赭石大地", desc: "米白暖白底，历史博物馆谱系",   zh: "暖赭石大地色系，米白暖白纸质背景，碳黑软文字，高对比，历史博物馆经典配色" },
  { id: "GPD-2", label: "玄黑深灰",   desc: "炭黑沉浸背景，纪念碑庄严",    zh: "玄黑深灰纪念碑色系，深灰炭黑沉浸背景，克制庄严，红色或金色点缀，纪念馆专属" },
  { id: "GPD-3", label: "科技蓝电光", desc: "电光蓝深空灰，新质生产力感",   zh: "科技蓝电光色系，深空灰背景，电光蓝点缀，数字界面感，适合科技馆产业新质展" },
  { id: "GPD-4", label: "中国红朱砂", desc: "朱砂红玄黑，党建红色史诗",     zh: "中国红朱砂克制点缀，玄黑庄重底色，红色叙事力量，适合党建纪念馆红色主题展" },
  { id: "GPD-5", label: "纯白中性灰", desc: "白盒子极简，当代美术馆气质",   zh: "纯白中性灰极简主义，白盒子美术馆气质，高透亮度，让展品成为绝对主角" },
  { id: "GPD-6", label: "黛青墨绿",   desc: "东方文人水墨，非遗文化底蕴",   zh: "黛青墨绿东方文人色系，水墨意境，传统文化底蕴，适合非遗手工艺历史文化展" },
  { id: "GPD-7", label: "明黄活力",   desc: "明黄暖橙系，儿童研学活泼感",   zh: "明黄活力儿童色系，明亮暖橙撞色，活泼游戏感，适合儿童馆研学馆互动部分" },
  { id: "GPD-8", label: "品牌定制",   desc: "企业专属VI色系，品牌高度统一", zh: "品牌定制专属色系，与企业VI高度统一，品牌识别感强，适合企业馆品牌形象展" },
];

// GPE — 材质工艺 (max 2)
export const GPE_OPTIONS: GraphicOption[] = [
  { id: "GPE-1",  label: "哑光铜版纸覆膜", desc: "防反光覆膜写真，经典耐用",    zh: "哑光铜版纸覆膜写真，防反光覆膜工艺，色彩还原度高，经典耐用，博物馆级标准" },
  { id: "GPE-2",  label: "宣绒布壁布直喷", desc: "无反光绒面肌理，书卷人文感",  zh: "宣绒布壁布直喷，无反光绒面纤维肌理，手感温润，书卷气质，历史人文气质强" },
  { id: "GPE-3",  label: "丝绢布软装",     desc: "柔软半透明，东方优雅感",      zh: "丝绢布软装蒙装工艺，柔软半透明，东方优雅感，光线透射效果，高端展馆专属" },
  { id: "GPE-4",  label: "铝板UV金属质感", desc: "金属直印精密锐利，科技感",    zh: "铝板UV直印，金属刷纹底质，图文精密锐利，科技现代感，适合科技馆产业展馆" },
  { id: "GPE-5",  label: "亚克力雕刻填色", desc: "透明雕刻层次感，精工微观",    zh: "亚克力精工雕刻填色，层叠透明质感，悬浮漂浮深度，精工微观，高档艺术气质" },
  { id: "GPE-6",  label: "软膜灯箱背光",   desc: "均匀背光发光，视觉通透震撼",  zh: "软膜灯箱无缝卡布背光均匀，零颗粒漫射光，视觉通透发光，科技多媒体感强" },
  { id: "GPE-7",  label: "镂空金属激光切", desc: "激光镂空精雕，金属质感结构",  zh: "镂空金属板激光精雕，负空间图案，背光透射，结构感强烈，高端定制工艺" },
  { id: "GPE-8",  label: "仿古纸做旧拓片", desc: "做旧拓片肌理，历史沧桑感",    zh: "仿古纸做旧拓片工艺，岁月沧桑肌理叠加，历史感浓厚，考古遗址文物展专属" },
  { id: "GPE-9",  label: "石材UV融合肌理", desc: "石材底肌理融合，永恒厚重感",  zh: "石材UV图文融合肌理，天然石纹底印刷，图文与石材浑然一体，永恒厚重质感" },
  { id: "GPE-10", label: "木饰面板温暖",   desc: "木纹温润，非遗人文手作感",    zh: "胡桃木饰面板温暖木纹，自然手作质感，温润人文气息，非遗手工艺主题适配" },
];

// GPF — 特殊元素 (max 3)
export const GPF_OPTIONS: GraphicOption[] = [
  { id: "GPF-1",  label: "时间轴节点",  desc: "横向历史节点，编年叙事线",      zh: "横向时间轴节点标记，历史编年叙事，里程碑事件可视化，时间动线清晰连贯" },
  { id: "GPF-2",  label: "数据图表",    desc: "柱状/折线/环形图可视化",        zh: "柱状图折线图环形图数据可视化，信息密度高，数据说话，适合成就展产业展" },
  { id: "GPF-3",  label: "历史地图",    desc: "古地图GIS信息图层叠加",         zh: "古地图GIS信息图层叠加，历史地理关系可视化，疆域变迁与地域文化直观呈现" },
  { id: "GPF-4",  label: "老照片修复",  desc: "sepia做旧修复，历史真实感",     zh: "sepia老照片修复做旧，历史真实感，情感温度叙事，记忆重现人文关怀" },
  { id: "GPF-5",  label: "文物线描图",  desc: "线描剖面结构图解，专业精准",    zh: "文物线描剖面结构图解，考古式专业绘制，精准呈现器物形制工艺与文物价值" },
  { id: "GPF-6",  label: "图标符号",    desc: "统一VI图标体系，导视识别感",    zh: "统一图标符号系统，与整体VI一致，快速识别，信息分类直观，导视感强" },
  { id: "GPF-7",  label: "书法大字",    desc: "书法语录大字报，精神力量感",    zh: "书法大字报语录呈现，手笔气势纵横，精神力量感，视觉震撼，纪念碑性表达" },
  { id: "GPF-8",  label: "拓片碑刻",    desc: "碑刻拓片肌理叠加，文明厚度",    zh: "拓片碑刻肌理叠加，金石篆刻质感，历史文明厚度，与现代排版形成时代对话" },
  { id: "GPF-9",  label: "3D渲染剖面",  desc: "3D爆炸图结构剖面，科技直观",    zh: "3D渲染爆炸图剖面图解，立体结构可视化，直观呈现内部构造与工艺原理" },
  { id: "GPF-10", label: "工艺流程图",  desc: "步骤流程图解，清晰工序呈现",    zh: "工艺流程步骤图解，生产工序或历史流程清晰呈现，图解化叙事逻辑明确" },
  { id: "GPF-11", label: "人物群像",    desc: "人物照片卡片阵列，群像感",       zh: "人物群像卡片阵列，照片统一处理，集体记忆感，适合人物展功勋展群英谱" },
  { id: "GPF-12", label: "引言语录框",  desc: "重点引言框选，核心观点突出",     zh: "引言语录框重点突出，核心观点视觉强化，思想深度叙事，提升展墙精神内涵" },
];

// GPG — 氛围情绪 (max 1)
export const GPG_OPTIONS: GraphicOption[] = [
  { id: "GPG-1", label: "疏朗庄重", desc: "留白书卷气，历史博物馆经典",    zh: "疏朗留白庄重书卷气，宁静典雅，节奏舒缓，博物馆级信息呈现质感" },
  { id: "GPG-2", label: "密集档案", desc: "严谨学术感，史料文献研究型",    zh: "密集档案严谨学术感，高信息量、学术表达、史料完整性优先，专业研究气质" },
  { id: "GPG-3", label: "温暖人文", desc: "烟火手作温度，非遗人文关怀",    zh: "温暖人文烟火手作感，情感叙事温度，亲切可读，人文关怀浓厚，非遗民俗专属" },
  { id: "GPG-4", label: "理性科技", desc: "精密数据感，工程科学理性",      zh: "理性科技精密数据感，冷峻精准，系统逻辑感，工程科学思维，科技产业展适配" },
  { id: "GPG-5", label: "极简当代", desc: "神圣留白克制，当代美术馆气质",  zh: "极简当代神圣留白感，白盒子美术馆克制气质，让展品独自发声，纯粹空间美学" },
  { id: "GPG-6", label: "活泼儿童", desc: "色块游戏感，儿童研学互动型",    zh: "活泼儿童色块游戏感，鲜艳跳跃色彩，趣味图解，亲子互动温度，儿童馆专属" },
  { id: "GPG-7", label: "沉浸场景", desc: "无边融合感，文旅体验沉浸型",    zh: "沉浸场景无边融合感，图文与空间无界，叙事连续，情境代入，文旅沉浸专属" },
  { id: "GPG-8", label: "纪念碑性", desc: "对称力量庄严，纪念纪念碑感",    zh: "纪念碑性对称力量感，宏大庄严，精神震撼，红色历史主题展专属气质" },
];

// ─── Types ────────────────────────────────────────────────────────────────────

export interface SubPartitionGraphicState {
  gpa: string[];
  gpb: string[];
  gpc: string[];
  gpd: string[];
  gpe: string[];
  gpf: string[];
  gpg: string[];
  custom?: string;
}

export interface UnitGraphicNode {
  subPartitions: Record<string, SubPartitionGraphicState>;
}

export interface AreaGraphicNode {
  units: Record<string, UnitGraphicNode>;
}

export interface GraphicDesignConfig {
  areas: Record<string, AreaGraphicNode>;
  materials?: UploadedMaterial[];
}

const EMPTY_SP: SubPartitionGraphicState = {
  gpa: [], gpb: [], gpc: [], gpd: [], gpe: [], gpf: [], gpg: [],
};

// 配置组描述（字段 / 标题 / 最大可选数 / 菜单库），供面板与 AI 匹配共用。
export const GRAPHIC_GROUPS: MatchGroup[] = [
  { field: "gpa", title: "版式范式", max: 1, options: GPA_OPTIONS },
  { field: "gpb", title: "字体气质", max: 1, options: GPB_OPTIONS },
  { field: "gpc", title: "信息密度", max: 1, options: GPC_OPTIONS },
  { field: "gpd", title: "色彩主调", max: 1, options: GPD_OPTIONS },
  { field: "gpe", title: "材质工艺", max: 2, options: GPE_OPTIONS },
  { field: "gpf", title: "特殊元素", max: 3, options: GPF_OPTIONS },
  { field: "gpg", title: "氛围情绪", max: 1, options: GPG_OPTIONS },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function buildDefaultGraphicDesignConfig(curationData: CurationData | null | undefined): GraphicDesignConfig {
  const areas = curationData?.areas ?? [];
  const result: Record<string, AreaGraphicNode> = {};
  for (const area of areas) {
    const units: Record<string, UnitGraphicNode> = {};
    for (const unit of area.units ?? []) {
      const subPartitions: Record<string, SubPartitionGraphicState> = {};
      for (const sp of effectiveSubPartitions(unit)) {
        subPartitions[sp.id] = { ...EMPTY_SP };
      }
      units[unit.id] = { subPartitions };
    }
    result[area.id] = { units };
  }
  return { areas: result };
}

export function formatGraphicForPrompt(state: SubPartitionGraphicState): string {
  const find = (opts: GraphicOption[], id: string) => opts.find(o => o.id === id);
  const parts: string[] = [];

  const gpa = state.gpa.map(id => find(GPA_OPTIONS, id)?.zh).filter(Boolean) as string[];
  const gpb = state.gpb.map(id => find(GPB_OPTIONS, id)?.zh).filter(Boolean) as string[];
  const gpc = state.gpc.map(id => find(GPC_OPTIONS, id)?.zh).filter(Boolean) as string[];
  const gpd = state.gpd.map(id => find(GPD_OPTIONS, id)?.zh).filter(Boolean) as string[];
  const gpe = state.gpe.map(id => find(GPE_OPTIONS, id)?.zh).filter(Boolean) as string[];
  const gpf = state.gpf.map(id => find(GPF_OPTIONS, id)?.zh).filter(Boolean) as string[];
  const gpg = state.gpg.map(id => find(GPG_OPTIONS, id)?.zh).filter(Boolean) as string[];

  if (gpa.length) parts.push(`版式范式: ${gpa.join("、")}`);
  if (gpb.length) parts.push(`字体气质: ${gpb.join("、")}`);
  if (gpc.length) parts.push(`信息密度: ${gpc.join("、")}`);
  if (gpd.length) parts.push(`色彩主调: ${gpd.join("、")}`);
  if (gpe.length) parts.push(`材质工艺: ${gpe.join("、")}`);
  if (gpf.length) parts.push(`特殊元素: ${gpf.join("、")}`);
  if (gpg.length) parts.push(`氛围情绪: ${gpg.join("、")}`);
  if (state.custom?.trim()) parts.push(`自定义需求: ${state.custom.trim()}`);

  return parts.join(" | ");
}

export function hasAnyGraphic(config: GraphicDesignConfig): boolean {
  return Object.values(config.areas).some(area =>
    Object.values(area.units).some(unit =>
      Object.values(unit.subPartitions).some(sp =>
        sp.gpa.length > 0 || sp.gpb.length > 0 || sp.gpc.length > 0 ||
        sp.gpd.length > 0 || sp.gpe.length > 0 || sp.gpf.length > 0 || sp.gpg.length > 0
      )
    )
  );
}

export function countGraphicSelections(config: GraphicDesignConfig): number {
  let count = 0;
  for (const area of Object.values(config.areas)) {
    for (const unit of Object.values(area.units)) {
      for (const sp of Object.values(unit.subPartitions)) {
        count += sp.gpa.length + sp.gpb.length + sp.gpc.length +
                 sp.gpd.length + sp.gpe.length + sp.gpf.length + sp.gpg.length;
      }
    }
  }
  return count;
}

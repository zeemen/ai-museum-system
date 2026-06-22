import { effectiveSubPartitions } from "./effectiveSubPartitions";
import type { MatchGroup, UploadedMaterial } from "./designMatchTypes";
import type { CurationData } from "./curationTypes";

export type { UploadedMaterial } from "./designMatchTypes";

export interface MultimediaOption {
  id: string;
  label: string;
  desc: string;
  zh: string;
}

// MA — 影像显示载体 (max 2)
export const MA_OPTIONS: MultimediaOption[] = [
  { id: "MA-1", label: "LED巨幕墙",      desc: "无缝拼接高亮度，主视觉核心载体",        zh: "LED小间距无缝拼接巨幕墙，高亮度高分辨率，作为展厅主视觉信息载体，播放宣传片、数据可视化与历史影像" },
  { id: "MA-2", label: "LED天幕/地屏",   desc: "头顶或脚下全覆盖，镜像沉浸感",          zh: "LED天幕或地屏全覆盖布置，头顶/脚下发光画面营造镜像无限延伸空间感，形成顶天立地沉浸包裹效果" },
  { id: "MA-3", label: "透明OLED展柜",   desc: "虚实叠加，展品与数字信息共存",           zh: "透明OLED/LCD自发光透明屏展柜，展品实物可见同时叠加数字标注、3D结构动画与参数信息，虚实无缝融合" },
  { id: "MA-4", label: "全息展柜",       desc: "空中悬浮影像，幻影成像无介质",           zh: "Pepper's Ghost原理45°反射膜全息展柜（180°/270°/360°规格），展品数字复原或虚拟讲解员悬浮空中，强烈科技仪式感" },
  { id: "MA-5", label: "柔性/曲面屏",   desc: "弧形包裹圆柱，有机形态展示",             zh: "可弯曲柔性LED或曲面屏，成型为圆柱、弧形廊道或异形展体，包裹观众视野，有机流动的数字雕塑形态" },
  { id: "MA-6", label: "球幕/穹幕",     desc: "半球内投，包裹式天象全景体验",            zh: "半球或穹幕内壁投影，鱼眼镜头全覆盖天象厅效果，适合宇宙星空、细胞微观、自然生态等全景沉浸叙事" },
  { id: "MA-7", label: "巨型球体LED",   desc: "悬挂发光球体，宇宙数据意象",              zh: "悬挂或落地巨型LED球体装置，发光数据可视化或宇宙星球意象，成为展厅视觉焦点与空间雕塑标志物" },
  { id: "MA-8", label: "电子纸墨水屏",  desc: "类纸质感低功耗，文字展板标签",            zh: "电子纸/墨水屏展板，类纸质感无蓝光，低功耗，适合文字密集型展板、文物标签、电子台卡，营造静雅阅读氛围" },
];

// MB — 投影互动类 (max 2)
export const MB_OPTIONS: MultimediaOption[] = [
  { id: "MB-1", label: "地面互动投影",   desc: "脚步触发粒子扩散，互动足迹光影",        zh: "地面红外激光雷达追踪互动投影，脚步触发粒子扩散、水墨晕染、莲花生长等效果，观众成为改变世界的笔刷" },
  { id: "MB-2", label: "墙面互动投影",   desc: "手触水墨晕染，文物修复复原体验",        zh: "墙面互动投影结合骨骼追踪，手势触发水墨晕染、历史场景复原、文物信息弹出，支持多人同时触控创作" },
  { id: "MB-3", label: "Mapping投影秀", desc: "建筑/模型表面精准贴合，光影活化",        zh: "精准对建筑立面、异形雕塑、实体沙盘进行Mapping投影，让静物动起来，历史建筑复原、战役推演等叙事" },
  { id: "MB-4", label: "沉浸BOX投影",   desc: "五面全包裹无缝投影房间，站立其中",       zh: "多面墙+地面全包裹投影空间（4-5面），超短焦激光投影+边缘融合，观众置身影像中心，360°沉浸叙事体验" },
  { id: "MB-5", label: "纱幕/水幕/雾幕",desc: "半透明介质朦胧层次，可穿越幻境",        zh: "投影打在纱幕、瀑布水幕或雾化墙上，形成朦胧半透明影像层次，可穿越的动态立体画面，分隔空间又通透" },
  { id: "MB-6", label: "互动沙盘投影",  desc: "手指触发地图漫游，多人协作探索",        zh: "桌面或实体沙盘投影结合触控，手指划动调取区域信息、叠加历史图层，多人同时协作城市规划或战役推演" },
];

// MC — 沉浸空间类 (max 1)
export const MC_OPTIONS: MultimediaOption[] = [
  { id: "MC-1", label: "CAVE沉浸空间",    desc: "3-6面立体投影包围，科研沉浸感",         zh: "3-6面立体投影CAVE空间，主动式立体成像+头部追踪视点校正，考古现场、宇宙深海等科研级真实感沉浸环境" },
  { id: "MC-2", label: "环幕影院",        desc: "180°-360°弧形巨幕，宏大叙事感",        zh: "180°-360°弧形环幕多机融合投影影院，阶梯座椅+环绕声场，历史长河、城市风貌、史诗战争等宏大叙事专属" },
  { id: "MC-3", label: "光影艺术空间",    desc: "teamLab式无边镜面花海无限反射",         zh: "镜面地板+全包围投影+感应互动的沉浸光影艺术空间，花海/星空/流水无限反射延伸，观众融入动态数字画卷" },
  { id: "MC-4", label: "暗场沉浸叙事",    desc: "全黑光束切割，粒子漂浮戏剧感",          zh: "全黑沉浸叙事空间，激光光束切割黑暗，粒子漫漂，展品成为唯一光源焦点，戏剧性舞台式叙事节奏控制" },
  { id: "MC-5", label: "行进式沉浸剧场",  desc: "多场景切换+演员+多媒体联动行走",        zh: "多场景切换的行进式沉浸剧场，演员配合多媒体投影声光电联动，观众边走边进入不同历史时空节点体验" },
];

// MD — XR虚拟现实类 (max 1)
export const MD_OPTIONS: MultimediaOption[] = [
  { id: "MD-1", label: "VR单人体验站",    desc: "头显+手柄，单人深度沉浸体验站",         zh: "VR头显单人体验站，配备6DOF追踪与手柄控制器，历史遗址复原、危险环境模拟、第一人称深度沉浸叙事" },
  { id: "MD-2", label: "VR影院动感座椅", desc: "多座位同步摇摆，影院级动感体验",         zh: "多座位VR影院+六自由度动感座椅，头显与平台运动严格同步，飞行穿越城市历史或深海探索等影院级体验" },
  { id: "MD-3", label: "VR大空间LBVR",   desc: "50-500㎡自由行走，多人共存",             zh: "50-500㎡VR大空间自由行走体验，背包PC+光学定位，多人虚拟化身可见，协作解谜或对抗，最高沉浸自由度" },
  { id: "MD-4", label: "AR叠加展柜",     desc: "平板对准展品，浮现3D信息层",             zh: "AR平板或眼镜对准实体展品，触发3D结构动画、历史场景复原、叠加参数标注，虚实精准锚定信息增强体验" },
  { id: "MD-5", label: "MR混合现实",     desc: "头显虚实融合，空间计算锚定",              zh: "MR头显在半透明镜片中叠加虚拟文物、操作界面，与真实展台精准锚定，虚拟文物可放置于真实展桌上观察" },
  { id: "MD-6", label: "无头戴纯实体",   desc: "不采用XR设备，纯实体交互体验",           zh: "本部分不采用头戴式VR/AR/MR设备，依靠实体触控、投影互动、传感器等无障碍自然交互方式，体验流畅无门槛" },
];

// ME — AI智能交互类 (max 2)
export const ME_OPTIONS: MultimediaOption[] = [
  { id: "ME-1", label: "体感手势交互",    desc: "Kinect/雷达隔空手势，无接触操控",        zh: "Kinect或激光雷达捕捉身体姿态，隔空翻阅历史文献、挥手驱散云雾、拨开土层看遗迹，无接触自然操控" },
  { id: "ME-2", label: "触摸屏/触控桌",  desc: "多点触控信息查询闯关留言",                zh: "商业级高亮触摸屏或多人触控桌，知识闯关、文物高清浏览、多语言信息查询，配合微交互动画形成收集满足感" },
  { id: "ME-3", label: "AI语音对话",     desc: "AI问答导览，多语言实时交互",               zh: "语音唤醒+大模型对话AI导览，支持多语言问答，可与AI扮演的历史人物深度对话，知识库与展馆内容深度耦合" },
  { id: "ME-4", label: "全息AI数字人",   desc: "透明屏/全息柜虚拟讲解员",                  zh: "全息展柜或透明屏中的AI数字人讲解员，影视级建模+TTS语音合成+口型驱动，支持全双工语音打断式自然对话" },
  { id: "ME-5", label: "AI导览机器人",   desc: "仿人机器人自主巡游讲解互动",               zh: "仿人服务机器人+360°激光雷达自主导航，面部表情屏+LLM对话，主动引导观众，围观时自动切换讲解小剧场模式" },
  { id: "ME-6", label: "AIGC共创墙",     desc: "观众关键词→AI实时生成艺术展示",            zh: "观众输入关键词或简短描述，AI大模型实时生成画作投射到大屏，集体共创动态艺术墙，社交传播效应强" },
  { id: "ME-7", label: "AI书法绘画台",   desc: "机械臂+AI国风创作可视化",                  zh: "机械臂执笔结合AI生成内容，实时创作水墨书法或国画，AI创作过程完整可视化，传统文化与前沿AI技术的对话装置" },
  { id: "ME-8", label: "生物传感反馈",   desc: "脑电波/心率驱动画面，意念操控",            zh: "EEG脑电波头箍或心率传感器采集观众生理信号，专注度/情绪状态驱动莲花绽放、城市点亮等画面，意念操控体验" },
];

// MF — 机械装置类 (max 2)
export const MF_OPTIONS: MultimediaOption[] = [
  { id: "MF-1", label: "飞行/驾驶模拟器", desc: "六自由度运动平台+环幕同步",              zh: "六自由度电动运动平台+环幕视景系统，飞行/驾驶/航海全姿态模拟，运动与画面严格同步，第一人称操控真实感" },
  { id: "MF-2", label: "机械矩阵动力雕塑",desc: "千电机驱动波浪变形，动态艺术装置",       zh: "数千个小电机驱动的机械矩阵动力雕塑，波浪变形执行编程艺术编舞，配合灯光与音乐，成为展馆标志性视觉奇观" },
  { id: "MF-3", label: "机械臂互动装置",  desc: "工业臂拟人化表演，协作互动体验",         zh: "工业级机械臂拟人化设计为数字演员，手持屏幕与观众互动、为观众录制轨迹视频，安全围栏内精准力控柔顺演出" },
  { id: "MF-4", label: "升降/旋转展台",  desc: "仪式感出场多角度，精密机械展示",          zh: "伺服电机驱动升降旋转展台，核心文物或模型从地面缓缓升起，仪式感出场，360°多角度观赏，机械精密感强" },
  { id: "MF-5", label: "实体模型+Mapping",desc: "实体地形/建筑模型+投影叠加",             zh: "精制实体地形模型或建筑模型上叠加动态Mapping投影，历史演变、人口流动、建设进程等时空信息动态呈现" },
  { id: "MF-6", label: "气味/风/温控特效",desc: "气味释放+风雨+温度联动场景还原",         zh: "气味释放装置、风洞效果、温湿度模拟与影像内容同步联动，古街、战场、自然生态等多感官场景真实沉浸还原" },
];

// MG — 氛围情绪定义 (max 1)
export const MG_OPTIONS: MultimediaOption[] = [
  { id: "MG-1",  label: "震撼敬畏",  desc: "巨幕顶光宏大，纪念碑级叙事感",   zh: "震撼敬畏的宏大叙事感，巨型LED巨幕+顶部神圣光柱，观众被巨物尺度压倒，产生崇高审美与纪念碑级敬畏体验" },
  { id: "MG-2",  label: "探索好奇",  desc: "渐进揭示光路引导，诱发好奇心",   zh: "探索好奇的渐进发现感，光线引导动线暗示，局部点亮诱发好奇，层层解密式叙事节奏，让观众主动寻找下一个惊喜" },
  { id: "MG-3",  label: "科幻惊奇",  desc: "霓虹粒子赛博，未来科技超现实",   zh: "科幻惊奇的赛博未来感，紫蓝霓虹+粒子特效+非日常感，数字界面悬浮空间，超现实未来世界沉浸式视觉冲击" },
  { id: "MG-4",  label: "宁静沉思",  desc: "柔光极简禅意，冥想式观展体验",   zh: "宁静沉思的禅意极简感，均匀柔和漫射光+大量留白+水元素+自然音景，引导观众放慢脚步进入冥想式观展状态" },
  { id: "MG-5",  label: "燃情澎湃",  desc: "暖红动态上升，史诗热血叙事感",   zh: "燃情澎湃的史诗红色叙事，暖红动态光线+上升斜线构图+交响配乐，激发爱国热情与民族情感共鸣的红色主题专属" },
  { id: "MG-6",  label: "温暖人文",  desc: "暖光木质怀旧，历史温情记忆感",   zh: "温暖人文的怀旧温情感，琥珀暖黄光+老照片色调+木质柔软触感，传统文化、非遗民俗、历史记忆的温情呈现" },
  { id: "MG-7",  label: "神圣庄严",  desc: "金色光束对称，仪式感殿堂气质",   zh: "神圣庄严的殿堂仪式感，金色光束从上方洒下+对称轴线布局+静默肃穆，纪念馆革命主题的最高精神礼遇" },
  { id: "MG-8",  label: "沉浸包裹",  desc: "全感官包围边界消融，超现实感",   zh: "沉浸包裹的超现实感，360°光色声音包围，边界完全消融，观众成为光影数字世界的一部分，teamLab式体验巅峰" },
  { id: "MG-9",  label: "欢乐互动",  desc: "明亮多彩儿童游戏，护眼友好",     zh: "欢乐活泼的儿童友好感，高照度明亮暖色+多彩互动反馈+游戏化引导机制，儿童馆研学馆护眼友好欢乐参与" },
  { id: "MG-10", label: "未来憧憬",  desc: "蓝光通透无限延伸，星空宇宙感",   zh: "未来憧憬的蓝色宇宙感，冷蓝通透发光+无限延伸镜面或星空天花，产业馆科技展AI主题的前沿憧憬与无限可能" },
];

// ─── Types ────────────────────────────────────────────────────────────────────

export interface SubPartitionMultimediaState {
  ma: string[];
  mb: string[];
  mc: string[];
  md: string[];
  me: string[];
  mf: string[];
  mg: string[];
  custom?: string;
}

export interface UnitMultimediaNode {
  subPartitions: Record<string, SubPartitionMultimediaState>;
}

export interface AreaMultimediaNode {
  units: Record<string, UnitMultimediaNode>;
}

export interface MultimediaDesignConfig {
  areas: Record<string, AreaMultimediaNode>;
  materials?: UploadedMaterial[];
}

const EMPTY_SP: SubPartitionMultimediaState = {
  ma: [], mb: [], mc: [], md: [], me: [], mf: [], mg: [],
};

// 配置组描述（字段 / 标题 / 最大可选数 / 菜单库），供面板与 AI 匹配共用。
export const MULTIMEDIA_GROUPS: MatchGroup[] = [
  { field: "ma", title: "影像显示载体", max: 2, options: MA_OPTIONS },
  { field: "mb", title: "投影互动类型", max: 2, options: MB_OPTIONS },
  { field: "mc", title: "沉浸空间类型", max: 1, options: MC_OPTIONS },
  { field: "md", title: "XR虚拟现实",   max: 1, options: MD_OPTIONS },
  { field: "me", title: "AI智能交互",   max: 2, options: ME_OPTIONS },
  { field: "mf", title: "机械装置类型", max: 2, options: MF_OPTIONS },
  { field: "mg", title: "氛围情绪定义", max: 1, options: MG_OPTIONS },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function buildDefaultMultimediaDesignConfig(curationData: CurationData | null | undefined): MultimediaDesignConfig {
  const areas = curationData?.areas ?? [];
  const result: Record<string, AreaMultimediaNode> = {};
  for (const area of areas) {
    const units: Record<string, UnitMultimediaNode> = {};
    for (const unit of area.units ?? []) {
      const subPartitions: Record<string, SubPartitionMultimediaState> = {};
      for (const sp of effectiveSubPartitions(unit)) {
        subPartitions[sp.id] = { ...EMPTY_SP };
      }
      units[unit.id] = { subPartitions };
    }
    result[area.id] = { units };
  }
  return { areas: result };
}

export function formatMultimediaForPrompt(state: SubPartitionMultimediaState): string {
  const find = (opts: MultimediaOption[], id: string) => opts.find(o => o.id === id);
  const parts: string[] = [];

  const ma = state.ma.map(id => find(MA_OPTIONS, id)?.zh).filter(Boolean) as string[];
  const mb = state.mb.map(id => find(MB_OPTIONS, id)?.zh).filter(Boolean) as string[];
  const mc = state.mc.map(id => find(MC_OPTIONS, id)?.zh).filter(Boolean) as string[];
  const md = state.md.map(id => find(MD_OPTIONS, id)?.zh).filter(Boolean) as string[];
  const me = state.me.map(id => find(ME_OPTIONS, id)?.zh).filter(Boolean) as string[];
  const mf = state.mf.map(id => find(MF_OPTIONS, id)?.zh).filter(Boolean) as string[];
  const mg = state.mg.map(id => find(MG_OPTIONS, id)?.zh).filter(Boolean) as string[];

  if (ma.length) parts.push(`影像显示: ${ma.join("、")}`);
  if (mb.length) parts.push(`投影互动: ${mb.join("、")}`);
  if (mc.length) parts.push(`沉浸空间: ${mc.join("、")}`);
  if (md.length) parts.push(`XR体验: ${md.join("、")}`);
  if (me.length) parts.push(`AI交互: ${me.join("、")}`);
  if (mf.length) parts.push(`机械装置: ${mf.join("、")}`);
  if (mg.length) parts.push(`氛围情绪: ${mg.join("、")}`);
  if (state.custom?.trim()) parts.push(`自定义需求: ${state.custom.trim()}`);

  return parts.join(" | ");
}

export function hasAnyMultimedia(config: MultimediaDesignConfig): boolean {
  return Object.values(config.areas).some(area =>
    Object.values(area.units).some(unit =>
      Object.values(unit.subPartitions).some(sp =>
        sp.ma.length > 0 || sp.mb.length > 0 || sp.mc.length > 0 ||
        sp.md.length > 0 || sp.me.length > 0 || sp.mf.length > 0 || sp.mg.length > 0
      )
    )
  );
}

export function countMultimediaSelections(config: MultimediaDesignConfig): number {
  let count = 0;
  for (const area of Object.values(config.areas)) {
    for (const unit of Object.values(area.units)) {
      for (const sp of Object.values(unit.subPartitions)) {
        count += sp.ma.length + sp.mb.length + sp.mc.length +
                 sp.md.length + sp.me.length + sp.mf.length + sp.mg.length;
      }
    }
  }
  return count;
}

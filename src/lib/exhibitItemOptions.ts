import { effectiveSubPartitions } from "./effectiveSubPartitions";
import type { MatchGroup, UploadedMaterial } from "./designMatchTypes";
import type { CurationData } from "./curationTypes";

export type { UploadedMaterial } from "./designMatchTypes";

export interface ExhibitOption {
  id: string;
  label: string;
  desc: string;
  zh: string;
}

// EXA — 陈列语法/方式 (max 2)
export const EXA_OPTIONS: ExhibitOption[] = [
  { id: "EXA-1", label: "独立焦点式", desc: "镇馆之宝独立聚焦，殿堂仪式感",   zh: "独立焦点式陈列，镇馆之宝单件主角，绝对聚焦大留白，殿堂级仪式感" },
  { id: "EXA-2", label: "系统序列式", desc: "同类展品横排，演变逻辑秩序",     zh: "系统序列式陈列，同类展品按时间或类型有序横排，演变逻辑清晰，学术严谨" },
  { id: "EXA-3", label: "场景复原式", desc: "历史情境原位还原，冻结时空",     zh: "场景复原式陈列，历史生活情境原位还原，冻结时空，展品嵌入情境，观众代入" },
  { id: "EXA-4", label: "对比并置式", desc: "差异对照陈列，跨时空对话张力",   zh: "对比并置式陈列，不同时期或地域同类展品并列，差异强化，跨文化学术张力" },
  { id: "EXA-5", label: "沉浸体验式", desc: "全包裹空间，360度环境叙事",     zh: "沉浸体验式陈列，投影或LED全包裹空间环境，360度身临其境叙事体验" },
  { id: "EXA-6", label: "开放仓储式", desc: "高密度可见存储，博物致知感",     zh: "开放仓储式陈列，高密度可见藏品架，透明库房呈现，博物致知收藏氛围" },
  { id: "EXA-7", label: "互动体验式", desc: "可操作参与，游戏化科普",         zh: "互动体验式陈列，可操作复制品与装置，观众主动参与，游戏化科普体验" },
  { id: "EXA-8", label: "悬吊漂浮式", desc: "充分利用顶部空间，仰视奇观",     zh: "悬吊漂浮式陈列，充分利用顶部空间，仰视奇观视角，重塑空间尺度感" },
];

// EXB — 展品/展项类型 (max 2)
export const EXB_OPTIONS: ExhibitOption[] = [
  { id: "EXB-1",  label: "历史文物",   desc: "青铜/玉器/瓷器/书画原件",       zh: "历史文物原件展陈，青铜器玉器陶瓷书画，博物馆级保护照明与展柜" },
  { id: "EXB-2",  label: "艺术创作",   desc: "油画/雕塑/当代装置艺术",        zh: "艺术作品展陈，油画雕塑当代装置，白盒子艺术语境，当代展示美学" },
  { id: "EXB-3",  label: "科技模型",   desc: "航天/工业/芯片精密模型",        zh: "科技工业模型展陈，航天器工业设备芯片晶圆，解构爆炸图，精密科技感" },
  { id: "EXB-4",  label: "自然标本",   desc: "动植物标本/矿石/化石",          zh: "自然标本展陈，剥制动物标本植物蜡叶标本矿石化石，生态复原呈现" },
  { id: "EXB-5",  label: "非遗工艺",   desc: "手工艺品/活态工坊演示",         zh: "非遗手工艺品展陈，可见制作演示过程，匠心传承，活态工坊展示" },
  { id: "EXB-6",  label: "文献档案",   desc: "古籍/手稿/照片/地图档案",       zh: "文献档案展陈，古籍善本手稿历史照片地图，桌柜俯视，恒温恒湿保护" },
  { id: "EXB-7",  label: "数字媒体",   desc: "影像/交互屏/投影为主体",        zh: "数字媒体展项，影像装置交互屏幕为主体展品，技术本身即展示语言" },
  { id: "EXB-8",  label: "高精复制品", desc: "1:1复制可触摸，科普体验",       zh: "高精度复制品展陈，1比1还原，可触摸体验，降低认知门槛，科普教育" },
  { id: "EXB-9",  label: "沙盘模型",   desc: "城市/建筑/地形缩尺模型",        zh: "沙盘缩尺模型展陈，城市规划建筑地形，鸟瞰俯视全景，场所空间认知" },
  { id: "EXB-10", label: "艺术装置",   desc: "大型空间特定场域创作",          zh: "大型艺术装置，空间特定场域创作，视觉震撼，成为部分标志性记忆点" },
];

// EXC — 展柜/载体形式 (max 1)
export const EXC_OPTIONS: ExhibitOption[] = [
  { id: "EXC-1", label: "四面独立柜",   desc: "360°全通透，镇馆之宝专属",     zh: "四面独立玻璃展柜，360度全视角观赏，博物馆级低反射超白玻璃" },
  { id: "EXC-2", label: "沿墙通柜",     desc: "线性系列，大体量陈列容量",     zh: "沿墙通体展柜，线性连续系列陈列，单面或双面玻璃，体量宏大" },
  { id: "EXC-3", label: "桌柜/平柜",    desc: "俯视观赏，书画档案首选",       zh: "桌式平柜展台，俯视45度至90度观赏，适合书画古籍扁平类展品" },
  { id: "EXC-4", label: "壁龛嵌入式",   desc: "与建筑整合，框景仪式感",       zh: "壁龛嵌入式展柜，内凹框景300mm深度，与建筑表面整合一体" },
  { id: "EXC-5", label: "悬挂/漂浮",    desc: "透明鱼线悬吊，失重感",         zh: "空中悬吊展示，透明鱼线或磁悬浮无支撑漂浮，轻盈奇观视觉效果" },
  { id: "EXC-6", label: "开放展台",     desc: "无玻璃阻隔，亲近观赏",         zh: "开放式无玻璃展台，展品直接呈现，亲密近距离感，高精复制品专用" },
  { id: "EXC-7", label: "低反射玻璃柜", desc: "超白低反射，通透无眩光",       zh: "博物馆级超白低反射夹胶玻璃展柜，反射率小于1%，通透无眩光效果" },
  { id: "EXC-8", label: "大型场景罩",   desc: "全景玻璃穹罩，沉浸复原",       zh: "大型玻璃穹罩场景复原展柜，全景包裹沉浸，历史情境还原首选" },
  { id: "EXC-9", label: "互动操作台",   desc: "可动手体验，教育参与",         zh: "互动操作展台，可拆装模型与按键触控，观众主动操作教育体验" },
];

// EXD — 氛围情绪 (max 1)
export const EXD_OPTIONS: ExhibitOption[] = [
  { id: "EXD-1", label: "庄严神圣", desc: "仪式感，殿堂级，低色温聚光",      zh: "庄严神圣氛围，仪式感殿堂级，暗场低色温聚光，展品自主发光感" },
  { id: "EXD-2", label: "神秘探索", desc: "考古现场感，发现与揭秘",          zh: "神秘探索氛围，考古现场感，幽暗环境，发现与揭秘的叙事张力" },
  { id: "EXD-3", label: "精致奢华", desc: "珠宝级，璀璨夺目",               zh: "精致奢华氛围，珠宝级展示，多点无影照明，材质璀璨光泽最大化" },
  { id: "EXD-4", label: "理性科技", desc: "精密秩序，冷白实验室感",          zh: "理性科技氛围，精密秩序，实验室感，冷白光高色温，信息密度高" },
  { id: "EXD-5", label: "温暖人文", desc: "手作温度，低色温烟火气",          zh: "温暖人文氛围，手作质感，低色温暖光，烟火气生活感，亲切近人" },
  { id: "EXD-6", label: "极简当代", desc: "白盒子，纯粹克制",               zh: "极简当代氛围，白盒子空间，纯粹克制，展品自身语言最大化表达" },
  { id: "EXD-7", label: "沉浸戏剧", desc: "场景化，伦勃朗光影电影感",        zh: "沉浸戏剧氛围，场景化叙事，伦勃朗光影，强烈明暗对比电影感" },
  { id: "EXD-8", label: "未来科幻", desc: "悬浮感，冷蓝数字界面",            zh: "未来科幻氛围，悬浮失重感，冷蓝发光界面，数字粒子特效环境" },
];

// EXE — 照明方案 (max 2)
export const EXE_OPTIONS: ExhibitOption[] = [
  { id: "EXE-1", label: "窄光束重点光", desc: "10°聚焦，精准无杂散",          zh: "博物馆级10度窄光束重点照明，精准聚焦展品，无杂散光泄漏" },
  { id: "EXE-2", label: "宽光束均匀光", desc: "24°全覆盖，柔和过渡",          zh: "24至36度宽光束均匀照明，全面覆盖展品，柔和过渡无热斑阴影" },
  { id: "EXE-3", label: "洗墙光",       desc: "均匀照墙，凸显材质肌理",       zh: "洗墙灯均匀照亮背景与展墙面，凸显材质肌理，氛围底色烘托" },
  { id: "EXE-4", label: "背光透射光",   desc: "半透明展品，晶莹内透",         zh: "背光透射照明，半透明玻璃玉石矿物，晶莹剔透内透发光感" },
  { id: "EXE-5", label: "无影珠宝光",   desc: "多点消影，极致璀璨",           zh: "无影珠宝照明，多灯位环绕消除阴影，金银器珠宝极致璀璨呈现" },
  { id: "EXE-6", label: "氛围地脚光",   desc: "底部泛光，悬浮感",             zh: "地脚暗藏氛围光，展柜底部泛光，悬浮感，轻盈托举视觉效果" },
  { id: "EXE-7", label: "自然天光模拟", desc: "顶部柔和漫射，高显色",         zh: "模拟自然天光照明，顶部柔和漫射，高显色性Ra大于95，真实还原" },
  { id: "EXE-8", label: "紫外荧光激发", desc: "矿物标本神秘发光",             zh: "365nm紫外光激发荧光，矿物宝石标本荧光色彩呈现，神秘发光感" },
];

// EXF — 多媒体/互动介入 (max 2)
export const EXF_OPTIONS: ExhibitOption[] = [
  { id: "EXF-1", label: "触控查询屏",   desc: "展品深度信息自助查询",         zh: "触控查询屏，展品深度信息自助查询，3D旋转浏览，文物档案检索" },
  { id: "EXF-2", label: "投影映射",     desc: "展品表面或背景动态投影",       zh: "投影映射展品表面或背景，动态内容叙事，沉浸环境营造，光影变换" },
  { id: "EXF-3", label: "AR/全息展示",  desc: "数字叠加实物，虚实融合",       zh: "AR增强现实或全息展示，数字内容叠加实物，虚实融合，深度解读" },
  { id: "EXF-4", label: "沉浸剧场",     desc: "360°环绕投影，仪式化场域",     zh: "沉浸剧场环绕投影，360度叙事影像，感官全包裹，仪式化场域体验" },
  { id: "EXF-5", label: "实物互动装置", desc: "可动手操作，参与式体验",       zh: "实物互动操作装置，观众动手参与，科普教育游戏化，体验驱动认知" },
  { id: "EXF-6", label: "定向声景",     desc: "私密专属音效，不干扰邻区",     zh: "定向扬声器声景设计，展品专属音效私密体验，不干扰周边其他区域" },
  { id: "EXF-7", label: "磁悬浮展示",   desc: "无接触漂浮，科技感震撼",       zh: "磁悬浮旋转展台，展品无接触悬浮自转，未来科技视觉震撼效果" },
  { id: "EXF-8", label: "数字电子标签", desc: "可远程更新的数字说明牌",       zh: "电子墨水屏或液晶数字标签，内容可远程更新，运营灵活，低耗能" },
];

// ─── Types ────────────────────────────────────────────────────────────────────

export interface SubPartitionExhibitState {
  exa: string[];
  exb: string[];
  exc: string[];
  exd: string[];
  exe: string[];
  exf: string[];
  custom?: string; // 自定义需求（用户自由编辑）
}

export interface UnitExhibitNode {
  subPartitions: Record<string, SubPartitionExhibitState>;
}

export interface AreaExhibitNode {
  units: Record<string, UnitExhibitNode>;
}

// 模块级上传资料（如展品展项清单），供 AI 匹配与出图子 Agent 共用。
export interface ExhibitItemConfig {
  areas: Record<string, AreaExhibitNode>;
  materials?: UploadedMaterial[];
}

const EMPTY_SP: SubPartitionExhibitState = { exa: [], exb: [], exc: [], exd: [], exe: [], exf: [] };

// 配置组描述（字段 / 标题 / 最大可选数 / 菜单库），供面板与 AI 匹配共用。
export const EXHIBIT_GROUPS: MatchGroup[] = [
  { field: "exa", title: "陈列方式",   max: 2, options: EXA_OPTIONS },
  { field: "exb", title: "展品/展项",  max: 2, options: EXB_OPTIONS },
  { field: "exc", title: "展柜/载体",  max: 1, options: EXC_OPTIONS },
  { field: "exd", title: "氛围情绪",   max: 1, options: EXD_OPTIONS },
  { field: "exe", title: "照明方案",   max: 2, options: EXE_OPTIONS },
  { field: "exf", title: "多媒体介入", max: 2, options: EXF_OPTIONS },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function buildDefaultExhibitItemConfig(curationData: CurationData | null | undefined): ExhibitItemConfig {
  const areas = curationData?.areas ?? [];
  const result: Record<string, AreaExhibitNode> = {};
  for (const area of areas) {
    const units: Record<string, UnitExhibitNode> = {};
    for (const unit of area.units ?? []) {
      const subPartitions: Record<string, SubPartitionExhibitState> = {};
      for (const sp of effectiveSubPartitions(unit)) {
        subPartitions[sp.id] = { ...EMPTY_SP };
      }
      units[unit.id] = { subPartitions };
    }
    result[area.id] = { units };
  }
  return { areas: result };
}


export function formatExhibitForPrompt(state: SubPartitionExhibitState): string {
  const findOption = (opts: ExhibitOption[], id: string) => opts.find(o => o.id === id);
  const parts: string[] = [];

  const exa = state.exa.map(id => findOption(EXA_OPTIONS, id)?.zh).filter(Boolean) as string[];
  const exb = state.exb.map(id => findOption(EXB_OPTIONS, id)?.zh).filter(Boolean) as string[];
  const exc = state.exc.map(id => findOption(EXC_OPTIONS, id)?.zh).filter(Boolean) as string[];
  const exd = state.exd.map(id => findOption(EXD_OPTIONS, id)?.zh).filter(Boolean) as string[];
  const exe = state.exe.map(id => findOption(EXE_OPTIONS, id)?.zh).filter(Boolean) as string[];
  const exf = state.exf.map(id => findOption(EXF_OPTIONS, id)?.zh).filter(Boolean) as string[];

  if (exa.length) parts.push(`陈列方式: ${exa.join("、")}`);
  if (exb.length) parts.push(`展品类型: ${exb.join("、")}`);
  if (exc.length) parts.push(`展柜载体: ${exc.join("、")}`);
  if (exd.length) parts.push(`氛围情绪: ${exd.join("、")}`);
  if (exe.length) parts.push(`照明方案: ${exe.join("、")}`);
  if (exf.length) parts.push(`多媒体介入: ${exf.join("、")}`);
  if (state.custom?.trim()) parts.push(`自定义需求: ${state.custom.trim()}`);

  return parts.join(" | ");
}

export function hasAnyExhibit(config: ExhibitItemConfig): boolean {
  return Object.values(config.areas).some(area =>
    Object.values(area.units).some(unit =>
      Object.values(unit.subPartitions).some(sp =>
        sp.exa.length > 0 || sp.exb.length > 0 || sp.exc.length > 0 ||
        sp.exd.length > 0 || sp.exe.length > 0 || sp.exf.length > 0
      )
    )
  );
}

export function countExhibitSelections(config: ExhibitItemConfig): number {
  let count = 0;
  for (const area of Object.values(config.areas)) {
    for (const unit of Object.values(area.units)) {
      for (const sp of Object.values(unit.subPartitions)) {
        count += sp.exa.length + sp.exb.length + sp.exc.length +
                 sp.exd.length + sp.exe.length + sp.exf.length;
      }
    }
  }
  return count;
}

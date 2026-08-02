// 04 序厅设计 · 选项库与出图 prompt（client-safe）
// 蓝本：Ai-XGT-agent/序厅设计/01-开始-工作方法.md（顶级设计师七步法）。
// 序厅 = 首部分 areas[0]，以「序厅一句话 + 7 类型 + 4 关键参数 + 主形象墙」生成整体效果图 prompt。
// 序厅在 02「展示空间·各部分建筑条件」里的完整建筑数据（层高 + 顶/地/窗/垂直 + 平面尺寸）沿用进本阶段。
import { formatArchConditionForPrompt, type AreaArchConditionState } from "./archConditionOptions";
import type { CurationArea, CurationData } from "./curationTypes";

// ── 7 种序厅类型（空间叙事模型，含馆类型适配） ─────────────────────────────────
export interface PrefaceTypeOption {
  id: string;
  label: string;
  model: string;   // 心理/空间叙事模型
  fit: string[];   // 适配馆类型关键词
  cn: string;      // 中文 prompt 片段
  en: string;      // 英文 prompt 片段
}

export const PREFACE_TYPES: PrefaceTypeOption[] = [
  { id: "ritual_corridor", label: "仪式过道型", model: "线性压抑→释放", fit: ["纪念", "文化", "历史"],
    cn: "穿过一段狭长压抑的前导过道后豁然进入开阔空间，以压抑与释放的强烈反差完成情绪转换",
    en: "a long compressed processional corridor opening abruptly into a vast hall, emotional shift through compression and release" },
  { id: "central_installation", label: "中央装置型", model: "向心聚焦", fit: ["文化", "科技", "儿童", "历史", "企业"],
    cn: "进门即见一座核心装置占据空间正中，所有视线向心汇聚，装置即主题",
    en: "a hero installation occupying the very center of the space, all sightlines converging, the installation itself is the theme" },
  { id: "immersive_dark", label: "沉浸暗场型", model: "全感官包裹", fit: ["科技", "企业", "文化"],
    cn: "全黑封闭空间内以投影与声光全方位包裹，数分钟沉浸式影像叙事",
    en: "a fully darkened sealed chamber wrapped in immersive projection and surround light-and-sound, a multi-minute cinematic narrative" },
  { id: "artifact_anchor", label: "文物镇厅型", model: "以物镇场", fit: ["历史", "文化"],
    cn: "一件超级重要的文物或复制品作为唯一焦点，独立打光，其余一切退入暗背景",
    en: "one supremely important artifact (or replica) as the sole focus under a single pool of light, everything else receding into darkness" },
  { id: "panorama_theater", label: "全景剧场型", model: "高潮前置", fit: ["历史", "企业", "科技"],
    cn: "以大型全景影像、沙盘或装置作为全馆预告片，一眼概览全部内容",
    en: "a grand panoramic film, sand-table or installation acting as the exhibition's trailer, previewing everything at a glance" },
  { id: "time_tunnel", label: "时空隧道型", model: "穿越式", fit: ["文化", "纪念", "历史"],
    cn: "穿越一条由灯光、投影与音效构成的时空隧道，完成「穿越到那个时代」的心理建立",
    en: "passing through a time-tunnel of light, projection and sound, establishing the psychological sense of traveling to another era" },
  { id: "void_meditation", label: "留白冥想型", model: "极简静默", fit: ["纪念", "艺术", "文化"],
    cn: "近乎空无一物，仅一段文字或一个微小符号，给观众纯粹的心理预备与静默",
    en: "a near-empty meditative void with only a single phrase or minimal symbol, offering pure silent psychological preparation" },
];

// ── 光环境（手册参数表：色温/主题照度/环境照度/对比度） ────────────────────────
export interface LightEnvOption {
  id: string; label: string;
  colorTemp: string; keyLux: string; ambientLux: string; contrast: string;
  cn: string; en: string;
}

export const LIGHT_ENV: LightEnvOption[] = [
  { id: "memorial", label: "纪念性", colorTemp: "3000K 暖", keyLux: "300lx", ambientLux: "30–50lx", contrast: "6:1 强戏剧",
    cn: "3000K 暖光，主题装置 300lx、环境 30–50lx，6:1 强戏剧对比",
    en: "3000K warm light, 300lx on the focal piece against 30-50lx ambient, dramatic 6:1 contrast" },
  { id: "historical", label: "历史性", colorTemp: "3500K", keyLux: "250lx", ambientLux: "80–100lx", contrast: "3:1 中度",
    cn: "3500K，主题 250lx、环境 80–100lx，3:1 中度对比",
    en: "3500K, 250lx key against 80-100lx ambient, moderate 3:1 contrast" },
  { id: "tech", label: "科技性", colorTemp: "4000–5000K 冷", keyLux: "200lx", ambientLux: "50lx", contrast: "4:1 + RGB 动态",
    cn: "4000–5000K 冷光，主题 200lx、环境 50lx，4:1 对比并叠加 RGB 动态光",
    en: "4000-5000K cool light, 200lx key against 50lx ambient, 4:1 contrast with dynamic RGB" },
  { id: "art", label: "艺术性", colorTemp: "4000K 中性", keyLux: "400lx", ambientLux: "120lx", contrast: "2.5:1 柔和",
    cn: "4000K 中性光，主题 400lx、环境 120lx，2.5:1 柔和对比",
    en: "4000K neutral light, 400lx key against 120lx ambient, soft 2.5:1 contrast" },
  { id: "cultural", label: "文化性", colorTemp: "3000K 温暖", keyLux: "250lx", ambientLux: "80lx", contrast: "3.5:1",
    cn: "3000K 温暖光，主题 250lx、环境 80lx，3.5:1 对比",
    en: "3000K warm light, 250lx key against 80lx ambient, 3.5:1 contrast" },
];

export interface SimpleOption { id: string; label: string; cn: string; en: string; }

// 视线第一焦点（手册参数2：视线引导线 / 第一眼看到什么）
export const SIGHTLINE_FOCUS: SimpleOption[] = [
  { id: "title_letters", label: "主题词立体字", cn: "入口正前方 30° 视线锥内为主题立体字墙", en: "a wall of dimensional theme letters dead-ahead within the 30-degree sight-cone" },
  { id: "installation", label: "核心装置/雕塑", cn: "入口正前方为核心装置或雕塑焦点", en: "a hero installation or sculpture as the frontal focal point" },
  { id: "large_image", label: "大型影像", cn: "入口正前方为大型影像幕", en: "a large-scale moving-image screen as the frontal focus" },
  { id: "artifact", label: "文物镇厅之物", cn: "入口正前方独立展柜内的镇厅文物", en: "a hero artifact in a standalone vitrine as the frontal focus" },
  { id: "architecture", label: "建筑空间本身", cn: "以建筑空间本身（挑空/拱廊/天窗）作为第一视觉", en: "the architecture itself (atrium, arcade or skylight) as the first visual" },
];

// 层高补偿策略（手册参数1：层高与空间体量）
export const HEIGHT_COMP: SimpleOption[] = [
  { id: "ample", label: "充足挑空（无需补偿）", cn: "序厅为全馆最高挑空空间，物理仪式感充足", en: "a double-height atrium, the tallest volume in the museum, full physical ceremony" },
  { id: "mirror_ceiling", label: "镜面顶视觉翻倍", cn: "镜面顶使视觉层高翻倍", en: "a mirrored ceiling doubling the perceived height" },
  { id: "dark_ceiling", label: "暗顶暗墙弱化天花", cn: "暗顶加暗墙弱化天花，让空间感「消失」延展", en: "dark ceiling and walls dissolving the soffit so the volume feels boundless" },
  { id: "sunken", label: "局部下沉制造高差", cn: "局部下沉地坪制造心理高差", en: "a locally sunken floor creating a psychological height difference" },
  { id: "compress_release", label: "前导压缩反衬释放", cn: "以低矮前导空间压缩，反衬序厅的开阔释放", en: "a low compressed forecourt heightening the release into the open preface hall" },
];

// 馆类型 → 推荐序厅类型（手册第 3 步映射）
export const MUSEUM_TYPE_RECO: { key: string; types: string[] }[] = [
  { key: "纪念", types: ["ritual_corridor", "void_meditation"] },
  { key: "历史", types: ["artifact_anchor", "panorama_theater"] },
  { key: "科技", types: ["immersive_dark", "central_installation"] },
  { key: "文化", types: ["central_installation", "time_tunnel"] },
  { key: "企业", types: ["immersive_dark", "panorama_theater"] },
  { key: "儿童", types: ["central_installation"] },
  { key: "艺术", types: ["void_meditation", "central_installation"] },
];

// 出图引擎
export const PREFACE_TOOLS: { id: string; label: string }[] = [
  { id: "mj", label: "Midjourney" },
  { id: "jimeng", label: "即梦" },
  { id: "sd", label: "Stable Diffusion" },
  { id: "nano", label: "Nano Banana" },
];

// ── 配置类型 ──────────────────────────────────────────────────────────────────
export interface PrefaceDesignConfig {
  oneLine: string;    // 序厅一句话（北极星，15–25 字）
  type: string;       // PREFACE_TYPES id
  lightEnv: string;   // LIGHT_ENV id
  sightline: string;  // SIGHTLINE_FOCUS id
  heightComp: string; // HEIGHT_COMP id
  focalWall: string;  // 核心焦点 / 主形象墙 文字描述
  custom?: string;    // 自定义补充
  tool?: string;      // 出图引擎 id
  prompt?: { cn: string; en: string }; // 最近一次生成/优化结果
}

const find = <T extends { id: string }>(list: T[], id: string): T | undefined => list.find((o) => o.id === id);
export const findPrefaceType = (id: string) => find(PREFACE_TYPES, id);

// 馆类型关键词命中 → 推荐序厅类型集合（确定性「宜」角标）
export function recommendPrefaceTypes(museumType?: string): Set<string> {
  const t = museumType ?? "";
  const out = new Set<string>();
  for (const row of MUSEUM_TYPE_RECO) if (t.includes(row.key)) row.types.forEach((x) => out.add(x));
  return out;
}

function defaultLightEnv(museumType?: string): string {
  const t = museumType ?? "";
  if (t.includes("纪念")) return "memorial";
  if (t.includes("科技") || t.includes("企业")) return "tech";
  if (t.includes("艺术")) return "art";
  if (t.includes("历史")) return "historical";
  return "cultural";
}

export function buildDefaultPrefaceDesignConfig(_curationData: CurationData | null | undefined, museumType?: string): PrefaceDesignConfig {
  const reco = [...recommendPrefaceTypes(museumType)];
  return {
    oneLine: "",
    type: reco[0] ?? "central_installation",
    lightEnv: defaultLightEnv(museumType),
    sightline: "installation",
    heightComp: "ample",
    focalWall: "",
    custom: "",
    tool: "mj",
  };
}

/**
 * 07 Prompt 集成用的「序厅设计」段：只保留 04 独有的决策。
 *
 * 刻意不复用 buildPrefacePrompt——那是序厅整体效果图的完整提示词，尾部带
 * 「广角 / 4K 超清 / 真实摄影质感」一类渲染套话，而 07 已有独立的镜头视角、
 * 画面分辨率、画面比例三段，两边都写只会互相打架。建筑条件与风格调性也已分别
 * 由 02、03 两段带入，这里不重复。
 *
 * 只对序厅所在部分（curationData.areas[0]）生效，其余部分为空段自动跳过。
 */
export function formatPrefaceForPrompt(config: PrefaceDesignConfig): string {
  const ty = findPrefaceType(config.type);
  const le = find(LIGHT_ENV, config.lightEnv);
  const sl = find(SIGHTLINE_FOCUS, config.sightline);
  const hc = find(HEIGHT_COMP, config.heightComp);

  return [
    config.oneLine?.trim() ? `核心立意「${config.oneLine.trim()}」` : "",
    ty ? `序厅类型${ty.label}（${ty.cn}）` : "",
    hc ? `层高策略${hc.cn}` : "",
    sl ? `视线第一焦点${sl.cn}` : "",
    config.focalWall?.trim() ? `主形象墙：${config.focalWall.trim()}` : "",
    le ? `光环境${le.cn}` : "",
    config.custom?.trim() ?? "",
  ].filter(Boolean).join("；");
}

const MJ_SUFFIX = " --ar 16:9 --v 6.1 --style raw";

const truncTxt = (s: string | undefined, max: number): string =>
  !s ? "" : s.length > max ? s.slice(0, max) + "…" : s;

// 序厅整体效果图 prompt（确定性，无 Key 即可用）。
// archCond = 02「各部分建筑条件」中序厅(areas[0])的完整条件（层高 + 顶/地/窗/垂直 + 平面尺寸），整体沿用。
export function buildPrefacePrompt(
  config: PrefaceDesignConfig,
  area0: CurationArea | null | undefined,  // curationData.areas[0]
  archCond?: AreaArchConditionState | null, // 02 序厅完整建筑条件
  styleText?: string,                       // 03 风格定位摘要（字符串）
  museumType?: string,
): { cn: string; en: string } {
  const ty = findPrefaceType(config.type);
  const le = find(LIGHT_ENV, config.lightEnv);
  const sl = find(SIGHTLINE_FOCUS, config.sightline);
  const hc = find(HEIGHT_COMP, config.heightComp);
  const title = area0?.title ?? "序厅";
  const archText = archCond ? formatArchConditionForPrompt(archCond) : "";
  const ceilingHcm = archCond?.ceilingH;
  const oneLine = config.oneLine?.trim();
  const focal = config.focalWall?.trim();
  const custom = config.custom?.trim();

  const cnArr = [
    `专业展馆序厅空间效果图，${museumType ?? "博物馆"}「${title}」`,
    oneLine ? `核心立意：${oneLine}` : "",
    ty ? `序厅类型：${ty.label}（${ty.cn}）` : "",
    archText ? `序厅建筑条件（沿用 02 展示空间）：${archText}` : "",
    hc ? `层高策略：${hc.cn}` : "",
    sl ? `视线第一焦点：${sl.cn}` : "",
    focal ? `核心焦点 / 主形象墙：${focal}` : "",
    le ? `光环境：${le.cn}` : "",
    styleText ? `整体风格调性：${truncTxt(styleText, 120)}` : "",
    custom || "",
    "单一绝对焦点、留白克制、电影级布光，博物馆建筑摄影，广角，1–2 名人物提供尺度，景深柔和，4K 超清，真实摄影质感",
  ].filter(Boolean);

  const enArr = [
    "architectural rendering of a museum preface hall (entrance gallery)",
    ty ? `preface type: ${ty.en}` : "",
    ceilingHcm ? `ceiling height about ${(ceilingHcm / 100).toFixed(1)}m` : "",
    hc ? hc.en : "",
    sl ? `first focal point: ${sl.en}` : "",
    focal ? `hero focal wall: ${focal}` : "",
    le ? `lighting: ${le.en}` : "",
    "a single absolute focal point, restrained negative space, cinematic lighting, museum architectural photography, wide angle, 1-2 human figures for scale, soft depth of field, 4K ultra-detailed, photoreal",
  ].filter(Boolean);

  const en = config.tool === "mj" ? enArr.join(", ") + MJ_SUFFIX : enArr.join(", ");
  return { cn: cnArr.join("，"), en };
}

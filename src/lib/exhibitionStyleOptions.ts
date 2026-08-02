// Client-safe — no server imports
//
// 部分智能风格匹配 · 逻辑层
// 蓝本：01-展馆策划/aigc_zone_smart_style_matcher.html
// 在 exhibitionStyleData.ts 的两级分类（部分类型 → 主题分类）与 8 维属性库之上，
// 提供状态模型、智能匹配、内容感知增强与「通用风格 + 内容专属」两段式中英双语提示词。

import {
  STYLE_ATTR_LIB,
  STYLE_CATEGORIES,
  CONTENT_ENHANCERS,
  ATTR_KEYS,
  ATTR_META,
  type StyleAttrKey,
  type StyleOption,
  type StyleCategory,
  type StyleSubtype,
} from "./exhibitionStyleData";
import { normalizeRenderPlatform } from "./renderPlatforms";

// Re-export data symbols so consumers只需依赖本模块。
export {
  STYLE_ATTR_LIB,
  STYLE_CATEGORIES,
  CONTENT_ENHANCERS,
  ATTR_KEYS,
  ATTR_META,
  TOOL_OPTIONS,
  NEGATIVE_PROMPT,
} from "./exhibitionStyleData";
export type {
  StyleAttrKey,
  StyleOption,
  StyleCategory,
  StyleSubtype,
  ToolOption,
  ContentEnhancer,
} from "./exhibitionStyleData";

// ─── State model ──────────────────────────────────────────────────────────────

export interface ZoneStyleState {
  category: string; // 部分类型（L1 大类 id）
  subtype: string; // 主题分类（L2 子类型 cn）
  attrs: Partial<Record<StyleAttrKey, string>>;
  overrides: StyleAttrKey[]; // 手动覆写过的维度
}

export interface ExhibitionStyleConfig {
  tool: string; // 全局 AIGC 工具
  zones: Record<string, ZoneStyleState>; // 按部分 id 存
}

// ─── Lookups ────────────────────────────────────────────────────────────────

export function findCategory(categoryId: string): StyleCategory | undefined {
  return STYLE_CATEGORIES.find((c) => c.id === categoryId);
}

export function findSubtype(categoryId: string, subtypeCn: string): StyleSubtype | undefined {
  return findCategory(categoryId)?.subtypes.find((s) => s.cn === subtypeCn);
}

export function lookupAttr(key: StyleAttrKey, id: string): StyleOption | undefined {
  return STYLE_ATTR_LIB[key]?.find((x) => x.id === id);
}

export function emptyZoneStyle(category = "", subtype = ""): ZoneStyleState {
  return { category, subtype, attrs: {}, overrides: [] };
}

// ─── Matching ─────────────────────────────────────────────────────────────────

// 单个维度的默认匹配值：取自所选主题分类的 8 维预设。
export function getDefaultAttr(categoryId: string, subtypeCn: string, key: StyleAttrKey): string {
  const sub = findSubtype(categoryId, subtypeCn);
  if (!sub) return "";
  return sub.attrs[ATTR_KEYS.indexOf(key)] ?? "";
}

// 一键智能匹配：返回主题分类预设的 8 维默认值。
export function autoMatchAttrs(categoryId: string, subtypeCn: string): Partial<Record<StyleAttrKey, string>> {
  const sub = findSubtype(categoryId, subtypeCn);
  if (!sub) return {};
  const attrs: Partial<Record<StyleAttrKey, string>> = {};
  ATTR_KEYS.forEach((k, i) => {
    const v = sub.attrs[i];
    if (v) attrs[k] = v;
  });
  return attrs;
}

// ─── 内容感知增强 ───────────────────────────────────────────────────────────────

// 扫描部分布展内容文本，返回去重后的英文场景元素增强短语。
export function getContentEnhancements(content?: string): string[] {
  const lower = (content ?? "").toLowerCase();
  if (!lower.trim()) return [];
  const matched: string[] = [];
  for (const en of CONTENT_ENHANCERS) {
    if (en.keywords.some((k) => lower.includes(k.toLowerCase()))) matched.push(en.add);
  }
  return [...new Set(matched)];
}

// ── 关键字猜测：把项目中文展馆类型/主题映射到分类库（best-effort）──────────────────
const CATEGORY_GUESS: Array<[RegExp, string]> = [
  [/规划|国土|园区|自贸|城市客厅|高新区/, "planning"],
  [/纪念|烈士|故居|长征|抗战|英烈/, "memorial"],
  [/校史|院史|厂史|党史|军史|行史|发展史|历史馆/, "history"],
  [/科普|研学|STEAM|禁毒|反诈|消防|安全教育|廉政|防灾/i, "steam"],
  [/科技馆|数字馆|天文|地震馆|生命科学|气象|智慧城市|数学馆/, "science"],
  [/美术|艺术馆|雕塑|摄影馆|设计馆|陶艺|珠宝|画/, "art"],
  [/非遗|民俗|民居|家谱|孝道|节庆|饮食文化|服饰文化/, "folk"],
  [/娱乐|消费|乐园|主题乐园|影城|沉浸式剧场|沉浸剧场|密室|逃脱|剧本杀|解谜|快闪|策展式零售|VR大空间|黑暗骑乘|Dark\s?Ride|骑乘/i, "enter"],
  [/企业|品牌|展厅|展示中心|总部|创新中心/, "corp"],
  [/产业|行业|交通|汽车|铁路|航空|地铁|船舶|航海|石油|煤炭|风能|水能|太阳能|核电|通讯|纺织|钢铁|制造|农业|林业|水利|工业/, "industry"],
  [/中医|药科|武术|电影|动漫|茶|酒|书法|戏曲|京剧|文学|音乐|新闻|文化/, "culture"],
  [/博物馆|博物|展览馆|纪念/, "museum"],
];

export function guessCategoryId(text?: string): string {
  if (!text) return "";
  for (const [re, id] of CATEGORY_GUESS) if (re.test(text)) return id;
  return "";
}

// 在已选分类内，按子类型名称在文本中做 best-effort 子类型猜测。
export function guessSubtypeCn(categoryId: string, text?: string): string {
  if (!categoryId || !text) return "";
  const cat = findCategory(categoryId);
  if (!cat) return "";
  for (const s of cat.subtypes) {
    const needle = s.cn
      .replace(/[（(].*?[)）]/g, "")
      .replace(/(博物馆|纪念馆|科普馆|教育馆|展示中心|展厅|博物|中心|大厅|馆|厅)$/u, "")
      .trim();
    if (needle && text.includes(needle)) return s.cn;
  }
  return "";
}

// 构建默认配置：每个部分一条；猜出主题分类时预填并自动匹配 8 维。
export function buildDefaultExhibitionStyleConfig(
  curationData: { areas?: Array<{ id: string }> } | null | undefined,
  categoryGuess = "",
  subtypeGuess = ""
): ExhibitionStyleConfig {
  const areas = curationData?.areas ?? [];
  const zones: Record<string, ZoneStyleState> = {};
  for (const area of areas) {
    const zone = emptyZoneStyle(categoryGuess, subtypeGuess);
    if (categoryGuess && subtypeGuess) zone.attrs = autoMatchAttrs(categoryGuess, subtypeGuess);
    zones[area.id] = zone;
  }
  return { tool: "mj", zones };
}

// ─── Prompt builder（两段式 · 中英双语）─────────────────────────────────────────

const PROMPT_LABEL_EN: Record<StyleAttrKey, string> = {
  art: "style", culture: "cultural context", emotion: "mood", era: "era",
  material: "materials", color: "color palette", narrative: "narrative", scene: "scene focus",
};

function splitKeywords(kw: string): { cn: string; en: string } {
  const [cn = "", en = ""] = kw.split("|");
  return { cn: cn.trim(), en: en.trim() };
}

export interface StylePrompt { cn: string; en: string; }

// contentText：本部分布展内容文本，用于内容专属增强（关键词识别）。
export function buildStylePrompt(zone: ZoneStyleState, tool: string, contentText?: string): StylePrompt {
  const sub = findSubtype(zone.category, zone.subtype);
  if (!sub) return { cn: "—", en: "—" };

  // 第一段：通用风格（8 维属性）
  const cnA: string[] = [`一个 ${sub.cn} 的展示空间`];
  const enA: string[] = [`Interior of a ${sub.en} exhibition space`];
  for (const k of ATTR_KEYS) {
    const v = zone.attrs[k];
    if (!v) continue;
    const it = lookupAttr(k, v);
    if (!it) continue;
    cnA.push(`${ATTR_META[k].cn}：${it.cn}`);
    enA.push(`${PROMPT_LABEL_EN[k]}: ${it.en}`);
  }
  cnA.push("真实建筑摄影质感，材质肌理清晰，光影考究，8K 超清");
  enA.push("professional architectural photography, crisp materials, considered lighting, 8K ultra-detailed");

  // 第二段：内容专属（主题关键词 + 内容感知增强）
  const cnB: string[] = [];
  const enB: string[] = [];
  const subKw = splitKeywords(sub.kw);
  if (subKw.cn) { cnB.push(`主题专属元素：${subKw.cn}`); enB.push(`thematic elements: ${subKw.en}`); }
  const enh = getContentEnhancements(contentText);
  if (enh.length) {
    cnB.push(`内容感知识别到 ${enh.length} 个场景元素增强`);
    enB.push(`content-specific scene elements: ${enh.join("; ")}`);
  }

  const cn = `【通用风格】\n${cnA.join("，")}${cnB.length ? `\n\n【内容专属】\n${cnB.join("，")}` : ""}`;
  let en = `[General Style]\n${enA.join(", ")}${enB.length ? `\n\n[Content-Specific]\n${enB.join(", ")}` : ""}`;
  if (normalizeRenderPlatform(tool) === "midjourney") en += " --ar 16:9 --style raw --stylize 200 --v 6.1";
  return { cn, en };
}

// 注入下游 AI 提示词的中文风格摘要（供方案生成 / 集成阶段复用）。
export function formatZoneStyleForPrompt(zone: ZoneStyleState): string {
  const parts: string[] = [];
  for (const k of ATTR_KEYS) {
    const v = zone.attrs[k];
    if (!v) continue;
    const it = lookupAttr(k, v);
    if (it) parts.push(`${ATTR_META[k].cn}:${it.cn}`);
  }
  return parts.join("；");
}

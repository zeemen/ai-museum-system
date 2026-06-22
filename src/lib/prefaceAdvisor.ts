// 04 序厅设计 · AI 智能建议
// 依据 01 序厅（首部分 areas[0]）内容 + 02 序厅层高/顶 + 03 风格定位，由「顶级序厅设计师 skill」
// 产出序厅一句话 + 类型 + 四关键参数 + 主形象墙建议，用户可再在菜单内微调。

import { db, ApiKeyStore } from "./db";
import { callLLM, AgentStreamCallback, ModelOverride } from "./agentRunner";
import {
  buildDefaultPrefaceDesignConfig, type PrefaceDesignConfig,
  PREFACE_TYPES, LIGHT_ENV, SIGHTLINE_FOCUS, HEIGHT_COMP,
} from "./prefaceDesignOptions";
import { formatArchConditionForPrompt, normalizeAreaArchCondition } from "./archConditionOptions";
import type { CurationData, CurationArea } from "./curationTypes";

/* ────────────────────────────────────────────────────────────────────────────
 * 顶级序厅设计师 SKILL（系统提示词，亦作为该子系统的设计知识总纲）
 * 提炼自《序厅设计 · 顶级设计师工作方法》。
 * ──────────────────────────────────────────────────────────────────────────── */
export const PREFACE_DESIGNER_SKILL = `你是一位**顶级展馆序厅（前厅/序厅）设计师**。序厅是全馆的「第一印象 + 主题定调 + 情绪开关」三合一，顶级与普通设计师的差距不在画得多好看，而在**想得多深、决策次序对不对**。

【序厅 5 大功能】主题定调（1 分钟内让观众明白看什么）· 情绪开关（从日常切换到参观状态）· 身份建立 · 预期管理 · 记忆锚点（参观 3 个月后仍能描述序厅）。

【序厅一句话】整个序厅设计的北极星，15–25 字，须有**具体意象 + 动作张力 + 可空间化 + 排他性**（只适合这一个项目）。反例：「传承文化、展望未来」这类空话。

【7 种序厅类型，按馆类型择 1 主】
- 仪式过道型（线性压抑→释放）· 留白冥想型（极简静默）→ 纪念馆类（沉重感先于震撼）
- 文物镇厅型（以物镇场）· 全景剧场型（高潮前置）→ 历史馆类（知识感先于体验）
- 沉浸暗场型（全感官包裹）· 中央装置型（向心聚焦）→ 科技馆类（震撼感先于深度）
- 中央装置型 · 时空隧道型（穿越式）→ 文化馆类（诗意先于信息）
- 沉浸暗场型 · 全景剧场型 → 企业馆类（力量感先于情感）
- 党史/革命→时空隧道·仪式过道；通史/历史→文物镇厅·全景剧场；艺术/当代→中央装置·留白冥想；规划→全景剧场·沉浸暗场；非遗/文化→中央装置·时空隧道；儿童→中央装置·沉浸暗场；工业遗产→仪式过道·文物镇厅（建筑本身即序厅）。

【类型六维微调（在馆类型基础上修正）】层高 ≤4.5m 倾向仪式/留白、回避全景；≥6m 利好全景/穹顶/装置。面积 ≤80㎡ 回避全景、利好留白；≥500㎡ 利好全景/沉浸。预算紧→回避沉浸、利好留白/仪式。**有真文物/镇厅之物→强推文物镇厅；无→回避文物镇厅、转沉浸/装置**；有原建筑可借→利好仪式/留白。观众肃穆纪念→利好仪式/留白、回避沉浸；儿童/年轻→利好沉浸/装置。信息密度高→利好全景、回避留白。

【序厅一句话写法（8 模板，先写 10–20 条再筛）】对比张力「从X的A走入Y的B」；具体意象「N1还在N2未V」「砖·瓦·火」；时间纵深「窑火不息千年一脉」；数字坐标「1937·12·13·一个永远不能忘记的坐标」；问句「你听过千年的呼吸吗」；动作动词「守着炉火守着匠心」；隐喻「瓦是屋顶的记忆」；第二人称「你即将看到的是永不熄灭的火」。须同时具备意象+张力+可空间化+排他性，改一字即不成立。

【4 个关键参数（草图阶段即精确锁定）】
1. 层高与体量：序厅须为全馆最高最大之一；若建筑不允许，用镜面顶/暗顶暗墙/局部下沉/前导压缩反衬补偿。
2. 视线引导线：观众入口第一眼应看到什么（主题词立体字 / 核心装置 / 大型影像 / 镇厅文物 / 建筑本身）。
3. 光环境：精确到色温 + 主题照度 + 环境照度 + 对比度（纪念 3000K·6:1 / 历史 3500K·3:1 / 科技 4000-5000K·4:1 / 艺术 4000K·2.5:1 / 文化 3000K·3.5:1）。
4. 主形象墙/核心焦点：序厅永远只有 **1 个绝对焦点**；主题词字高不超过墙面 1/3，克制即力量。

【避雷】主题词不可过大过多 · 不堆砌装置（只留 1 焦点）· 光不可均匀（对比度 3:1–8:1）· 只说一件事 · 留白时间（前 10-20 秒无信息）· 出口须明确。

【任务】只能从给定选项 id 中选择 type / lightEnv / sightline / heightComp；oneLine 与 focalWall 为你撰写的中文文字。严格输出 JSON，不要任何解释或 Markdown 代码块。`;

/* ──────────────────────────────────────────────────────────────────────────── */

export interface PrefaceAdviseResult {
  config: PrefaceDesignConfig;
  rationale: string;
  usedLLM: boolean;
  updatedAt: string;
}

interface AdvisedJson {
  rationale?: string;
  oneLine?: string;
  type?: string;
  lightEnv?: string;
  sightline?: string;
  heightComp?: string;
  focalWall?: string;
}

function extractJson(responseText: string): string {
  let s = responseText.trim();
  if (s.includes("```")) {
    const m = s.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (m) s = m[1].trim();
  }
  if (!s.startsWith("{")) {
    const a = s.indexOf("{"); const b = s.lastIndexOf("}");
    if (a >= 0 && b > a) s = s.slice(a, b + 1);
  }
  return s;
}

const inSet = (id: unknown, ids: Set<string>): id is string =>
  typeof id === "string" && ids.has(id);

const TYPE_IDS = new Set(PREFACE_TYPES.map((o) => o.id));
const LIGHT_IDS = new Set(LIGHT_ENV.map((o) => o.id));
const SIGHT_IDS = new Set(SIGHTLINE_FOCUS.map((o) => o.id));
const HEIGHT_IDS = new Set(HEIGHT_COMP.map((o) => o.id));

function buildOptionCatalog(): string {
  const line = (name: string, list: { id: string; label: string; model?: string }[]) =>
    `${name}: ${list.map((o) => `${o.id}(${o.label}${o.model ? "·" + o.model : ""})`).join(", ")}`;
  return [
    line("type 序厅类型", PREFACE_TYPES),
    line("lightEnv 光环境", LIGHT_ENV),
    line("sightline 视线第一焦点", SIGHTLINE_FOCUS),
    line("heightComp 层高补偿", HEIGHT_COMP),
  ].join("\n");
}

const trunc = (v: unknown, max = 2600): string => {
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return !s ? "（无）" : s.length > max ? s.slice(0, max) + "…" : s;
};

// 序厅 = 首部分 areas[0]
function prefaceArea(curation: CurationData | null | undefined): CurationArea | null {
  return (curation?.areas ?? [])[0] ?? null;
}

// 序厅在 02「各部分建筑条件」的完整数据（层高 + 顶/地/窗/垂直 + 平面尺寸），整体沿用。
function prefaceArchText(projectId: string, area0Id?: string): string {
  const arch = db.getOutput(projectId, "arch_condition")?.content as
    | { areas?: Record<string, unknown> }
    | undefined;
  const raw = area0Id ? arch?.areas?.[area0Id] : undefined;
  if (!raw) return "（02 未填序厅建筑条件）";
  return formatArchConditionForPrompt(normalizeAreaArchCondition(raw));
}

function buildUserPrompt(curation: CurationData | null | undefined, projectId: string, style: unknown, positioning: unknown): string {
  const a0 = prefaceArea(curation);
  return `请为以下展馆的**序厅（首部分）**做顶级序厅设计。

【01 序厅内容（首部分）】
标题：${a0?.title ?? "（序厅）"}
风格：${trunc(a0?.style, 400)}
内容/布展：${trunc(a0?.content ?? a0?.contentOutline, 1600)}

【全馆主题 / 定位】
${trunc(curation?.name, 80)} · ${trunc(curation?.theme, 200)} · ${trunc(curation?.positioning ?? positioning, 600)}

【03 展示风格定位】
${trunc(style, 1400)}

【02 序厅建筑条件（沿用「展示空间·各部分建筑条件」中序厅的完整设定）】
${prefaceArchText(projectId, a0?.id)}
（层高补偿 heightComp 须与上面已定的「顶」呼应；类型选择须尊重上面的平面体量与层高。）

【可选项 id（type/lightEnv/sightline/heightComp 只能从中选择）】
${buildOptionCatalog()}

【输出 JSON 结构】只返回 JSON：
{
  "rationale": "一句话中文设计思路(<=200字)",
  "oneLine": "序厅一句话(15-25字，有意象+张力+排他性)",
  "type": "<序厅类型 id>",
  "lightEnv": "<光环境 id>",
  "sightline": "<视线第一焦点 id>",
  "heightComp": "<层高补偿 id>",
  "focalWall": "核心焦点/主形象墙的具体设计描述(40-80字，只设 1 个绝对焦点)"
}`;
}

function applyAdvice(base: PrefaceDesignConfig, j: AdvisedJson): PrefaceDesignConfig {
  return {
    ...base,
    oneLine: (j.oneLine ?? "").trim() || base.oneLine,
    type: inSet(j.type, TYPE_IDS) ? j.type : base.type,
    lightEnv: inSet(j.lightEnv, LIGHT_IDS) ? j.lightEnv : base.lightEnv,
    sightline: inSet(j.sightline, SIGHT_IDS) ? j.sightline : base.sightline,
    heightComp: inSet(j.heightComp, HEIGHT_IDS) ? j.heightComp : base.heightComp,
    focalWall: (j.focalWall ?? "").trim() || base.focalWall,
  };
}

export async function runPrefaceAdvise(
  projectId: string,
  modelOverride?: ModelOverride,
  onStream?: AgentStreamCallback,
): Promise<PrefaceAdviseResult> {
  const curationOutput = db.getOutput(projectId, "curation");
  if (!curationOutput?.content) throw new Error("策划大纲尚未生成，请先完成 Stage 01");
  const curation = curationOutput.content as CurationData;

  const museumText = `${curation?.name ?? ""} ${curation?.theme ?? ""} ${curation?.positioning ?? ""}`;
  const base = buildDefaultPrefaceDesignConfig(curation, museumText);
  const emit = (type: "log" | "chunk", text: string) => onStream?.({ type, text });

  if (!modelOverride?.apiKey) {
    emit("log", "[序厅] 未配置 API Key，返回规则默认参数（可在菜单内调整）");
    return { config: base, rationale: "未配置模型，已按馆类型规则给出序厅默认参数。", usedLLM: false, updatedAt: new Date().toISOString() };
  }

  const keys = db.getApiKeys();
  const effectiveKeys: ApiKeyStore = {
    ...keys,
    [modelOverride.provider]: modelOverride.apiKey,
    ...(modelOverride.apiBase ? { [`${modelOverride.provider}_base`]: modelOverride.apiBase } : {}),
  };

  const style = db.getOutput(projectId, "exhibition_style")?.content ?? null;
  const positioning = db.getOutput(projectId, "global_style_desc")?.content ?? null;

  emit("log", `[序厅] 顶级序厅设计师 skill 分析中（${modelOverride.provider} / ${modelOverride.modelName}）...`);
  const onToken = onStream ? (chunk: string) => emit("chunk", chunk) : undefined;

  const responseText = await callLLM(
    modelOverride.provider, modelOverride.modelName,
    PREFACE_DESIGNER_SKILL, buildUserPrompt(curation, projectId, style, positioning),
    0.7, 1400, effectiveKeys, onToken,
  );

  try {
    const j = JSON.parse(extractJson(responseText)) as AdvisedJson;
    const config = applyAdvice(base, j);
    emit("log", "[序厅] ✅ 智能建议生成完成");
    return { config, rationale: (j.rationale ?? "").trim() || "已按序厅内容与馆类型给出类型与四参数建议。", usedLLM: true, updatedAt: new Date().toISOString() };
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    emit("log", `[序厅] ⚠️ JSON 解析失败，回退规则默认。原因: ${msg}`);
    return { config: base, rationale: "模型输出解析失败，已回退默认参数。", usedLLM: false, updatedAt: new Date().toISOString() };
  }
}

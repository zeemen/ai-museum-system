// 04 标题板 · AI 智能设计参数建议
// 依据 01 布展大纲 + 03 主题定位/展示风格 + 02 空间造型结构，由「顶级展馆标题板设计师 skill」
// 产出整馆三级默认设计参数（全馆基材 + 三级 enum 设计 + 各展区主色/底纹），用户可再在菜单内微调。

import { db, ApiKeyStore } from "./db";
import { callLLM, AgentStreamCallback, ModelOverride } from "./agentRunner";
import type { CurationData } from "./curationTypes";
import {
  buildDefaultTitleDesignConfig, type TitleDesignConfig, type TitleBoardLevel, type LevelDesign,
  CRAFT_TITLE, FONT_TITLE, LAYOUT, DECOR, MOUNT_MODES, LIGHTING, COLOR_TEMPS,
  INFO_DENSITY, GRAPHIC_FOCUS, COLOR_PALETTE, MOTIFS, MAT_TIERS,
} from "./titleBoardOptions";

/* ────────────────────────────────────────────────────────────────────────────
 * 顶级展馆标题板设计师 SKILL（系统提示词，亦作为该子系统的设计知识总纲）
 * ──────────────────────────────────────────────────────────────────────────── */
export const TITLE_BOARD_DESIGNER_SKILL = `你是一位**顶级展馆标题板（主题板）设计师**，深谙系列化导视设计、材料工艺与 AIGC 出图。你的职责：依据展馆的布展大纲、主题定位与空间造型结构，为整馆量身给出**三级标题板的默认设计参数**。

【系列化三一律（核心心法）】优秀的标题板系统不是把每块板做成独立作品，而是让它们成为同一首乐曲的不同声部——
- **统一性**：全馆只说一种视觉语言。1 套基材 / 1 种立体字工艺 / 1 个字体家族 / 1 套版式骨架 / 1 种安装方式 / 1 个色温，刚性统一。
- **层级性**：展区→单元→子分区视觉权重清晰递减——尺寸阶梯、字高阶梯、信息密度递增、饱和度递减（100%/80%/60%）。
- **差异性**：每展区专属 1 主色 + 1 底纹母题（唯二允许变化的变量），相邻展区不撞色系，利于章节认知与导视。

【三级体系】展馆标题分三级：一级=展区级(part)、二级=单元级(unit)、三级=子分区级(group)。铁律：
- **同级全馆一致**：同一层级所有板共用同一套设计参数（材质/字体/版式/工艺/灯光统一）。
- **三级分别设计、格式有差异**：尺寸·字高·字厚·色带逐级递减形成层级秩序（如展区>单元>子分区）。
- 立体字材质**全馆统一同批次金属**（严禁混用亚克力喷漆字与真金属字）；主标题字体**全馆≤2 款、统一 Heavy 无衬线黑体**；照明色温**全馆统一 3200K±150K、Ra≥95**。

【一致性自检（出参前逐条核对）】① 尺寸阶梯 展区≥单元≥子分区；② 字高阶梯严格递减；③ 立体字工艺/基材/字体/版式骨架 全馆各仅 1 种；④ 各展区主色互不相同、相邻不撞色系；⑤ 各展区底纹母题互不相同；⑥ 饱和度逐级递减。任一不满足须修正后再输出。

【色彩差异化】展区之间靠「主色 135° 斜向渐变 + 微蚀底纹母题」区分，同级结构保持一致。深色背板配暖金属字是博物馆叙事的稳妥基调。

【按展馆/展区调性选材】材质即叙事：
- 历史/纪念/博物 → 石材、铜板、实木、清水混凝土（庄重永恒）；
- 科技/规划/企业 → 拉丝/镜面不锈钢、铝板、玻璃、背发光亚克力、岩板（现代精密）；
- 自然/生态 → 实木、竹木、夯土、麻布（温暖质朴）；
- 工业/遗址 → 耐候钢、铁板、水泥板、穿孔金属（粗犷力量）；
- 艺术 → 清水混凝土、实木、铜板、艺术玻璃；非遗/民俗 → 实木、青瓦、竹编、夯土；
- 儿童/临展 → 软包、彩色亚克力、铝塑板（安全经济）。

【设计原则】叙事匹配 · 耐久优先 · 安全合规 · 灯光配合 · 预算平衡 · 统一中见层次。

【任务】只能从给定选项 id 中选择；给出整馆三级 enum 设计 + 全馆基材档 + 各展区主色/底纹，并用一句话(<=200字)中文说明设计思路。数值尺寸沿用系统 master 默认（你无需输出），以保证层级递减与一致性。严格输出 JSON，不要任何解释或 Markdown 代码块。`;

/* ──────────────────────────────────────────────────────────────────────────── */

export interface TitleAdviseResult {
  config: TitleDesignConfig;
  rationale: string;
  usedLLM: boolean;
  updatedAt: string;
}

interface AdvisedLevel {
  craftTitle?: string; fontTitle?: string; layout?: string; mount?: string;
  decor?: string; lighting?: string; colorTemp?: string;
  infoDensity?: string; graphicFocus?: string;
}
interface AdvisedJson {
  rationale?: string;
  matTier?: string;
  levels?: Partial<Record<TitleBoardLevel, AdvisedLevel>>;
  areaStyles?: Record<string, { color?: string; motif?: string }>;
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

const inRecord = (id: unknown, lib: Record<string, unknown>): id is string =>
  typeof id === "string" && Object.prototype.hasOwnProperty.call(lib, id);
const inArr = (id: unknown, ids: Set<string>): id is string =>
  typeof id === "string" && ids.has(id);

const PALETTE_IDS = new Set(COLOR_PALETTE.map(c => c.id));
const MOTIF_IDS = new Set(MOTIFS.map(m => m.id));

// 选项目录（喂给模型的合法 id 清单）。
function buildOptionCatalog(): string {
  const rec = (name: string, lib: Record<string, { label?: string; cn?: string }>) =>
    `${name}: ${Object.entries(lib).map(([id, o]) => `${id}(${o.label ?? o.cn ?? id})`).join(", ")}`;
  const arr = (name: string, list: { id: string; cn: string }[]) =>
    `${name}: ${list.map(o => `${o.id}(${o.cn})`).join(", ")}`;
  return [
    rec("matTier 全馆基材", MAT_TIERS),
    rec("craftTitle 立体字材质", CRAFT_TITLE),
    rec("fontTitle 字体", FONT_TITLE),
    rec("layout 版式", LAYOUT),
    rec("mount 安装方式", MOUNT_MODES),
    rec("decor 底纹", DECOR),
    rec("lighting 照明", LIGHTING),
    `colorTemp 色温: ${COLOR_TEMPS.map(t => t.id).join(", ")}`,
    `infoDensity 信息密度: ${INFO_DENSITY.map(t => `${t.id}(${t.label})`).join(", ")}`,
    rec("graphicFocus 图形重点", GRAPHIC_FOCUS),
    arr("color 展区主色(渐变)", COLOR_PALETTE),
    arr("motif 展区底纹母题", MOTIFS),
  ].join("\n");
}

function slimContext(projectId: string): { curation: unknown; style: unknown; positioning: unknown; arch: unknown; space: unknown } {
  return {
    curation: db.getOutput(projectId, "curation")?.content ?? null,
    style: db.getOutput(projectId, "exhibition_style")?.content ?? null,
    positioning: db.getOutput(projectId, "global_style_desc")?.content ?? null,
    arch: db.getOutput(projectId, "arch_condition")?.content ?? null,
    space: db.getOutput(projectId, "space_config")?.content ?? null,
  };
}

const trunc = (v: unknown, max = 2600): string => {
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return !s ? "（无）" : s.length > max ? s.slice(0, max) + "…" : s;
};

function buildUserPrompt(ctx: ReturnType<typeof slimContext>, areaIds: string[]): string {
  return `请为以下展馆设计整馆三级标题板默认参数。

【01 布展大纲 / 策划结构】
${trunc(ctx.curation, 3000)}

【03 主题定位 / 展示风格】
${trunc(ctx.style, 1800)}
${ctx.positioning ? `\n【全馆风格定位补充】\n${trunc(ctx.positioning, 1000)}` : ""}

【02 空间造型结构 / 建筑条件】
${trunc(ctx.arch, 1200)}
${ctx.space ? `\n【空间/面积配置】\n${trunc(ctx.space, 900)}` : ""}

【可选项 id（只能从中选择）】
${buildOptionCatalog()}

【各展区 areaId（areaStyles 的键必须取自这里）】
${areaIds.join(", ")}

【输出 JSON 结构】只返回 JSON：
{
  "rationale": "一句话中文设计思路(<=200字)",
  "matTier": "<基材 id>",
  "levels": {
    "part":  { "craftTitle":"","fontTitle":"","layout":"","mount":"","decor":"","lighting":"","colorTemp":"","infoDensity":"","graphicFocus":"" },
    "unit":  { ... 同结构 },
    "group": { ... 同结构 }
  },
  "areaStyles": { "<areaId>": { "color":"<主色 id>", "motif":"<底纹 id>" } }
}
要求：立体字材质(craftTitle)与字体(fontTitle)、色温(colorTemp)三级保持一致；各展区主色尽量互不相同以便区分；色温优先 3200K。`;
}

// 把 LLM 建议安全合并到 master 默认层级（仅覆盖合法 enum 字段，数值保持默认以维持层级阶梯）。
function mergeLevel(base: LevelDesign, a: AdvisedLevel | undefined): LevelDesign {
  if (!a) return base;
  return {
    ...base,
    craftTitle:   inRecord(a.craftTitle, CRAFT_TITLE) ? a.craftTitle : base.craftTitle,
    fontTitle:    inRecord(a.fontTitle, FONT_TITLE) ? a.fontTitle : base.fontTitle,
    layout:       inRecord(a.layout, LAYOUT) ? a.layout : base.layout,
    mount:        inRecord(a.mount, MOUNT_MODES) ? a.mount : base.mount,
    decor:        inRecord(a.decor, DECOR) ? a.decor : base.decor,
    lighting:     inRecord(a.lighting, LIGHTING) ? a.lighting : base.lighting,
    colorTemp:    COLOR_TEMPS.some(t => t.id === a.colorTemp) ? a.colorTemp! : base.colorTemp,
    infoDensity:  INFO_DENSITY.some(t => t.id === a.infoDensity) ? a.infoDensity! : base.infoDensity,
    graphicFocus: inRecord(a.graphicFocus, GRAPHIC_FOCUS) ? a.graphicFocus : base.graphicFocus,
  };
}

function applyAdvice(base: TitleDesignConfig, j: AdvisedJson): TitleDesignConfig {
  const level: Record<TitleBoardLevel, LevelDesign> = {
    part:  mergeLevel(base.sys.level.part, j.levels?.part),
    unit:  mergeLevel(base.sys.level.unit, j.levels?.unit),
    group: mergeLevel(base.sys.level.group, j.levels?.group),
  };
  // 立体字材质 / 字体 / 色温：以展区级为准，强制三级统一（§3.2/§3.3/§4.2）。
  for (const lvl of ["unit", "group"] as const) {
    level[lvl] = { ...level[lvl], craftTitle: level.part.craftTitle, fontTitle: level.part.fontTitle, colorTemp: level.part.colorTemp };
  }

  const areaStyles = { ...base.areaStyles };
  if (j.areaStyles) {
    for (const [areaId, st] of Object.entries(j.areaStyles)) {
      if (!areaStyles[areaId]) continue; // 只接受已存在的 areaId
      areaStyles[areaId] = {
        color: inArr(st?.color, PALETTE_IDS) ? st.color : areaStyles[areaId].color,
        motif: inArr(st?.motif, MOTIF_IDS) ? st.motif : areaStyles[areaId].motif,
      };
    }
  }

  return {
    ...base,
    sys: { ...base.sys, matTier: inRecord(j.matTier, MAT_TIERS) ? j.matTier : base.sys.matTier, level },
    areaStyles,
  };
}

export async function runTitleBoardAdvise(
  projectId: string,
  modelOverride?: ModelOverride,
  onStream?: AgentStreamCallback,
): Promise<TitleAdviseResult> {
  const curationOutput = db.getOutput(projectId, "curation");
  if (!curationOutput?.content) throw new Error("策划大纲尚未生成，请先完成 Stage 01");

  const base = buildDefaultTitleDesignConfig(curationOutput.content as CurationData);
  const emit = (type: "log" | "chunk", text: string) => onStream?.({ type, text });

  if (!modelOverride?.apiKey) {
    emit("log", "[标题板] 未配置 API Key，返回规则默认参数（可在菜单内调整）");
    return { config: base, rationale: "未配置模型，已按 master 规则给出三级默认参数。", usedLLM: false, updatedAt: new Date().toISOString() };
  }

  const keys = db.getApiKeys();
  const effectiveKeys: ApiKeyStore = {
    ...keys,
    [modelOverride.provider]: modelOverride.apiKey,
    ...(modelOverride.apiBase ? { [`${modelOverride.provider}_base`]: modelOverride.apiBase } : {}),
  };

  const ctx = slimContext(projectId);
  const areaIds = Object.keys(base.areaStyles);
  emit("log", `[标题板] 顶级设计师 skill 分析中（${modelOverride.provider} / ${modelOverride.modelName}）...`);
  const onToken = onStream ? (chunk: string) => emit("chunk", chunk) : undefined;

  const responseText = await callLLM(
    modelOverride.provider, modelOverride.modelName,
    TITLE_BOARD_DESIGNER_SKILL, buildUserPrompt(ctx, areaIds),
    0.7, 2200, effectiveKeys, onToken,
  );

  try {
    const j = JSON.parse(extractJson(responseText)) as AdvisedJson;
    const config = applyAdvice(base, j);
    emit("log", "[标题板] ✅ 智能建议生成完成");
    return { config, rationale: (j.rationale ?? "").trim() || "已按主题定位与空间结构给出三级设计建议。", usedLLM: true, updatedAt: new Date().toISOString() };
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    emit("log", `[标题板] ⚠️ JSON 解析失败，回退规则默认。原因: ${msg}`);
    return { config: base, rationale: "模型输出解析失败，已回退 master 默认参数。", usedLLM: false, updatedAt: new Date().toISOString() };
  }
}

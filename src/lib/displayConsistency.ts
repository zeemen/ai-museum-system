// 06 展示设计 · 跨模块一致性校验（client-safe 纯函数）
//
// 只提示不拦截：很多「冲突」是有意为之的设计选择（就是要用石膏板把桁架封掉），
// 拦下来只会碍事。这里负责把问题摆到台面上，判断权留给设计师。
//
// 只做两类有确定依据的检查：
//   R1 配置覆盖缺口 —— 纯结构判定，无需任何领域词表
//   R2/R3 顶部造型 vs 层高 / 馆类型 —— CeilingOption 自带 h、vt 两个结构化字段
// 展品/立面/灯光/多媒体的选项只有 {id,label,desc,zh} 纯文本，语义级互检得靠手写词表
// 硬凑，误报风险高于收益，本模块不做。

import { effectiveSubPartitions } from "./effectiveSubPartitions";
import type { CurationData } from "./curationTypes";
import { disciplineText, type SpaceOut } from "./promptAssembler";
import { ceilingHeightTier, findCeilingOption, type CeilingDesignConfig } from "./ceilingDesignOptions";
import { findCategory, type ExhibitionStyleConfig } from "./exhibitionStyleOptions";

export type CheckLevel = "ok" | "warn" | "bad";

export interface DisplayCheck {
  level: CheckLevel;
  title: string;
  detail?: string;
}

/** 五个组级学科：学科 id ↔ 配置。顶部是单元级，单独处理。 */
const SP_DISCIPLINES = [
  { id: "exhibit_design", label: "展品展项", key: "exhibitConfig" },
  { id: "wall_design",    label: "展立面",   key: "wallConfig" },
  { id: "graphic_design", label: "展示平面", key: "graphicConfig" },
  { id: "digital_design", label: "多媒体互动", key: "multimediaConfig" },
  { id: "lighting_design", label: "灯光照明", key: "lightingConfig" },
] as const;

/** 组级配置的通用形状：五个学科同形，因此无需引入各自模块的知识。 */
type SpStateMap = {
  areas?: Record<string, { units?: Record<string, { subPartitions?: Record<string, unknown> }> }>;
};

export interface DisplayConsistencyInput {
  curationData: CurationData | null | undefined;
  spaceOut: SpaceOut | null | undefined;
  archCondition: { areas?: Record<string, { ceilingH?: number }> } | null | undefined;
  exhibitionStyle: ExhibitionStyleConfig | null | undefined;
  ceilingConfig: CeilingDesignConfig | null | undefined;
  configs: Partial<Record<(typeof SP_DISCIPLINES)[number]["key"], SpStateMap | null>>;
}

/**
 * 该组在某学科下是否勾了菜单。
 *
 * 通用判定而非逐模块调 format*ForPrompt：五个 state 结构同形（若干 string[] 字段 +
 * 可选 custom），按形状判断即可，不必把五个模块都 import 进来。
 */
function hasSelection(state: unknown): boolean {
  if (!state || typeof state !== "object") return false;
  return Object.entries(state as Record<string, unknown>).some(([k, v]) =>
    k === "custom" ? typeof v === "string" && v.trim() !== "" : Array.isArray(v) && v.length > 0
  );
}

/** 层高档位的人话，用于告警文案。 */
const TIER_LABEL: Record<ReturnType<typeof ceilingHeightTier>, string> = {
  low: "<3m", mid: "3–4.5m", high: "4.5–6m", xhigh: ">6m",
};

/**
 * STYLE_CATEGORIES 的 12 个 id → CeilingOption.vt 的词表。
 *
 * 两套词表是各自独立长出来的，vt 此前没有任何消费方。多数是同名直译，
 * 少数（culture / enter / steam）在 vt 里没有对得上的项——这些**不映射**，
 * 于是该类型的项目直接跳过馆类型校验，而不是拿我的猜测去告警。
 */
const CATEGORY_TO_VT: Record<string, readonly string[]> = {
  museum:   ["museum_history"],
  science:  ["science", "aerospace"],
  planning: ["planning"],
  history:  ["museum_history"],
  memorial: ["memorial_red"],
  industry: ["industrial"],
  art:      ["contemp_art"],
  folk:     ["folk", "ethnic_region", "opera", "tea_wine"],
  corp:     ["corp"],
};

/** 最多点名几个出问题的组，超出只报数——清单是给人扫的，不是给人读的。 */
const MAX_NAMED = 3;

function nameList(names: string[]): string {
  const head = names.slice(0, MAX_NAMED).join("、");
  return names.length > MAX_NAMED ? `${head} 等 ${names.length} 组` : head;
}

export function runDisplayConsistencyChecks(input: DisplayConsistencyInput): DisplayCheck[] {
  const { curationData, spaceOut, archCondition, exhibitionStyle, ceilingConfig, configs } = input;
  const areas = curationData?.areas ?? [];
  if (areas.length === 0) return [];

  const checks: DisplayCheck[] = [];
  const groups = areas.flatMap((area) =>
    (area.units ?? []).flatMap((unit) =>
      effectiveSubPartitions(unit).map((sp) => ({ area, unit, sp }))
    )
  );

  // ── R1 五个组级学科的覆盖矩阵 ───────────────────────────────────────────────
  for (const disc of SP_DISCIPLINES) {
    const cfg = configs[disc.key] ?? null;
    const menuOnly: string[] = [];
    const agentOnly: string[] = [];
    const neither: string[] = [];

    for (const { area, unit, sp } of groups) {
      const state = cfg?.areas?.[area.id]?.units?.[unit.id]?.subPartitions?.[sp.id];
      const menu = hasSelection(state);
      // 与 07 实际注入同一套回落（组→单元→部分），否则「面板说有」会和「07 拿到」对不上。
      const agent = !!disciplineText(spaceOut ?? {}, disc.id, area.id, unit.id, sp.id);

      if (menu && agent) continue;
      const where = `${area.title}/${sp.title}`;
      if (agent) agentOnly.push(where);
      else if (menu) menuOnly.push(where);
      else neither.push(where);
    }

    if (neither.length === 0 && agentOnly.length === 0 && menuOnly.length === 0) {
      checks.push({ level: "ok", title: `${disc.label}　${groups.length}/${groups.length} 组已配齐` });
      continue;
    }

    // 整段为空最要命：07 里这一段直接不存在，比缺一半严重。
    if (neither.length > 0) {
      checks.push({
        level: "bad",
        title: `${disc.label}　${neither.length} 组菜单与子 Agent 均空`,
        detail: `${nameList(neither)} —— 07 的这一段会是空的`,
      });
    }
    if (agentOnly.length > 0) {
      checks.push({
        level: "warn",
        title: `${disc.label}　${agentOnly.length} 组已跑子 Agent 但菜单未勾`,
        detail: `${nameList(agentOnly)} —— 07 只拿到专项文本，没有菜单分类词`,
      });
    }
    if (menuOnly.length > 0) {
      checks.push({
        level: "warn",
        title: `${disc.label}　${menuOnly.length} 组已勾菜单但子 Agent 未跑`,
        detail: `${nameList(menuOnly)} —— 07 只拿到分类词，没有材料名与数值尺寸`,
      });
    }
  }

  // ── R2 / R3 顶部造型（单元级） ──────────────────────────────────────────────
  let ceilingConfigured = 0;
  for (const area of areas) {
    const ceilingHcm = archCondition?.areas?.[area.id]?.ceilingH;
    const category = exhibitionStyle?.zones?.[area.id]?.category;
    const allowedVt = category ? CATEGORY_TO_VT[category] : undefined;

    for (const unit of area.units ?? []) {
      const picked = ceilingConfig?.areas?.[area.id]?.units?.[unit.id]?.ceil?.[0];
      if (!picked) continue;
      const option = findCeilingOption(picked);
      if (!option) continue;
      ceilingConfigured++;

      if (ceilingHcm) {
        const tier = ceilingHeightTier(ceilingHcm);
        const fits = option.h.split("|");
        if (!fits.includes(tier)) {
          checks.push({
            level: "warn",
            title: `顶部·${area.title}/${unit.title}　层高不匹配`,
            detail: `「${option.label}」适配 ${fits.map((t) => TIER_LABEL[t as keyof typeof TIER_LABEL] ?? t).join(" / ")}，`
              + `本部分实际层高 ${(ceilingHcm / 100).toFixed(1)}m`,
          });
        }
      }

      if (allowedVt && option.vt) {
        const fitsVt = option.vt.split("|").filter(Boolean);
        if (fitsVt.length > 0 && !fitsVt.some((v) => allowedVt.includes(v))) {
          checks.push({
            level: "warn",
            title: `顶部·${area.title}/${unit.title}　馆类型不匹配`,
            detail: `「${option.label}」标注适配的馆类型不含本馆（03 展示风格定为${findCategory(category)?.cn ?? category}）`,
          });
        }
      }
    }
  }

  if (ceilingConfigured > 0 && !checks.some((c) => c.title.startsWith("顶部·"))) {
    checks.push({ level: "ok", title: `顶部造型　${ceilingConfigured} 个单元与层高、馆类型均匹配` });
  }

  return checks;
}

// 主题板「三级分别设计、同级全馆一致」逻辑层（client-safe）
import {
  CRAFT_TITLE, FONT_TITLE, LAYOUT, DECOR,
  COLOR_PALETTE, MOTIFS, MJ_SUFFIX,
  MOUNT_MODES, MAT_TIERS, LIGHTING, COLOR_TEMPS, INFO_DENSITY, GRAPHIC_FOCUS,
  type SwatchOption, type MotifOption,
} from "./titleBoardData";
import type { CurationData, CurationArea, CurationUnit } from "./curationTypes";
import { normalizeRenderPlatform } from "./renderPlatforms";

export {
  CRAFT_TITLE, MAT_PANEL, MOUNT, FONT_TITLE, BODY_FONTS, LAYOUT, DECOR,
  COLOR_PALETTE, MOTIFS, NUM_STYLES, LEVEL_OPTIONS, AI_TOOLS,
  MOUNT_MODES, MAT_TIERS, LIGHTING, COLOR_TEMPS, INFO_DENSITY, GRAPHIC_FOCUS,
} from "./titleBoardData";

// ── 类型 ───────────────────────────────────────────────────────────────────
export type TitleBoardLevel = "part" | "unit" | "group";
export type LevelDepth = "1" | "2" | "3";
export type NumStyle = "chinese" | "roman" | "arabic" | "part";
export type TitleView = "single" | "series" | "space";

/** 单个层级的完整设计参数（同级全馆一致，三级分别设计）。 */
export interface LevelDesign {
  size: [number, number]; // 板面尺寸 mm
  depth: number;          // 板厚 mm（§2 厚度列）
  titleH: number;         // 立体字高 mm
  sideH: number;          // 立体字字厚/侧高 mm（§3.2 字厚比例阶梯）
  installH: number;       // 安装中心/底边高 mm
  frameWidth: number;     // 边框宽 mm
  cornerR: number;        // 四角导角半径 mm
  mount: string;          // MOUNT_MODES id（嵌入/凸出/悬浮）
  craftTitle: string;     // CRAFT_TITLE id（立体词材质）
  fontTitle: string;      // FONT_TITLE id（字体：衬线 vs 黑体）
  layout: string;         // LAYOUT id（版式）
  stripeWidth: number;    // 顶部色带宽 mm
  saturation: number;     // 主色应用强度/饱和 %
  decor: string;          // DECOR id（底纹类型）
  decorOpacity: number;   // 底纹透明度 %
  lighting: string;       // LIGHTING id（照明方式）
  colorTemp: string;      // COLOR_TEMPS id（色温）
  infoDensity: string;    // INFO_DENSITY id（信息密度）
  graphicFocus: string;   // GRAPHIC_FOCUS id（图形分级重点）
}

export interface TitleBoardSys {
  levels: LevelDepth;
  numStyle: NumStyle;
  matTier: string; // MAT_TIERS id（全馆统一基材）
  level: Record<TitleBoardLevel, LevelDesign>;
}

export interface TitleBoardAreaStyle {
  color: string; // COLOR_PALETTE id
  motif: string; // MOTIFS id
}

export interface TitleBoardOverride {
  titleCn?: string;
  titleEn?: string;
  sub?: string;
}

export interface TitleDesignConfig {
  sys: TitleBoardSys;
  mainCn?: string;
  mainEn?: string;
  sub?: string;
  tool: string;
  areaStyles: Record<string, TitleBoardAreaStyle>;
  overrides: Record<string, TitleBoardOverride>;
}

export interface TitleBoard {
  key: string;
  level: TitleBoardLevel;
  areaId: string;
  unitId?: string;
  spId?: string;
  areaIndex: number;
  titleCn: string;
  titleEn: string;
  sub: string;
  numCn: string;
  numEn: string;
  color: SwatchOption;
  motif: MotifOption;
  design: LevelDesign;   // 该层级的设计参数
}

// ── 三级 master 默认（录自《展馆主题板AI辅助设计系统》） ───────────────────────
// 尺寸取 §2 区间中值；厚度/字厚/字高取 §2~§3.2 master 表；立体字材质·字体·色温全馆统一（§3.2/§3.3/§4.2）。
export const LEVEL_SPEC_DEFAULTS: Record<TitleBoardLevel, LevelDesign> = {
  part: {
    size: [4000, 2700], depth: 125, titleH: 220, sideH: 18, installH: 1500,
    frameWidth: 50, cornerR: 25, mount: "protrude",
    craftTitle: "brass_brushed", fontTitle: "sans_heavy", layout: "center_axial",
    stripeWidth: 80, saturation: 100, decor: "classical_motif", decorOpacity: 5,
    lighting: "wallwash", colorTemp: "3200K", infoDensity: "low", graphicFocus: "emblem",
  },
  unit: {
    size: [1800, 2000], depth: 70, titleH: 130, sideH: 10, installH: 1600,
    frameWidth: 35, cornerR: 15, mount: "protrude",
    craftTitle: "brass_brushed", fontTitle: "sans_heavy", layout: "left_align",
    stripeWidth: 60, saturation: 80, decor: "geometric", decorOpacity: 8,
    lighting: "wallwash", colorTemp: "3200K", infoDensity: "mid", graphicFocus: "image",
  },
  group: {
    size: [1000, 1400], depth: 35, titleH: 70, sideH: 5, installH: 1550,
    frameWidth: 25, cornerR: 10, mount: "inset",
    craftTitle: "brass_brushed", fontTitle: "sans_heavy", layout: "archival",
    stripeWidth: 40, saturation: 60, decor: "gradient_color", decorOpacity: 12,
    lighting: "spot", colorTemp: "3200K", infoDensity: "high", graphicFocus: "data",
  },
};

const cloneLevelSpec = (): Record<TitleBoardLevel, LevelDesign> => ({
  part: { ...LEVEL_SPEC_DEFAULTS.part, size: [...LEVEL_SPEC_DEFAULTS.part.size] as [number, number] },
  unit: { ...LEVEL_SPEC_DEFAULTS.unit, size: [...LEVEL_SPEC_DEFAULTS.unit.size] as [number, number] },
  group: { ...LEVEL_SPEC_DEFAULTS.group, size: [...LEVEL_SPEC_DEFAULTS.group.size] as [number, number] },
});

// ── 默认配置 ────────────────────────────────────────────────────────────────
export function buildDefaultTitleDesignConfig(curationData: CurationData | null | undefined): TitleDesignConfig {
  const areas = curationData?.areas ?? [];
  const areaStyles: Record<string, TitleBoardAreaStyle> = {};
  areas.forEach((a, i) => {
    areaStyles[a.id] = {
      color: COLOR_PALETTE[i % COLOR_PALETTE.length].id,
      motif: MOTIFS[i % MOTIFS.length].id,
    };
  });
  return {
    sys: { levels: "2", numStyle: "chinese", matTier: "standard", level: cloneLevelSpec() },
    mainCn: "", mainEn: "", sub: "", tool: "mj",
    areaStyles, overrides: {},
  };
}

// ── 编号生成 ────────────────────────────────────────────────────────────────
const CN_NUM = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];
const ROMAN = ["Ⅰ", "Ⅱ", "Ⅲ", "Ⅳ", "Ⅴ", "Ⅵ", "Ⅶ", "Ⅷ", "Ⅸ", "Ⅹ"];
const pad2 = (n: number) => String(n).padStart(2, "0");

function genNumber(numStyle: NumStyle, level: TitleBoardLevel, pi: number, ui: number, gi: number): { cn: string; en: string } {
  if (level === "group") {
    const g = `${pi + 1}.${ui + 1}.${gi + 1}`;
    return { cn: g, en: `Group ${g}` };
  }
  if (level === "unit") {
    switch (numStyle) {
      case "arabic": return { cn: `${pi + 1}.${ui + 1}`, en: `Unit ${pi + 1}.${ui + 1}` };
      case "part":   return { cn: `UNIT ${pad2(ui + 1)}`, en: `UNIT ${pad2(ui + 1)}` };
      default:       return { cn: `${ui + 1}`, en: `Unit ${ui + 1}` };
    }
  }
  switch (numStyle) {
    case "chinese": return { cn: CN_NUM[pi] ?? `${pi + 1}`, en: `Part ${pi + 1}` };
    case "roman":   return { cn: ROMAN[pi] ?? `${pi + 1}`, en: `Part ${ROMAN[pi] ?? pi + 1}` };
    case "arabic":  return { cn: `${pi + 1}`, en: `Part ${pi + 1}` };
    case "part":    return { cn: `PART ${pad2(pi + 1)}`, en: `PART ${pad2(pi + 1)}` };
    default:        return { cn: `${pi + 1}`, en: `Part ${pi + 1}` };
  }
}

// ── 部分主色/母题解析 ────────────────────────────────────────────────────────
export function resolveAreaStyle(config: TitleDesignConfig, areaId: string, areaIndex: number): { color: SwatchOption; motif: MotifOption } {
  const st = config.areaStyles[areaId];
  const color = COLOR_PALETTE.find(c => c.id === st?.color) ?? COLOR_PALETTE[areaIndex % COLOR_PALETTE.length];
  const motif = MOTIFS.find(m => m.id === st?.motif) ?? MOTIFS[areaIndex % MOTIFS.length];
  return { color, motif };
}

// ── 摊平为 board 列表（树由 01 大纲派生，注入该级设计参数） ─────────────────────
export function resolveBoards(curationData: CurationData | null | undefined, config: TitleDesignConfig): TitleBoard[] {
  const out: TitleBoard[] = [];
  const areas = curationData?.areas ?? [];
  const ns = config.sys.numStyle;
  const depth = config.sys.levels;

  areas.forEach((area, pi) => {
    const { color, motif } = resolveAreaStyle(config, area.id, pi);
    const ov = (key: string) => config.overrides[key] ?? {};

    const aOv = ov(area.id);
    const aNum = genNumber(ns, "part", pi, 0, 0);
    out.push({
      key: area.id, level: "part", areaId: area.id, areaIndex: pi,
      titleCn: aOv.titleCn ?? area.title ?? "", titleEn: aOv.titleEn ?? "", sub: aOv.sub ?? "",
      numCn: aNum.cn, numEn: aNum.en, color, motif, design: config.sys.level.part,
    });
    if (depth === "1") return;

    (area.units ?? []).forEach((unit, ui) => {
      const uKey = `${area.id}/${unit.id}`;
      const uOv = ov(uKey);
      const uNum = genNumber(ns, "unit", pi, ui, 0);
      out.push({
        key: uKey, level: "unit", areaId: area.id, unitId: unit.id, areaIndex: pi,
        titleCn: uOv.titleCn ?? unit.title ?? "", titleEn: uOv.titleEn ?? "", sub: uOv.sub ?? "",
        numCn: uNum.cn, numEn: uNum.en, color, motif, design: config.sys.level.unit,
      });
      if (depth !== "3") return;

      (unit.subPartitions ?? []).forEach((sp, gi) => {
        const gKey = `${area.id}/${unit.id}/${sp.id}`;
        const gOv = ov(gKey);
        const gNum = genNumber(ns, "group", pi, ui, gi);
        out.push({
          key: gKey, level: "group", areaId: area.id, unitId: unit.id, spId: sp.id, areaIndex: pi,
          titleCn: gOv.titleCn ?? sp.title ?? "", titleEn: gOv.titleEn ?? "", sub: gOv.sub ?? "",
          numCn: gNum.cn, numEn: gNum.en, color, motif, design: config.sys.level.group,
        });
      });
    });
  });

  return out;
}

// ── 提示词 ──────────────────────────────────────────────────────────────────
const LEVEL_CN: Record<TitleBoardLevel, string> = { part: "部分", unit: "单元", group: "组" };
const LEVEL_EN: Record<TitleBoardLevel, string> = { part: "zone", unit: "unit", group: "sub-unit" };
const SPACE_CN: Record<TitleBoardLevel, string> = { part: "部分入口", unit: "单元区段", group: "组" };
const SPACE_EN: Record<TitleBoardLevel, string> = { part: "zone entrance", unit: "unit zone", group: "sub-unit zone" };

// §6 画幅：部分级横构图 16:9，单元/组级竖构图 3:4。
function levelAr(level: TitleBoardLevel): string {
  return level === "part" ? "16:9" : "3:4";
}

// §5.1 主色 135° 斜向渐变（按 saturation 调制描述）。
function gradient(color: SwatchOption, sat: number): { cn: string; en: string } {
  return {
    cn: `${color.cn}主色 135°斜向渐变(HSL ${color.hslFrom} → ${color.hslTo}, 饱和${sat}%)`,
    en: `subtle 135-degree diagonal gradient background with colors HSL(${color.hslFrom}) to HSL(${color.hslTo}) at ${sat}% saturation`,
  };
}

function designWords(d: LevelDesign) {
  return {
    craft: CRAFT_TITLE[d.craftTitle], font: FONT_TITLE[d.fontTitle], layout: LAYOUT[d.layout],
    mount: MOUNT_MODES[d.mount], decor: DECOR[d.decor], lighting: LIGHTING[d.lighting],
    graphic: GRAPHIC_FOCUS[d.graphicFocus],
    colorTemp: COLOR_TEMPS.find(t => t.id === d.colorTemp),
    density: INFO_DENSITY.find(t => t.id === d.infoDensity),
  };
}

/** 单板特写 / 空间透视。系列对比见 buildSeriesPrompt。 */
export function buildBoardPrompt(board: TitleBoard, config: TitleDesignConfig, view: Exclude<TitleView, "series">): { cn: string; en: string } {
  const d = board.design;
  const tier = MAT_TIERS[config.sys.matTier];
  const { craft, font, layout, mount, lighting, graphic, colorTemp, density } = designWords(d);
  const [w, h] = d.size;
  const cnTitle = board.titleCn || "(主题词)";
  const enTitle = board.titleEn || board.titleCn || "(title)";
  const ar = levelAr(board.level);
  const grad = gradient(board.color, d.saturation);

  const temp = colorTemp?.id ?? d.colorTemp;

  if (view === "space") {
    const cn = [
      `展馆${SPACE_CN[board.level]}空间透视`,
      `视野中央可见${LEVEL_CN[board.level]}主题板,板面 ${w}×${h}mm,板厚 ${d.depth}mm,${mount.cn}`,
      `主题词"${cnTitle}"以 ${d.titleH}mm 立体字呈现(${craft.cn}),${font.cn}`,
      `顶部与底部隐藏式暖光灯带洗墙,色温 ${temp},${lighting?.cn}`,
      `底板:${grad.cn},${board.motif.cn}激光微蚀底纹(透明度${d.decorOpacity}%)`,
      `博物馆建筑摄影,轻微透视,人物 1-2 名提供尺度参照,景深柔和,4K 超清,真实摄影质感`,
    ].join(", ");
    const en = [
      `spatial perspective of a museum ${SPACE_EN[board.level]}`,
      `central ${LEVEL_EN[board.level]} theme board ${w}×${h}mm, ${d.depth}mm thick, ${mount.en}`,
      `3D raised dimensional metal letters "${enTitle}" ${d.titleH}mm tall in ${craft.en}, ${font.en}`,
      `top and bottom hidden warm LED light stripes washing the wall, ${temp} color temperature, ${lighting?.en}`,
      `${grad.en}, thin laser-engraved abstract micro-patterns of ${board.motif.en} at ${d.decorOpacity}% opacity`,
      `museum architectural photography, slight perspective, 1-2 human figures for scale, soft depth of field, 4K ultra-detailed, photoreal --ar ${ar}`,
    ].join(", ");
    return { cn, en };
  }

  // single：§6 canonical 模板（炭灰哑光+暗拉丝黄铜·3D 立体金属字·隐藏暖光灯带·HSL 斜向渐变·激光微蚀底纹）
  const cnArr = [
    `专业展馆${LEVEL_CN[board.level]}主题板,极简现代设计(${tier.cn})`,
    `结构化板面 ${w}×${h}mm,板厚 ${d.depth}mm,炭灰哑光饰面叠暗调拉丝黄铜,${mount.cn}`,
    `${d.frameWidth}mm 阳极氧化铝边框,R${d.cornerR} 导角`,
    `3D 立体金属主题字"${cnTitle}"(${craft.cn}),字高 ${d.titleH}mm,字厚 ${d.sideH}mm,字体 ${font.cn}`,
  ];
  if (board.sub) cnArr.push(`副标题"${board.sub}"`);
  cnArr.push(
    `顶部与底部 ${d.stripeWidth}mm 隐藏式暖光 LED 灯带优雅洗墙,色温 ${temp},${lighting?.cn}`,
    `${grad.cn}`,
    `板面满铺 ${board.motif.cn} 激光微蚀抽象底纹,透明度 ${d.decorOpacity}%`,
    `版式:${layout.cn},8 列瑞士网格,留白≥35%,${graphic.cn},信息密度${density?.label ?? d.infoDensity}`,
    `底部深灰信息栏含白色文字与编号"${board.numCn}"`,
    `电影级布光,正面特写,专业建筑摄影,博物馆展厅背景,安装中心高 ${d.installH}mm,4K 真实质感`,
  );
  const enArr = [
    `an architectural rendering of a premium museum ${LEVEL_EN[board.level]} theme board, minimalist modern design (${tier.en})`,
    `large structured panel ${w}×${h}mm, ${d.depth}mm thick, charcoal grey matte finish with dark brushed brass accents, ${mount.en}`,
    `${d.frameWidth}mm anodized aluminum frame with R${d.cornerR} rounded corners`,
    `3D raised dimensional metal letters spelling "${enTitle}" in ${craft.en}, ${d.titleH}mm letter height, ${d.sideH}mm side depth, ${font.en}`,
  ];
  if (board.sub) enArr.push(`subtitle "${board.sub}"`);
  enArr.push(
    `top and bottom hidden warm LED light stripes (${d.stripeWidth}mm) casting elegant wash light, ${temp} color temperature, ${lighting?.en}`,
    `${grad.en}`,
    `the panel surface has thin laser-engraved abstract micro-patterns of ${board.motif.en} at ${d.decorOpacity}% opacity`,
    `${layout.en} on a strict 8-column Swiss typographic grid, at least 35% negative space, ${graphic.en}, ${density?.en ?? d.infoDensity}`,
    `bottom dark-grey info bar with white text and number "${board.numEn}"`,
    `cinematic lighting, close-up shot, front view, professional photography, museum exhibition gallery background, mounted at ${d.installH}mm center height, 4K photorealistic --ar ${ar}`,
  );
  return { cn: cnArr.join(", "), en: enArr.join(", ") };
}

/** 系列对比（全部部分板并列，部分级设计统一、各部分色/底纹差异）。 */
export function buildSeriesPrompt(curationData: CurationData | null | undefined, config: TitleDesignConfig): { cn: string; en: string } {
  const parts = resolveBoards(curationData, config).filter(b => b.level === "part" && b.titleCn);
  const d = config.sys.level.part;
  const { craft, font, layout } = designWords(d);
  const tier = MAT_TIERS[config.sys.matTier];
  const [pw, ph] = d.size;
  const n = parts.length;
  const ar = levelAr("part");

  const diffCn = parts.map(p => `${p.numCn}「${p.titleCn}」专属 ${gradient(p.color, d.saturation).cn}+${p.motif.cn}底纹`).join("; ");
  const diffEn = parts.map(p => `${p.numEn} "${p.titleEn || p.titleCn}" with ${gradient(p.color, d.saturation).en} and ${p.motif.en} micro-pattern`).join("; ");

  const cn = [
    `展馆部分主题板系列,${n} 块部分板并列`,
    `同级全馆统一:同尺寸 ${pw}×${ph}mm,同基材(${tier.cn}),同立体词材质(${craft.cn},暗调拉丝黄铜),同字体(${font.cn}),同版式(${layout.cn}),同 ${d.frameWidth}mm 边框,同隐藏暖光灯带色温 ${d.colorTemp}`,
    `差异化变量(仅主色渐变与底纹):${diffCn}`,
    `系统化展板系列,统一中见层次,平铺陈列,均匀展厅照明,正面视角,4K 超清`,
  ].join(", ");
  const en = [
    `a coordinated series of ${n} museum zone theme boards side by side`,
    `level-unified museum-wide: identical ${pw}×${ph}mm size, identical substrate (${tier.en}), identical dark brushed brass letter craft (${craft.en}), identical typography (${font.en}), identical layout (${layout.en}), identical ${d.frameWidth}mm frame, identical hidden warm LED at ${d.colorTemp}`,
    `controlled variation only in gradient color and micro-pattern: ${diffEn}`,
    `systematic board series, unity with hierarchy, flat display, even gallery lighting, frontal view, 4K ultra-detailed --ar ${ar}`,
  ].join(", ");
  return { cn, en };
}

/** 引擎后缀：仅 MJ 追加（--ar 已含于 prompt 末尾）。 */
/** 只有 Midjourney 需要参数后缀；其余三家由 07 的平台 skill 各自处理格式。 */
export function engineSuffix(en: string, tool: string): string {
  return normalizeRenderPlatform(tool) === "midjourney" ? en + MJ_SUFFIX : en;
}

// ── 一致性检查（三级分设、同级一致） ──────────────────────────────────────────
export interface ConsistencyCheck { ok: boolean; text: string; }

export function runConsistencyChecks(config: TitleDesignConfig, curationData: CurationData | null | undefined): ConsistencyCheck[] {
  const checks: ConsistencyCheck[] = [];
  const L = config.sys.level;
  const parts = resolveBoards(curationData, config).filter(b => b.level === "part");

  const sizeOk = L.part.size[0] >= L.unit.size[0] && L.unit.size[0] >= L.group.size[0]
    && L.part.size[1] >= L.unit.size[1] && L.unit.size[1] >= L.group.size[1];
  checks.push({ ok: sizeOk, text: `尺寸阶梯 部分≥单元≥组（${L.part.size.join("×")} / ${L.unit.size.join("×")} / ${L.group.size.join("×")} mm）` });

  const thOk = L.part.titleH >= L.unit.titleH && L.unit.titleH >= L.group.titleH;
  checks.push({ ok: thOk, text: `立体字高递减 ${L.part.titleH} ≥ ${L.unit.titleH} ≥ ${L.group.titleH} mm` });

  const satOk = L.part.saturation >= L.unit.saturation && L.unit.saturation >= L.group.saturation;
  checks.push({ ok: satOk, text: `主色饱和递减 ${L.part.saturation}% ≥ ${L.unit.saturation}% ≥ ${L.group.saturation}%` });

  // §3.2 立体字字厚比例阶梯（如 18→10→5）。
  const sideOk = L.part.sideH >= L.unit.sideH && L.unit.sideH >= L.group.sideH;
  checks.push({ ok: sideOk, text: `立体字字厚递减 ${L.part.sideH} ≥ ${L.unit.sideH} ≥ ${L.group.sideH} mm` });

  checks.push({ ok: true, text: `全馆基材统一：${MAT_TIERS[config.sys.matTier]?.label ?? config.sys.matTier}` });

  // §3.2 立体字材质应全馆统一同批次金属（严禁混用亚克力喷漆字）。
  const craftSet = new Set([L.part.craftTitle, L.unit.craftTitle, L.group.craftTitle]);
  checks.push({ ok: craftSet.size === 1, text: craftSet.size === 1
    ? `立体字材质全馆统一：${CRAFT_TITLE[L.part.craftTitle]?.label}`
    : `立体字材质未统一（${[...craftSet].map(c => CRAFT_TITLE[c]?.label ?? c).join(" / ")}，建议同一金属）` });

  // §4.2 主标题字体家族 ≤ 2。
  const fontSet = new Set([L.part.fontTitle, L.unit.fontTitle, L.group.fontTitle]);
  checks.push({ ok: fontSet.size <= 2, text: `主标题字体家族 ${fontSet.size} 款（${[...fontSet].map(f => FONT_TITLE[f]?.label ?? f).join(" / ")}，应≤2）` });

  const colorCount = new Set(parts.map(p => p.color.id)).size;
  const motifCount = new Set(parts.map(p => p.motif.id)).size;
  checks.push({ ok: parts.length === 0 || colorCount === parts.length, text: `专属主色去重 ${colorCount} / 部分 ${parts.length}（建议各异）` });
  checks.push({ ok: parts.length === 0 || motifCount === parts.length, text: `底纹母题去重 ${motifCount} / 部分 ${parts.length}（建议各异）` });

  const missing = parts.filter(p => !p.titleCn).length;
  checks.push({ ok: missing === 0, text: missing === 0 ? "全部部分已填主题词" : `${missing} 个部分缺主题词` });

  return checks;
}

/**
 * 这一组在空间里实际能看到的是哪一级标题板。
 *
 * 与 resolveBoards 的产出规则严格对应：levels="1" 只出部分板，"2" 到单元板为止，
 * "3" 才有组板——且单元未细分时（effSp.id 即 unit.id）resolveBoards 不会为它出组板。
 *
 * 旧实现一律取 group 级。默认配置就是 levels="2"，等于在描述一块并不存在的板，
 * 还用错了整档参数（单元板 1800×2000/字高 130mm，组板 1000×1400/字高 70mm）。
 */
function governingLevel(config: TitleDesignConfig, unit: CurationUnit, spId: string): TitleBoardLevel {
  if (config.sys.levels === "1") return "part";
  if (config.sys.levels === "2") return "unit";
  return (unit.subPartitions ?? []).some((sp) => sp.id === spId) ? "group" : "unit";
}

/**
 * 供 07 Prompt 集成回写【分区标题板】段。
 *
 * 中英双语同源，与 buildBoardPrompt 一致的约定：cn 进中文结构化段，en 进英文引擎基底。
 * 此前只产出 cn，而 assembleEnBase 直接把它拼进英文基底，于是英文种子里混进一整段
 * 中文（含 HSL 数值与字体名）——各选项库本来就带 .en，没有理由不用。
 *
 * 板面标题两侧的引号必须保留：平台 skill 明确要求标题板文字原样带引号。
 */
export function titleBoardForIntegration(
  config: TitleDesignConfig | null,
  area: CurationArea,
  unit: CurationUnit,
  effSp: { id: string; title: string },
  areaIndex: number,
): { cn: string; en: string } {
  if (!config) return { cn: `"${effSp.title}"`, en: `title board "${effSp.title}"` };

  const level = governingLevel(config, unit, effSp.id);
  const d = config.sys.level[level];
  const { color, motif } = resolveAreaStyle(config, area.id, areaIndex);
  const tier = MAT_TIERS[config.sys.matTier];
  const { craft, font, layout, mount, decor, lighting } = designWords(d);

  // 标题与编号都跟着层级走：两级配置下观众看到的是单元板，上面是单元标题，
  // 拿组标题去渲染那块板是错的。
  const key = level === "part" ? area.id
            : level === "unit" ? `${area.id}/${unit.id}`
            : `${area.id}/${unit.id}/${effSp.id}`;
  const fallback = level === "part" ? area.title
                 : level === "unit" ? unit.title
                 : effSp.title;
  const ov = config.overrides[key] ?? {};
  const title = ov.titleCn ?? fallback ?? effSp.title;
  // 没填英文标题就沿用中文——板面上刻的就是那几个字，不该凭空杜撰译名。
  const enTitle = ov.titleEn || title;
  const sub = ov.sub ?? "";

  const unitIndex = Math.max(0, (area.units ?? []).findIndex((u) => u.id === unit.id));
  const spIndex = Math.max(0, (unit.subPartitions ?? []).findIndex((sp) => sp.id === effSp.id));
  const num = genNumber(config.sys.numStyle, level, areaIndex, unitIndex, spIndex);

  // DECOR 的 minimal 明确是「大色面无底纹」，再叠母题与透明度就自相矛盾。
  const decorCn = d.decor === "minimal"
    ? decor.cn
    : `${motif.cn}${decor.cn}(透明度${d.decorOpacity}%)`;
  const decorEn = d.decor === "minimal"
    ? decor.en
    : `${motif.en} ${decor.en} at ${d.decorOpacity}% opacity`;

  const grad = gradient(color, d.saturation);

  const cn = [
    `${LEVEL_CN[level]}标题板"${title}"`,
    `（编号"${num.cn}"`,
    sub ? `，副标题"${sub}"` : "",
    `，${tier.cn}，${mount.cn}`,
    `，${craft.cn}，字高${d.titleH}mm，${font.cn}`,
    `，${grad.cn}，${decorCn}`,
    `，${layout.cn}，${lighting.cn} ${d.colorTemp}）`,
  ].join("");

  const en = [
    `${LEVEL_EN[level]} theme board "${enTitle}"`,
    `numbered "${num.en}"`,
    sub ? `subtitle "${sub}"` : "",
    tier.en,
    mount.en,
    `${craft.en}, ${d.titleH}mm letter height`,
    font.en,
    grad.en,
    decorEn,
    layout.en,
    `${lighting.en}, ${d.colorTemp} color temperature`,
  ].filter(Boolean).join(", ");

  return { cn, en };
}

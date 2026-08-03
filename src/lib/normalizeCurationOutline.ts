/**
 * 把模型产出的策展大纲补成结构完整的形状，并报出补了哪些洞。
 *
 * 起因是一次线上崩溃：某个部分的 units 字段缺失，CurationOutlineEditor 里
 * `area.units.forEach(...)` 直接抛 "Cannot read properties of undefined
 * (reading 'forEach')"，而该组件在 useMemo 里跑，抛错掀掉整页——项目页从此
 * 打不开 01，用户被彻底卡住。同一文件里 `area.exhibits?.length` 和
 * `unit.subPartitions?.forEach` 都带了保护，唯独 units 两处是裸的。
 *
 * 与其在十几个访问点各撒一个 `?? []`（漏一个就复发，而复发形式是整页白屏），
 * 不如在数据进入组件的那一刻归一化一次。模型输出属于外部数据，边界校验本
 * 就是它该待的地方。
 *
 * 但补洞不等于把洞藏起来：缺 units 意味着这个部分真的没有展示单元，缺 content
 * 意味着这段没写出来。补成空数组/空串只是让界面别崩，gaps 负责让人看见发生过
 * 什么——否则残缺大纲会以「完整成品」的样子一路流到 02–07。
 *
 * 注意 subPartitions 缺失**不算**洞：「单元未再细分」是合法形态，
 * effectiveSubPartitions 会把单元自身当作唯一组处理。
 */

import type { CurationOutlineData, Area, Unit, SubPartition, Exhibit } from "@/components/CurationOutlineEditor";

/**
 * 缺口的种类。
 *   areas   —— 整份大纲没有部分列表
 *   units   —— 某个部分没有展示单元（该部分会整个从 06/07 掉队）
 *   content —— 某个部分/单元/组缺正文（结构在，内容空）
 * 只有 content 能定向补全：缺单元要人来决定划几个、怎么划，不该由模型代劳。
 */
export type GapKind = "areas" | "units" | "content";

export interface OutlineGap {
  /** 给人看的一句话。 */
  text: string;
  kind: GapKind;
  /** 定位用的下标；areas 级缺口为 -1。带上它，界面才能把「补全」按到具体那一段上。 */
  areaIndex: number;
  unitIndex?: number;
  spIndex?: number;
}

export interface NormalizedOutline {
  data: CurationOutlineData;
  /** 结构缺口，按发现顺序。空数组表示模型这次给全了。 */
  gaps: OutlineGap[];
}

const str = (v: unknown): string => (typeof v === "string" ? v : "");
const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

/** 给部分/单元/组一个可读的位置名，用于 gaps 文案。 */
function label(index: number, title: unknown, kind: string): string {
  const t = str(title).trim();
  return t ? `第 ${index + 1} ${kind}「${t}」` : `第 ${index + 1} ${kind}`;
}

export function normalizeCurationOutline(raw: unknown): NormalizedOutline {
  const gaps: OutlineGap[] = [];
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;

  if (!Array.isArray(src.areas)) {
    gaps.push({ text: "整份大纲缺少部分（areas）列表", kind: "areas", areaIndex: -1 });
  }

  const areas: Area[] = arr<Record<string, unknown>>(src.areas).map((rawArea, ai) => {
    const a = (rawArea && typeof rawArea === "object" ? rawArea : {}) as Record<string, unknown>;
    const where = label(ai, a.title, "部分");

    // 空数组和缺字段后果完全一样：下游一律按「组」逐个生成，没有展示单元的部分
    // 会整个掉队——不产出提示词、不进导出表，该部分的专项设计（如 04 序厅设计）
    // 也无处挂载。所以两者都要报，不能只判 Array.isArray。
    if (!Array.isArray(a.units) || a.units.length === 0) {
      gaps.push({ text: `${where} 没有展示单元`, kind: "units", areaIndex: ai });
    }
    if (!str(a.content).trim()) {
      gaps.push({ text: `${where} 缺少布展大纲正文`, kind: "content", areaIndex: ai });
    }

    const units: Unit[] = arr<Record<string, unknown>>(a.units).map((rawUnit, ui) => {
      const u = (rawUnit && typeof rawUnit === "object" ? rawUnit : {}) as Record<string, unknown>;
      const uWhere = `${where} / ${label(ui, u.title, "单元")}`;

      if (!str(u.content).trim()) {
        gaps.push({ text: `${uWhere} 缺少布展大纲正文`, kind: "content", areaIndex: ai, unitIndex: ui });
      }

      // subPartitions 缺失是合法形态（单元未再细分），不记为 gap。
      const subPartitions: SubPartition[] = arr<Record<string, unknown>>(u.subPartitions).map((rawSp, si) => {
        const s = (rawSp && typeof rawSp === "object" ? rawSp : {}) as Record<string, unknown>;
        if (!str(s.content).trim()) {
          gaps.push({
            text: `${uWhere} / ${label(si, s.title, "组")} 缺少布展大纲正文`,
            kind: "content", areaIndex: ai, unitIndex: ui, spIndex: si,
          });
        }
        return {
          id: str(s.id) || `sp-${ai + 1}-${ui + 1}-${si + 1}`,
          title: str(s.title),
          style: str(s.style),
          content: str(s.content),
          contentOutline: str(s.contentOutline),
        };
      });

      return {
        id: str(u.id) || `unit-${ai + 1}-${ui + 1}`,
        title: str(u.title),
        style: str(u.style),
        content: str(u.content),
        contentOutline: str(u.contentOutline),
        subPartitions,
      };
    });

    const exhibits: Exhibit[] = arr<Record<string, unknown>>(a.exhibits).map((rawEx, ei) => {
      const e = (rawEx && typeof rawEx === "object" ? rawEx : {}) as Record<string, unknown>;
      return {
        id: str(e.id) || `exhibit-${ai + 1}-${ei + 1}`,
        title: str(e.title),
        content: str(e.content),
      };
    });

    return {
      id: str(a.id) || `area-${ai + 1}`,
      title: str(a.title),
      style: str(a.style),
      content: str(a.content),
      contentOutline: str(a.contentOutline),
      exhibits,
      units,
    };
  });

  return {
    data: {
      name: str(src.name),
      theme: str(src.theme),
      positioning: str(src.positioning),
      curationOutline: str(src.curationOutline),
      areas,
    },
    gaps,
  };
}

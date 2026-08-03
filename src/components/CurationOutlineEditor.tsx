"use client";

import React, { useState, useMemo } from "react";
import {
  ChevronDown, ChevronRight, Plus, Trash2, ArrowUp, ArrowDown,
  Copy, Download, Save, X, Loader2, Check, Table2, Pencil,
  Star, Layers, LayoutList, AlertTriangle, Sparkles,
} from "lucide-react";
import { getChNum, getAreaLabel } from "@/lib/curationLabels";
import { normalizeCurationOutline } from "@/lib/normalizeCurationOutline";
import type { OutlineGap } from "@/lib/normalizeCurationOutline";
import type { GapLevel, GapFillContext } from "@/lib/gapFillPrompt";

// ─────────────────── Types ───────────────────
// content      = 布展大纲（空间布展/陈列形式，与部分/单元/组一一对应）
// contentOutline = 内容大纲（展示内容/叙事要点，与部分/单元/组一一对应）
export interface SubPartition { id: string; title: string; style: string; content: string; contentOutline?: string; }
export interface Exhibit { id: string; title: string; content: string; }
export interface Unit { id: string; title: string; style: string; content: string; contentOutline?: string; subPartitions: SubPartition[]; }
export interface Area { id: string; title: string; style: string; content: string; contentOutline?: string; exhibits: Exhibit[]; units: Unit[]; }

export interface CurationOutlineData {
  name: string;
  theme: string;
  positioning: string;
  // 策展大纲（策展理念/叙事主线/整体结构逻辑，不映射到各部分）
  curationOutline?: string;
  areas: Area[];
}

interface Props {
  initialData: CurationOutlineData;
  onSave: (data: CurationOutlineData) => Promise<void>;
  saving?: boolean;
  /**
   * 让模型补写一段空缺的正文，返回正文本身。
   *
   * 由页面注入而不是本组件直接 fetch：模型的选择与密钥在页面的运行参数里，
   * 编辑器不该知道这些。不传则不显示「补全」按钮，功能优雅缺席。
   */
  onFillGap?: (level: GapLevel, context: GapFillContext) => Promise<{ text: string; title?: string }>;
}

// ─────────────────── Constants ───────────────────
export const SPATIAL_STYLES: Record<string, string[]> = {
  "地域文化与国别": ["秦汉风格","唐代风格","宋代风格","明清风格（古典中式）","民国风格","新中式","新国潮","极简日式","禅意日式","侘寂风","传统和风","日式赛博","东南亚风格","地中海风格","欧式古典","北欧风格","美式风格","中东及伊斯兰","非洲部落","拉美风格"],
  "时代与历史时期": ["史前/远古","古埃及","古希腊/古罗马","中世纪欧洲","文艺复兴","维多利亚时代","装饰艺术时期","太空时代","波普/嬉皮年代","80年代/孟菲斯","Y2K千禧风","蒸汽朋克"],
  "艺术与设计流派": ["极简主义","孟菲斯风格","波普艺术","欧普艺术","超现实主义","构成主义","包豪斯风格","酸性设计","像素风"],
  "自然生态主题": ["生态自然/森林系","热带雨林","沙漠/荒野","海洋/水世界","极地/冰川","田园/农场","洞穴/岩石"],
  "科技与未来幻想": ["未来科技","赛博朋克","太空歌剧","废土风格","生物科技/仿生","数字/沉浸式新媒体","元宇宙/AI生成风"],
  "材料与质感驱动": ["工业风/Loft","清水混凝土","高技派","全镜面/无限空间","透明/亚克力","夯土/生土","参数化/数字建造"],
  "情感与色彩风格": ["黑白极简","纯白/治愈系","莫兰迪色系","马卡龙/粉彩","多巴胺/高亮撞色","暗黑/哥特","霓虹/荧光"],
  "场景化与戏剧性": ["电影经典场景还原","密室逃脱/悬疑风","童话奇幻","怀旧年代/记忆展","纪念碑谷/不可能图形","剧院/舞台美术风"],
  "商业与潮流消费": ["网红打卡/Ins风","街头/涂鸦","二次元/ACG","电竞/游戏风","Glamping露营风","快闪/限时潮流"],
};

const TECH_PRESETS = [
  "透明LED开合屏","AR/VR空间交互","裸眼3D全息投影",
  "多媒体互动沙盘","CAVE沉浸式影院","机械矩阵艺术墙","体感感应粒子秀",
];

const STYLE_EN: Record<string, string> = {
  "未来科技": "futuristic technology, sleek metallic surfaces, glowing cyan LED lines, holographic elements",
  "赛博朋克": "cyberpunk, neon city aesthetic, purple magenta glowing lights, exposed cable ducts",
  "新中式": "modern Chinese design, clean wooden louvers, bamboo textures, white wash walls",
  "秦汉风格": "ancient Qin Han dynasty aesthetic, dark red timber columns, bronze vessels, slate floor",
  "北欧风格": "Scandinavian minimalist, light wood, white walls, diffused natural light",
  "极简主义": "minimalist, clean white space, geometric forms, restrained color palette",
  "工业风/Loft": "industrial loft, exposed brick, steel beams, warm Edison lighting",
  "生态自然/森林系": "organic natural, living plant walls, natural wood, soft ambient green light",
  "黑白极简": "black and white minimalism, high contrast, monochrome, graphic compositions",
  "纯白/治愈系": "pure white healing aesthetic, soft ambient light, rounded forms, calming atmosphere",
  "明清风格（古典中式）": "classical Chinese Ming-Qing architecture, carved wooden lattice, warm lantern light, ink-wash palette",
};

// ─────────────────── Utilities ───────────────────
const deepCopy = <T,>(obj: T): T => JSON.parse(JSON.stringify(obj));

function generateMarkdown(data: CurationOutlineData): string {
  let md = `# 展馆大纲策划案：《${data.name}》\n\n`;
  md += `## 一、展馆核心信息\n\n`;
  md += `- **核心主题**：${data.theme}\n`;
  md += `- **核心定位**：${data.positioning}\n\n`;
  md += `## 二、空间部分规划大纲\n\n`;
  data.areas.forEach((area, aIdx) => {
    const label = getAreaLabel(aIdx, data.areas.length);
    md += `### ${label}：${area.title}\n\n`;
    md += `**空间风格**：${area.style || "未设定"}\n\n`;
    md += `**部分概述**：\n${area.content}\n\n`;
    if (area.exhibits?.length > 0) {
      md += `#### 重点展项：\n\n`;
      area.exhibits.forEach((ex, i) => {
        md += `${i + 1}. **【${ex.title}】**：${ex.content}\n`;
      });
      md += "\n";
    }
    area.units.forEach((unit, uIdx) => {
      md += `#### 第${getChNum(uIdx + 1)}展示单元：${unit.title}\n\n`;
      md += `- **风格**：${unit.style || "沿用部分风格"}\n`;
      md += `- **展示重点**：${unit.content}\n\n`;
      unit.subPartitions?.forEach((sp, spIdx) => {
        md += `##### 组${getChNum(spIdx + 1)}：${sp.title}\n\n`;
        md += `风格：${sp.style || "沿用单元风格"}\n\n${sp.content}\n\n`;
      });
    });
    md += "---\n\n";
  });
  return md;
}

function buildPrompts(data: CurationOutlineData) {
  const rows: Array<{
    id: string; level: string;
    areaLabel: string; unitLabel?: string; spLabel?: string;
    title: string; style: string;
    promptZH: string; promptEN: string;
  }> = [];

  const getEN = (style: string): string => {
    const match = Object.entries(STYLE_EN).find(([k]) => style.includes(k));
    return match?.[1] ?? "professional exhibition space, modern interior design, atmospheric lighting";
  };

  data.areas.forEach((area, aIdx) => {
    const aLabel = getAreaLabel(aIdx, data.areas.length);
    const aEN = getEN(area.style || "");
    rows.push({
      id: area.id, level: "部分级", areaLabel: aLabel, title: area.title, style: area.style || "未设定",
      promptEN: `Interior rendering of "${area.title}" exhibition zone. ${aEN}. ${area.content.slice(0, 120)}. Photorealistic, V-Ray render, 8K, cinematic lighting, --ar 16:9`,
      promptZH: `专业展馆部分空间效果图。部分名称：【${area.title}】。风格定位：${area.style || "现代设计"}。展示内容：${area.content.slice(0, 160)}。高精度超写实渲染，专业摄影风格，--ar 16:9`,
    });
    area.units.forEach((unit, uIdx) => {
      const uLabel = `第${getChNum(uIdx + 1)}单元`;
      const uStyle = unit.style || area.style || "";
      const uEN = getEN(uStyle);
      rows.push({
        id: unit.id, level: "单元级", areaLabel: aLabel, unitLabel: uLabel, title: unit.title, style: uStyle || "沿用部分",
        promptEN: `Interior rendering of "${unit.title}" exhibition unit. ${uEN}. ${unit.content.slice(0, 120)}. Photorealistic, high detail, architectural photography, --ar 16:9`,
        promptZH: `展馆展示单元效果图。单元名称：【${unit.title}】。风格：${uStyle || "沿用部分风格"}。展示重点：${unit.content.slice(0, 160)}。超写实渲染，--ar 16:9`,
      });
      unit.subPartitions?.forEach((sp, spIdx) => {
        const spStyle = sp.style || uStyle || "";
        const spEN = getEN(spStyle);
        rows.push({
          id: sp.id, level: "组级", areaLabel: aLabel, unitLabel: uLabel, spLabel: `组${getChNum(spIdx + 1)}`,
          title: sp.title, style: spStyle || "沿用单元",
          promptEN: `Exhibition subspace "${sp.title}". ${spEN}. ${sp.content.slice(0, 120)}. Photorealistic, 8K ultra detail, --ar 16:9`,
          promptZH: `展馆组效果图。分区名称：【${sp.title}】。风格：${spStyle || "沿用单元风格"}。内容描述：${sp.content.slice(0, 160)}。专业超写实渲染，--ar 16:9`,
        });
      });
    });
  });
  return rows;
}

// ─────────────────── Component ───────────────────
export default function CurationOutlineEditor({ initialData, onSave, saving, onFillGap }: Props) {
  /** 正在补写的那条缺口的 key；空串表示没有进行中的补写。 */
  const [fillingKey, setFillingKey] = useState("");
  const [fillError, setFillError] = useState("");
  // 在数据进入组件的边界归一化一次，而不是在十几个访问点各撒一个 `?? []`：
  // 漏掉任何一个，复发形式都是整页白屏（本组件在 useMemo 里跑，抛错会掀掉整页）。
  const normalized = useMemo(() => normalizeCurationOutline(deepCopy(initialData)), [initialData]);
  const [outline, setOutline] = useState<CurationOutlineData>(() => normalized.data);

  // 缺口按**当前编辑内容**实时重算，而不是沿用初始值：补完一段，对应那条就立刻
  // 消失。若盯着初始快照，用户补完还看见同样的告警，会以为没生效。
  const gaps = useMemo(() => normalizeCurationOutline(outline).gaps, [outline]);
  const [view, setView] = useState<"editor" | "prompts">("editor");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({ [initialData.areas?.[0]?.id ?? ""]: true });
  const [toast, setToast] = useState("");
  const [copiedRow, setCopiedRow] = useState<string | null>(null);

  const triggerToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2200);
  };

  const toggleExpand = (id: string) =>
    setExpanded((p) => ({ ...p, [id]: !p[id] }));

  // ── Meta ──
  const setMeta = (field: keyof Pick<CurationOutlineData, "name" | "theme" | "positioning">, val: string) =>
    setOutline((p) => ({ ...p, [field]: val }));

  // ── Area ──
  const setArea = (aIdx: number, field: keyof Area, val: string) => {
    const n = deepCopy(outline);
    (n.areas[aIdx] as unknown as Record<string, unknown>)[field] = val;
    setOutline(n);
  };
  const addArea = () => {
    const n = deepCopy(outline);
    const id = `area-${Date.now()}`;
    n.areas.push({ id, title: `新增部分 ${n.areas.length + 1}`, style: "未来科技", content: "请填写部分概述...", exhibits: [], units: [] });
    setOutline(n);
    setExpanded((p) => ({ ...p, [id]: true }));
    triggerToast("已添加新部分");
  };
  const deleteArea = (aIdx: number) => {
    if (outline.areas.length <= 1) { alert("至少需保留一个部分"); return; }
    if (!confirm("确认删除该部分及其所有内容？")) return;
    const n = deepCopy(outline);
    n.areas.splice(aIdx, 1);
    setOutline(n);
    triggerToast("部分已删除");
  };
  const moveArea = (aIdx: number, dir: "up" | "down") => {
    const tgt = dir === "up" ? aIdx - 1 : aIdx + 1;
    if (tgt < 0 || tgt >= outline.areas.length) return;
    const n = deepCopy(outline);
    [n.areas[aIdx], n.areas[tgt]] = [n.areas[tgt], n.areas[aIdx]];
    setOutline(n);
  };

  // ── Exhibit ──
  const setExhibit = (aIdx: number, eIdx: number, field: keyof Exhibit, val: string) => {
    const n = deepCopy(outline);
    (n.areas[aIdx].exhibits[eIdx] as unknown as Record<string, unknown>)[field] = val;
    setOutline(n);
  };
  const addExhibit = (aIdx: number) => {
    const n = deepCopy(outline);
    if (!n.areas[aIdx].exhibits) n.areas[aIdx].exhibits = [];
    n.areas[aIdx].exhibits.push({ id: `ex-${Date.now()}`, title: "新重点展项", content: "描述该展项的布展定位和互动方式..." });
    setOutline(n);
    triggerToast("已添加重点展项");
  };
  const deleteExhibit = (aIdx: number, eIdx: number) => {
    const n = deepCopy(outline);
    n.areas[aIdx].exhibits.splice(eIdx, 1);
    setOutline(n);
    triggerToast("展项已删除");
  };
  const appendTech = (aIdx: number, eIdx: number, tech: string) => {
    const n = deepCopy(outline);
    const cur = n.areas[aIdx].exhibits[eIdx].content || "";
    n.areas[aIdx].exhibits[eIdx].content = cur ? `${cur}，运用【${tech}】技术进行互动呈现` : `运用【${tech}】技术进行互动呈现`;
    setOutline(n);
    triggerToast(`已添加【${tech}】`);
  };

  // ── Unit ──
  const setUnit = (aIdx: number, uIdx: number, field: keyof Unit, val: string) => {
    const n = deepCopy(outline);
    (n.areas[aIdx].units[uIdx] as unknown as Record<string, unknown>)[field] = val;
    setOutline(n);
  };
  const addUnit = (aIdx: number) => {
    const n = deepCopy(outline);
    const id = `unit-${Date.now()}`;
    n.areas[aIdx].units.push({ id, title: "新增展示单元", style: "未来科技", content: "单元展示重点及设计手法...", subPartitions: [] });
    setOutline(n);
    setExpanded((p) => ({ ...p, [id]: true }));
    triggerToast("已添加展示单元");
  };
  /**
   * 让模型为一个没有展示单元的部分提议**一个**单元，连标题带正文一次加进去。
   *
   * 刻意只加 1 个：单元怎么划是策展决策，会直接决定 06/07 为该部分生成几张
   * 效果图。给 1 个起步、用户随时改名或再加，比让模型一口气划出三四个更可控。
   * 标题为空时保留空标题——模型没按格式给，随手编一个属于伪造内容。
   */
  const suggestUnit = async (gap: OutlineGap) => {
    if (!onFillGap || gap.kind !== "units") return;
    const key = `units-${gap.areaIndex}`;
    setFillingKey(key);
    setFillError("");
    try {
      const area = outline.areas[gap.areaIndex];
      const { text, title } = await onFillGap("newUnit", {
        museumName: outline.name,
        theme: outline.theme,
        curationOutline: outline.curationOutline,
        areaTitle: area?.title,
        areaContent: area?.content,
      });

      const n = deepCopy(outline);

      // 用序号而非时间戳：与 normalizeCurationOutline 补 id 的约定一致
      // （unit-<部分序号>-<单元序号>），可读、可预期；顺带避开 react-hooks/purity
      // 对 await 之后调用 Date.now() 的告警。逐个避让已占用的 id，防止删了再加时撞号。
      const taken = new Set(n.areas.flatMap((a) => (a.units ?? []).map((u) => u.id)));
      let seq = n.areas[gap.areaIndex].units.length + 1;
      while (taken.has(`unit-${gap.areaIndex + 1}-${seq}`)) seq += 1;
      const id = `unit-${gap.areaIndex + 1}-${seq}`;

      n.areas[gap.areaIndex].units.push({
        id, title: title ?? "", style: "", content: text, subPartitions: [],
      });
      setOutline(n);
      setExpanded((p) => ({ ...p, [id]: true }));
      setToast(title ? `已添加单元「${title}」，请检查后保存` : "已添加单元（标题待填），请检查后保存");
      setTimeout(() => setToast(""), 3000);
    } catch (e: unknown) {
      setFillError(e instanceof Error ? e.message : String(e));
    } finally {
      setFillingKey("");
    }
  };

  const deleteUnit = (aIdx: number, uIdx: number) => {
    const n = deepCopy(outline);
    n.areas[aIdx].units.splice(uIdx, 1);
    setOutline(n);
    triggerToast("单元已删除");
  };

  // ── SubPartition ──
  /**
   * 让模型补写某一处空缺的正文，写回对应字段。
   *
   * 只补这一段：为 150 字重跑整份大纲要十分钟，还会把用户已满意的其余内容
   * 一起换掉。上下文取自当前编辑状态而非库里的旧值，否则补出来的段落接不上
   * 用户刚改过的内容。
   */
  const fillGap = async (gap: OutlineGap) => {
    if (!onFillGap || gap.kind !== "content") return;
    const key = `${gap.areaIndex}-${gap.unitIndex ?? ""}-${gap.spIndex ?? ""}`;
    setFillingKey(key);
    setFillError("");
    try {
      const area = outline.areas[gap.areaIndex];
      const unit = gap.unitIndex !== undefined ? area?.units?.[gap.unitIndex] : undefined;
      const sp = gap.spIndex !== undefined && unit ? unit.subPartitions?.[gap.spIndex] : undefined;
      const level: GapLevel = sp ? "sp" : unit ? "unit" : "area";

      const { text } = await onFillGap(level, {
        museumName: outline.name,
        theme: outline.theme,
        curationOutline: outline.curationOutline,
        areaTitle: area?.title,
        areaContent: level === "area" ? "" : area?.content,
        unitTitle: unit?.title,
        unitContent: level === "sp" ? unit?.content : "",
        spTitle: sp?.title,
        siblingTitles: level === "sp" ? (unit?.subPartitions ?? []).map((s) => s.title) : [],
      });

      if (level === "sp") setSP(gap.areaIndex, gap.unitIndex!, gap.spIndex!, "content", text);
      else if (level === "unit") setUnit(gap.areaIndex, gap.unitIndex!, "content", text);
      else setArea(gap.areaIndex, "content", text);

      setToast("已补写，请检查后保存");
      setTimeout(() => setToast(""), 2600);
    } catch (e: unknown) {
      setFillError(e instanceof Error ? e.message : String(e));
    } finally {
      setFillingKey("");
    }
  };

  const setSP = (aIdx: number, uIdx: number, spIdx: number, field: keyof SubPartition, val: string) => {
    const n = deepCopy(outline);
    (n.areas[aIdx].units[uIdx].subPartitions[spIdx] as unknown as Record<string, unknown>)[field] = val;
    setOutline(n);
  };
  const addSP = (aIdx: number, uIdx: number) => {
    const n = deepCopy(outline);
    if (!n.areas[aIdx].units[uIdx].subPartitions) n.areas[aIdx].units[uIdx].subPartitions = [];
    n.areas[aIdx].units[uIdx].subPartitions.push({ id: `sp-${Date.now()}`, title: "新增组", style: "未来科技", content: "说明此组的空间布置与展示概念..." });
    setOutline(n);
    triggerToast("已添加组");
  };
  const deleteSP = (aIdx: number, uIdx: number, spIdx: number) => {
    const n = deepCopy(outline);
    n.areas[aIdx].units[uIdx].subPartitions.splice(spIdx, 1);
    setOutline(n);
    triggerToast("组已删除");
  };


  // ── Export ──
  const copyMarkdown = () => {
    navigator.clipboard.writeText(generateMarkdown(outline));
    triggerToast("Markdown 已复制到剪贴板");
  };
  const downloadMarkdown = () => {
    const blob = new Blob([generateMarkdown(outline)], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${outline.name || "展馆大纲"}.md`;
    a.click();
    URL.revokeObjectURL(url);
    triggerToast("Markdown 文件已下载");
  };
  const copyJSON = () => {
    navigator.clipboard.writeText(JSON.stringify(outline, null, 2));
    triggerToast("JSON 已复制到剪贴板");
  };

  const prompts = useMemo(() => buildPrompts(outline), [outline]);

  const copyPrompt = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedRow(id);
    setTimeout(() => setCopiedRow(null), 1800);
  };

  // ── Input style helpers ──
  const inp = "w-full px-2.5 py-1.5 text-sm rounded bg-background border border-gray-700 text-white focus:outline-none focus:border-primary/50 placeholder-gray-600";
  const ta = `${inp} resize-none leading-relaxed`;

  return (
    <div className="flex flex-col gap-4">
      {/* 结构缺口提示：补空数组只是让界面别崩，缺什么必须让人看见——
          否则残缺大纲会以「完整成品」的样子一路流到 02–07。 */}
      {gaps.length > 0 && (
        <div className="glass-panel p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/5 flex flex-col gap-1.5">
          <div className="flex items-center gap-2 text-amber-300 text-sm font-semibold">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            大纲还有 {gaps.length} 处结构缺口，已按空内容占位以便继续编辑
          </div>
          <ul className="text-[12px] text-amber-200/80 leading-relaxed pl-6 flex flex-col gap-1">
            {gaps.slice(0, 8).map((g, i) => {
              const key = g.kind === "units"
                ? `units-${g.areaIndex}`
                : `${g.areaIndex}-${g.unitIndex ?? ""}-${g.spIndex ?? ""}`;
              const busy = fillingKey === key;
              return (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-[3px] w-1 h-1 rounded-full bg-amber-300/70 shrink-0" />
                  <span className="flex-1">{g.text}</span>
                  {/* 缺正文 → 直接补写。缺展示单元 → 只提议 1 个单元起步：
                      划几个、怎么划是策展决策，会决定 06/07 出几张图，不让模型
                      一口气拍板；用户随时改名或再加。 */}
                  {onFillGap && (g.kind === "content" || g.kind === "units") && (
                    <button
                      onClick={() => (g.kind === "units" ? suggestUnit(g) : fillGap(g))}
                      disabled={!!fillingKey}
                      title={g.kind === "units" ? "让模型提议 1 个展示单元（含标题与正文），之后可改名或再加" : undefined}
                      className="shrink-0 flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold
                                 bg-amber-400/15 text-amber-200 hover:bg-amber-400/25 disabled:opacity-40
                                 disabled:cursor-not-allowed transition-colors"
                    >
                      {busy
                        ? <><Loader2 className="h-3 w-3 animate-spin" />{g.kind === "units" ? "生成中" : "补写中"}</>
                        : <><Sparkles className="h-3 w-3" />{g.kind === "units" ? "补一个单元" : "补全"}</>}
                    </button>
                  )}
                </li>
              );
            })}
            {gaps.length > 8 && <li className="pl-3">…另有 {gaps.length - 8} 处</li>}
          </ul>
          {fillError && (
            <p className="text-[11px] text-red-300 pl-6 whitespace-pre-wrap">补写失败：{fillError}</p>
          )}
          {/* 只说「缺什么」不说「会怎样」，用户无从判断该不该管。缺展示单元的后果
              尤其重：下游一律按「组」逐个生成，没有单元的部分会整个掉队。 */}
          {gaps.some((g) => g.kind === "units") && (
            <p className="text-[11px] text-amber-200/85 pl-6 border-l-2 border-amber-400/40 ml-1 py-0.5">
              没有展示单元的部分会<b className="text-amber-200">整个掉队</b>：空间设计与提示词生成都按「组」逐个进行，
              该部分不会产出效果图提示词，也不会出现在导出表中；若它是序厅，04 序厅设计的配置也将无处挂载。
              请为其补一个展示单元后再继续。
            </p>
          )}
          <p className="text-[11px] text-amber-200/60 pl-6">
            可直接在下方补写，或调整参数后重新生成。
          </p>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-1 glass-panel p-1 rounded-xl">
        {([["editor", Pencil, "编辑大纲"], ["prompts", Table2, "提示词表"]] as const).map(([v, Icon, label]) => (
          <button key={v} onClick={() => setView(v)}
            className={`flex items-center gap-1.5 flex-1 justify-center px-4 py-2 text-sm font-semibold rounded-lg transition-all ${
              view === v ? "bg-primary text-white shadow-lg shadow-primary/20" : "text-gray-400 hover:text-white hover:bg-white/5"
            }`}>
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      {/* ═══ EDITOR VIEW ═══ */}
      {view === "editor" && (
        <div className="flex flex-col gap-4">
          {/* Meta */}
          <div className="glass-panel p-4 flex flex-col gap-3">
            <div className="flex items-center gap-2 border-b border-white/5 pb-2">
              <Star className="h-3.5 w-3.5 text-primary" />
              <span className="text-sm font-bold text-white">展馆核心信息</span>
            </div>
            {(["name", "theme", "positioning"] as const).map((f) => (
              <div key={f}>
                <label className="text-xs text-gray-500 block mb-1">
                  {f === "name" ? "展馆名称" : f === "theme" ? "核心主题（8-16字）" : "核心定位（一句话）"}
                </label>
                <input type="text" value={outline[f] ?? ""} onChange={(e) => setMeta(f, e.target.value)} className={inp} />
              </div>
            ))}
            <div>
              <label className="text-xs text-gray-500 block mb-1">策展大纲（策展理念/叙事主线/整体结构，不映射部分）</label>
              <textarea
                rows={5}
                value={outline.curationOutline ?? ""}
                onChange={(e) => setOutline((p) => ({ ...p, curationOutline: e.target.value }))}
                className={ta}
                placeholder="策展总纲：策展理念与价值主张、核心叙事主线与情绪曲线、整体部分序列推导逻辑、观众认知与体验目标..."
              />
              <p className="text-right text-[10px] text-gray-600 mt-0.5">{outline.curationOutline?.length ?? 0} 字</p>
            </div>
          </div>

          {/* Areas */}
          <div className="flex flex-col gap-3">
            {outline.areas.map((area, aIdx) => {
              const aLabel = getAreaLabel(aIdx, outline.areas.length);
              const isExpanded = !!expanded[area.id];
              return (
                <div key={area.id} className="glass-panel overflow-hidden border-l-4 border-primary/60">
                  {/* Area header */}
                  <div className="flex items-center justify-between px-4 py-3 bg-primary/5 hover:bg-primary/8 transition-all cursor-pointer"
                    onClick={() => toggleExpand(area.id)}>
                    <div className="flex items-center gap-2">
                      {isExpanded ? <ChevronDown className="h-4 w-4 text-primary" /> : <ChevronRight className="h-4 w-4 text-primary" />}
                      <span className="text-xs font-bold text-primary uppercase tracking-wider">{aLabel}</span>
                      <span className="text-sm font-semibold text-white truncate max-w-xs">{area.title}</span>
                    </div>
                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <button onClick={() => moveArea(aIdx, "up")} disabled={aIdx === 0} className="p-1.5 rounded text-gray-500 hover:text-white hover:bg-white/10 disabled:opacity-20 transition-all">
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => moveArea(aIdx, "down")} disabled={aIdx === outline.areas.length - 1} className="p-1.5 rounded text-gray-500 hover:text-white hover:bg-white/10 disabled:opacity-20 transition-all">
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => deleteArea(aIdx)} className="p-1.5 rounded text-gray-600 hover:text-red-400 hover:bg-red-500/10 transition-all">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="p-4 flex flex-col gap-4">
                      {/* Area fields */}
                      <div className="grid grid-cols-1 gap-3">
                        <div>
                          <label className="text-xs text-gray-500 mb-1 block">部分标题</label>
                          <input type="text" value={area.title} onChange={(e) => setArea(aIdx, "title", e.target.value)} className={inp} />
                        </div>
                        <div>
                          <label className="text-xs text-gray-500 mb-1 block">内容大纲（展示内容/叙事要点，≥300字）</label>
                          <textarea rows={4} value={area.contentOutline ?? ""} onChange={(e) => setArea(aIdx, "contentOutline", e.target.value)} className={ta}
                            placeholder="本部分展示什么：展示内容、叙事要点、信息层级、核心展品与知识点..." />
                          <p className="text-right text-[10px] text-gray-600 mt-0.5">{area.contentOutline?.length ?? 0} 字</p>
                        </div>
                        <div>
                          <label className="text-xs text-gray-500 mb-1 block">布展大纲（空间布展/陈列设计，≥300字）</label>
                          <textarea rows={5} value={area.content} onChange={(e) => setArea(aIdx, "content", e.target.value)} className={ta}
                            placeholder="本部分怎么布展：空间布局、展陈形式手段、平面布置、色彩材质、灯光互动..." />
                          <p className="text-right text-[10px] text-gray-600 mt-0.5">{area.content?.length ?? 0} 字</p>
                        </div>
                      </div>

                      {/* Exhibits */}
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1">
                            <Star className="h-3 w-3" /> 重点展项 ({area.exhibits?.length ?? 0})
                          </span>
                          <button onClick={() => addExhibit(aIdx)} className="flex items-center gap-1 text-[11px] px-2 py-1 rounded text-amber-400 hover:bg-amber-500/10 border border-amber-400/20 transition-all">
                            <Plus className="h-3 w-3" /> 添加展项
                          </button>
                        </div>
                        <div className="flex flex-col gap-2">
                          {(area.exhibits ?? []).map((ex, eIdx) => (
                            <div key={ex.id} className="rounded-lg border border-amber-400/15 bg-amber-500/3 p-3 flex flex-col gap-2">
                              <div className="flex items-center gap-2">
                                <input type="text" value={ex.title} onChange={(e) => setExhibit(aIdx, eIdx, "title", e.target.value)}
                                  className={`${inp} flex-1`} placeholder="展项名称" />
                                <button onClick={() => deleteExhibit(aIdx, eIdx)} className="p-1.5 rounded text-gray-600 hover:text-red-400 hover:bg-red-500/10 flex-shrink-0 transition-all">
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                              <textarea rows={3} value={ex.content} onChange={(e) => setExhibit(aIdx, eIdx, "content", e.target.value)}
                                className={ta} placeholder="描述展项的多媒体互动手段与表现形式（300字以上）..." />
                              <div className="flex flex-wrap gap-1.5">
                                {TECH_PRESETS.map((t) => (
                                  <button key={t} onClick={() => appendTech(aIdx, eIdx, t)}
                                    className="text-[10px] px-1.5 py-0.5 rounded border border-amber-400/20 text-amber-400 hover:bg-amber-500/15 transition-all">
                                    + {t}
                                  </button>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Units */}
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                            <Layers className="h-3 w-3" /> 展示单元 ({area.units?.length ?? 0})
                          </span>
                          <button onClick={() => addUnit(aIdx)} className="flex items-center gap-1 text-[11px] px-2 py-1 rounded text-emerald-400 hover:bg-emerald-500/10 border border-emerald-400/20 transition-all">
                            <Plus className="h-3 w-3" /> 添加单元
                          </button>
                        </div>
                        <div className="flex flex-col gap-2">
                          {(area.units ?? []).map((unit, uIdx) => {
                            const uLabel = `第${getChNum(uIdx + 1)}展示单元`;
                            const isUnitExp = !!expanded[unit.id];
                            return (
                              <div key={unit.id} className="rounded-lg border border-emerald-400/20 bg-emerald-500/3 overflow-hidden">
                                <div className="flex items-center justify-between px-3 py-2 cursor-pointer hover:bg-emerald-500/5 transition-all"
                                  onClick={() => toggleExpand(unit.id)}>
                                  <div className="flex items-center gap-2">
                                    {isUnitExp ? <ChevronDown className="h-3.5 w-3.5 text-emerald-400" /> : <ChevronRight className="h-3.5 w-3.5 text-emerald-400" />}
                                    <span className="text-[11px] font-bold text-emerald-400">{uLabel}</span>
                                    <span className="text-sm text-white truncate max-w-[200px]">{unit.title}</span>
                                  </div>
                                  <button onClick={(e) => { e.stopPropagation(); deleteUnit(aIdx, uIdx); }}
                                    className="p-1 rounded text-gray-600 hover:text-red-400 hover:bg-red-500/10 transition-all">
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </div>
                                {isUnitExp && (
                                  <div className="px-3 pb-3 flex flex-col gap-2.5 border-t border-emerald-400/10 pt-2.5">
                                    <div>
                                      <label className="text-[11px] text-gray-500 mb-0.5 block">单元标题</label>
                                      <input type="text" value={unit.title} onChange={(e) => setUnit(aIdx, uIdx, "title", e.target.value)} className={inp} />
                                    </div>
                                    <div>
                                      <label className="text-[11px] text-gray-500 mb-0.5 block">内容大纲（展示内容，≥200字）</label>
                                      <textarea rows={3} value={unit.contentOutline ?? ""} onChange={(e) => setUnit(aIdx, uIdx, "contentOutline", e.target.value)} className={ta}
                                        placeholder="本单元展示什么：展示内容与叙事要点..." />
                                    </div>
                                    <div>
                                      <label className="text-[11px] text-gray-500 mb-0.5 block">布展大纲（布展形式，≥200字）</label>
                                      <textarea rows={4} value={unit.content} onChange={(e) => setUnit(aIdx, uIdx, "content", e.target.value)} className={ta}
                                        placeholder="本单元怎么布展：展示重点、空间设计手法..." />
                                    </div>
                                    {/* SubPartitions */}
                                    <div>
                                      <div className="flex items-center justify-between mb-1.5">
                                        <span className="text-[11px] font-bold text-violet-400 flex items-center gap-1">
                                          <LayoutList className="h-3 w-3" /> 三级组 ({unit.subPartitions?.length ?? 0})
                                        </span>
                                        <button onClick={() => addSP(aIdx, uIdx)} className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded text-violet-400 hover:bg-violet-500/10 border border-violet-400/20 transition-all">
                                          <Plus className="h-2.5 w-2.5" /> 添加
                                        </button>
                                      </div>
                                      <div className="flex flex-col gap-2">
                                        {(unit.subPartitions ?? []).map((sp, spIdx) => (
                                          <div key={sp.id} className="rounded border border-violet-400/15 bg-violet-500/3 p-2.5 flex flex-col gap-2">
                                            <div className="flex items-center gap-2">
                                              <span className="text-[10px] text-violet-400 font-bold flex-shrink-0">组{getChNum(spIdx + 1)}</span>
                                              <input type="text" value={sp.title} onChange={(e) => setSP(aIdx, uIdx, spIdx, "title", e.target.value)}
                                                className={`${inp} flex-1`} placeholder="组名称" />
                                              <button onClick={() => deleteSP(aIdx, uIdx, spIdx)} className="p-1 rounded text-gray-600 hover:text-red-400 flex-shrink-0 transition-all">
                                                <X className="h-3 w-3" />
                                              </button>
                                            </div>
                                            <div>
                                              <label className="text-[10px] text-gray-600 mb-0.5 block">内容大纲（展示内容，≥150字）</label>
                                              <textarea rows={2} value={sp.contentOutline ?? ""} onChange={(e) => setSP(aIdx, uIdx, spIdx, "contentOutline", e.target.value)} className={ta}
                                                placeholder="本组展示内容要点..." />
                                            </div>
                                            <div>
                                              <label className="text-[10px] text-gray-600 mb-0.5 block">布展大纲（平面布置/展陈，≥150字）</label>
                                              <textarea rows={3} value={sp.content} onChange={(e) => setSP(aIdx, uIdx, spIdx, "content", e.target.value)} className={ta}
                                                placeholder="平面布置或展陈手段说明..." />
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Add area */}
          <button onClick={addArea}
            className="flex items-center justify-center gap-2 py-2.5 rounded-xl border border-dashed border-primary/30 text-sm text-primary hover:bg-primary/5 hover:border-primary/50 transition-all">
            <Plus className="h-4 w-4" /> 新增部分
          </button>

          {/* Action bar */}
          <div className="flex items-center gap-2 pt-2 border-t border-white/5 flex-wrap">
            <button onClick={() => onSave(outline)} disabled={saving}
              className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-primary hover:bg-primary/90 rounded-lg disabled:opacity-50 transition-all">
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              {saving ? "保存中..." : "保存修改"}
            </button>
            <button onClick={copyMarkdown}
              className="flex items-center gap-1.5 px-3 py-2 text-sm text-gray-300 hover:text-white glass-panel hover:bg-white/5 rounded-lg transition-all">
              <Copy className="h-3.5 w-3.5" /> 复制 Markdown
            </button>
            <button onClick={downloadMarkdown}
              className="flex items-center gap-1.5 px-3 py-2 text-sm text-gray-300 hover:text-white glass-panel hover:bg-white/5 rounded-lg transition-all">
              <Download className="h-3.5 w-3.5" /> 下载大纲
            </button>
            <button onClick={copyJSON}
              className="flex items-center gap-1.5 px-3 py-2 text-sm text-gray-300 hover:text-white glass-panel hover:bg-white/5 rounded-lg transition-all">
              <Copy className="h-3.5 w-3.5" /> 复制 JSON
            </button>
          </div>
        </div>
      )}

      {/* ═══ PROMPTS VIEW ═══ */}
      {view === "prompts" && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-400">基于大纲自动生成各层级空间效果图提示词，可直接用于 Midjourney / Stable Diffusion。</p>
            <span className="text-sm text-gray-500">{prompts.length} 条</span>
          </div>
          <div className="flex flex-col gap-2">
            {prompts.map((row) => {
              const levelColor = row.level === "部分级" ? "text-primary border-primary/30 bg-primary/5" : row.level === "单元级" ? "text-emerald-400 border-emerald-400/30 bg-emerald-500/5" : "text-violet-400 border-violet-400/30 bg-violet-500/5";
              return (
                <div key={row.id} className="glass-panel p-4 flex flex-col gap-2.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded border ${levelColor}`}>{row.level}</span>
                    <span className="text-[11px] text-gray-500">{row.areaLabel}{row.unitLabel ? ` › ${row.unitLabel}` : ""}{row.spLabel ? ` › ${row.spLabel}` : ""}</span>
                    <span className="text-sm font-semibold text-white">{row.title}</span>
                    {row.style && <span className="text-[11px] px-2 py-0.5 rounded bg-white/5 text-gray-400">{row.style}</span>}
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {(["promptZH", "promptEN"] as const).map((lang) => (
                      <div key={lang} className="flex gap-2 items-start">
                        <span className="text-[10px] text-gray-600 font-bold flex-shrink-0 mt-1.5 w-8">{lang === "promptZH" ? "中文" : "英文"}</span>
                        <div className="flex-1 min-w-0 relative group/prompt">
                          <p className="text-[11px] text-gray-400 leading-relaxed bg-black/30 px-3 py-2 rounded border border-white/5 pr-10 break-all">
                            {row[lang]}
                          </p>
                          <button onClick={() => copyPrompt(`${row.id}-${lang}`, row[lang])}
                            className="absolute right-2 top-2 p-1 rounded text-gray-600 hover:text-white hover:bg-white/10 opacity-0 group-hover/prompt:opacity-100 transition-all">
                            {copiedRow === `${row.id}-${lang}` ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-gray-800 border border-white/10 text-sm text-white shadow-xl flex items-center gap-2">
          <Check className="h-3.5 w-3.5 text-emerald-400" /> {toast}
        </div>
      )}
    </div>
  );
}

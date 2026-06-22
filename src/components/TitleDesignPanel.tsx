"use client";

import React, { useState, useMemo } from "react";
import {
  Type, Copy, CheckCircle2, AlertCircle, ChevronDown, ChevronRight,
  Save, Wand2, Loader2, Lock,
} from "lucide-react";
import {
  CRAFT_TITLE, FONT_TITLE, LAYOUT, DECOR, COLOR_PALETTE, MOTIFS,
  NUM_STYLES, LEVEL_OPTIONS, AI_TOOLS,
  MOUNT_MODES, MAT_TIERS, INFO_DENSITY, GRAPHIC_FOCUS,
  buildBoardPrompt, buildSeriesPrompt, engineSuffix, resolveBoards, runConsistencyChecks,
  type TitleDesignConfig, type TitleBoard, type TitleView, type TitleBoardLevel,
  type TitleBoardSys, type LevelDesign,
} from "@/lib/titleBoardOptions";
import type { TBLib } from "@/lib/titleBoardData";
import {
  MATERIAL_CATEGORIES, MATERIALS_BY_CAT, MUSEUM_MATERIAL_RECO, CLASSIC_COMBOS,
  BASE_MATERIALS, type MaterialCat,
} from "@/lib/titleBoardMaterials";
import type { CurationData } from "@/lib/curationTypes";

interface TitleDesignPanelProps {
  curationData: CurationData | null;
  config: TitleDesignConfig | null;
  saving: boolean;
  onChange: (c: TitleDesignConfig) => void;
  onSave: (c: TitleDesignConfig) => void;
  canOptimize?: boolean;
  optimizingKey?: string | null;
  optimizeStreaming?: string;
  optimizeResult?: Record<string, { cn: string; en: string }>;
  onOptimize?: (boardKey: string, view: TitleView) => void;
  onAdvise?: () => void;
  advising?: boolean;
  adviseRationale?: string;
}

const LEVEL_BADGE: Record<TitleBoardLevel, string> = { part: "展区板", unit: "单元板", group: "子分区板" };
const LEVEL_CARD_TITLE: Record<TitleBoardLevel, string> = { part: "一级 · 展区级标题板", unit: "二级 · 单元级标题板", group: "三级 · 子分区级标题板" };
const LEVEL_INDENT: Record<TitleBoardLevel, string> = { part: "", unit: "ml-4", group: "ml-8" };
const SERIES_KEY = "__series__";

function CopyBtn({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button"
      onClick={() => { navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1400); }}
      className={`flex items-center gap-1 px-2 py-0.5 text-xs font-semibold rounded border transition-all flex-shrink-0 ${
        ok ? "bg-emerald-500/15 border-emerald-500/25 text-emerald-400"
           : "bg-primary/10 border-primary/25 text-primary hover:bg-primary hover:text-white"}`}>
      {ok ? <CheckCircle2 className="h-3 w-3" /> : <Copy className="h-3 w-3" />}{ok ? "已复制" : "复制"}
    </button>
  );
}

const ctrl = "w-full px-2 py-1.5 text-xs rounded bg-background border border-gray-700 text-gray-100 focus:outline-none focus:border-primary/50";

function LibSelect({ value, onChange, lib }: { value: string; onChange: (v: string) => void; lib: TBLib }) {
  return (
    <select value={value} onChange={e => onChange(e.target.value)} className={ctrl}>
      {Object.entries(lib).map(([id, o]) => <option key={id} value={id}>{o.label}</option>)}
    </select>
  );
}
// 全馆基材档：两级菜单（类目 → 材质）。value 仍是材质 id，类目由其反推。
function MaterialSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const cat: MaterialCat = BASE_MATERIALS.find(m => m.id === value)?.cat ?? "metal";
  const list = MATERIALS_BY_CAT[cat];
  const onCat = (c: string) => {
    const first = MATERIALS_BY_CAT[c as MaterialCat]?.[0];
    if (first) onChange(first.id); // 切换类目时落到该类首项
  };
  return (
    <div className="grid grid-cols-2 gap-1.5">
      <select value={cat} onChange={e => onCat(e.target.value)} className={ctrl} title="材质类目">
        {MATERIAL_CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.cn}</option>)}
      </select>
      <select value={value} onChange={e => onChange(e.target.value)} className={ctrl} title="具体材质">
        {list.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
      </select>
    </div>
  );
}
function OptSelect({ value, onChange, opts }: { value: string; onChange: (v: string) => void; opts: { id: string; label: string }[] }) {
  return (
    <select value={value} onChange={e => onChange(e.target.value)} className={ctrl}>
      {opts.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
    </select>
  );
}
function NumInput({ value, onChange, step = 10 }: { value: number; onChange: (v: number) => void; step?: number }) {
  return (
    <input type="number" min={0} step={step} value={value}
      onChange={e => onChange(Math.max(0, parseInt(e.target.value) || 0))} className={`${ctrl} text-right`} />
  );
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-bold text-gray-400">{label}</span>
      {children}
    </div>
  );
}
function OutputBox({ role, text, copyText }: { role: string; text: string; copyText: string }) {
  return (
    <div className="rounded-lg bg-black/30 border border-white/8 p-2.5 flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-gray-400 uppercase tracking-wide">{role}</span>
        <CopyBtn text={copyText} />
      </div>
      <p className="font-mono text-[13px] text-gray-100 leading-relaxed break-all select-all whitespace-pre-wrap">{text}</p>
    </div>
  );
}

// ── 单层级设计卡（同级全馆一致，全字段可编辑） ───────────────────────────────────
function LevelDesignCard({ level, d, onChange }: { level: TitleBoardLevel; d: LevelDesign; onChange: (p: Partial<LevelDesign>) => void }) {
  const [open, setOpen] = useState(level === "part");
  const setSize = (i: 0 | 1, v: number) => onChange({ size: i === 0 ? [v, d.size[1]] : [d.size[0], v] });
  return (
    <div className="rounded-lg border border-white/8 bg-white/2 overflow-hidden">
      <button type="button" onClick={() => setOpen(o => !o)} className="w-full flex items-center gap-2 px-3 py-2 hover:bg-white/3 transition-all text-left">
        {open ? <ChevronDown className="h-3.5 w-3.5 text-gray-400" /> : <ChevronRight className="h-3.5 w-3.5 text-gray-400" />}
        <span className="text-[13px] font-bold text-white flex-1">{LEVEL_CARD_TITLE[level]}</span>
        <span className="text-xs text-amber-400/80 bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.5 rounded flex items-center gap-1">
          <Lock className="h-2.5 w-2.5" />同级全馆一致
        </span>
      </button>
      {open && (
        <div className="px-3 pb-3 pt-1 border-t border-white/5 grid grid-cols-2 md:grid-cols-4 gap-2">
          <Field label="板宽 mm"><NumInput value={d.size[0]} step={100} onChange={v => setSize(0, v)} /></Field>
          <Field label="板高 mm"><NumInput value={d.size[1]} step={100} onChange={v => setSize(1, v)} /></Field>
          <Field label="板厚 mm"><NumInput value={d.depth} step={5} onChange={v => onChange({ depth: v })} /></Field>
          <Field label="立体字高 mm"><NumInput value={d.titleH} onChange={v => onChange({ titleH: v })} /></Field>
          <Field label="立体字厚 mm"><NumInput value={d.sideH} step={1} onChange={v => onChange({ sideH: v })} /></Field>
          <Field label="安装方式"><LibSelect value={d.mount} onChange={v => onChange({ mount: v })} lib={MOUNT_MODES} /></Field>
          <Field label="边框宽 mm"><NumInput value={d.frameWidth} step={1} onChange={v => onChange({ frameWidth: v })} /></Field>
          <Field label="导角 R mm"><NumInput value={d.cornerR} step={1} onChange={v => onChange({ cornerR: v })} /></Field>
          <Field label="立体词材质"><LibSelect value={d.craftTitle} onChange={v => onChange({ craftTitle: v })} lib={CRAFT_TITLE} /></Field>
          <Field label="字体（衬线/黑体）"><LibSelect value={d.fontTitle} onChange={v => onChange({ fontTitle: v })} lib={FONT_TITLE} /></Field>
          <Field label="版式"><LibSelect value={d.layout} onChange={v => onChange({ layout: v })} lib={LAYOUT} /></Field>
          <Field label="主色饱和 %"><NumInput value={d.saturation} onChange={v => onChange({ saturation: v })} /></Field>
          <Field label="底纹类型"><LibSelect value={d.decor} onChange={v => onChange({ decor: v })} lib={DECOR} /></Field>
          <Field label="底纹透明度 %"><NumInput value={d.decorOpacity} step={1} onChange={v => onChange({ decorOpacity: v })} /></Field>
          <Field label="信息密度"><OptSelect value={d.infoDensity} onChange={v => onChange({ infoDensity: v })} opts={INFO_DENSITY} /></Field>
          <Field label="图形重点"><LibSelect value={d.graphicFocus} onChange={v => onChange({ graphicFocus: v })} lib={GRAPHIC_FOCUS} /></Field>
        </div>
      )}
    </div>
  );
}

export default function TitleDesignPanel({
  curationData, config, saving, onChange, onSave,
  canOptimize = false, optimizingKey = null, optimizeStreaming = "", optimizeResult = {}, onOptimize,
  onAdvise, advising = false, adviseRationale = "",
}: TitleDesignPanelProps) {
  const [sysOpen, setSysOpen] = useState(true);
  const [selectedKey, setSelectedKey] = useState<string>("");
  const [view, setView] = useState<TitleView>("single");

  const boards = useMemo<TitleBoard[]>(
    () => (curationData && config ? resolveBoards(curationData, config) : []),
    [curationData, config]
  );
  const checks = useMemo(
    () => (curationData && config ? runConsistencyChecks(config, curationData) : []),
    [curationData, config]
  );

  if (!curationData) {
    return (
      <div className="p-4 rounded-lg bg-red-500/10 text-red-400 border border-red-500/20 text-sm flex items-center gap-2">
        <AlertCircle className="h-4 w-4" />请先完成 Stage 01「策展大纲」后再设计标题板。
      </div>
    );
  }
  if (!config) return <div className="py-12 text-center text-sm text-gray-400">标题板配置加载中…</div>;

  const selectedBoard = boards.find(b => b.key === selectedKey) ?? boards[0];
  const partBoards = boards.filter(b => b.level === "part");

  const shownLevels: TitleBoardLevel[] =
    config.sys.levels === "1" ? ["part"] : config.sys.levels === "2" ? ["part", "unit"] : ["part", "unit", "group"];

  // ── immutable patch helpers ──
  const patchShared = (p: Partial<Pick<TitleBoardSys, "levels" | "numStyle" | "matTier">>) =>
    onChange({ ...config, sys: { ...config.sys, ...p } });
  const patchLevel = (lvl: TitleBoardLevel, p: Partial<LevelDesign>) =>
    onChange({ ...config, sys: { ...config.sys, level: { ...config.sys.level, [lvl]: { ...config.sys.level[lvl], ...p } } } });
  const patchAreaStyle = (areaId: string, p: Partial<{ color: string; motif: string }>) => {
    const prev = config.areaStyles[areaId] ?? { color: "", motif: "" };
    onChange({ ...config, areaStyles: { ...config.areaStyles, [areaId]: { ...prev, ...p } } });
  };
  const patchOverride = (key: string, p: Partial<{ titleCn: string; titleEn: string; sub: string }>) =>
    onChange({ ...config, overrides: { ...config.overrides, [key]: { ...config.overrides[key], ...p } } });

  // ── prompts ──
  const prompt = view === "series"
    ? buildSeriesPrompt(curationData, config)
    : selectedBoard ? buildBoardPrompt(selectedBoard, config, view) : { cn: "", en: "" };
  const enFinal = engineSuffix(prompt.en, config.tool);

  const optKey = `${view === "series" ? SERIES_KEY : selectedBoard?.key ?? ""}|${view}`;
  const optimizing = optimizingKey === optKey;
  const optimized = optimizeResult[optKey];

  const roleByView: Record<TitleView, string> = {
    single: "单板特写 · 看细节工艺",
    series: "系列对比 · 看同级统一",
    space: "空间透视 · 看空间关系",
  };

  const sd = selectedBoard?.design;

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/5 pb-3">
        <div>
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Type className="h-5 w-5 text-primary" />展馆目录主题板 · 三级分级设计
          </h3>
          <p className="text-sm text-gray-400 mt-0.5">
            展区/单元/子分区三级标题板分别设计、格式各有差异；同级标题板全馆一致。每个展区专属主色与底纹做差异化。
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {onAdvise && (
            <button type="button" onClick={onAdvise} disabled={advising}
              title="依据 01 布展大纲 + 03 主题定位 + 02 空间结构，由顶级设计师 skill 生成三级默认参数（可再微调）"
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-violet-600 disabled:bg-violet-600/40 rounded-lg hover:bg-violet-600/90 transition-all">
              {advising ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}AI 智能建议
            </button>
          )}
          <button type="button" onClick={() => onSave(config)} disabled={saving}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-primary disabled:bg-primary/40 rounded-lg hover:bg-primary/90 transition-all">
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}保存设定
          </button>
        </div>
      </div>

      {/* AI 设计思路 + 顶级设计师 skill */}
      {adviseRationale && (
        <div className="rounded-lg bg-violet-500/10 border border-violet-500/25 px-3 py-2 text-[13px] text-violet-100 leading-relaxed">
          <span className="font-bold">AI 设计思路：</span>{adviseRationale}
        </div>
      )}
      <details className="rounded-lg bg-black/20 border border-white/8">
        <summary className="cursor-pointer select-none px-3 py-2 text-xs font-bold text-gray-300">🎓 顶级展馆标题板设计师 · skill 要点</summary>
        <div className="px-3 pb-3 text-[12px] text-gray-300 leading-relaxed flex flex-col gap-1">
          <div><span className="font-semibold text-gray-100">三级体系：</span>展区/单元/子分区分别设计；同级全馆一致；尺寸·字高·字厚·色带逐级递减。</div>
          <div><span className="font-semibold text-gray-100">统一约束：</span>立体字全馆同批次金属、主标题≤2 款 Heavy 黑体、照明统一 3200K±150K·Ra≥95。</div>
          <div><span className="font-semibold text-gray-100">差异化：</span>各展区主色 135° 斜向渐变 + 微蚀底纹母题区分。</div>
          <div><span className="font-semibold text-gray-100">选材即叙事：</span>历史→石/铜/木、科技→金属/玻璃、生态→木/竹/夯土、工业→耐候钢/水泥、艺术→清水混凝土/铜。</div>
          <div><span className="font-semibold text-gray-100">原则：</span>叙事匹配·耐久优先·安全合规·灯光配合·预算平衡·统一中见层次。</div>
        </div>
      </details>

      {/* ── 系统设定（全馆共用 + 三级分设） ── */}
      <div className="rounded-xl border border-white/10 overflow-hidden">
        <button type="button" onClick={() => setSysOpen(o => !o)}
          className="w-full flex items-center gap-2 px-4 py-3 bg-white/4 hover:bg-white/5 transition-all">
          {sysOpen ? <ChevronDown className="h-4 w-4 text-gray-400" /> : <ChevronRight className="h-4 w-4 text-gray-400" />}
          <span className="text-sm font-bold text-white">三级标题板设计系统</span>
        </button>
        {sysOpen && (
          <div className="px-4 py-3 border-t border-white/5 flex flex-col gap-3">
            {/* 全馆共用 */}
            <div className="rounded-lg bg-black/20 border border-white/6 p-3">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[13px] font-bold text-white">全馆共用</span>
                <span className="text-xs text-gray-400">基材/字体家族/型材全馆统一</span>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                <Field label="层级体系"><OptSelect value={config.sys.levels} onChange={v => patchShared({ levels: v as TitleBoardSys["levels"] })} opts={LEVEL_OPTIONS as unknown as { id: string; label: string }[]} /></Field>
                <Field label="编号风格"><OptSelect value={config.sys.numStyle} onChange={v => patchShared({ numStyle: v as TitleBoardSys["numStyle"] })} opts={NUM_STYLES} /></Field>
                <Field label="全馆基材档"><MaterialSelect value={config.sys.matTier} onChange={v => patchShared({ matTier: v })} /></Field>
              </div>
              {/* 选材参考：按展馆类型推荐 + 经典组合速选 */}
              <details className="mt-2 rounded-lg bg-black/20 border border-white/8">
                <summary className="cursor-pointer select-none px-3 py-2 text-xs font-bold text-gray-300">📋 选材参考（按展馆类型 / 经典组合）</summary>
                <div className="px-3 pb-3 flex flex-col gap-3">
                  <div>
                    <div className="text-xs font-bold text-gray-400 mb-1">按展馆类型推荐</div>
                    <div className="flex flex-col gap-1">
                      {MUSEUM_MATERIAL_RECO.map(r => (
                        <div key={r.cn} className="text-[12px] leading-relaxed text-gray-300">
                          <span className="font-semibold text-gray-100">{r.cn}</span>
                          <span className="text-emerald-300/90"> 首选：{r.first.join(" / ")}</span>
                          <span className="text-rose-300/70"> ｜慎用：{r.avoid.join(" / ")}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-gray-400 mb-1">经典组合（点击以主材落档）</div>
                    <div className="flex flex-wrap gap-1.5">
                      {CLASSIC_COMBOS.map(c => (
                        <button key={c.cn} type="button" title={`${c.pair} → ${c.effect}`}
                          onClick={() => patchShared({ matTier: c.primary })}
                          className="px-2 py-1 text-[12px] rounded border border-white/15 text-gray-200 hover:border-primary/60 hover:bg-primary/10 transition-colors">
                          {c.cn}<span className="text-gray-500"> · {c.effect}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </details>
            </div>
            {/* 三级分设 */}
            {shownLevels.map(lvl => (
              <LevelDesignCard key={lvl} level={lvl} d={config.sys.level[lvl]} onChange={p => patchLevel(lvl, p)} />
            ))}
          </div>
        )}
      </div>

      {/* ── 展区专属主色 + 底纹 ── */}
      <div className="rounded-xl border border-white/10 p-4 flex flex-col gap-3">
        <span className="text-sm font-bold text-white">展区专属（差异化变量 · 各展区主色与底纹各异）</span>
        {partBoards.map(pb => {
          const st = config.areaStyles[pb.areaId];
          return (
            <div key={pb.areaId} className="flex flex-col gap-1.5 border-b border-white/5 pb-2 last:border-0">
              <span className="text-[13px] font-semibold text-gray-100">{pb.numCn} · {pb.titleCn || "(未命名展区)"}</span>
              <div className="flex flex-wrap gap-1">
                {COLOR_PALETTE.map(c => (
                  <button key={c.id} type="button" onClick={() => patchAreaStyle(pb.areaId, { color: c.id })}
                    title={`${c.cn} · HSL ${c.hslFrom} → ${c.hslTo}`}
                    className={`h-6 w-6 rounded border-2 transition-all ${st?.color === c.id ? "border-white scale-110" : "border-white/20 hover:border-white/50"}`}
                    style={{ backgroundImage: `linear-gradient(135deg, hsl(${c.hslFrom}), hsl(${c.hslTo}))` }} />
                ))}
              </div>
              <div className="flex flex-wrap gap-1">
                {MOTIFS.map(m => (
                  <button key={m.id} type="button" onClick={() => patchAreaStyle(pb.areaId, { motif: m.id })}
                    className={`px-1.5 py-0.5 text-xs rounded border transition-all ${
                      st?.motif === m.id ? "bg-primary/20 border-primary/40 text-primary" : "bg-white/3 border-white/8 text-gray-400 hover:text-white"}`}>
                    {m.cn}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* ── 目录树 + 编辑 + 预览 + 输出 ── */}
      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-4">
        {/* tree */}
        <div className="rounded-xl border border-white/10 p-2 flex flex-col gap-0.5 max-h-[520px] overflow-y-auto">
          <span className="text-xs font-bold text-gray-400 px-2 py-1">目录主题板（{boards.length}）</span>
          {boards.map(b => (
            <button key={b.key} type="button" onClick={() => setSelectedKey(b.key)}
              className={`flex items-center gap-1.5 px-2 py-1.5 rounded text-left transition-all ${LEVEL_INDENT[b.level]} ${
                selectedBoard?.key === b.key ? "bg-primary/15 border border-primary/30" : "hover:bg-white/4 border border-transparent"}`}>
              <span className="text-xs font-bold text-gray-400 bg-white/5 border border-white/8 px-1 py-0.5 rounded flex-shrink-0">{b.numCn}</span>
              <span className="text-xs text-gray-200 truncate flex-1">{b.titleCn || "(未命名)"}</span>
              <span className="h-3 w-3 rounded-full flex-shrink-0" style={{ backgroundColor: b.color.hex }} />
            </button>
          ))}
          {boards.length === 0 && <span className="text-xs text-gray-400 px-2 py-2">大纲无展区数据</span>}
        </div>

        {/* detail */}
        <div className="flex flex-col gap-3">
          {selectedBoard && sd && (
            <>
              {/* editor */}
              <div className="rounded-xl border border-white/10 p-3 grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-3 flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-gray-400 bg-white/5 border border-white/8 px-1.5 py-0.5 rounded">{LEVEL_BADGE[selectedBoard.level]} {selectedBoard.numCn}</span>
                  <span className="text-xs text-gray-400">设计参数取自「{LEVEL_BADGE[selectedBoard.level]}」级（同级全馆一致），主色/底纹取自所属展区</span>
                </div>
                <Field label="中文主题词 *">
                  <input type="text" value={selectedBoard.titleCn} placeholder="（来自大纲，可覆写）"
                    onChange={e => patchOverride(selectedBoard.key, { titleCn: e.target.value })} className={ctrl} />
                </Field>
                <Field label="英文 / 拼音">
                  <input type="text" value={selectedBoard.titleEn}
                    onChange={e => patchOverride(selectedBoard.key, { titleEn: e.target.value })} className={ctrl} />
                </Field>
                <Field label="副标题 / 引文">
                  <input type="text" value={selectedBoard.sub}
                    onChange={e => patchOverride(selectedBoard.key, { sub: e.target.value })} className={ctrl} />
                </Field>
              </div>

              {/* preview — 反映该级 135° 渐变主色/边框/色带/字体 */}
              <div className="rounded-xl border border-white/10 overflow-hidden">
                <div
                  className="flex flex-col items-center justify-center min-h-[170px] gap-1 p-4"
                  style={{
                    backgroundColor: selectedBoard.color.hex,
                    backgroundImage: `linear-gradient(135deg, hsl(${selectedBoard.color.hslFrom}), hsl(${selectedBoard.color.hslTo}))`,
                    borderWidth: `${Math.min(14, Math.max(2, sd.frameWidth / 5))}px`,
                    borderStyle: "solid",
                    borderColor: "rgba(255,255,255,0.18)",
                  }}
                >
                  <div className="w-full rounded-sm" style={{ height: `${Math.min(16, Math.max(3, sd.stripeWidth / 6))}px`, backgroundColor: "rgba(255,255,255,0.35)" }} />
                  <span className="text-xs font-bold tracking-widest mt-1" style={{ color: "rgba(255,255,255,0.7)" }}>{selectedBoard.numCn}</span>
                  <span className={`${selectedBoard.level === "part" ? "text-2xl" : selectedBoard.level === "unit" ? "text-xl" : "text-lg"} font-bold text-white text-center drop-shadow`}>
                    {selectedBoard.titleCn || "(主题词)"}
                  </span>
                  {selectedBoard.sub && <span className="text-[13px] text-white/80 text-center">{selectedBoard.sub}</span>}
                  {selectedBoard.titleEn && <span className="text-xs text-white/60 tracking-wide uppercase">{selectedBoard.titleEn}</span>}
                  <div className="flex flex-wrap gap-1 mt-1.5 justify-center">
                    <span className="text-xs text-white/70 bg-black/25 px-1.5 py-0.5 rounded">{sd.size.join("×")}mm</span>
                    <span className="text-xs text-white/70 bg-black/25 px-1.5 py-0.5 rounded">{MOUNT_MODES[sd.mount]?.label}</span>
                    <span className="text-xs text-white/70 bg-black/25 px-1.5 py-0.5 rounded">{CRAFT_TITLE[sd.craftTitle]?.label}</span>
                    <span className="text-xs text-white/70 bg-black/25 px-1.5 py-0.5 rounded">饱和 {sd.saturation}%</span>
                    <span className="text-xs text-white/70 bg-black/25 px-1.5 py-0.5 rounded">{MAT_TIERS[config.sys.matTier]?.label}</span>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* output controls */}
          <div className="rounded-xl border border-white/10 p-3 flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-gray-400">出图引擎</span>
                <select value={config.tool} onChange={e => onChange({ ...config, tool: e.target.value })}
                  className="px-2 py-1 text-xs rounded bg-background border border-gray-700 text-gray-100 focus:outline-none focus:border-primary/50">
                  {AI_TOOLS.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
              </div>
              <div className="flex gap-1">
                {(["single", "series", "space"] as TitleView[]).map(v => (
                  <button key={v} type="button" onClick={() => setView(v)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded border transition-all ${
                      view === v ? "bg-primary/20 border-primary/40 text-primary" : "bg-white/3 border-white/8 text-gray-400 hover:text-white"}`}>
                    {v === "single" ? "① 单板特写" : v === "series" ? "② 系列对比" : "③ 空间透视"}
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => onOptimize?.(view === "series" ? SERIES_KEY : selectedBoard?.key ?? "", view)}
                disabled={!canOptimize || optimizing}
                title={canOptimize ? "AI 优化润色提示词" : "需配置模型 API Key"}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded border border-purple-500/30 bg-purple-500/10 text-purple-300 hover:bg-purple-600 hover:text-white disabled:opacity-40 transition-all">
                {optimizing ? <Loader2 className="h-3 w-3 animate-spin" /> : <Wand2 className="h-3 w-3" />}AI 优化
              </button>
            </div>

            <span className="text-xs text-gray-400">{roleByView[view]}</span>

            <OutputBox role="中文提示词" text={prompt.cn} copyText={prompt.cn} />
            <OutputBox role="English Prompt" text={enFinal} copyText={enFinal} />

            {optimizing && optimizeStreaming && (
              <div className="rounded-lg bg-purple-500/5 border border-purple-500/20 p-2.5">
                <div className="flex items-center gap-1.5 mb-1">
                  <Loader2 className="h-3 w-3 text-purple-300 animate-spin" />
                  <span className="text-xs font-bold text-purple-300">AI 优化中…</span>
                </div>
                <p className="font-mono text-xs text-gray-400 leading-relaxed break-all whitespace-pre-wrap max-h-32 overflow-y-auto">{optimizeStreaming}</p>
              </div>
            )}
            {optimized && !optimizing && (
              <div className="rounded-lg bg-emerald-500/5 border border-emerald-500/20 p-2.5 flex flex-col gap-2">
                <span className="text-xs font-bold text-emerald-400 flex items-center gap-1"><CheckCircle2 className="h-3 w-3" />AI 优化结果</span>
                <OutputBox role="中文（优化）" text={optimized.cn} copyText={optimized.cn} />
                <OutputBox role="English (optimized)" text={optimized.en} copyText={optimized.en} />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── 一致性检查 ── */}
      <div className="rounded-xl border border-white/10 p-4 flex flex-col gap-1.5">
        <span className="text-sm font-bold text-white mb-1">三级 / 系列化一致性检查</span>
        {checks.map((c, i) => (
          <div key={i} className="flex items-center gap-2 text-[13px]">
            {c.ok
              ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 flex-shrink-0" />
              : <AlertCircle className="h-3.5 w-3.5 text-amber-400 flex-shrink-0" />}
            <span className={c.ok ? "text-gray-200" : "text-amber-400"}>{c.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

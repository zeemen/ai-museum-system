"use client";

import React, { useState, useMemo, useCallback } from "react";
import { Copy, ChevronRight, ChevronDown, FileSpreadsheet, CheckCircle2, AlertTriangle, Pencil, RotateCcw, Wand2, Loader2 } from "lucide-react";
import type { ArchConditionConfig } from "@/lib/archConditionOptions";
import type { AreaSizeConfig } from "@/lib/areaSizeTypes";
import type { ExhibitionStyleConfig } from "@/lib/exhibitionStyleOptions";
import type { TitleDesignConfig } from "@/lib/titleBoardOptions";
import type { PrefaceDesignConfig } from "@/lib/prefaceDesignOptions";
import type { ExhibitItemConfig } from "@/lib/exhibitItemOptions";
import type { WallDesignConfig } from "@/lib/wallDesignOptions";
import type { GraphicDesignConfig } from "@/lib/graphicDesignOptions";
import type { CeilingDesignConfig } from "@/lib/ceilingDesignOptions";
import type { LightingDesignConfig } from "@/lib/lightingDesignOptions";
import type { MultimediaDesignConfig } from "@/lib/multimediaDesignOptions";
import type { SpSynthResult, SpEngineStatus } from "@/lib/promptSubPartitionRunner";
import { RENDER_PLATFORMS, PLATFORM_LABELS } from "@/lib/renderPlatforms";
import { effectiveSubPartitions, type EffectiveSubPartition } from "@/lib/effectiveSubPartitions";
import {
  CAMERA_ANGLES, ASPECT_RATIOS, RESOLUTIONS, DISCIPLINE_CHIPS, COMPONENT_META,
  assemblePromptComponents, buildBaseComponents, areaIndexOf, hasConfigDiscipline,
  type CameraAngleId, type ResolutionId, type PromptComponents, type DesignConfigs, type SpaceOut,
} from "@/lib/promptAssembler";
import type { CurationArea, CurationData, CurationUnit } from "@/lib/curationTypes";

// ─── Types ────────────────────────────────────────────────────────────────────

type SpOverrides = Record<string, Partial<PromptComponents>>;

interface PromptIntegrationPanelProps {
  projectId?:        string;
  curationData:      CurationData | null;
  spaceOut:          SpaceOut;
  archCondition:     ArchConditionConfig | null;
  areaConfig:        AreaSizeConfig | null;
  museumType:        string;
  // 03 + 04 持久化配置
  exhibitionStyle:   ExhibitionStyleConfig | null;
  prefaceDesign:     PrefaceDesignConfig | null;
  titleDesign:       TitleDesignConfig | null;
  exhibitConfig:     ExhibitItemConfig | null;
  wallConfig:        WallDesignConfig | null;
  graphicConfig:     GraphicDesignConfig | null;
  ceilingConfig:     CeilingDesignConfig | null;
  lightingConfig:    LightingDesignConfig | null;
  multimediaConfig:  MultimediaDesignConfig | null;
  // LLM 合成
  canSynth?:         boolean;
  synthOut?:         Record<string, SpSynthResult>;
  synthRunningKey?:  string | null;
  synthStreaming?:   string;
  onSynthSp?:        (areaId: string, unitId: string, spId: string, cameraAngle: CameraAngleId, resolution: ResolutionId, aspectRatio: string) => void;
  onSynthAll?:       (cameraAngle: CameraAngleId, resolution: ResolutionId, aspectRatio: string) => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function CopyBtn({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      onClick={() => { navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1400); }}
      className={`flex items-center gap-1 px-2 py-0.5 text-xs font-semibold rounded border transition-all flex-shrink-0 ${
        ok ? "bg-emerald-500/15 border-emerald-500/25 text-emerald-400"
           : "bg-primary/10 border-primary/25 text-primary hover:bg-primary hover:text-white"}`}
    >
      {ok ? <CheckCircle2 className="h-2.5 w-2.5" /> : <Copy className="h-2.5 w-2.5" />}
      {ok ? "已复制" : "复制"}
    </button>
  );
}

// ─── Component field editor ────────────────────────────────────────────────────

const LONG_FIELDS = new Set<keyof PromptComponents>([
  "styleType", "buildingStructure", "contentOutline", "layoutContent",
  "wallDesign", "exhibitDesign", "multimediaDesign", "lighting",
]);

function FieldEditor({
  meta,
  base,
  value,
  onChange,
  onReset,
}: {
  meta:     { key: keyof PromptComponents; label: string };
  base:     string;
  value:    string;
  onChange: (v: string) => void;
  onReset:  () => void;
}) {
  const isDirty = value !== base;

  if (meta.key === "cameraAngle") {
    return (
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-gray-400 uppercase tracking-wide">{meta.label}</span>
          {isDirty && <button type="button" onClick={onReset} className="text-xs text-gray-400 hover:text-gray-400"><RotateCcw className="h-2.5 w-2.5" /></button>}
        </div>
        <div className="flex flex-wrap gap-1">
          {CAMERA_ANGLES.map(c => (
            <button key={c.id} type="button"
              onClick={() => onChange(c.en)}
              className={`px-1.5 py-0.5 text-xs rounded border transition-all ${
                value === c.en
                  ? "bg-primary/20 border-primary/40 text-primary"
                  : "bg-white/3 border-white/8 text-gray-400 hover:text-white"
              }`}
            >{c.label}</button>
          ))}
        </div>
      </div>
    );
  }

  if (meta.key === "aspectRatio") {
    return (
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-gray-400 uppercase tracking-wide">{meta.label}</span>
          {isDirty && <button type="button" onClick={onReset} className="text-xs text-gray-400 hover:text-gray-400"><RotateCcw className="h-2.5 w-2.5" /></button>}
        </div>
        <div className="flex flex-wrap gap-1">
          {ASPECT_RATIOS.map(r => (
            <button key={r.id} type="button"
              onClick={() => onChange(r.id)}
              className={`px-1.5 py-0.5 text-xs rounded border transition-all ${
                value === r.id
                  ? "bg-primary/20 border-primary/40 text-primary"
                  : "bg-white/3 border-white/8 text-gray-400 hover:text-white"
              }`}
            >{r.id}</button>
          ))}
        </div>
      </div>
    );
  }

  if (meta.key === "resolution") {
    return (
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-gray-400 uppercase tracking-wide">{meta.label}</span>
          {isDirty && <button type="button" onClick={onReset} className="text-xs text-gray-400 hover:text-gray-400"><RotateCcw className="h-2.5 w-2.5" /></button>}
        </div>
        <div className="flex flex-wrap gap-1">
          {RESOLUTIONS.map(r => (
            <button key={r.id} type="button"
              onClick={() => onChange(r.id)}
              className={`px-1.5 py-0.5 text-xs rounded border transition-all ${
                value === r.id
                  ? "bg-primary/20 border-primary/40 text-primary"
                  : "bg-white/3 border-white/8 text-gray-400 hover:text-white"
              }`}
            >{r.label}</button>
          ))}
        </div>
      </div>
    );
  }

  const locked = meta.key === "titleBoard";
  const isLong = LONG_FIELDS.has(meta.key);

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <span className={`text-xs font-bold uppercase tracking-wide ${isDirty ? "text-primary/80" : "text-gray-400"}`}>
          {meta.label}{isDirty ? " ✎" : ""}
        </span>
        {isDirty && !locked && (
          <button type="button" onClick={onReset} title="还原为生成值" className="text-xs text-gray-400 hover:text-gray-400 flex items-center gap-0.5">
            <RotateCcw className="h-2.5 w-2.5" />还原
          </button>
        )}
      </div>
      {isLong ? (
        <textarea
          value={value}
          readOnly={locked}
          onChange={e => onChange(e.target.value)}
          rows={3}
          className={`w-full px-2 py-1.5 text-xs rounded bg-black/30 border text-gray-100 resize-y focus:outline-none leading-relaxed ${
            locked ? "border-white/5 text-gray-400 cursor-default"
            : isDirty ? "border-primary/30 focus:border-primary/50"
            : "border-white/8 focus:border-white/20"
          }`}
        />
      ) : (
        <input
          type="text"
          value={value}
          readOnly={locked}
          onChange={e => onChange(e.target.value)}
          className={`w-full px-2 py-1 text-xs rounded bg-black/30 border text-gray-100 focus:outline-none ${
            locked ? "border-white/5 text-gray-400 cursor-default"
            : isDirty ? "border-primary/30 focus:border-primary/50"
            : "border-white/8 focus:border-white/20"
          }`}
        />
      )}
    </div>
  );
}

// ─── AI 合成结果块 ───────────────────────────────────────────────────────────────

function EngineRow({ label, text, status }: { label: string; text: string; status?: SpEngineStatus }) {
  // 没有 status 的是本次改动之前存下的旧结果，当时不区分来源，只能按未知呈现。
  const failed = !!status?.error;
  const optimized = status?.source === "llm";

  return (
    <div className={`rounded bg-black/30 border p-2 flex flex-col gap-1 ${
      failed ? "border-rose-500/30" : "border-white/8"
    }`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className={`text-xs font-bold uppercase tracking-wide ${
            failed ? "text-rose-400/80" : "text-emerald-400/80"
          }`}>{label}</span>
          {failed && (
            <span
              title={status.error}
              className="shrink-0 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/25 cursor-help"
            >改写失败 · 下方为模板</span>
          )}
          {!failed && status && !optimized && (
            <span className="shrink-0 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-white/5 text-gray-400 border border-white/10">
              未合成 · 模板
            </span>
          )}
        </div>
        <CopyBtn text={text} />
      </div>
      {failed && (
        <p className="text-[11px] text-rose-300/70 leading-snug break-all">{status.error}</p>
      )}
      <p className="font-mono text-xs text-gray-200 leading-relaxed break-all select-all">{text}</p>
    </div>
  );
}

function SpSynthBlock({ result }: { result: SpSynthResult }) {
  const e = result.engines;
  const status = result.engineStatus ?? {};
  const failedCount = RENDER_PLATFORMS.filter((p) => status[p]?.error).length;

  return (
    <div className={`rounded-lg p-2.5 flex flex-col gap-2 border ${
      failedCount > 0
        ? "bg-amber-500/5 border-amber-500/25"
        : "bg-emerald-500/5 border-emerald-500/20"
    }`}>
      <div className="flex items-center gap-1.5">
        {failedCount > 0
          ? <AlertTriangle className="h-3 w-3 text-amber-400" />
          : <CheckCircle2 className="h-3 w-3 text-emerald-400" />}
        <span className={`text-xs font-bold ${failedCount > 0 ? "text-amber-400" : "text-emerald-400"}`}>
          {!result.usedLLM
            ? "AI 合成结果（确定性降级）"
            : failedCount > 0
              ? `AI 合成结果（${RENDER_PLATFORMS.length - failedCount}/${RENDER_PLATFORMS.length} 平台成功）`
              : "AI 合成结果（四平台 skill 改写）"}
        </span>
      </div>

      {result.recommend && (
        <div className="rounded bg-amber-500/10 border border-amber-500/20 px-2 py-1.5">
          <span className="text-xs font-bold text-amber-400/90">推荐首选平台：</span>
          <span className="text-xs text-amber-200/90 leading-relaxed">{result.recommend}</span>
        </div>
      )}

      {/* 四个平台一律列出：条件渲染会让「跑挂了」和「压根没跑」在界面上无从分辨。 */}
      <div className="grid grid-cols-1 gap-1.5">
        <EngineRow label="中文叙述" text={result.cnNarrative} />
        {RENDER_PLATFORMS.map((platform) => {
          const text = e[platform];
          if (!text) return null;
          return (
            <EngineRow
              key={platform}
              label={PLATFORM_LABELS[platform]}
              text={text}
              status={status[platform]}
            />
          );
        })}
      </div>

      {result.negative && (
        <div className="rounded bg-black/30 border border-rose-500/15 p-2 flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-rose-400/80 uppercase tracking-wide">负向词 Negative</span>
            <CopyBtn text={result.negative} />
          </div>
          <p className="font-mono text-xs text-gray-400 leading-relaxed break-all select-all">{result.negative}</p>
        </div>
      )}
    </div>
  );
}

// ─── Sub-partition editor block ────────────────────────────────────────────────

function SpBlock({
  area, unit, effSp, spaceOut, archCondition, areaConfig, museumType, configs, areaIndex,
  globalCameraAngle, globalResolution, globalAspectRatio,
  override, onOverrideChange,
  canSynth, synthResult, synthRunning, synthStreaming, onSynth,
}: {
  area: CurationArea; unit: CurationUnit; effSp: EffectiveSubPartition;
  spaceOut: SpaceOut;
  archCondition: ArchConditionConfig | null;
  areaConfig: AreaSizeConfig | null;
  museumType: string;
  configs: DesignConfigs;
  /** 本部分在大纲中的序号：序号 0 即序厅，同时决定 05 标题板的部分主色回退。 */
  areaIndex: number;
  globalCameraAngle: CameraAngleId;
  globalResolution: ResolutionId;
  globalAspectRatio: string;
  override: Partial<PromptComponents>;
  onOverrideChange: (patch: Partial<PromptComponents>) => void;
  canSynth: boolean;
  synthResult?: SpSynthResult;
  synthRunning: boolean;
  synthStreaming: string;
  onSynth: () => void;
}) {
  const [expanded, setExpanded] = useState(false);

  const { components: base } = useMemo(() =>
    buildBaseComponents({
      area, unit, effSp, spaceOut, archCondition, areaConfig, museumType, configs,
      areaIndex,
      cameraAngle: globalCameraAngle, resolution: globalResolution, aspectRatio: globalAspectRatio,
    }),
    [area, unit, effSp, spaceOut, archCondition, areaConfig, museumType, configs, areaIndex, globalCameraAngle, globalResolution, globalAspectRatio]
  );

  const merged: PromptComponents = { ...base, ...override };
  const assembled = assemblePromptComponents(merged);

  const hasOverride = Object.keys(override).length > 0;

  const getValue = (key: keyof PromptComponents) =>
    override[key] !== undefined ? (override[key] as string) : base[key];

  const setValue = (key: keyof PromptComponents, val: string) =>
    onOverrideChange(val === base[key] ? (() => { const o = { ...override }; delete o[key]; return o; })() : { ...override, [key]: val });

  const resetKey = (key: keyof PromptComponents) =>
    onOverrideChange((() => { const o = { ...override }; delete o[key]; return o; })());

  const resetAll = () => onOverrideChange({});

  return (
    <div className="rounded-lg border border-white/6 overflow-hidden">
      {/* SP header row */}
      <div className="flex items-center gap-2 px-3 py-2 bg-white/1 hover:bg-white/3 transition-all">
        <button type="button" onClick={() => setExpanded(p => !p)} className="text-gray-400 hover:text-gray-400 flex-shrink-0">
          {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        </button>

        {/* Discipline chips */}
        <div className="flex gap-0.5 flex-shrink-0">
          {DISCIPLINE_CHIPS.map(dc => {
            const filled = hasConfigDiscipline(base, dc.discipline);
            return (
              <span key={dc.discipline} className={`px-1 py-0.5 text-xs rounded border font-medium ${filled ? dc.colorOn : dc.colorOff}`}>
                {dc.label}
              </span>
            );
          })}
        </div>

        {hasOverride && (
          <span className="text-xs text-primary border border-primary/30 bg-primary/10 px-1 py-0.5 rounded flex items-center gap-0.5 flex-shrink-0">
            <Pencil className="h-2 w-2" />已编辑
          </span>
        )}
        {synthResult && (
          <span className="text-xs text-emerald-400 border border-emerald-500/30 bg-emerald-500/10 px-1 py-0.5 rounded flex items-center gap-0.5 flex-shrink-0">
            <CheckCircle2 className="h-2 w-2" />已合成
          </span>
        )}

        {/* Prompt preview */}
        <span className="flex-1 font-mono text-xs text-gray-400 truncate min-w-0">
          {assembled.slice(0, 100)}{assembled.length > 100 ? "…" : ""}
        </span>

        {hasOverride && (
          <button type="button" onClick={resetAll} className="text-xs text-gray-400 hover:text-gray-400 flex-shrink-0 flex items-center gap-0.5">
            <RotateCcw className="h-2.5 w-2.5" />还原
          </button>
        )}
        <button
          type="button"
          onClick={onSynth}
          disabled={!canSynth || synthRunning}
          title={canSynth ? "AI 一键合成（双语 + 多引擎）" : "需配置模型 API Key"}
          className="flex items-center gap-1 px-2 py-0.5 text-xs font-semibold rounded border border-purple-500/30 bg-purple-500/10 text-purple-300 hover:bg-purple-600 hover:text-white disabled:opacity-40 disabled:hover:bg-purple-500/10 disabled:hover:text-purple-300 transition-all flex-shrink-0"
        >
          {synthRunning ? <Loader2 className="h-2.5 w-2.5 animate-spin" /> : <Wand2 className="h-2.5 w-2.5" />}
          合成
        </button>
        <CopyBtn text={assembled} />
      </div>

      {/* Expanded editor */}
      {expanded && (
        <div className="px-3 pb-3 pt-2 border-t border-white/5 flex flex-col gap-3">
          {/* Full assembled prompt (CN) */}
          <div className="rounded-lg bg-black/30 border border-white/8 p-2.5 flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-400 uppercase tracking-wide">完整 Prompt（中文 · 确定性拼接）</span>
              <CopyBtn text={assembled} />
            </div>
            <p className="font-mono text-[13px] text-gray-100 leading-relaxed break-all select-all whitespace-pre-wrap">
              {assembled}
            </p>
          </div>

          {/* Live streaming during synth */}
          {synthRunning && synthStreaming && (
            <div className="rounded-lg bg-purple-500/5 border border-purple-500/20 p-2.5">
              <div className="flex items-center gap-1.5 mb-1">
                <Loader2 className="h-3 w-3 text-purple-300 animate-spin" />
                <span className="text-xs font-bold text-purple-300">AI 合成中…</span>
              </div>
              <p className="font-mono text-xs text-gray-400 leading-relaxed break-all whitespace-pre-wrap max-h-32 overflow-y-auto">
                {synthStreaming}
              </p>
            </div>
          )}

          {/* AI synth result */}
          {synthResult && !synthRunning && <SpSynthBlock result={synthResult} />}

          {/* 14 editable component fields in 2-col grid */}
          <div className="grid grid-cols-2 gap-2">
            {COMPONENT_META.map(meta => (
              <div key={meta.key} className={LONG_FIELDS.has(meta.key) || meta.key === "cameraAngle" ? "col-span-2" : ""}>
                <FieldEditor
                  meta={meta}
                  base={base[meta.key]}
                  value={getValue(meta.key)}
                  onChange={val => setValue(meta.key, val)}
                  onReset={() => resetKey(meta.key)}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main panel ───────────────────────────────────────────────────────────────

export default function PromptIntegrationPanel({
  curationData, spaceOut, archCondition, areaConfig, museumType,
  exhibitionStyle, prefaceDesign, titleDesign, exhibitConfig, wallConfig, graphicConfig, ceilingConfig, lightingConfig, multimediaConfig,
  canSynth = false, synthOut = {}, synthRunningKey = null, synthStreaming = "",
  onSynthSp, onSynthAll,
}: PromptIntegrationPanelProps) {
  const [globalCameraAngle, setGlobalCameraAngle] = useState<CameraAngleId>("eye_level");
  const [globalResolution, setGlobalResolution]   = useState<ResolutionId>("4K");
  const [globalAspectRatio, setGlobalAspectRatio] = useState("16:9");
  const [spOverrides, setSpOverrides]             = useState<SpOverrides>({});
  const [collapsedAreas, setCollapsedAreas]       = useState<Set<string>>(new Set());
  const [collapsedUnits, setCollapsedUnits]       = useState<Set<string>>(new Set());

  const areas: CurationArea[] = useMemo(() => curationData?.areas ?? [], [curationData]);

  const configs: DesignConfigs = useMemo(() => ({
    exhibitionStyle, prefaceDesign, titleDesign, exhibitConfig, wallConfig, graphicConfig, ceilingConfig, lightingConfig, multimediaConfig,
  }), [exhibitionStyle, prefaceDesign, titleDesign, exhibitConfig, wallConfig, graphicConfig, ceilingConfig, lightingConfig, multimediaConfig]);

  const spCount = useMemo(() =>
    areas.reduce((s: number, a) =>
      s + (a.units ?? []).reduce((t: number, u) =>
        t + effectiveSubPartitions(u).length, 0), 0),
    [areas]
  );

  const handleOverride = useCallback((key: string, patch: Partial<PromptComponents>) =>
    setSpOverrides(prev => ({ ...prev, [key]: patch })), []);

  // Build all assembled prompts for export
  const handleExportAll = () => {
    const lines: string[] = [];
    for (const area of areas) {
      lines.push(`\n【${area.id} ${area.title}】`);
      for (const unit of (area.units ?? [])) {
        lines.push(`  ▸ ${unit.id} ${unit.title}`);
        for (const effSp of effectiveSubPartitions(unit)) {
          const key = `${area.id}/${unit.id}/${effSp.id}`;
          const { components } = buildBaseComponents({
            area, unit, effSp, spaceOut: spaceOut ?? {}, archCondition, areaConfig, museumType, configs,
            areaIndex: areaIndexOf(curationData, area.id),
            cameraAngle: globalCameraAngle, resolution: globalResolution, aspectRatio: globalAspectRatio,
          });
          const merged = { ...components, ...(spOverrides[key] ?? {}) };
          const assembled = assemblePromptComponents(merged);
          lines.push(`    · ${effSp.id} ${effSp.title}\n      ${assembled}`);
        }
      }
    }
    navigator.clipboard.writeText(lines.join("\n"));
  };

  const toggleArea = (id: string) =>
    setCollapsedAreas(p => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toggleUnit = (id: string) =>
    setCollapsedUnits(p => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <div className="flex flex-col gap-4">
      {/* ── Header ── */}
      <div className="flex items-center justify-between border-b border-white/5 pb-3">
        <div>
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-primary" />
            Prompt 集成输出矩阵
          </h3>
          <p className="text-sm text-gray-400 mt-0.5">
            整合 01 大纲 / 02 空间 / 03 风格 / 05 标题板 / 06 展示设计 各模块配置，按四个生图平台各自的 skill 分别改写（可逐项编辑或 AI 合成）
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSynthAll?.(globalCameraAngle, globalResolution, globalAspectRatio)}
            disabled={!canSynth || spCount === 0 || !!synthRunningKey}
            title={canSynth ? "对全部组依次 AI 合成" : "需配置模型 API Key"}
            className="flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-semibold text-white bg-purple-600 disabled:bg-purple-600/40 rounded-lg hover:bg-purple-500 transition-all"
          >
            {synthRunningKey ? <Loader2 className="h-3 w-3 animate-spin" /> : <Wand2 className="h-3 w-3" />}
            全项目 AI 合成
          </button>
          <button
            type="button"
            onClick={handleExportAll}
            disabled={spCount === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-semibold text-white bg-primary disabled:bg-primary/40 rounded-lg hover:bg-primary/90 transition-all"
          >
            <Copy className="h-3 w-3" />
            复制全部 ({spCount})
          </button>
        </div>
      </div>

      {/* ── Global settings ── */}
      <div className="flex flex-wrap items-center gap-4 px-3 py-2.5 rounded-lg bg-white/2 border border-white/5">
        <div className="flex items-center gap-2">
          <span className="text-[13px] text-gray-400 font-semibold whitespace-nowrap">全局镜头视角</span>
          <select
            value={globalCameraAngle}
            onChange={e => setGlobalCameraAngle(e.target.value as CameraAngleId)}
            className="px-2 py-1 text-[13px] rounded bg-background border border-gray-700 text-white focus:outline-none focus:border-primary/50"
          >
            {CAMERA_ANGLES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[13px] text-gray-400 font-semibold whitespace-nowrap">全局画面分辨率</span>
          <div className="flex gap-1">
            {RESOLUTIONS.map(r => (
              <button key={r.id} type="button"
                onClick={() => setGlobalResolution(r.id)}
                className={`px-2 py-1 text-xs font-semibold rounded border transition-all ${
                  globalResolution === r.id
                    ? "bg-primary/20 border-primary/40 text-primary"
                    : "bg-white/3 border-white/8 text-gray-400 hover:text-white"
                }`}
              >{r.id}</button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[13px] text-gray-400 font-semibold whitespace-nowrap">全局画面比例</span>
          <div className="flex gap-1">
            {ASPECT_RATIOS.map(r => (
              <button key={r.id} type="button"
                onClick={() => setGlobalAspectRatio(r.id)}
                className={`px-2 py-1 text-xs font-semibold rounded border transition-all ${
                  globalAspectRatio === r.id
                    ? "bg-primary/20 border-primary/40 text-primary"
                    : "bg-white/3 border-white/8 text-gray-400 hover:text-white"
                }`}
              >{r.id}</button>
            ))}
          </div>
        </div>
        <span className="text-xs text-gray-400 hidden xl:block">组内可逐项覆盖全局设置；AI 合成使用全局镜头/比例与已保存配置</span>
      </div>

      {!curationData && (
        <div className="p-4 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20 text-sm">
          请先完成「01 策展大纲」后再集成 Prompt 矩阵。
        </div>
      )}

      {/* ── Three-level hierarchy ── */}
      {curationData && areas.length > 0 && (
        <div className="flex flex-col gap-3">
          {areas.map((area) => {
            const areaCollapsed = collapsedAreas.has(area.id);
            const areaSpCount = (area.units ?? []).reduce((s: number, u) => s + effectiveSubPartitions(u).length, 0);
            return (
              <div key={area.id} className="rounded-xl border border-white/10 overflow-hidden">

                {/* ── Area header ── */}
                <div className="flex items-center gap-2 px-4 py-3 bg-white/4 hover:bg-white/5 transition-all">
                  <button type="button" onClick={() => toggleArea(area.id)} className="text-gray-400 hover:text-gray-200 flex-shrink-0">
                    {areaCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                  <span className="text-xs font-bold text-gray-400 bg-white/5 border border-white/8 px-1.5 py-0.5 rounded flex-shrink-0">
                    {area.id}
                  </span>
                  <span className="text-sm font-bold text-white flex-1 min-w-0 truncate whitespace-nowrap">{area.title}</span>
                  <span className="text-xs text-gray-400 mr-2 truncate max-w-[12rem] flex-shrink-0">{area.style}</span>
                  <span className="text-xs text-gray-400 mr-2 whitespace-nowrap flex-shrink-0">{areaSpCount} 组</span>
                </div>

                {/* ── Units ── */}
                {!areaCollapsed && (
                  <div className="px-4 pb-3 pt-2 flex flex-col gap-2 border-t border-white/5">
                    {(area.units ?? []).map((unit) => {
                      const unitKey = `${area.id}/${unit.id}`;
                      const unitCollapsed = collapsedUnits.has(unitKey);
                      const effSps = effectiveSubPartitions(unit);
                      return (
                        <div key={unit.id} className="pl-3 border-l-2 border-white/6 flex flex-col gap-1.5">

                          {/* ── Unit header ── */}
                          <div className="flex items-center gap-2 py-1.5 group">
                            <button type="button" onClick={() => toggleUnit(unitKey)} className="text-gray-400 hover:text-gray-400 flex-shrink-0">
                              {unitCollapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                            </button>
                            <span className="text-xs font-bold text-gray-400 bg-white/4 border border-white/8 px-1 py-0.5 rounded flex-shrink-0">
                              {unit.id}
                            </span>
                            <span className="text-[12px] font-semibold text-gray-100 flex-1 min-w-0 truncate whitespace-nowrap">{unit.title}</span>
                            <span className="text-xs text-gray-400 whitespace-nowrap flex-shrink-0">{effSps.length} 组</span>
                          </div>

                          {/* ── Sub-partitions ── */}
                          {!unitCollapsed && (
                            <div className="pl-4 border-l border-white/5 flex flex-col gap-1.5">
                              {effSps.map((effSp) => {
                                const key = `${area.id}/${unit.id}/${effSp.id}`;
                                return (
                                  <div key={effSp.id}>
                                    {/* SP label row */}
                                    <div className="flex items-center gap-1.5 py-0.5 mb-1">
                                      <span className="text-xs font-bold text-gray-400 bg-white/3 border border-white/6 px-1 py-0.5 rounded flex-shrink-0">
                                        {effSp.id}
                                      </span>
                                      <span className="text-[13px] text-gray-400 font-medium">{effSp.title}</span>
                                      {effSp.isUnitWhole && (
                                        <span className="text-xs font-bold text-amber-400/80 bg-amber-500/10 border border-amber-500/20 px-1 py-0.5 rounded flex-shrink-0">
                                          单元整体
                                        </span>
                                      )}
                                    </div>
                                    {/* SP editor */}
                                    <SpBlock
                                      area={area} unit={unit} effSp={effSp}
                                      spaceOut={spaceOut ?? {}}
                                      archCondition={archCondition}
                                      areaConfig={areaConfig}
                                      museumType={museumType}
                                      configs={configs}
                                      areaIndex={areaIndexOf(curationData, area.id)}
                                      globalCameraAngle={globalCameraAngle}
                                      globalResolution={globalResolution}
                                      globalAspectRatio={globalAspectRatio}
                                      override={spOverrides[key] ?? {}}
                                      onOverrideChange={patch => handleOverride(key, patch)}
                                      canSynth={canSynth}
                                      synthResult={synthOut[key]}
                                      synthRunning={synthRunningKey === key}
                                      synthStreaming={synthStreaming}
                                      onSynth={() => onSynthSp?.(area.id, unit.id, effSp.id, globalCameraAngle, globalResolution, globalAspectRatio)}
                                    />
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {curationData && areas.length === 0 && (
        <div className="py-12 text-center text-sm text-gray-400">
          策划大纲中未找到部分数据，请确认「01 策展大纲」已正确生成。
        </div>
      )}
    </div>
  );
}

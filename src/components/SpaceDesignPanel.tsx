"use client";

import React, { useState, useMemo } from "react";
import {
  Sparkles, RefreshCw, ChevronDown, ChevronRight, Loader2,
  CheckCircle2, AlertCircle, Settings2, Play
} from "lucide-react";
import { DISPLAY_DISCIPLINES, DisciplineId } from "@/lib/spaceDisciplines";
import { RunModels, RunModelConfig, runModelsConfigured } from "@/components/RunParamsPanel";
import ExhibitItemPanel from "@/components/ExhibitItemPanel";
import WallDesignPanel from "@/components/WallDesignPanel";
import GraphicDesignPanel from "@/components/GraphicDesignPanel";
import LightingDesignPanel from "@/components/LightingDesignPanel";
import MultimediaDesignPanel from "@/components/MultimediaDesignPanel";
import CeilingDesignPanel from "@/components/CeilingDesignPanel";
import type { ExhibitItemConfig } from "@/lib/exhibitItemOptions";
import type { WallDesignConfig } from "@/lib/wallDesignOptions";
import type { GraphicDesignConfig } from "@/lib/graphicDesignOptions";
import type { ExhibitionStyleConfig } from "@/lib/exhibitionStyleOptions";
import { runDisplayConsistencyChecks } from "@/lib/displayConsistency";
import type { CeilingDesignConfig } from "@/lib/ceilingDesignOptions";
import type { LightingDesignConfig } from "@/lib/lightingDesignOptions";
import type { MultimediaDesignConfig } from "@/lib/multimediaDesignOptions";
import NodeOutlineRef from "@/components/NodeOutlineRef";
import type { CurationData, CurationArea, CurationUnit, CurationSubPartition } from "@/lib/curationTypes";

// ─── Types ───────────────────────────────────────────────────────────────────

interface SpaceNodeOutput   { content: string }
interface SpaceUnitOutput   extends SpaceNodeOutput { subPartitions: Record<string, SpaceNodeOutput> }
interface SpaceAreaOutput   extends SpaceNodeOutput { units: Record<string, SpaceUnitOutput> }

interface DisciplineOverride {
  enabled: boolean;
  provider: string;
  modelName: string;
  apiKey: string;
  apiBase: string;
}

interface SpaceDesignPanelProps {
  projectId: string;
  curationData: CurationData | null;          // full CurationOutlineData
  spaceOut: Record<string, unknown> | null;   // { master_design: {area-1: {...}}, ... }
  defaultRunParams: RunModels | null;
  runningDiscipline: string | null;
  streamingText: string;
  exhibitItemConfig: ExhibitItemConfig | null;
  savingExhibitItemConfig: boolean;
  onExhibitItemChange: (config: ExhibitItemConfig) => void;
  onExhibitItemSave: (config: ExhibitItemConfig) => Promise<void>;
  onExhibitItemAutoMatch?: () => void | Promise<void>;
  onWallDesignAutoMatch?: () => void | Promise<void>;
  onGraphicDesignAutoMatch?: () => void | Promise<void>;
  onLightingDesignAutoMatch?: () => void | Promise<void>;
  onMultimediaDesignAutoMatch?: () => void | Promise<void>;
  matchingDiscipline?: string | null;
  wallDesignConfig: WallDesignConfig | null;
  savingWallDesignConfig: boolean;
  onWallDesignChange: (config: WallDesignConfig) => void;
  onWallDesignSave: (config: WallDesignConfig) => Promise<void>;
  graphicDesignConfig: GraphicDesignConfig | null;
  savingGraphicDesignConfig: boolean;
  onGraphicDesignChange: (config: GraphicDesignConfig) => void;
  onGraphicDesignSave: (config: GraphicDesignConfig) => Promise<void>;
  lightingDesignConfig: LightingDesignConfig | null;
  savingLightingDesignConfig: boolean;
  onLightingDesignChange: (config: LightingDesignConfig) => void;
  onLightingDesignSave: (config: LightingDesignConfig) => Promise<void>;
  multimediaDesignConfig: MultimediaDesignConfig | null;
  savingMultimediaDesignConfig: boolean;
  onMultimediaDesignChange: (config: MultimediaDesignConfig) => void;
  onMultimediaDesignSave: (config: MultimediaDesignConfig) => Promise<void>;
  archCondition?: { areas?: Record<string, { ceilingH?: number }> } | null;
  /** 03 展示风格，仅用于顶部造型的馆类型校验；未配则跳过该条。 */
  exhibitionStyle?: ExhibitionStyleConfig | null;
  ceilingDesignConfig: CeilingDesignConfig | null;
  savingCeilingDesignConfig: boolean;
  onCeilingDesignChange: (config: CeilingDesignConfig) => void;
  onCeilingDesignSave: (config: CeilingDesignConfig) => Promise<void>;
  onCeilingDesignAutoMatch?: () => void | Promise<void>;
  onRunDiscipline: (disciplineId: DisciplineId, override?: RunModels) => void;
  onRunAll: (override?: RunModels) => void;
}

const DISCIPLINE_COLORS: Record<string, string> = {
  blue:   "text-blue-400 bg-blue-500/10 border-blue-500/20",
  purple: "text-purple-400 bg-purple-500/10 border-purple-500/20",
  amber:  "text-amber-400 bg-amber-500/10 border-amber-500/20",
  pink:   "text-pink-400 bg-pink-500/10 border-pink-500/20",
  cyan:   "text-cyan-400 bg-cyan-500/10 border-cyan-500/20",
  yellow: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20",
};

const DISCIPLINE_RING: Record<string, string> = {
  blue:   "ring-blue-500/40",
  purple: "ring-purple-500/40",
  amber:  "ring-amber-500/40",
  pink:   "ring-pink-500/40",
  cyan:   "ring-cyan-500/40",
  yellow: "ring-yellow-500/40",
};

// ─── Sub-component: hierarchical output tree ─────────────────────────────────

function OutputTree({ areas, curationAreas }: { areas: Record<string, SpaceAreaOutput>; curationAreas: CurationArea[] }) {
  const [openAreas, setOpenAreas]  = useState<Record<string, boolean>>({});
  const [openUnits, setOpenUnits]  = useState<Record<string, boolean>>({});

  const toggleArea = (id: string) => setOpenAreas(p => ({ ...p, [id]: !p[id] }));
  const toggleUnit = (id: string) => setOpenUnits(p => ({ ...p, [id]: !p[id] }));

  return (
    <div className="flex flex-col gap-2">
      {curationAreas.map((area: CurationArea) => {
        const areaOut = areas[area.id];
        const areaOpen = !!openAreas[area.id];
        return (
          <div key={area.id} className="rounded-lg border border-white/8 overflow-hidden">
            {/* Area header */}
            <button
              type="button"
              onClick={() => toggleArea(area.id)}
              className="w-full flex items-center gap-2 px-3 py-2.5 bg-white/3 hover:bg-white/5 transition-all text-left"
            >
              {areaOpen
                ? <ChevronDown className="h-3.5 w-3.5 text-gray-400 flex-shrink-0" />
                : <ChevronRight className="h-3.5 w-3.5 text-gray-400 flex-shrink-0" />}
              <span className="text-sm font-semibold text-white flex-1 truncate">{area.title}</span>
              <span className="text-xs text-gray-400 flex-shrink-0">{area.style}</span>
              {areaOut ? <CheckCircle2 className="h-3 w-3 text-emerald-400 flex-shrink-0" /> : null}
            </button>

            {areaOpen && (
              <div className="px-3 pb-3 pt-2 flex flex-col gap-3">
                {/* 内容大纲 / 布展大纲 — 子 Agent 输入依据 */}
                <NodeOutlineRef contentOutline={area.contentOutline} content={area.content} />

                {/* Area content */}
                {areaOut?.content && (
                  <p className="text-[12px] text-gray-200 leading-relaxed bg-black/20 p-2.5 rounded border border-white/5">
                    {areaOut.content}
                  </p>
                )}

                {/* Units */}
                {(area.units ?? []).map((unit: CurationUnit) => {
                  const unitOut  = areaOut?.units?.[unit.id];
                  const unitOpen = !!openUnits[unit.id];
                  return (
                    <div key={unit.id} className="pl-3 border-l-2 border-white/8 flex flex-col gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleUnit(unit.id)}
                        className="flex items-center gap-1.5 text-left group"
                      >
                        {unitOpen
                          ? <ChevronDown className="h-3 w-3 text-gray-400 group-hover:text-gray-400" />
                          : <ChevronRight className="h-3 w-3 text-gray-400 group-hover:text-gray-400" />}
                        <span className="text-[12px] font-semibold text-gray-100 group-hover:text-white">{unit.title}</span>
                        {unitOut ? <CheckCircle2 className="h-2.5 w-2.5 text-emerald-400" /> : null}
                      </button>

                      {unitOpen && (
                        <div className="flex flex-col gap-2 pl-4">
                          {/* 内容大纲 / 布展大纲 — 子 Agent 输入依据 */}
                          <NodeOutlineRef contentOutline={unit.contentOutline} content={unit.content} />
                          {unitOut?.content && (
                            <p className="text-[13px] text-gray-400 leading-relaxed bg-black/15 p-2 rounded border border-white/5">
                              {unitOut.content}
                            </p>
                          )}
                          {/* Sub-partitions */}
                          {(unit.subPartitions ?? []).map((sp: CurationSubPartition) => {
                            const spOut = unitOut?.subPartitions?.[sp.id];
                            return (
                              <div key={sp.id} className="pl-3 border-l border-white/8 flex flex-col gap-1">
                                <p className="text-xs text-gray-400 font-semibold mb-0.5">{sp.title}</p>
                                {/* 内容大纲 / 布展大纲 — 子 Agent 输入依据 */}
                                <NodeOutlineRef contentOutline={sp.contentOutline} content={sp.content} />
                                {spOut?.content
                                  ? <p className="text-[13px] text-gray-400 leading-relaxed">{spOut.content}</p>
                                  : <p className="text-xs text-gray-400 italic">待生成</p>
                                }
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
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function SpaceDesignPanel({
  projectId,
  curationData,
  spaceOut,
  defaultRunParams,
  runningDiscipline,
  streamingText,
  exhibitItemConfig,
  savingExhibitItemConfig,
  onExhibitItemChange,
  onExhibitItemSave,
  onExhibitItemAutoMatch,
  onWallDesignAutoMatch,
  onGraphicDesignAutoMatch,
  onLightingDesignAutoMatch,
  onMultimediaDesignAutoMatch,
  matchingDiscipline,
  wallDesignConfig,
  savingWallDesignConfig,
  onWallDesignChange,
  onWallDesignSave,
  graphicDesignConfig,
  savingGraphicDesignConfig,
  onGraphicDesignChange,
  onGraphicDesignSave,
  lightingDesignConfig,
  savingLightingDesignConfig,
  onLightingDesignChange,
  onLightingDesignSave,
  multimediaDesignConfig,
  savingMultimediaDesignConfig,
  onMultimediaDesignChange,
  onMultimediaDesignSave,
  archCondition,
  exhibitionStyle,
  ceilingDesignConfig,
  savingCeilingDesignConfig,
  onCeilingDesignChange,
  onCeilingDesignSave,
  onCeilingDesignAutoMatch,
  onRunDiscipline,
  onRunAll,
}: SpaceDesignPanelProps) {
  const [activeDiscipline, setActiveDiscipline] = useState<DisciplineId>("exhibit_design");
  const [overrides, setOverrides]               = useState<Record<string, DisciplineOverride>>({});
  const [showOverride, setShowOverride]          = useState<Record<string, boolean>>({});

  const curationAreas: CurationArea[] = curationData?.areas ?? [];

  // 跨模块一致性：只提示不拦截，判断权留给设计师。
  const checks = useMemo(
    () => runDisplayConsistencyChecks({
      curationData, spaceOut: (spaceOut ?? {}) as never, archCondition, exhibitionStyle,
      ceilingConfig: ceilingDesignConfig,
      configs: {
        exhibitConfig: exhibitItemConfig, wallConfig: wallDesignConfig,
        graphicConfig: graphicDesignConfig, multimediaConfig: multimediaDesignConfig,
        lightingConfig: lightingDesignConfig,
      },
    }),
    [curationData, spaceOut, archCondition, exhibitionStyle, ceilingDesignConfig,
     exhibitItemConfig, wallDesignConfig, graphicDesignConfig, multimediaDesignConfig, lightingDesignConfig]
  );
  const discipline = DISPLAY_DISCIPLINES.find(d => d.id === activeDiscipline)!;
  const colorCls   = DISCIPLINE_COLORS[discipline.color];

  const getOverrideForDiscipline = (id: string): RunModels | undefined => {
    const ov = overrides[id];
    if (ov?.enabled && ov.modelName) {
      // A per-discipline override is a single model (provider+model); the API key
      // is sourced server-side per provider. Apply it to both 文字 and 视觉.
      const cfg: RunModelConfig = { provider: ov.provider, modelName: ov.modelName, apiKey: ov.apiKey, apiBase: ov.apiBase };
      return { text: cfg, visual: cfg };
    }
    return defaultRunParams ?? undefined;
  };

  const updateOverride = (id: string, field: keyof DisciplineOverride, value: string | boolean) => {
    setOverrides(prev => {
      const base: DisciplineOverride = prev[id] ?? { provider: "gemini", modelName: "gemini-2.0-flash", apiKey: "", apiBase: "", enabled: false };
      return { ...prev, [id]: { ...base, [field]: value } };
    });
  };

  const disciplineStatus = (id: string) => {
    if (runningDiscipline === id) return "running";
    if (spaceOut?.[id])           return "done";
    return "idle";
  };

  const allDone = DISPLAY_DISCIPLINES.every(d => !!spaceOut?.[d.id]);

  return (
    <div className="flex flex-col gap-4">
      {/* Header + run-all */}
      <div className="flex items-center justify-between border-b border-white/5 pb-3">
        <div>
          <h3 className="text-lg font-bold text-white">展示设计 — 5 子智能体规程</h3>
          <p className="text-sm text-gray-400 mt-0.5">配置展示设计的风格与专项参数，由 5 个子 Agent 为策展大纲三级结构生成专项设计方案</p>
        </div>
        <button
          onClick={() => onRunAll(defaultRunParams ?? undefined)}
          disabled={!!runningDiscipline || !curationData}
          className="px-4 py-2 text-sm font-semibold text-white bg-primary disabled:bg-primary/40 rounded-lg hover:bg-primary/95 flex items-center gap-1.5 shadow-md shadow-primary/10 transition-all"
        >
          {runningDiscipline ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {allDone ? "重新运行全部" : "运行全部 5 个"}
        </button>
      </div>

      {!curationData && (
        <div className="p-4 rounded-lg bg-red-500/10 text-red-400 border border-red-500/20 text-sm flex items-center gap-2">
          <AlertCircle className="h-4 w-4" />
          请先完成 Stage 01 [策展大纲] 后再运行展示设计 Agent。
        </div>
      )}

      {curationData && (
        <>
          {/* 跨模块一致性检查 —— 只提示不拦截 */}
          {checks.length > 0 && (
            <div className="rounded-xl border border-white/10 p-4 flex flex-col gap-1.5">
              <span className="text-sm font-bold text-white mb-1">跨模块一致性检查</span>
              {checks.map((c, i) => (
                <div key={i} className="flex items-start gap-2 text-[13px]">
                  {c.level === "ok"
                    ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 flex-shrink-0 mt-0.5" />
                    : <AlertCircle className={`h-3.5 w-3.5 flex-shrink-0 mt-0.5 ${
                        c.level === "bad" ? "text-rose-400" : "text-amber-400"}`} />}
                  <div className="flex flex-col">
                    <span className={
                      c.level === "ok" ? "text-gray-200"
                      : c.level === "bad" ? "text-rose-400" : "text-amber-400"}>{c.title}</span>
                    {c.detail && <span className="text-[12px] text-gray-400">{c.detail}</span>}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Exhibit items menu panel */}
          {exhibitItemConfig && (
            <ExhibitItemPanel
              projectId={projectId}
              curationData={curationData}
              config={exhibitItemConfig}
              onChange={onExhibitItemChange}
              onSave={onExhibitItemSave}
              saving={savingExhibitItemConfig}
              onAutoMatch={onExhibitItemAutoMatch}
              matching={matchingDiscipline === "exhibit_design"}
              canAutoMatch={runModelsConfigured(defaultRunParams)}
            />
          )}

          {/* Wall design menu panel */}
          {wallDesignConfig && (
            <WallDesignPanel
              projectId={projectId}
              curationData={curationData}
              config={wallDesignConfig}
              onChange={onWallDesignChange}
              onSave={onWallDesignSave}
              saving={savingWallDesignConfig}
              onAutoMatch={onWallDesignAutoMatch}
              matching={matchingDiscipline === "wall_design"}
              canAutoMatch={runModelsConfigured(defaultRunParams)}
            />
          )}

          {/* Graphic design menu panel */}
          {graphicDesignConfig && (
            <GraphicDesignPanel
              projectId={projectId}
              curationData={curationData}
              config={graphicDesignConfig}
              onChange={onGraphicDesignChange}
              onSave={onGraphicDesignSave}
              saving={savingGraphicDesignConfig}
              onAutoMatch={onGraphicDesignAutoMatch}
              matching={matchingDiscipline === "graphic_design"}
              canAutoMatch={runModelsConfigured(defaultRunParams)}
            />
          )}


          {/* Lighting design menu panel */}
          {lightingDesignConfig && (
            <LightingDesignPanel
              projectId={projectId}
              curationData={curationData}
              config={lightingDesignConfig}
              onChange={onLightingDesignChange}
              onSave={onLightingDesignSave}
              saving={savingLightingDesignConfig}
              onAutoMatch={onLightingDesignAutoMatch}
              matching={matchingDiscipline === "lighting_design"}
              canAutoMatch={runModelsConfigured(defaultRunParams)}
            />
          )}

          {/* Multimedia design menu panel */}
          {multimediaDesignConfig && (
            <MultimediaDesignPanel
              projectId={projectId}
              curationData={curationData}
              config={multimediaDesignConfig}
              onChange={onMultimediaDesignChange}
              onSave={onMultimediaDesignSave}
              saving={savingMultimediaDesignConfig}
              onAutoMatch={onMultimediaDesignAutoMatch}
              matching={matchingDiscipline === "digital_design"}
              canAutoMatch={runModelsConfigured(defaultRunParams)}
            />
          )}

          {/* Ceiling design menu panel */}
          {ceilingDesignConfig && (
            <CeilingDesignPanel
              projectId={projectId}
              curationData={curationData}
              config={ceilingDesignConfig}
              archCondition={archCondition}
              onChange={onCeilingDesignChange}
              onSave={onCeilingDesignSave}
              saving={savingCeilingDesignConfig}
              onAutoMatch={onCeilingDesignAutoMatch}
              matching={matchingDiscipline === "ceiling_design"}
              canAutoMatch={runModelsConfigured(defaultRunParams)}
            />
          )}

          {/* 5 discipline selector tabs */}
          <div className="grid grid-cols-3 gap-2">
            {DISPLAY_DISCIPLINES.map((d) => {
              const status = disciplineStatus(d.id);
              const isActive = activeDiscipline === d.id;
              const dc = DISCIPLINE_COLORS[d.color];
              return (
                <button
                  key={d.id}
                  onClick={() => setActiveDiscipline(d.id as DisciplineId)}
                  className={`relative flex flex-col items-start gap-1 px-3 py-2.5 rounded-lg border text-left transition-all ${
                    isActive
                      ? `${dc} ring-1 ${DISCIPLINE_RING[d.color]}`
                      : "border-white/8 bg-white/2 hover:bg-white/4 text-gray-400"
                  }`}
                >
                  <span className="text-[13px] font-bold">{d.label}</span>
                  <span className="text-xs opacity-70 truncate w-full">{d.role}</span>
                  {/* status indicator */}
                  <span className={`absolute top-2 right-2 h-1.5 w-1.5 rounded-full ${
                    status === "running" ? "bg-primary animate-pulse" :
                    status === "done"    ? "bg-emerald-400" :
                    "bg-gray-600"
                  }`} />
                </button>
              );
            })}
          </div>

          {/* Active discipline detail panel */}
          <div className={`rounded-xl border flex flex-col gap-4 p-4 ${colorCls}`}>
            {/* Discipline header */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="text-base font-bold">{discipline.label}</h4>
                <p className="text-[12px] opacity-80 mt-0.5">{discipline.role}</p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                {/* Per-discipline model override toggle */}
                <button
                  type="button"
                  onClick={() => setShowOverride(p => ({ ...p, [activeDiscipline]: !p[activeDiscipline] }))}
                  className="p-1.5 rounded hover:bg-white/10 transition-all"
                  title="配置该子Agent使用的模型"
                >
                  <Settings2 className="h-3.5 w-3.5 opacity-70" />
                </button>
                {/* Run this discipline */}
                <button
                  onClick={() => onRunDiscipline(activeDiscipline, getOverrideForDiscipline(activeDiscipline))}
                  disabled={!!runningDiscipline}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40 text-sm font-semibold transition-all"
                >
                  {runningDiscipline === activeDiscipline
                    ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    : spaceOut?.[activeDiscipline]
                      ? <RefreshCw className="h-3.5 w-3.5" />
                      : <Play className="h-3.5 w-3.5" />
                  }
                  {spaceOut?.[activeDiscipline] ? "重新生成" : "运行此项"}
                </button>
              </div>
            </div>

            {/* Per-discipline model override form */}
            {showOverride[activeDiscipline] && (
              <div className="rounded-lg bg-black/20 border border-white/10 p-3 flex flex-col gap-2">
                <p className="text-[13px] font-semibold opacity-80">该子Agent模型配置（选择供应商+模型后对本子Agent生效；密钥由系统统一管理）</p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs opacity-60 block mb-0.5">供应商</label>
                    <select
                      value={overrides[activeDiscipline]?.provider ?? "gemini"}
                      onChange={e => { updateOverride(activeDiscipline, "provider", e.target.value); updateOverride(activeDiscipline, "enabled", true); }}
                      className="w-full px-2 py-1 text-[13px] rounded bg-background border border-gray-700 text-white focus:outline-none focus:border-primary/50"
                    >
                      {["gemini","openai","deepseek","kimi","qwen"].map(p => <option key={p} value={p}>{p}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs opacity-60 block mb-0.5">模型名称</label>
                    <input
                      type="text"
                      value={overrides[activeDiscipline]?.modelName ?? ""}
                      onChange={e => { updateOverride(activeDiscipline, "modelName", e.target.value); updateOverride(activeDiscipline, "enabled", true); }}
                      placeholder="e.g. gemini-2.0-flash"
                      className="w-full px-2 py-1 text-[13px] rounded bg-background border border-gray-700 text-white focus:outline-none focus:border-primary/50 placeholder-gray-600"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Streaming output during run */}
            {runningDiscipline === activeDiscipline && streamingText && (
              <div className="rounded-lg bg-black/30 border border-white/10 p-3">
                <p className="text-xs font-semibold opacity-60 mb-1.5 flex items-center gap-1.5">
                  <Loader2 className="h-2.5 w-2.5 animate-spin" />
                  实时生成中 ({streamingText.length} 字)
                </p>
                <div className="max-h-32 overflow-y-auto font-mono text-xs text-emerald-300/70 leading-relaxed break-all whitespace-pre-wrap">
                  {streamingText}
                </div>
              </div>
            )}

            {/* Output area — read-only tree per discipline */}
            {spaceOut?.[activeDiscipline] ? (
              <OutputTree areas={spaceOut[activeDiscipline] as Record<string, SpaceAreaOutput>} curationAreas={curationAreas} />
            ) : runningDiscipline !== activeDiscipline ? (
              <div className="py-8 text-center text-[12px] opacity-50">
                该子Agent尚未运行，点击「运行此项」或「运行全部」开始生成。
              </div>
            ) : null}
          </div>

          {/* Discipline completion overview */}
          <div className="flex items-center gap-2 flex-wrap">
            {DISPLAY_DISCIPLINES.map(d => {
              const s = disciplineStatus(d.id);
              return (
                <span key={d.id} className={`text-xs px-2 py-0.5 rounded-full border font-semibold ${
                  s === "done"    ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" :
                  s === "running" ? "bg-primary/10 text-primary border-primary/20 animate-pulse" :
                  "bg-white/4 text-gray-400 border-white/10"
                }`}>
                  {d.label} {s === "done" ? "✓" : s === "running" ? "⟳" : "○"}
                </span>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

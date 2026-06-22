"use client";

import React, { useState } from "react";
import {
  AlertCircle, Loader2, Play, RefreshCw, Settings2, Eye, EyeOff,
} from "lucide-react";
import AreaSizeEditor from "@/components/AreaSizeEditor";
import ArchConditionPanel from "@/components/ArchConditionPanel";
import SpaceConditionPanel from "@/components/SpaceConditionPanel";
import ArchDrawingPanel from "@/components/ArchDrawingPanel";
import MasterDesignEditPanel from "@/components/MasterDesignEditPanel";
import type { UploadedFile } from "@/components/ProjectFilesPanel";
import { MASTER_DISCIPLINE, DisciplineId } from "@/lib/spaceDisciplines";
import { RunModels, RunModelConfig } from "@/components/RunParamsPanel";
import type { AreaSizeConfig } from "@/lib/areaSizeTypes";
import type { ArchConditionConfig } from "@/lib/archConditionOptions";
import type { SpaceConditionConfig } from "@/lib/spaceConditionOptions";
import type { CurationData, CurationArea } from "@/lib/curationTypes";

// Nested shape of a saved space-design discipline output (area → unit → sub-partition).
interface SpaceNodeOutput { content: string }
interface SpaceUnitOutput extends SpaceNodeOutput { subPartitions: Record<string, SpaceNodeOutput> }
interface SpaceAreaOutput extends SpaceNodeOutput { units: Record<string, SpaceUnitOutput> }

interface MasterOverride {
  enabled: boolean;
  provider: string;
  modelName: string;
  apiKey: string;
  apiBase: string;
}

interface SpaceEnvironmentPanelProps {
  curationData: CurationData | null;
  // 建筑图纸上传（原项目资料中心「建筑图纸」，迁为本版块首个模块）
  fileList: UploadedFile[];
  uploadingFiles: boolean;
  onArchUpload: (file: File, docTypeLabel: string) => Promise<void>;
  onArchDelete: (id: string) => Promise<void>;
  areaConfig: AreaSizeConfig | null;
  savingAreaConfig: boolean;
  onAreaConfigChange: (config: AreaSizeConfig) => void;
  onAreaConfigSave: (config: AreaSizeConfig) => Promise<void>;
  archCondition: ArchConditionConfig | null;
  savingArchCondition: boolean;
  onArchConditionChange: (config: ArchConditionConfig) => void;
  onArchConditionSave: (config: ArchConditionConfig) => Promise<void>;
  spaceCondition: SpaceConditionConfig | null;
  savingSpaceCondition: boolean;
  onSpaceConditionChange: (config: SpaceConditionConfig) => void;
  onSpaceConditionSave: (config: SpaceConditionConfig) => Promise<void>;
  // 空间总体设计 子 Agent（原「主案设计」，id 仍为 master_design）
  spaceOut: Record<string, unknown>;
  defaultRunParams: RunModels | null;
  runningDiscipline: string | null;
  streamingText: string;
  onRunDiscipline: (disciplineId: DisciplineId, override?: RunModels) => void;
  onSaveDisciplineOutput: (disciplineId: DisciplineId, areas: Record<string, SpaceAreaOutput>) => Promise<void>;
  savingDisciplineOutput?: boolean;
}

export default function SpaceEnvironmentPanel({
  curationData,
  fileList,
  uploadingFiles,
  onArchUpload,
  onArchDelete,
  areaConfig,
  savingAreaConfig,
  onAreaConfigChange,
  onAreaConfigSave,
  archCondition,
  savingArchCondition,
  onArchConditionChange,
  onArchConditionSave,
  spaceCondition,
  savingSpaceCondition,
  onSpaceConditionChange,
  onSpaceConditionSave,
  spaceOut,
  defaultRunParams,
  runningDiscipline,
  streamingText,
  onRunDiscipline,
  onSaveDisciplineOutput,
  savingDisciplineOutput = false,
}: SpaceEnvironmentPanelProps) {
  const masterId = MASTER_DISCIPLINE.id;
  const curationAreas: CurationArea[] = curationData?.areas ?? [];

  const [override, setOverride]       = useState<MasterOverride>({ enabled: false, provider: "gemini", modelName: "gemini-2.0-flash", apiKey: "", apiBase: "" });
  const [showOverride, setShowOverride] = useState(false);
  const [showKey, setShowKey]           = useState(false);

  const isRunning  = runningDiscipline === masterId;
  const hasOutput  = !!spaceOut[masterId];

  const updateOverride = (field: keyof MasterOverride, value: string | boolean) =>
    setOverride(prev => ({ ...prev, [field]: value }));

  const runOverride = (): RunModels | undefined => {
    if (override.enabled && override.apiKey) {
      // A per-sub-agent override is a single model; apply it to both 文字 and 视觉.
      const cfg: RunModelConfig = { provider: override.provider, modelName: override.modelName, apiKey: override.apiKey, apiBase: override.apiBase };
      return { text: cfg, visual: cfg };
    }
    return defaultRunParams ?? undefined;
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between border-b border-white/5 pb-3">
        <div>
          <h3 className="text-lg font-bold text-white">展示空间配置</h3>
          <p className="text-sm text-gray-500 mt-0.5">为每个展区设定面积分配、建筑条件与布展形态，并由「空间总体设计」子 Agent 生成总体空间方案</p>
        </div>
      </div>

      {/* 首个模块：建筑图纸上传（独立于策展大纲，可随时上传） */}
      <ArchDrawingPanel
        fileList={fileList}
        uploading={uploadingFiles}
        onUpload={onArchUpload}
        onDelete={onArchDelete}
      />

      {!curationData && (
        <div className="p-4 rounded-lg bg-red-500/10 text-red-400 border border-red-500/20 text-sm flex items-center gap-2">
          <AlertCircle className="h-4 w-4" />
          请先完成 Stage 01 [策展大纲] 后再配置空间环境。
        </div>
      )}

      {curationData && (
        <>
          {areaConfig && (
            <AreaSizeEditor
              curationData={curationData}
              config={areaConfig}
              onChange={onAreaConfigChange}
              onSave={onAreaConfigSave}
              saving={savingAreaConfig}
            />
          )}

          {archCondition && (
            <ArchConditionPanel
              curationData={curationData}
              config={archCondition}
              onChange={onArchConditionChange}
              onSave={onArchConditionSave}
              saving={savingArchCondition}
            />
          )}

          {spaceCondition && (
            <SpaceConditionPanel
              curationData={curationData}
              config={spaceCondition}
              onChange={onSpaceConditionChange}
              onSave={onSpaceConditionSave}
              saving={savingSpaceCondition}
            />
          )}

          {/* 空间总体设计 子 Agent — 基于以上配置生成总体空间方案 */}
          <div className="rounded-xl border flex flex-col gap-4 p-4 text-blue-400 bg-blue-500/10 border-blue-500/20">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="text-base font-bold">{MASTER_DISCIPLINE.label}</h4>
                <p className="text-[12px] opacity-80 mt-0.5">{MASTER_DISCIPLINE.role} — 综合面积、建筑条件与布展形态，输出总体空间布局与流线方案</p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setShowOverride(v => !v)}
                  className="p-1.5 rounded hover:bg-white/10 transition-all"
                  title="配置该子Agent使用的模型"
                >
                  <Settings2 className="h-3.5 w-3.5 opacity-70" />
                </button>
                <button
                  onClick={() => onRunDiscipline(masterId, runOverride())}
                  disabled={!!runningDiscipline}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40 text-sm font-semibold transition-all"
                >
                  {isRunning
                    ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    : hasOutput
                      ? <RefreshCw className="h-3.5 w-3.5" />
                      : <Play className="h-3.5 w-3.5" />
                  }
                  {hasOutput ? "重新生成" : "运行此项"}
                </button>
              </div>
            </div>

            {/* Per-sub-agent model override form */}
            {showOverride && (
              <div className="rounded-lg bg-black/20 border border-white/10 p-3 flex flex-col gap-2">
                <p className="text-[11px] font-semibold opacity-80">该子Agent模型配置（留空则继承全局设置）</p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] opacity-60 block mb-0.5">供应商</label>
                    <select
                      value={override.provider}
                      onChange={e => updateOverride("provider", e.target.value)}
                      className="w-full px-2 py-1 text-[11px] rounded bg-background border border-gray-700 text-white focus:outline-none focus:border-primary/50"
                    >
                      {["gemini","openai","deepseek","kimi","qwen"].map(p => <option key={p} value={p}>{p}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] opacity-60 block mb-0.5">模型名称</label>
                    <input
                      type="text"
                      value={override.modelName}
                      onChange={e => updateOverride("modelName", e.target.value)}
                      placeholder="e.g. gemini-2.0-flash"
                      className="w-full px-2 py-1 text-[11px] rounded bg-background border border-gray-700 text-white focus:outline-none focus:border-primary/50 placeholder-gray-600"
                    />
                  </div>
                </div>
                <div className="relative">
                  <label className="text-[10px] opacity-60 block mb-0.5">API Key</label>
                  <input
                    type={showKey ? "text" : "password"}
                    value={override.apiKey}
                    onChange={e => { updateOverride("apiKey", e.target.value); updateOverride("enabled", true); }}
                    placeholder="sk-..."
                    className="w-full px-2 py-1 pr-8 text-[11px] rounded bg-background border border-gray-700 text-white focus:outline-none focus:border-primary/50 placeholder-gray-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey(v => !v)}
                    className="absolute right-2 bottom-1.5 text-gray-500 hover:text-gray-300"
                  >
                    {showKey ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                  </button>
                </div>
                <div>
                  <label className="text-[10px] opacity-60 block mb-0.5">API Base（可选）</label>
                  <input
                    type="text"
                    value={override.apiBase}
                    onChange={e => updateOverride("apiBase", e.target.value)}
                    placeholder="默认官方接口"
                    className="w-full px-2 py-1 text-[11px] rounded bg-background border border-gray-700 text-white focus:outline-none focus:border-primary/50 placeholder-gray-600"
                  />
                </div>
              </div>
            )}

            {/* Streaming output during run */}
            {isRunning && streamingText && (
              <div className="rounded-lg bg-black/30 border border-white/10 p-3">
                <p className="text-[10px] font-semibold opacity-60 mb-1.5 flex items-center gap-1.5">
                  <Loader2 className="h-2.5 w-2.5 animate-spin" />
                  实时生成中 ({streamingText.length} 字)
                </p>
                <div className="max-h-32 overflow-y-auto font-mono text-[10px] text-emerald-300/70 leading-relaxed break-all whitespace-pre-wrap">
                  {streamingText}
                </div>
              </div>
            )}

            {/* Editable master output */}
            <MasterDesignEditPanel
              curationAreas={curationAreas}
              areas={(spaceOut[masterId] as Record<string, SpaceAreaOutput> | undefined) ?? null}
              onSave={areas => onSaveDisciplineOutput(masterId, areas)}
              saving={savingDisciplineOutput}
            />
          </div>
        </>
      )}
    </div>
  );
}

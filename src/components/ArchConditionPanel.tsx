"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronRight, Save, Layers } from "lucide-react";
import {
  ARCH_DIMENSIONS,
  ArchConditionOption,
  ArchDimKey,
  ArchDims,
  AreaArchConditionState,
  ArchConditionConfig,
  normalizeAreaArchCondition,
  countAreaArchCondition,
  ceilingHToMeterLabel,
  CEILING_H_STEP,
  CEILING_H_MIN,
  CEILING_H_MAX,
  DEFAULT_SCREEN_W,
  DEFAULT_SCREEN_D,
  SCREEN_DIM_STEP,
  SCREEN_DIM_MIN,
  SCREEN_DIM_MAX,
} from "@/lib/archConditionOptions";
import { getAreaLabel } from "@/lib/curationLabels";
import type { CurationData, CurationArea } from "@/lib/curationTypes";

interface ArchConditionPanelProps {
  curationData: CurationData | null;
  config: ArchConditionConfig;
  onChange: (config: ArchConditionConfig) => void;
  onSave: (config: ArchConditionConfig) => Promise<void>;
  saving?: boolean;
}

// ─── Option chip ─────────────────────────────────────────────────────────────

function OptionChip({
  option,
  selected,
  disabled,
  onToggle,
}: {
  option: ArchConditionOption;
  selected: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled && !selected}
      title={option.zh}
      className={`flex flex-col items-start px-2.5 py-1.5 rounded-lg border text-left transition-all text-[11px] ${
        selected
          ? "bg-primary/20 border-primary/50 text-primary"
          : disabled
          ? "bg-white/1 border-white/5 text-gray-600 cursor-not-allowed"
          : "bg-white/3 border-white/8 text-gray-400 hover:bg-white/6 hover:text-white"
      }`}
    >
      <span className="font-bold leading-tight">{option.id}</span>
      <span className="leading-tight mt-0.5">{option.label}</span>
    </button>
  );
}

// ─── Group selector ───────────────────────────────────────────────────────────

function ConditionGroup({
  title,
  hint,
  maxSelect,
  options,
  selected,
  onChange,
}: {
  title: string;
  hint: string;
  maxSelect: number;
  options: ArchConditionOption[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const toggle = (id: string) => {
    if (selected.includes(id)) {
      onChange(selected.filter((s) => s !== id));
    } else if (maxSelect === 1) {
      onChange([id]); // 单选：直接替换
    } else if (selected.length < maxSelect) {
      onChange([...selected, id]);
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-gray-400">{title}</span>
        <span className="text-[10px] text-gray-600">{hint} · 已选 {selected.length}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => (
          <OptionChip
            key={opt.id}
            option={opt}
            selected={selected.includes(opt.id)}
            disabled={selected.length >= maxSelect}
            onToggle={() => toggle(opt.id)}
          />
        ))}
      </div>
      {selected.length > 0 && (
        <p className="text-[10px] text-primary/70 leading-snug mt-0.5">
          {selected
            .map((id) => options.find((o) => o.id === id)?.zh ?? id)
            .join(" · ")}
        </p>
      )}
    </div>
  );
}

// ─── 平面尺寸（数值参数，宽 × 进深，步长 0.5m） ─────────────────────────────────

function DimsInput({
  dims,
  onChange,
}: {
  dims: ArchDims | undefined;
  onChange: (dims: ArchDims) => void;
}) {
  const w = dims?.w ?? DEFAULT_SCREEN_W;
  const d = dims?.d ?? DEFAULT_SCREEN_D;
  const clamp = (v: number) =>
    Math.min(SCREEN_DIM_MAX, Math.max(SCREEN_DIM_MIN, Math.round(v / SCREEN_DIM_STEP) * SCREEN_DIM_STEP));
  const setW = (v: number) => onChange({ w: clamp(v), d });
  const setD = (v: number) => onChange({ w, d: clamp(v) });

  const btn =
    "h-6 w-6 flex items-center justify-center rounded border border-white/12 bg-white/4 text-gray-300 hover:bg-white/8 hover:text-white text-sm leading-none";
  const inputCls =
    "w-12 bg-transparent border-b border-white/15 focus:border-primary/60 outline-none text-[12px] text-white text-right font-mono px-1";

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[11px] font-semibold text-gray-400">平面尺寸（步长 {SCREEN_DIM_STEP}m）</span>
      <div className="flex items-center gap-2 text-[11px] text-gray-500 flex-wrap">
        <span>宽</span>
        <button type="button" className={btn} onClick={() => setW(w - SCREEN_DIM_STEP)}>−</button>
        <input type="number" step={SCREEN_DIM_STEP} min={SCREEN_DIM_MIN} max={SCREEN_DIM_MAX}
          value={w} onChange={(e) => setW(Number(e.target.value))} className={inputCls} />
        <button type="button" className={btn} onClick={() => setW(w + SCREEN_DIM_STEP)}>+</button>
        <span>m × 进深</span>
        <button type="button" className={btn} onClick={() => setD(d - SCREEN_DIM_STEP)}>−</button>
        <input type="number" step={SCREEN_DIM_STEP} min={SCREEN_DIM_MIN} max={SCREEN_DIM_MAX}
          value={d} onChange={(e) => setD(Number(e.target.value))} className={inputCls} />
        <button type="button" className={btn} onClick={() => setD(d + SCREEN_DIM_STEP)}>+</button>
        <span>m</span>
      </div>
    </div>
  );
}

// ─── 净空层高（数值参数，步长 10cm，默认 400cm） ───────────────────────────────

function CeilingInput({
  value,
  onChange,
}: {
  value: number;
  onChange: (v: number) => void;
}) {
  const clamp = (v: number) =>
    Math.min(CEILING_H_MAX, Math.max(CEILING_H_MIN, Math.round(v / CEILING_H_STEP) * CEILING_H_STEP));
  const btn =
    "h-6 w-6 flex items-center justify-center rounded border border-white/12 bg-white/4 text-gray-300 hover:bg-white/8 hover:text-white text-sm leading-none";

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[11px] font-semibold text-gray-400">净空层高（步长 {CEILING_H_STEP}cm）</span>
      <div className="flex items-center gap-2 text-[11px] text-gray-500">
        <button type="button" className={btn} onClick={() => onChange(clamp(value - CEILING_H_STEP))}>−</button>
        <input
          type="number"
          step={CEILING_H_STEP}
          min={CEILING_H_MIN}
          max={CEILING_H_MAX}
          value={value}
          onChange={(e) => onChange(clamp(Number(e.target.value)))}
          className="w-20 bg-transparent border-b border-white/15 focus:border-primary/60 outline-none text-[12px] text-white text-right font-mono px-1"
        />
        <span>cm</span>
        <button type="button" className={btn} onClick={() => onChange(clamp(value + CEILING_H_STEP))}>+</button>
        <span className="text-primary/70 font-semibold">= {ceilingHToMeterLabel(value)}</span>
      </div>
    </div>
  );
}

// ─── Main panel ───────────────────────────────────────────────────────────────

export default function ArchConditionPanel({
  curationData,
  config,
  onChange,
  onSave,
  saving = false,
}: ArchConditionPanelProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [openAreas, setOpenAreas] = useState<Record<string, boolean>>({});

  const areas: CurationArea[] = curationData?.areas ?? [];

  const condOf = (areaId: string): AreaArchConditionState =>
    normalizeAreaArchCondition(config.areas[areaId]);

  const updateArea = (areaId: string, next: AreaArchConditionState) => {
    onChange({
      ...config,
      areas: { ...config.areas, [areaId]: next },
    });
  };

  const updateDimension = (areaId: string, key: ArchDimKey, ids: string[]) => {
    updateArea(areaId, { ...condOf(areaId), [key]: ids });
  };

  const updateDims = (areaId: string, dims: ArchDims) => {
    updateArea(areaId, { ...condOf(areaId), dims });
  };

  const updateCeiling = (areaId: string, ceilingH: number) => {
    updateArea(areaId, { ...condOf(areaId), ceilingH });
  };

  const totalSelected = areas.reduce(
    (sum, area) => sum + countAreaArchCondition(condOf(area.id)),
    0,
  );

  return (
    <div className="rounded-xl border border-white/8 overflow-hidden">
      {/* Header */}
      <button
        type="button"
        onClick={() => setCollapsed((p) => !p)}
        className="w-full flex items-center gap-2 px-4 py-3 bg-white/3 hover:bg-white/5 transition-all text-left"
      >
        {collapsed ? <ChevronRight className="h-4 w-4 text-gray-500" /> : <ChevronDown className="h-4 w-4 text-gray-500" />}
        <span className="text-sm font-bold text-white flex-1">各展区建筑条件</span>
        <span className="text-[11px] text-gray-500 mr-2">
          {totalSelected > 0 ? `已设定 ${totalSelected} 项条件` : "为每个展区设定建筑空间条件"}
        </span>
      </button>

      {!collapsed && (
        <div className="px-4 pb-4 pt-2 flex flex-col gap-3">
          <p className="text-[11px] text-gray-500">
            参考空间结构提示词菜单，为每个展区设定净空层高与垂直·窗·顶·地 4 类空间维度，参数将自动注入 AI 设计提示词。（平面形态已并入「展区布展形态」）
          </p>
          <div className="flex items-start gap-1.5 text-[11px] text-sky-400/80 bg-sky-400/5 border border-sky-400/15 rounded-lg px-2.5 py-1.5">
            <Layers className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" />
            <span>建筑条件只设定到展区层级；展区下的各单元、子分区将自动延续所属展区的建筑条件参数。</span>
          </div>

          <div className="flex flex-col gap-2">
            {areas.map((area: CurationArea, aIdx: number) => {
              const cond = condOf(area.id);
              const areaSelected = countAreaArchCondition(cond);
              const isOpen = !!openAreas[area.id];
              const selectedIds = ARCH_DIMENSIONS.flatMap((dim) => cond[dim.key]);

              return (
                <div key={area.id} className="rounded-lg border border-white/8 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenAreas((p) => ({ ...p, [area.id]: !p[area.id] }))}
                    className="w-full flex items-center gap-2 px-3 py-2.5 bg-white/2 hover:bg-white/4 transition-all text-left"
                  >
                    {isOpen ? (
                      <ChevronDown className="h-3.5 w-3.5 text-gray-500 flex-shrink-0" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 text-gray-500 flex-shrink-0" />
                    )}
                    <span className="text-[12px] font-semibold text-white flex-1 truncate">
                      <span className="text-primary">{getAreaLabel(aIdx, areas.length)}</span>
                      <span className="text-gray-600"> · </span>
                      {area.title}
                    </span>
                    {areaSelected > 0 ? (
                      <div className="flex flex-wrap gap-1 mr-1 justify-end max-w-[55%]">
                        {selectedIds.map((id) => (
                          <span
                            key={id}
                            className="text-[9px] px-1.5 py-0.5 rounded bg-primary/15 text-primary border border-primary/25 font-semibold"
                          >
                            {id}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[10px] text-gray-600 mr-1">未设定</span>
                    )}
                  </button>

                  {isOpen && (
                    <div className="px-4 pb-4 pt-3 flex flex-col gap-4 border-t border-white/5">
                      <div className="flex flex-wrap items-start gap-x-8 gap-y-4">
                        <CeilingInput value={cond.ceilingH} onChange={(v) => updateCeiling(area.id, v)} />
                        <DimsInput dims={cond.dims} onChange={(dims) => updateDims(area.id, dims)} />
                      </div>
                      {ARCH_DIMENSIONS.map((dim) => (
                        <ConditionGroup
                          key={dim.key}
                          title={dim.title}
                          hint={dim.hint}
                          maxSelect={dim.maxSelect}
                          options={dim.options}
                          selected={cond[dim.key]}
                          onChange={(ids) => updateDimension(area.id, dim.key, ids)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onSave(config)}
            disabled={saving}
            className="self-start flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-white bg-primary disabled:bg-primary/40 rounded-lg hover:bg-primary/90 transition-all"
          >
            <Save className="h-3 w-3" />
            {saving ? "保存中..." : "保存建筑条件配置"}
          </button>
        </div>
      )}
    </div>
  );
}

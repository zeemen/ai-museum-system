"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronRight, Save } from "lucide-react";
import {
  C1_OPTIONS, C2_OPTIONS,
  AreaConditionState, SpaceConditionConfig,
  emptyAreaCondition,
} from "@/lib/spaceConditionOptions";
import { getAreaLabel } from "@/lib/curationLabels";
import type { CurationData, CurationArea } from "@/lib/curationTypes";

interface SpaceConditionPanelProps {
  curationData: CurationData | null;
  config: SpaceConditionConfig;
  onChange: (config: SpaceConditionConfig) => void;
  onSave: (config: SpaceConditionConfig) => Promise<void>;
  saving?: boolean;
}

// ─── Option chip (single toggle within a group) ───────────────────────────────

function OptionChip({
  option,
  selected,
  disabled,
  onToggle,
}: {
  option: { id: string; label: string; desc: string };
  selected: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled && !selected}
      title={option.desc}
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

// ─── Group selector (C1 / C2 / C3) ───────────────────────────────────────────

function ConditionGroup({
  title,
  maxSelect,
  options,
  selected,
  onChange,
}: {
  title: string;
  maxSelect: number;
  options: typeof C1_OPTIONS;
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const toggle = (id: string) => {
    if (selected.includes(id)) {
      onChange(selected.filter(s => s !== id));
    } else if (selected.length < maxSelect) {
      onChange([...selected, id]);
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-gray-400">{title}</span>
        <span className="text-[10px] text-gray-600">选 1-{maxSelect} 项 · 已选 {selected.length}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {options.map(opt => (
          <React.Fragment key={opt.id}>
            {opt.divider && (
              <div className="w-full flex items-center gap-2 mt-1 first:mt-0">
                <span className="text-[10px] font-semibold text-gray-500 whitespace-nowrap">— {opt.divider} —</span>
                <div className="flex-1 h-px bg-white/8" />
              </div>
            )}
            <OptionChip
              option={opt}
              selected={selected.includes(opt.id)}
              disabled={selected.length >= maxSelect}
              onToggle={() => toggle(opt.id)}
            />
          </React.Fragment>
        ))}
      </div>
      {selected.length > 0 && (
        <p className="text-[10px] text-primary/70 leading-snug mt-0.5">
          {selected.map(id => {
            const o = options.find(x => x.id === id);
            return o ? `${o.zh}` : id;
          }).join(" · ")}
        </p>
      )}
    </div>
  );
}

// ─── Main panel ───────────────────────────────────────────────────────────────

export default function SpaceConditionPanel({
  curationData,
  config,
  onChange,
  onSave,
  saving = false,
}: SpaceConditionPanelProps) {
  const [collapsed, setCollapsed]   = useState(false);
  const [openAreas, setOpenAreas]   = useState<Record<string, boolean>>({});

  const areas: CurationArea[] = curationData?.areas ?? [];

  const updateCondition = (areaId: string, field: keyof AreaConditionState, ids: string[]) => {
    const prev = config.areas[areaId] ?? emptyAreaCondition();
    onChange({
      ...config,
      areas: {
        ...config.areas,
        [areaId]: { ...prev, [field]: ids },
      },
    });
  };

  const totalSelected = areas.reduce((sum, area) => {
    const cond = config.areas[area.id] ?? emptyAreaCondition();
    return sum + cond.c1.length + (cond.c2?.length ?? 0);
  }, 0);

  return (
    <div className="rounded-xl border border-white/8 overflow-hidden">
      {/* Header */}
      <button
        type="button"
        onClick={() => setCollapsed(p => !p)}
        className="w-full flex items-center gap-2 px-4 py-3 bg-white/3 hover:bg-white/5 transition-all text-left"
      >
        {collapsed ? <ChevronRight className="h-4 w-4 text-gray-500" /> : <ChevronDown className="h-4 w-4 text-gray-500" />}
        <span className="text-sm font-bold text-white flex-1">各部分布展形态与观众动线</span>
        <span className="text-[11px] text-gray-500 mr-2">
          {totalSelected > 0 ? `已设定 ${totalSelected} 项条件` : "为每个部分设定布局形态与动线"}
        </span>
      </button>

      {!collapsed && (
        <div className="px-4 pb-4 pt-2 flex flex-col gap-3">
          <p className="text-[11px] text-gray-500">
            为每个部分设定布展形态（布局类型）与观众动线（流线组织），选项将自动注入 AI 设计提示词。
          </p>

          {/* Area list */}
          <div className="flex flex-col gap-2">
            {areas.map((area: CurationArea, aIdx: number) => {
              const cond = config.areas[area.id] ?? emptyAreaCondition();
              const areaSelected = cond.c1.length + (cond.c2?.length ?? 0);
              const isOpen = !!openAreas[area.id];

              return (
                <div key={area.id} className="rounded-lg border border-white/8 overflow-hidden">
                  {/* Area header */}
                  <button
                    type="button"
                    onClick={() => setOpenAreas(p => ({ ...p, [area.id]: !p[area.id] }))}
                    className="w-full flex items-center gap-2 px-3 py-2.5 bg-white/2 hover:bg-white/4 transition-all text-left"
                  >
                    {isOpen
                      ? <ChevronDown className="h-3.5 w-3.5 text-gray-500 flex-shrink-0" />
                      : <ChevronRight className="h-3.5 w-3.5 text-gray-500 flex-shrink-0" />
                    }
                    <span className="text-[12px] font-semibold text-white flex-1 truncate">
                      <span className="text-primary">{getAreaLabel(aIdx, areas.length)}</span>
                      <span className="text-gray-600"> · </span>
                      {area.title}
                    </span>
                    {areaSelected > 0 ? (
                      <div className="flex flex-wrap gap-1 mr-1">
                        {[...cond.c1, ...(cond.c2 ?? [])].map(id => (
                          <span key={id} className="text-[9px] px-1.5 py-0.5 rounded bg-primary/15 text-primary border border-primary/25 font-semibold">
                            {id}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[10px] text-gray-600 mr-1">未设定</span>
                    )}
                  </button>

                  {/* Area condition groups */}
                  {isOpen && (
                    <div className="px-4 pb-4 pt-3 flex flex-col gap-4 border-t border-white/5">
                      <ConditionGroup
                        title="C1 部分布展形态（布局类型 · 含平面形态）"
                        maxSelect={3}
                        options={C1_OPTIONS}
                        selected={cond.c1}
                        onChange={ids => updateCondition(area.id, "c1", ids)}
                      />
                      <ConditionGroup
                        title="C2 观众动线（流线组织）"
                        maxSelect={2}
                        options={C2_OPTIONS}
                        selected={cond.c2 ?? []}
                        onChange={ids => updateCondition(area.id, "c2", ids)}
                      />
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
            {saving ? "保存中..." : "保存条件配置"}
          </button>
        </div>
      )}
    </div>
  );
}

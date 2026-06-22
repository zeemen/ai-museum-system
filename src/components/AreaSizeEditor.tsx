"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronRight, Save, Shuffle, AlertCircle } from "lucide-react";
import type { AreaSizeConfig } from "@/lib/areaSizeTypes";
import { getAreaLabel, getUnitLabel, getSpLabel } from "@/lib/curationLabels";
import type { CurationArea, CurationData, CurationSubPartition, CurationUnit } from "@/lib/curationTypes";

interface AreaSizeEditorProps {
  curationData: CurationData | null;
  config: AreaSizeConfig;
  onChange: (config: AreaSizeConfig) => void;
  onSave: (config: AreaSizeConfig) => Promise<void>;
  saving?: boolean;
}

const STEP = 10;

// ─── Budget bar ───────────────────────────────────────────────────────────────

function BudgetBar({ used, total }: { used: number; total: number }) {
  if (total <= 0) return null;
  const pct = Math.min(100, Math.round((used / total) * 100));
  const over = used > total;
  return (
    <div className="flex items-center gap-2 text-[10px]">
      <div className="flex-1 h-1 rounded-full bg-white/10 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${over ? "bg-red-500" : "bg-emerald-500"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className={over ? "text-red-400" : "text-gray-400"}>
        {used}/{total} m²
        {over && <span className="ml-1 text-red-400 font-semibold">超出 {used - total} m²</span>}
      </span>
    </div>
  );
}

// ─── Area slider（步长 10）+ 精确数值 ───────────────────────────────────────────

function AreaSlider({
  value,
  max,
  onChange,
}: {
  value: number;
  max: number;
  onChange: (v: number) => void;
}) {
  const safeMax = Math.max(100, Math.ceil(max / STEP) * STEP, value);
  const set = (raw: string) => onChange(Math.max(0, parseInt(raw) || 0));
  return (
    <div className="flex items-center gap-2 w-full">
      <input
        type="range"
        min={0}
        max={safeMax}
        step={STEP}
        value={value}
        onChange={e => set(e.target.value)}
        className="flex-1 h-1.5 accent-primary cursor-pointer"
      />
      <input
        type="number"
        min={0}
        step={STEP}
        value={value || ""}
        onChange={e => set(e.target.value)}
        placeholder="0"
        className="w-14 px-1.5 py-0.5 text-xs text-right rounded bg-background border border-gray-700 text-white focus:outline-none focus:border-primary/50 placeholder-gray-600 flex-shrink-0"
      />
      <span className="text-[10px] text-gray-400 flex-shrink-0">m²</span>
    </div>
  );
}

// ─── Main editor ──────────────────────────────────────────────────────────────

export default function AreaSizeEditor({
  curationData,
  config,
  onChange,
  onSave,
  saving = false,
}: AreaSizeEditorProps) {
  const [openAreas, setOpenAreas] = useState<Record<string, boolean>>({});
  const [openUnits, setOpenUnits] = useState<Record<string, boolean>>({});
  const [collapsed, setCollapsed] = useState(false);

  const areas: CurationArea[] = curationData?.areas ?? [];

  // ── Immutable update helpers ──────────────────────────────────────────────

  const setTotalArea = (v: number) => onChange({ ...config, totalExhibitionArea: v });

  const setAreaValue = (areaId: string, v: number) =>
    onChange({
      ...config,
      areas: {
        ...config.areas,
        [areaId]: { ...(config.areas[areaId] ?? { area: 0, units: {} }), area: v },
      },
    });

  const setUnitValue = (areaId: string, unitId: string, v: number) => {
    const prev = config.areas[areaId] ?? { area: 0, units: {} };
    onChange({
      ...config,
      areas: {
        ...config.areas,
        [areaId]: {
          ...prev,
          units: {
            ...prev.units,
            [unitId]: { ...(prev.units[unitId] ?? { area: 0, subPartitions: {} }), area: v },
          },
        },
      },
    });
  };

  const setSpValue = (areaId: string, unitId: string, spId: string, v: number) => {
    const prevArea = config.areas[areaId] ?? { area: 0, units: {} };
    const prevUnit = prevArea.units[unitId] ?? { area: 0, subPartitions: {} };
    onChange({
      ...config,
      areas: {
        ...config.areas,
        [areaId]: {
          ...prevArea,
          units: {
            ...prevArea.units,
            [unitId]: {
              ...prevUnit,
              subPartitions: { ...prevUnit.subPartitions, [spId]: { area: v } },
            },
          },
        },
      },
    });
  };

  // ── Even-distribute helpers ───────────────────────────────────────────────

  const distributeToAreas = () => {
    const n = areas.length;
    if (n === 0) return;
    const each = Math.floor(config.totalExhibitionArea / n);
    const newAreas = { ...config.areas };
    for (const area of areas) {
      newAreas[area.id] = { ...(newAreas[area.id] ?? { area: 0, units: {} }), area: each };
    }
    onChange({ ...config, areas: newAreas });
  };

  const distributeToUnits = (areaId: string, units: CurationUnit[]) => {
    const n = units.length;
    if (n === 0) return;
    const total = config.areas[areaId]?.area ?? 0;
    const each = Math.floor(total / n);
    const prevArea = config.areas[areaId] ?? { area: 0, units: {} };
    const newUnits = { ...prevArea.units };
    for (const unit of units) {
      newUnits[unit.id] = { ...(newUnits[unit.id] ?? { area: 0, subPartitions: {} }), area: each };
    }
    onChange({ ...config, areas: { ...config.areas, [areaId]: { ...prevArea, units: newUnits } } });
  };

  const distributeToSps = (areaId: string, unitId: string, sps: CurationSubPartition[]) => {
    const n = sps.length;
    if (n === 0) return;
    const total = config.areas[areaId]?.units[unitId]?.area ?? 0;
    const each = Math.floor(total / n);
    const prevArea = config.areas[areaId] ?? { area: 0, units: {} };
    const prevUnit = prevArea.units[unitId] ?? { area: 0, subPartitions: {} };
    const newSps = { ...prevUnit.subPartitions };
    for (const sp of sps) {
      newSps[sp.id] = { area: each };
    }
    onChange({
      ...config,
      areas: {
        ...config.areas,
        [areaId]: { ...prevArea, units: { ...prevArea.units, [unitId]: { ...prevUnit, subPartitions: newSps } } },
      },
    });
  };

  // ── Computed totals ───────────────────────────────────────────────────────

  const totalUsed = areas.reduce((s, a) => s + (config.areas[a.id]?.area ?? 0), 0);
  const totalOver = totalUsed > config.totalExhibitionArea;

  const hasAnyOverrun = (() => {
    for (const area of areas) {
      const areaSize = config.areas[area.id]?.area ?? 0;
      const units: CurationUnit[] = area.units ?? [];
      const unitSum = units.reduce((s, u) => s + (config.areas[area.id]?.units[u.id]?.area ?? 0), 0);
      if (unitSum > areaSize) return true;
      for (const unit of units) {
        const unitSize = config.areas[area.id]?.units[unit.id]?.area ?? 0;
        const sps: CurationSubPartition[] = unit.subPartitions ?? [];
        const spSum = sps.reduce((s, sp) => s + (config.areas[area.id]?.units[unit.id]?.subPartitions[sp.id]?.area ?? 0), 0);
        if (spSum > unitSize) return true;
      }
    }
    return false;
  })();

  return (
    <div className="rounded-xl border border-white/8 overflow-hidden">
      {/* Header */}
      <button
        type="button"
        onClick={() => setCollapsed(p => !p)}
        className="w-full flex items-center gap-2 px-4 py-3 bg-white/3 hover:bg-white/5 transition-all text-left"
      >
        {collapsed ? <ChevronRight className="h-4 w-4 text-gray-400" /> : <ChevronDown className="h-4 w-4 text-gray-400" />}
        <span className="text-sm font-bold text-white flex-1">面积分配规划</span>
        {(totalOver || hasAnyOverrun) && (
          <span className="flex items-center gap-1 text-[11px] text-red-400">
            <AlertCircle className="h-3 w-3" />
            面积超出预算
          </span>
        )}
        {!collapsed && (
          <span className="text-[11px] text-gray-400 mr-2">
            已分配 {totalUsed} / {config.totalExhibitionArea} m²
          </span>
        )}
      </button>

      {!collapsed && (
        <div className="px-4 pb-4 pt-2 flex flex-col gap-3">
          {/* Total exhibition area */}
          <div className="flex items-center gap-3 p-3 rounded-lg bg-black/20 border border-white/8">
            <span className="text-xs font-semibold text-gray-200 flex-1">总布展面积</span>
            <button
              type="button"
              onClick={distributeToAreas}
              title="将总面积均匀分配给各展区"
              className="flex items-center gap-1 text-[10px] text-primary hover:text-white bg-primary/10 hover:bg-primary/25 px-2 py-0.5 rounded transition-all"
            >
              <Shuffle className="h-2.5 w-2.5" />
              均匀分配
            </button>
            <input
              type="number"
              min={0}
              step={STEP}
              value={config.totalExhibitionArea || ""}
              onChange={e => setTotalArea(Math.max(0, parseInt(e.target.value) || 0))}
              placeholder="0"
              className="w-24 px-2 py-0.5 text-xs text-right rounded bg-background border border-gray-700 text-white focus:outline-none focus:border-primary/50 placeholder-gray-600"
            />
            <span className="text-[10px] text-gray-400">m²</span>
          </div>

          {/* Total budget bar */}
          <BudgetBar used={totalUsed} total={config.totalExhibitionArea} />

          {/* Area grid — 每行并列 3 个展区 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2 items-start">
            {areas.map((area, aIdx: number) => {
              const areaSize = config.areas[area.id]?.area ?? 0;
              const units: CurationUnit[] = area.units ?? [];
              const unitSum = units.reduce((s, u) => s + (config.areas[area.id]?.units[u.id]?.area ?? 0), 0);
              const areaOpen = !!openAreas[area.id];

              return (
                <div key={area.id} className="rounded-lg border border-white/8 bg-white/2 overflow-hidden flex flex-col">
                  {/* Area header */}
                  <div className="flex items-center gap-1.5 px-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => setOpenAreas(p => ({ ...p, [area.id]: !p[area.id] }))}
                      className="flex items-center gap-1 flex-1 text-left min-w-0"
                      disabled={units.length === 0}
                    >
                      {units.length > 0 ? (
                        areaOpen
                          ? <ChevronDown className="h-3.5 w-3.5 text-gray-400 flex-shrink-0" />
                          : <ChevronRight className="h-3.5 w-3.5 text-gray-400 flex-shrink-0" />
                      ) : <span className="w-3.5 flex-shrink-0" />}
                      <span className="text-xs font-semibold text-white truncate">
                        <span className="text-primary">{getAreaLabel(aIdx, areas.length)}</span>
                        <span className="text-gray-500"> · </span>
                        {area.title}
                      </span>
                    </button>
                    {units.length > 0 && (
                      <button
                        type="button"
                        onClick={() => distributeToUnits(area.id, units)}
                        title="将展区面积均匀分配给各单元"
                        className="text-[10px] text-gray-400 hover:text-primary px-1 py-0.5 rounded hover:bg-primary/10 transition-all flex-shrink-0"
                      >
                        <Shuffle className="h-2.5 w-2.5" />
                      </button>
                    )}
                  </div>

                  {/* Area slider */}
                  <div className="px-2.5 py-1.5">
                    <AreaSlider value={areaSize} max={config.totalExhibitionArea} onChange={v => setAreaValue(area.id, v)} />
                  </div>

                  {/* Area budget bar */}
                  {units.length > 0 && areaSize > 0 && (
                    <div className="px-2.5 pb-1.5">
                      <BudgetBar used={unitSum} total={areaSize} />
                    </div>
                  )}

                  {/* Units */}
                  {areaOpen && units.length > 0 && (
                    <div className="border-t border-white/5 flex flex-col">
                      {units.map((unit, uIdx: number) => {
                        const unitSize = config.areas[area.id]?.units[unit.id]?.area ?? 0;
                        const sps: CurationSubPartition[] = unit.subPartitions ?? [];
                        const spSum = sps.reduce(
                          (s, sp) => s + (config.areas[area.id]?.units[unit.id]?.subPartitions[sp.id]?.area ?? 0),
                          0
                        );
                        const unitOpen = !!openUnits[unit.id];

                        return (
                          <div key={unit.id} className="border-b border-white/5 last:border-0 px-2.5 py-1.5">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setOpenUnits(p => ({ ...p, [unit.id]: !p[unit.id] }))}
                                className="flex items-center gap-1 flex-1 text-left min-w-0"
                                disabled={sps.length === 0}
                              >
                                {sps.length > 0 ? (
                                  unitOpen
                                    ? <ChevronDown className="h-3 w-3 text-gray-400 flex-shrink-0" />
                                    : <ChevronRight className="h-3 w-3 text-gray-400 flex-shrink-0" />
                                ) : <span className="w-3 flex-shrink-0" />}
                                <span className="text-[11px] text-gray-200 truncate">
                                  <span className="text-primary/80">{getUnitLabel(uIdx)}</span>
                                  <span className="text-gray-500"> · </span>
                                  {unit.title}
                                </span>
                              </button>
                              {sps.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => distributeToSps(area.id, unit.id, sps)}
                                  title="将单元面积均匀分配给各子分区"
                                  className="text-[10px] text-gray-400 hover:text-primary px-1 py-0.5 rounded hover:bg-primary/10 transition-all flex-shrink-0"
                                >
                                  <Shuffle className="h-2.5 w-2.5" />
                                </button>
                              )}
                            </div>
                            <div className="mt-1">
                              <AreaSlider value={unitSize} max={areaSize} onChange={v => setUnitValue(area.id, unit.id, v)} />
                            </div>
                            {sps.length > 0 && unitSize > 0 && (
                              <div className="mt-1">
                                <BudgetBar used={spSum} total={unitSize} />
                              </div>
                            )}

                            {/* Sub-partitions */}
                            {unitOpen && sps.map((sp, spIdx: number) => {
                              const spSize = config.areas[area.id]?.units[unit.id]?.subPartitions[sp.id]?.area ?? 0;
                              return (
                                <div key={sp.id} className="mt-1.5 pl-3">
                                  <span className="text-[10px] text-gray-400 truncate block">
                                    <span className="text-primary/70">{getSpLabel(spIdx)}</span>
                                    <span className="text-gray-500"> · </span>
                                    {sp.title}
                                  </span>
                                  <div className="mt-0.5">
                                    <AreaSlider value={spSize} max={unitSize} onChange={v => setSpValue(area.id, unit.id, sp.id, v)} />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Save button */}
          <button
            type="button"
            onClick={() => onSave(config)}
            disabled={saving || totalOver || hasAnyOverrun}
            className="self-start flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-white bg-primary disabled:bg-primary/40 rounded-lg hover:bg-primary/90 transition-all"
          >
            <Save className="h-3 w-3" />
            {saving ? "保存中..." : "保存面积配置"}
          </button>
        </div>
      )}
    </div>
  );
}

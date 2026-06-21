"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronRight, ChevronUp, Save, Loader2, CheckCircle2 } from "lucide-react";
import { CurationOutlineData } from "@/components/CurationOutlineEditor";
import { getAreaLabel, getUnitLabel, getSpLabel } from "@/lib/curationLabels";

interface AreaStylePanelProps {
  curationData: CurationOutlineData;
  onSave: (data: CurationOutlineData) => Promise<void>;
  saving?: boolean;
}

const deepCopy = <T,>(o: T): T => JSON.parse(JSON.stringify(o));
const inp =
  "w-full px-2.5 py-1.5 text-sm rounded bg-background border border-gray-700 text-white focus:outline-none focus:border-primary/50 placeholder-gray-600";
const ta = `${inp} resize-none leading-relaxed`;

export default function AreaStylePanel({ curationData, onSave, saving = false }: AreaStylePanelProps) {
  // Initialize once from curation data; remounts on stage switch pick up the latest.
  const [outline, setOutline] = useState<CurationOutlineData>(() => deepCopy(curationData));
  const [collapsed, setCollapsed] = useState(false);
  const [openAreas, setOpenAreas] = useState<Record<string, boolean>>({});
  const [openUnits, setOpenUnits] = useState<Record<string, boolean>>({});

  const areas = outline?.areas ?? [];

  const setAreaStyle = (aIdx: number, val: string) => {
    const n = deepCopy(outline);
    n.areas[aIdx].style = val;
    setOutline(n);
  };
  const setUnitStyle = (aIdx: number, uIdx: number, val: string) => {
    const n = deepCopy(outline);
    n.areas[aIdx].units[uIdx].style = val;
    setOutline(n);
  };
  const setSpStyle = (aIdx: number, uIdx: number, spIdx: number, val: string) => {
    const n = deepCopy(outline);
    n.areas[aIdx].units[uIdx].subPartitions[spIdx].style = val;
    setOutline(n);
  };

  const configuredCount = areas.filter((a) => !!a.style?.trim()).length;

  return (
    <div className="glass-panel p-4 flex flex-col gap-3">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/5 pb-2">
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="flex items-center gap-1.5 group flex-1 text-left min-w-0"
        >
          {collapsed
            ? <ChevronDown className="h-3.5 w-3.5 text-gray-500 group-hover:text-gray-300 flex-shrink-0" />
            : <ChevronUp className="h-3.5 w-3.5 text-gray-500 group-hover:text-gray-300 flex-shrink-0" />}
          <div>
            <h4 className="text-base font-bold text-white">各展区布展风格</h4>
            <p className="text-[12px] text-gray-500 mt-0.5">
              {configuredCount > 0 ? `已设定 ${configuredCount}/${areas.length} 个展区风格` : "为每个展区/单元/子分区直接输入空间风格描述（留空则沿用上一级）"}
            </p>
          </div>
        </button>
        <button
          type="button"
          onClick={() => onSave(outline)}
          disabled={saving}
          className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-primary/80 hover:bg-primary disabled:bg-primary/40 rounded transition-all flex-shrink-0"
        >
          {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
          {saving ? "保存中..." : "保存"}
        </button>
      </div>

      {!collapsed && (
        <div className="flex flex-col gap-2">
          {areas.map((area, aIdx) => {
            const areaOpen = !!openAreas[area.id];
            return (
              <div key={area.id} className="rounded-lg border border-white/8 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenAreas((p) => ({ ...p, [area.id]: !p[area.id] }))}
                  className="w-full flex items-center gap-2 px-3 py-2.5 bg-white/3 hover:bg-white/5 transition-all text-left"
                >
                  {areaOpen
                    ? <ChevronDown className="h-3.5 w-3.5 text-gray-500 flex-shrink-0" />
                    : <ChevronRight className="h-3.5 w-3.5 text-gray-500 flex-shrink-0" />}
                  <span className="text-sm font-semibold text-white flex-1 truncate">
                    <span className="text-primary">{getAreaLabel(aIdx, areas.length)}</span>
                    <span className="text-gray-600"> · </span>
                    {area.title}
                  </span>
                  {area.style?.trim()
                    ? <CheckCircle2 className="h-3 w-3 text-emerald-400 flex-shrink-0" />
                    : <span className="h-3 w-3 rounded-full bg-gray-700 flex-shrink-0" />}
                </button>

                {areaOpen && (
                  <div className="px-3 pb-3 pt-2.5 border-t border-white/5 flex flex-col gap-3">
                    {/* Area style */}
                    <div>
                      <label className="text-xs text-gray-500 block mb-1">展区空间风格</label>
                      <textarea
                        rows={2}
                        value={area.style}
                        onChange={(e) => setAreaStyle(aIdx, e.target.value)}
                        className={ta}
                        placeholder="直接输入该展区的空间风格描述"
                      />
                    </div>

                    {/* Units */}
                    {(area.units ?? []).map((unit, uIdx) => {
                      const unitOpen = !!openUnits[unit.id];
                      return (
                        <div key={unit.id} className="pl-3 border-l-2 border-white/8 flex flex-col gap-1.5">
                          <button
                            type="button"
                            onClick={() => setOpenUnits((p) => ({ ...p, [unit.id]: !p[unit.id] }))}
                            className="flex items-center gap-1.5 text-left group py-0.5"
                          >
                            {unitOpen
                              ? <ChevronDown className="h-3.5 w-3.5 text-gray-600 group-hover:text-gray-400" />
                              : <ChevronRight className="h-3.5 w-3.5 text-gray-600 group-hover:text-gray-400" />}
                            <span className="text-[12px] font-semibold text-gray-300 group-hover:text-white flex-1 truncate">
                              <span className="text-primary/80">{getUnitLabel(uIdx)}</span>
                              <span className="text-gray-600"> · </span>
                              {unit.title}
                            </span>
                            {unit.style?.trim()
                              ? <CheckCircle2 className="h-2.5 w-2.5 text-emerald-400 flex-shrink-0" />
                              : <span className="h-2.5 w-2.5 rounded-full bg-gray-700 flex-shrink-0" />}
                          </button>

                          {unitOpen && (
                            <div className="flex flex-col gap-2.5 pl-3">
                              {/* Unit style */}
                              <div>
                                <label className="text-[11px] text-gray-500 block mb-0.5">单元空间风格</label>
                                <textarea
                                  rows={2}
                                  value={unit.style}
                                  onChange={(e) => setUnitStyle(aIdx, uIdx, e.target.value)}
                                  className={ta}
                                  placeholder="空间风格（可留空沿用展区）"
                                />
                              </div>

                              {/* Sub-partitions */}
                              {(unit.subPartitions ?? []).map((sp, spIdx) => (
                                <div key={sp.id} className="pl-3 border-l border-white/8">
                                  <label className="text-[10px] text-gray-600 truncate block mb-0.5">
                                    <span className="text-primary/70">{getSpLabel(spIdx)}</span> · {sp.title} · 空间风格
                                  </label>
                                  <textarea
                                    rows={2}
                                    value={sp.style}
                                    onChange={(e) => setSpStyle(aIdx, uIdx, spIdx, e.target.value)}
                                    className={ta}
                                    placeholder="空间风格（可留空沿用单元）"
                                  />
                                </div>
                              ))}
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
    </div>
  );
}

"use client";

import React, { useState, useEffect } from "react";
import { ChevronDown, ChevronRight, Save, CheckCircle2, Edit3 } from "lucide-react";
import NodeOutlineRef from "@/components/NodeOutlineRef";
import { getAreaLabel, getUnitLabel, getSpLabel } from "@/lib/curationLabels";
import type { CurationArea } from "@/lib/curationTypes";

interface SpaceNodeOutput { content: string }
interface SpaceUnitOutput extends SpaceNodeOutput { subPartitions: Record<string, SpaceNodeOutput> }
interface SpaceAreaOutput extends SpaceNodeOutput { units: Record<string, SpaceUnitOutput> }

interface MasterDesignEditPanelProps {
  curationAreas: CurationArea[];
  areas: Record<string, SpaceAreaOutput> | null;
  onSave: (areas: Record<string, SpaceAreaOutput>) => Promise<void>;
  saving: boolean;
}

const EMPTY_NODE: SpaceNodeOutput   = { content: "" };
const EMPTY_UNIT: SpaceUnitOutput   = { content: "", subPartitions: {} };
const EMPTY_AREA: SpaceAreaOutput   = { content: "", units: {} };

// ─── Main panel ───────────────────────────────────────────────────────────────

export default function MasterDesignEditPanel({
  curationAreas,
  areas,
  onSave,
  saving,
}: MasterDesignEditPanelProps) {
  const [local, setLocal] = useState<Record<string, SpaceAreaOutput>>(areas ?? {});
  const [openAreas, setOpenAreas] = useState<Record<string, boolean>>({});
  const [openUnits, setOpenUnits] = useState<Record<string, boolean>>({});
  const [openSps,   setOpenSps]   = useState<Record<string, boolean>>({});

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync local editable copy to incoming prop
    if (areas) setLocal(areas);
  }, [areas]);

  const setAreaContent = (areaId: string, content: string) => {
    const prev = local[areaId] ?? EMPTY_AREA;
    setLocal(p => ({ ...p, [areaId]: { ...prev, content } }));
  };

  const setUnitContent = (areaId: string, unitId: string, content: string) => {
    const prevArea = local[areaId] ?? EMPTY_AREA;
    const prevUnit = prevArea.units[unitId] ?? EMPTY_UNIT;
    setLocal(p => ({
      ...p,
      [areaId]: {
        ...prevArea,
        units: { ...prevArea.units, [unitId]: { ...prevUnit, content } },
      },
    }));
  };

  const setSpContent = (areaId: string, unitId: string, spId: string, content: string) => {
    const prevArea = local[areaId] ?? EMPTY_AREA;
    const prevUnit = prevArea.units[unitId] ?? EMPTY_UNIT;
    setLocal(p => ({
      ...p,
      [areaId]: {
        ...prevArea,
        units: {
          ...prevArea.units,
          [unitId]: {
            ...prevUnit,
            subPartitions: { ...prevUnit.subPartitions, [spId]: { content } },
          },
        },
      },
    }));
  };

  const filledAreas = curationAreas.filter(a => !!local[a.id]?.content).length;

  return (
    <div className="flex flex-col gap-3">
      {/* Info bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-[12px] text-gray-500">
          <Edit3 className="h-3.5 w-3.5" />
          <span>空间总体设计方案 — 可直接编辑，作为效果图提示词的【空间设计部分】</span>
        </div>
        <span className="text-[11px] text-gray-600">
          {filledAreas}/{curationAreas.length} 展区已生成
        </span>
      </div>

      {/* Area list */}
      <div className="flex flex-col gap-2">
        {curationAreas.map((area, aIdx: number) => {
          const areaOut    = local[area.id] ?? EMPTY_AREA;
          const hasArea    = !!areaOut.content;
          const isAreaOpen = !!openAreas[area.id];

          return (
            <div key={area.id} className="rounded-lg border border-white/8 overflow-hidden">
              {/* Area header */}
              <button
                type="button"
                onClick={() => setOpenAreas(p => ({ ...p, [area.id]: !p[area.id] }))}
                className="w-full flex items-center gap-2 px-3 py-2.5 bg-white/3 hover:bg-white/5 transition-all text-left"
              >
                {isAreaOpen
                  ? <ChevronDown className="h-4 w-4 text-gray-500 flex-shrink-0" />
                  : <ChevronRight className="h-4 w-4 text-gray-500 flex-shrink-0" />
                }
                <span className="text-sm font-semibold text-white flex-1 truncate">
                  <span className="text-primary">{getAreaLabel(aIdx, curationAreas.length)}</span>
                  <span className="text-gray-600"> · </span>
                  {area.title}
                </span>
                <span className="text-[11px] text-gray-600 mr-1">{area.style}</span>
                {hasArea
                  ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 flex-shrink-0" />
                  : <span className="h-3.5 w-3.5 rounded-full bg-gray-700 flex-shrink-0" />
                }
              </button>

              {isAreaOpen && (
                <div className="px-3 pb-3 pt-2.5 border-t border-white/5 flex flex-col gap-3">
                  {/* 内容大纲 / 布展大纲 — 空间总体设计的输入依据 */}
                  <NodeOutlineRef contentOutline={area.contentOutline} content={area.content} />

                  {/* Area content textarea */}
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">展区空间设计方案</span>
                      <span className="text-[10px] text-gray-700">{areaOut.content.length} 字</span>
                    </div>
                    <textarea
                      rows={5}
                      value={areaOut.content}
                      onChange={e => setAreaContent(area.id, e.target.value)}
                      placeholder="运行空间总体设计 Agent 后将在此显示空间设计方案，或直接在此输入..."
                      className="w-full px-2.5 py-2 text-[12px] rounded bg-black/30 border border-white/8 text-white placeholder-gray-700 focus:outline-none focus:border-primary/40 resize-none leading-relaxed"
                    />
                  </div>

                  {/* Units */}
                  {(area.units ?? []).map((unit, uIdx: number) => {
                    const unitOut    = areaOut.units[unit.id] ?? EMPTY_UNIT;
                    const hasUnit    = !!unitOut.content;
                    const isUnitOpen = !!openUnits[unit.id];

                    return (
                      <div key={unit.id} className="pl-3 border-l-2 border-white/6 flex flex-col gap-1.5">
                        <button
                          type="button"
                          onClick={() => setOpenUnits(p => ({ ...p, [unit.id]: !p[unit.id] }))}
                          className="flex items-center gap-1.5 text-left group py-0.5"
                        >
                          {isUnitOpen
                            ? <ChevronDown className="h-3.5 w-3.5 text-gray-600 group-hover:text-gray-400" />
                            : <ChevronRight className="h-3.5 w-3.5 text-gray-600 group-hover:text-gray-400" />
                          }
                          <span className="text-[12px] font-semibold text-gray-300 group-hover:text-white flex-1 truncate">
                            <span className="text-primary/80">{getUnitLabel(uIdx)}</span>
                            <span className="text-gray-600"> · </span>
                            {unit.title}
                          </span>
                          <span className="text-[10px] text-gray-700 mr-1">{unit.style}</span>
                          {hasUnit
                            ? <CheckCircle2 className="h-3 w-3 text-emerald-400 flex-shrink-0" />
                            : <span className="h-3 w-3 rounded-full bg-gray-700 flex-shrink-0" />
                          }
                        </button>

                        {isUnitOpen && (
                          <div className="flex flex-col gap-2 pl-3">
                            {/* 内容大纲 / 布展大纲 — 单元输入依据 */}
                            <NodeOutlineRef contentOutline={unit.contentOutline} content={unit.content} />

                            {/* Unit content */}
                            <div className="flex flex-col gap-1">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-semibold text-gray-600 uppercase tracking-wide">单元空间设计</span>
                                <span className="text-[10px] text-gray-700">{unitOut.content.length} 字</span>
                              </div>
                              <textarea
                                rows={3}
                                value={unitOut.content}
                                onChange={e => setUnitContent(area.id, unit.id, e.target.value)}
                                placeholder="单元空间设计方案..."
                                className="w-full px-2.5 py-2 text-[12px] rounded bg-black/30 border border-white/8 text-white placeholder-gray-700 focus:outline-none focus:border-primary/40 resize-none leading-relaxed"
                              />
                            </div>

                            {/* Sub-partitions */}
                            {(unit.subPartitions ?? []).map((sp, spIdx: number) => {
                              const spOut    = unitOut.subPartitions[sp.id] ?? EMPTY_NODE;
                              const hasSp    = !!spOut.content;
                              const isSpOpen = !!openSps[sp.id];

                              return (
                                <div key={sp.id} className="pl-3 border-l border-white/5 flex flex-col gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setOpenSps(p => ({ ...p, [sp.id]: !p[sp.id] }))}
                                    className="flex items-center gap-1 text-left group py-0.5"
                                  >
                                    {isSpOpen
                                      ? <ChevronDown className="h-3 w-3 text-gray-700 group-hover:text-gray-500" />
                                      : <ChevronRight className="h-3 w-3 text-gray-700 group-hover:text-gray-500" />
                                    }
                                    <span className="text-[11px] text-gray-500 group-hover:text-gray-300 flex-1 truncate">
                                      <span className="text-primary/70">{getSpLabel(spIdx)}</span>
                                      <span className="text-gray-600"> · </span>
                                      {sp.title}
                                    </span>
                                    {hasSp
                                      ? <CheckCircle2 className="h-3 w-3 text-emerald-400 flex-shrink-0" />
                                      : <span className="h-3 w-3 rounded-full bg-gray-800 flex-shrink-0" />
                                    }
                                  </button>

                                  {isSpOpen && (
                                    <div className="flex flex-col gap-1">
                                      {/* 内容大纲 / 布展大纲 — 子分区输入依据 */}
                                      <NodeOutlineRef contentOutline={sp.contentOutline} content={sp.content} />
                                      <div className="flex items-center justify-between">
                                        <span className="text-[10px] font-semibold text-gray-700 uppercase tracking-wide">子分区设计</span>
                                        <span className="text-[10px] text-gray-700">{spOut.content.length} 字</span>
                                      </div>
                                      <textarea
                                        rows={2}
                                        value={spOut.content}
                                        onChange={e => setSpContent(area.id, unit.id, sp.id, e.target.value)}
                                        placeholder="子分区空间设计细节..."
                                        className="w-full px-2 py-1.5 text-[11px] rounded bg-black/30 border border-white/6 text-white placeholder-gray-700 focus:outline-none focus:border-primary/30 resize-none leading-relaxed"
                                      />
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
        })}
      </div>

      {/* Save */}
      <button
        type="button"
        onClick={() => onSave(local)}
        disabled={saving}
        className="self-start flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-semibold text-white bg-primary disabled:bg-primary/40 rounded-lg hover:bg-primary/90 transition-all"
      >
        <Save className="h-3.5 w-3.5" />
        {saving ? "保存中..." : "保存空间总体设计方案"}
      </button>
    </div>
  );
}

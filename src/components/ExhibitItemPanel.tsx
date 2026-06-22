"use client";

import React, { useRef, useState } from "react";
import { ChevronDown, ChevronRight, Save, Package, Upload, FileText, X, Wand2, Loader2 } from "lucide-react";
import {
  EXA_OPTIONS, EXB_OPTIONS, EXC_OPTIONS, EXD_OPTIONS, EXE_OPTIONS, EXF_OPTIONS,
  SubPartitionExhibitState, ExhibitItemConfig, UploadedMaterial,
  countExhibitSelections,
} from "@/lib/exhibitItemOptions";
import { effectiveSubPartitions } from "@/lib/effectiveSubPartitions";
import type { CurationData, CurationArea, CurationUnit } from "@/lib/curationTypes";

interface ExhibitItemPanelProps {
  curationData: CurationData;
  config: ExhibitItemConfig;
  onChange: (config: ExhibitItemConfig) => void;
  onSave: (config: ExhibitItemConfig) => Promise<void>;
  saving?: boolean;
  onAutoMatch?: () => void | Promise<void>;
  matching?: boolean;
  canAutoMatch?: boolean; // 是否已配置模型 API Key
}

const UPLOAD_ACCEPT = ".txt,.md,.markdown,.json,.csv,.text,.png,.jpg,.jpeg,.webp";
const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 图片上限 4MB
const IMAGE_EXT_RE = /\.(png|jpe?g|webp)$/i;

// ─── Single chip ──────────────────────────────────────────────────────────────

function Chip({
  label, desc, selected, disabled, onToggle,
}: {
  label: string; desc: string; selected: boolean; disabled: boolean; onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled && !selected}
      title={desc}
      className={`px-1.5 py-0.5 text-[13px] rounded border transition-all font-medium whitespace-nowrap ${
        selected
          ? "bg-purple-500/20 border-purple-500/50 text-purple-300"
          : disabled
          ? "bg-white/1 border-white/4 text-gray-400 cursor-not-allowed"
          : "bg-white/3 border-white/8 text-gray-400 hover:bg-white/6 hover:text-white"
      }`}
    >
      {label}
    </button>
  );
}

// ─── One option group within a sub-partition ──────────────────────────────────

function ExhibitGroup({
  title, maxSelect, options, selected, onChange,
}: {
  title: string; maxSelect: number;
  options: typeof EXA_OPTIONS; selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const toggle = (id: string) => {
    if (selected.includes(id)) {
      onChange(selected.filter(s => s !== id));
    } else if (maxSelect === 1) {
      onChange([id]);
    } else if (selected.length < maxSelect) {
      onChange([...selected, id]);
    }
  };

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-gray-400 uppercase tracking-wide">{title}</span>
        <span className="text-xs text-gray-400">
          {maxSelect === 1 ? "单选" : `选${maxSelect}`} · {selected.length}/{maxSelect}
        </span>
      </div>
      <div className="flex flex-wrap gap-1">
        {options.map(opt => (
          <Chip
            key={opt.id}
            label={opt.label}
            desc={opt.desc}
            selected={selected.includes(opt.id)}
            disabled={selected.length >= maxSelect}
            onToggle={() => toggle(opt.id)}
          />
        ))}
      </div>
    </div>
  );
}

// ─── All 6 groups + custom for one sub-partition ──────────────────────────────

function SubPartitionConfig({
  spState, onUpdate, onCustom,
}: {
  spState: SubPartitionExhibitState;
  onUpdate: (field: keyof SubPartitionExhibitState, ids: string[]) => void;
  onCustom: (value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2.5 px-3 py-2.5 bg-black/20 rounded-lg border border-white/5">
      <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
        <ExhibitGroup title="陈列方式"   maxSelect={2} options={EXA_OPTIONS} selected={spState.exa} onChange={ids => onUpdate("exa", ids)} />
        <ExhibitGroup title="展品/展项"  maxSelect={2} options={EXB_OPTIONS} selected={spState.exb} onChange={ids => onUpdate("exb", ids)} />
        <ExhibitGroup title="展柜/载体"  maxSelect={1} options={EXC_OPTIONS} selected={spState.exc} onChange={ids => onUpdate("exc", ids)} />
        <ExhibitGroup title="氛围情绪"   maxSelect={1} options={EXD_OPTIONS} selected={spState.exd} onChange={ids => onUpdate("exd", ids)} />
        <ExhibitGroup title="照明方案"   maxSelect={2} options={EXE_OPTIONS} selected={spState.exe} onChange={ids => onUpdate("exe", ids)} />
        <ExhibitGroup title="多媒体介入" maxSelect={2} options={EXF_OPTIONS} selected={spState.exf} onChange={ids => onUpdate("exf", ids)} />
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-xs font-bold text-gray-400 uppercase tracking-wide">自定义需求（可直接编辑）</span>
        <textarea
          value={spState.custom ?? ""}
          onChange={e => onCustom(e.target.value)}
          rows={2}
          placeholder="补充该子分区菜单未覆盖的特定设定需求，例如指定具体展品、特殊展具尺寸、互动方式等"
          className="w-full px-2 py-1.5 text-[13px] rounded-lg bg-background border border-white/10 text-white focus:outline-none focus:border-purple-500/40 resize-y"
        />
      </div>
    </div>
  );
}

// ─── Main panel ───────────────────────────────────────────────────────────────

export default function ExhibitItemPanel({
  curationData,
  config,
  onChange,
  onSave,
  saving = false,
  onAutoMatch,
  matching = false,
  canAutoMatch = false,
}: ExhibitItemPanelProps) {
  const [collapsed, setCollapsed] = useState(true);
  const [openAreas, setOpenAreas] = useState<Record<string, boolean>>({});
  const [openUnits, setOpenUnits] = useState<Record<string, boolean>>({});
  const [openSps,   setOpenSps]   = useState<Record<string, boolean>>({});
  const fileRef = useRef<HTMLInputElement>(null);

  const areas: CurationArea[] = curationData?.areas ?? [];
  const totalSelected = countExhibitSelections(config);
  const materials = config.materials ?? [];

  const EMPTY_SP: SubPartitionExhibitState = { exa: [], exb: [], exc: [], exd: [], exe: [], exf: [] };

  // ── Module-level material upload ──
  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileRef.current) fileRef.current.value = "";
    if (!file) return;
    if (!new RegExp(`(${UPLOAD_ACCEPT.replace(/\./g, "\\.").replace(/,/g, "|")})$`, "i").test(file.name)) {
      alert("暂仅支持 .txt / .md / .json / .csv 等文本文件。Word、PDF、Excel 请先导出/复制为文本后再上传。");
      return;
    }
    const isImage = file.type.startsWith("image/") || IMAGE_EXT_RE.test(file.name);
    if (isImage && file.size > MAX_IMAGE_BYTES) {
      alert("图片过大，请上传小于 4MB 的图片。");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const next: UploadedMaterial = isImage
        ? { name: file.name, text: "", imageBase64: String(reader.result ?? ""), mimeType: file.type || "image/png" }
        : { name: file.name, text: String(reader.result ?? "") };
      onChange({ ...config, materials: [...materials, next] });
    };
    reader.onerror = () => alert("文件读取失败，请重试或改为粘贴内容。");
    if (isImage) reader.readAsDataURL(file);
    else reader.readAsText(file);
  };

  const removeMaterial = (idx: number) => {
    onChange({ ...config, materials: materials.filter((_, i) => i !== idx) });
  };

  // ── Per-subpartition updates ──
  const updateSp = (
    areaId: string, unitId: string, spId: string,
    mutate: (prev: SubPartitionExhibitState) => SubPartitionExhibitState
  ) => {
    const prevArea = config.areas[areaId] ?? { units: {} };
    const prevUnit = prevArea.units[unitId] ?? { subPartitions: {} };
    const prevSp   = prevUnit.subPartitions[spId] ?? EMPTY_SP;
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
              subPartitions: { ...prevUnit.subPartitions, [spId]: mutate(prevSp) },
            },
          },
        },
      },
    });
  };

  const updateSpField = (
    areaId: string, unitId: string, spId: string,
    field: keyof SubPartitionExhibitState, ids: string[]
  ) => updateSp(areaId, unitId, spId, prev => ({ ...prev, [field]: ids }));

  const updateSpCustom = (areaId: string, unitId: string, spId: string, value: string) =>
    updateSp(areaId, unitId, spId, prev => ({ ...prev, custom: value }));

  const spSelectionCount = (areaId: string, unitId: string, spId: string): number => {
    const sp = config.areas[areaId]?.units[unitId]?.subPartitions[spId] ?? EMPTY_SP;
    return sp.exa.length + sp.exb.length + sp.exc.length + sp.exd.length + sp.exe.length + sp.exf.length;
  };

  const spSelectedLabels = (areaId: string, unitId: string, spId: string): string[] => {
    const sp = config.areas[areaId]?.units[unitId]?.subPartitions[spId] ?? EMPTY_SP;
    const allOpts = [...EXA_OPTIONS, ...EXB_OPTIONS, ...EXC_OPTIONS, ...EXD_OPTIONS, ...EXE_OPTIONS, ...EXF_OPTIONS];
    return [...sp.exa, ...sp.exb, ...sp.exc, ...sp.exd, ...sp.exe, ...sp.exf]
      .map(id => allOpts.find(o => o.id === id)?.label ?? id);
  };

  return (
    <div className="rounded-xl border border-white/8 overflow-hidden">
      {/* Panel header */}
      <button
        type="button"
        onClick={() => setCollapsed(p => !p)}
        className="w-full flex items-center gap-2 px-4 py-3 bg-white/3 hover:bg-white/5 transition-all text-left"
      >
        {collapsed
          ? <ChevronRight className="h-4 w-4 text-gray-400 flex-shrink-0" />
          : <ChevronDown className="h-4 w-4 text-gray-400 flex-shrink-0" />
        }
        <Package className="h-4 w-4 text-purple-400 flex-shrink-0" />
        <span className="text-sm font-bold text-white flex-1">各子分区展品展项配置</span>
        <span className="text-[13px] text-gray-400 mr-2">
          {totalSelected > 0 ? `已配置 ${totalSelected} 项` : "上传清单 / AI 智能匹配 / 手动选择"}
        </span>
      </button>

      {!collapsed && (
        <div className="px-4 pb-4 pt-2 flex flex-col gap-3">
          <p className="text-[13px] text-gray-400">
            可上传展品展项清单等资料，结合前序「布展大纲 / 展示空间条件 / 展区风格设定」，由 AI 自动为每个子分区匹配配置参数（单元若未细分子分区，则该单元视同子分区）；也可在菜单库内自行选择或直接编辑自定义需求。
          </p>

          {/* ── 资料上传 + AI 匹配 ── */}
          <div className="rounded-lg border border-white/8 bg-white/2 p-3 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[13px] font-semibold text-gray-200">资料上传与 AI 智能匹配</span>
              <div className="flex items-center gap-2">
                <input ref={fileRef} type="file" accept={UPLOAD_ACCEPT} onChange={handleFile} className="hidden" />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 text-[13px] font-medium text-gray-200 bg-white/5 border border-white/10 rounded-lg hover:bg-white/10 transition-all"
                >
                  <Upload className="h-3 w-3" /> 上传展品展项清单
                </button>
                {onAutoMatch && (
                  <button
                    type="button"
                    onClick={() => onAutoMatch()}
                    disabled={matching || !canAutoMatch}
                    title={canAutoMatch ? "" : "请先在运行参数中配置模型 API Key"}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 text-[13px] font-semibold text-white bg-purple-600 disabled:bg-purple-600/30 disabled:cursor-not-allowed rounded-lg hover:bg-purple-600/90 transition-all"
                  >
                    {matching ? <Loader2 className="h-3 w-3 animate-spin" /> : <Wand2 className="h-3 w-3" />}
                    {matching ? "匹配中..." : "AI 智能匹配"}
                  </button>
                )}
              </div>
            </div>

            {materials.length > 0 ? (
              <div className="flex flex-col gap-1">
                {materials.map((m, i) => (
                  <div key={i} className="flex items-center gap-2 px-2 py-1 rounded bg-black/20 border border-white/5">
                    <FileText className="h-3 w-3 text-purple-400 flex-shrink-0" />
                    <span className="text-[13px] text-gray-200 flex-1 truncate">{m.name}</span>
                    <span className="text-xs text-gray-400">{m.imageBase64 ? "图片" : `${m.text.length} 字`}</span>
                    <button type="button" onClick={() => removeMaterial(i)} className="text-gray-400 hover:text-red-400">
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-gray-400">
                未上传资料。AI 匹配在无清单时仍可依据布展大纲与风格设定工作；上传清单可显著提升匹配精度。
                {!canAutoMatch && " 当前未配置模型 API Key，AI 匹配不可用。"}
              </p>
            )}
          </div>

          {areas.map((area: CurationArea) => {
            const isAreaOpen = !!openAreas[area.id];
            const areaCount = (area.units ?? []).reduce((sum: number, unit: CurationUnit) =>
              sum + effectiveSubPartitions(unit).reduce((s: number, sp) =>
                s + spSelectionCount(area.id, unit.id, sp.id), 0), 0);

            return (
              <div key={area.id} className="rounded-lg border border-white/8 overflow-hidden">
                {/* Area header */}
                <button
                  type="button"
                  onClick={() => setOpenAreas(p => ({ ...p, [area.id]: !p[area.id] }))}
                  className="w-full flex items-center gap-2 px-3 py-2.5 bg-white/2 hover:bg-white/4 transition-all text-left"
                >
                  {isAreaOpen
                    ? <ChevronDown className="h-3.5 w-3.5 text-gray-400 flex-shrink-0" />
                    : <ChevronRight className="h-3.5 w-3.5 text-gray-400 flex-shrink-0" />
                  }
                  <span className="text-[12px] font-semibold text-white flex-1 truncate">{area.title}</span>
                  <span className="text-xs text-gray-400 mr-1">
                    {areaCount > 0 ? `${areaCount} 项` : "未配置"}
                  </span>
                </button>

                {isAreaOpen && (
                  <div className="px-3 pb-3 pt-2 border-t border-white/5 flex flex-col gap-2">
                    {(area.units ?? []).map((unit: CurationUnit) => {
                      const isUnitOpen = !!openUnits[unit.id];
                      const sps = effectiveSubPartitions(unit);
                      const unitCount = sps.reduce((s: number, sp) =>
                        s + spSelectionCount(area.id, unit.id, sp.id), 0);

                      return (
                        <div key={unit.id} className="pl-2 border-l-2 border-white/6 flex flex-col gap-1">
                          {/* Unit header */}
                          <button
                            type="button"
                            onClick={() => setOpenUnits(p => ({ ...p, [unit.id]: !p[unit.id] }))}
                            className="flex items-center gap-1.5 text-left group py-1"
                          >
                            {isUnitOpen
                              ? <ChevronDown className="h-3 w-3 text-gray-400 group-hover:text-gray-400" />
                              : <ChevronRight className="h-3 w-3 text-gray-400 group-hover:text-gray-400" />
                            }
                            <span className="text-[13px] font-semibold text-gray-200 group-hover:text-white flex-1 truncate">{unit.title}</span>
                            <span className="text-xs text-gray-400 mr-1">
                              {unitCount > 0 ? `${unitCount}项` : ""}
                            </span>
                          </button>

                          {isUnitOpen && (
                            <div className="flex flex-col gap-2 pl-2">
                              {sps.map((sp) => {
                                const isSpOpen = !!openSps[sp.id];
                                const count    = spSelectionCount(area.id, unit.id, sp.id);
                                const labels   = spSelectedLabels(area.id, unit.id, sp.id);
                                const spState  = config.areas[area.id]?.units[unit.id]?.subPartitions[sp.id] ?? EMPTY_SP;

                                return (
                                  <div key={sp.id} className="pl-2 border-l border-white/5 flex flex-col gap-1">
                                    {/* Sub-partition header */}
                                    <button
                                      type="button"
                                      onClick={() => setOpenSps(p => ({ ...p, [sp.id]: !p[sp.id] }))}
                                      className="flex items-center gap-1.5 text-left group py-0.5"
                                    >
                                      {isSpOpen
                                        ? <ChevronDown className="h-2.5 w-2.5 text-gray-400 group-hover:text-gray-400" />
                                        : <ChevronRight className="h-2.5 w-2.5 text-gray-400 group-hover:text-gray-400" />
                                      }
                                      <span className="text-[13px] text-gray-400 group-hover:text-gray-100 flex-1 truncate">
                                        {sp.title}
                                        {sp.isUnitWhole && <span className="ml-1 text-xs px-1 py-0.5 rounded bg-white/5 text-gray-400 border border-white/10">单元整体</span>}
                                      </span>
                                      {count > 0 ? (
                                        <div className="flex flex-wrap gap-0.5 mr-1 max-w-[200px] justify-end">
                                          {labels.slice(0, 4).map((lbl, i) => (
                                            <span key={i} className="text-xs px-1 py-0.5 rounded bg-purple-500/15 text-purple-400 border border-purple-500/20 font-medium">
                                              {lbl}
                                            </span>
                                          ))}
                                          {labels.length > 4 && (
                                            <span className="text-xs text-gray-400">+{labels.length - 4}</span>
                                          )}
                                        </div>
                                      ) : (
                                        <span className="text-xs text-gray-400 mr-1">未配置</span>
                                      )}
                                    </button>

                                    {isSpOpen && (
                                      <SubPartitionConfig
                                        spState={spState}
                                        onUpdate={(field, ids) => updateSpField(area.id, unit.id, sp.id, field, ids)}
                                        onCustom={(value) => updateSpCustom(area.id, unit.id, sp.id, value)}
                                      />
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

          <button
            type="button"
            onClick={() => onSave(config)}
            disabled={saving}
            className="self-start flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-semibold text-white bg-primary disabled:bg-primary/40 rounded-lg hover:bg-primary/90 transition-all"
          >
            <Save className="h-3 w-3" />
            {saving ? "保存中..." : "保存展品展项配置"}
          </button>
        </div>
      )}
    </div>
  );
}

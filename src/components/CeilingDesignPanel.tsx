"use client";

import React, { useRef, useState } from "react";
import { ChevronDown, ChevronRight, Save, PanelTop, Upload, FileText, X, Wand2, Loader2, Search } from "lucide-react";
import {
  CEILING_OPTIONS, CEILING_CATEGORIES, CeilingCat,
  CeilingState, CeilingDesignConfig, UploadedMaterial,
  findCeilingOption, recommendCeilingIds, ceilingHeightTier,
  countCeilingSelections,
} from "@/lib/ceilingDesignOptions";
import type { CurationData, CurationArea, CurationUnit } from "@/lib/curationTypes";

interface CeilingDesignPanelProps {
  curationData: CurationData;
  config: CeilingDesignConfig;
  archCondition?: { areas?: Record<string, { ceilingH?: number }> } | null;
  onChange: (config: CeilingDesignConfig) => void;
  onSave: (config: CeilingDesignConfig) => Promise<void>;
  saving?: boolean;
  onAutoMatch?: () => void | Promise<void>;
  matching?: boolean;
  canAutoMatch?: boolean;
}

const UPLOAD_ACCEPT = ".txt,.md,.markdown,.json,.csv,.text,.png,.jpg,.jpeg,.webp";
const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 图片上限 4MB
const IMAGE_EXT_RE = /\.(png|jpe?g|webp)$/i;
const CAT_LABEL: Record<CeilingCat, string> = { modern: "现代", traditional: "传统", neo: "仿古" };
const CAT_CLS: Record<CeilingCat, string> = {
  modern: "bg-blue-500/12 text-blue-300",
  traditional: "bg-red-500/12 text-red-300",
  neo: "bg-green-500/12 text-green-300",
};

// ─── Per-sub-partition single-select picker（大类筛选 + 搜索 + 卡片 + 自定义） ──

function CeilingPicker({
  selectedId, custom, recommended, onSelect, onCustom,
}: {
  selectedId?: string;
  custom?: string;
  recommended: Set<string>;
  onSelect: (id: string) => void;
  onCustom: (value: string) => void;
}) {
  const [cat, setCat] = useState<"all" | CeilingCat>("all");
  const [q, setQ] = useState("");

  const query = q.trim().toLowerCase();
  const list = CEILING_OPTIONS.filter((o) => {
    if (cat !== "all" && o.cat !== cat) return false;
    if (query && !(
      o.label.toLowerCase().includes(query) ||
      o.en.toLowerCase().includes(query) ||
      o.sub.toLowerCase().includes(query) ||
      o.ql.toLowerCase().includes(query)
    )) return false;
    return true;
  });

  return (
    <div className="flex flex-col gap-2.5 px-3 py-2.5 bg-black/20 rounded-lg border border-white/5">
      {/* 大类筛选 + 搜索 */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {CEILING_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCat(c.id)}
            className={`px-2 py-0.5 text-[12px] rounded border transition-all font-medium ${
              cat === c.id
                ? "bg-amber-500/20 border-amber-500/50 text-amber-300"
                : "bg-white/3 border-white/8 text-gray-400 hover:bg-white/6 hover:text-white"
            }`}
          >
            {c.label}
          </button>
        ))}
        <div className="flex items-center gap-1 ml-auto px-2 py-0.5 rounded border border-white/10 bg-background">
          <Search className="h-3 w-3 text-gray-500" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="搜索:藻井/拱形/软膜…"
            className="bg-transparent text-[12px] text-white placeholder:text-gray-600 outline-none w-28"
          />
        </div>
      </div>

      {/* 卡片网格（单选） */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-1.5 max-h-[280px] overflow-y-auto pr-1">
        {list.map((o) => {
          const on = selectedId === o.id;
          const rec = recommended.has(o.id);
          return (
            <button
              key={o.id}
              type="button"
              onClick={() => onSelect(o.id)}
              title={`${o.zh}\n气质:${o.ql}｜适用:${o.ap}｜造价:${o.cost}元/㎡`}
              className={`relative flex flex-col items-start gap-0.5 px-2 py-1.5 rounded-lg border text-left transition-all ${
                on
                  ? "border-amber-500/60 bg-amber-500/10"
                  : "bg-white/3 border-white/8 hover:bg-white/6 hover:border-white/15"
              }`}
            >
              {rec && (
                <span className="absolute top-1 right-1 text-[8px] px-1 py-0.5 rounded bg-green-600/80 text-white font-mono leading-none">宜</span>
              )}
              <div className="flex items-center gap-1">
                <span className="text-[8.5px] font-mono text-gray-500">No.{o.id.slice(1).padStart(2, "0")}</span>
                <span className={`text-[8.5px] px-1 rounded ${CAT_CLS[o.cat]}`}>{CAT_LABEL[o.cat]}</span>
              </div>
              <span className={`text-[12px] font-semibold leading-tight ${on ? "text-amber-200" : "text-gray-200"}`}>{o.label}</span>
              <span className="text-[10px] text-gray-500 leading-tight line-clamp-1">{o.ql}</span>
            </button>
          );
        })}
        {list.length === 0 && (
          <div className="col-span-full text-center py-4 text-[12px] text-gray-500">无匹配结果</div>
        )}
      </div>

      {/* 自定义 */}
      <div className="flex flex-col gap-1">
        <span className="text-xs font-bold text-gray-400 uppercase tracking-wide">自定义需求（可直接编辑）</span>
        <textarea
          value={custom ?? ""}
          onChange={(e) => onCustom(e.target.value)}
          rows={2}
          placeholder="补充菜单未覆盖的顶部设定，例如特定造型、灯光色温、材质工艺、悬挂展品等"
          className="w-full px-2 py-1.5 text-[13px] rounded-lg bg-background border border-white/10 text-white focus:outline-none focus:border-amber-500/40 resize-y"
        />
      </div>
    </div>
  );
}

// ─── Main panel ───────────────────────────────────────────────────────────────

export default function CeilingDesignPanel({
  curationData,
  config,
  archCondition,
  onChange,
  onSave,
  saving = false,
  onAutoMatch,
  matching = false,
  canAutoMatch = false,
}: CeilingDesignPanelProps) {
  const [collapsed, setCollapsed] = useState(true);
  const [openAreas, setOpenAreas] = useState<Record<string, boolean>>({});
  const [openUnits, setOpenUnits] = useState<Record<string, boolean>>({});
  const fileRef = useRef<HTMLInputElement>(null);

  const areas: CurationArea[] = curationData?.areas ?? [];
  const totalSelected = countCeilingSelections(config);
  const materials = config.materials ?? [];

  const EMPTY_UNIT: CeilingState = { ceil: [] };

  const recommendedForArea = (areaId: string): Set<string> => {
    const h = archCondition?.areas?.[areaId]?.ceilingH ?? 400;
    return recommendCeilingIds(h);
  };

  // ── Module-level material upload ──
  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileRef.current) fileRef.current.value = "";
    if (!file) return;
    if (!new RegExp(`(${UPLOAD_ACCEPT.replace(/\./g, "\\.").replace(/,/g, "|")})$`, "i").test(file.name)) {
      alert("暂仅支持 .txt / .md / .json / .csv 等文本文件。");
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

  // ── Per-unit updates（顶部设计只划分到单元）──
  const updateUnit = (
    areaId: string, unitId: string,
    mutate: (prev: CeilingState) => CeilingState
  ) => {
    const prevArea = config.areas[areaId] ?? { units: {} };
    const prevUnit = prevArea.units[unitId] ?? EMPTY_UNIT;
    onChange({
      ...config,
      areas: {
        ...config.areas,
        [areaId]: {
          ...prevArea,
          units: { ...prevArea.units, [unitId]: mutate(prevUnit) },
        },
      },
    });
  };

  // 单选：再次点击同一项取消
  const selectUnit = (areaId: string, unitId: string, id: string) =>
    updateUnit(areaId, unitId, (prev) => ({ ...prev, ceil: prev.ceil?.[0] === id ? [] : [id] }));

  const updateUnitCustom = (areaId: string, unitId: string, value: string) =>
    updateUnit(areaId, unitId, (prev) => ({ ...prev, custom: value }));

  const unitState = (areaId: string, unitId: string): CeilingState =>
    config.areas[areaId]?.units[unitId] ?? EMPTY_UNIT;

  const unitLabel = (areaId: string, unitId: string): string | null => {
    const id = unitState(areaId, unitId).ceil?.[0];
    return id ? (findCeilingOption(id)?.label ?? id) : null;
  };

  return (
    <div className="rounded-xl border border-white/8 overflow-hidden">
      {/* Panel header */}
      <button
        type="button"
        onClick={() => setCollapsed((p) => !p)}
        className="w-full flex items-center gap-2 px-4 py-3 bg-white/3 hover:bg-white/5 transition-all text-left"
      >
        {collapsed
          ? <ChevronRight className="h-4 w-4 text-gray-400 flex-shrink-0" />
          : <ChevronDown className="h-4 w-4 text-gray-400 flex-shrink-0" />}
        <PanelTop className="h-4 w-4 text-amber-400 flex-shrink-0" />
        <span className="text-sm font-bold text-white flex-1">单元分区顶部空间设计</span>
        <span className="text-[13px] text-gray-400 mr-2">
          {totalSelected > 0 ? `已配置 ${totalSelected} 项` : "为每个单元选择顶部造型"}
        </span>
      </button>

      {!collapsed && (
        <div className="px-4 pb-4 pt-2 flex flex-col gap-3">
          <p className="text-[13px] text-gray-400">
            68 种顶部造型（现代当代 / 传统古建 / 仿古演绎）。顶部设计只划分到单元，为每个单元单选一种顶部造型（单元下各子分区共享，保持顶面连贯），可附自定义需求。结果整合为【顶部设计】prompt 注入 06；06 拼接时各子分区延续所属单元的顶部设计。标「宜」者为适配该展区净空层高的造型。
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
                  <Upload className="h-3 w-3" /> 上传顶部参考资料
                </button>
                {onAutoMatch && (
                  <button
                    type="button"
                    onClick={() => onAutoMatch()}
                    disabled={matching || !canAutoMatch}
                    title={canAutoMatch ? "" : "请先在运行参数中配置模型 API Key"}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 text-[13px] font-semibold text-white bg-amber-600 disabled:bg-amber-600/30 disabled:cursor-not-allowed rounded-lg hover:bg-amber-600/90 transition-all"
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
                    <FileText className="h-3 w-3 text-amber-400 flex-shrink-0" />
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
                未上传资料。AI 匹配依据各子分区内容、空间层高/顶部、展区风格自动为每个子分区选顶。
                {!canAutoMatch && " 当前未配置模型 API Key，AI 匹配不可用。"}
              </p>
            )}
          </div>

          {areas.map((area: CurationArea) => {
            const isAreaOpen = !!openAreas[area.id];
            const recommended = recommendedForArea(area.id);
            const tier = ceilingHeightTier(archCondition?.areas?.[area.id]?.ceilingH ?? 400);
            const tierLabel = { low: "<3m", mid: "3-4.5m", high: "4.5-6m", xhigh: ">6m" }[tier];
            const areaCount = (area.units ?? []).reduce((sum: number, unit: CurationUnit) =>
              sum + (unitState(area.id, unit.id).ceil?.length ?? 0), 0);

            return (
              <div key={area.id} className="rounded-lg border border-white/8 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenAreas((p) => ({ ...p, [area.id]: !p[area.id] }))}
                  className="w-full flex items-center gap-2 px-3 py-2.5 bg-white/2 hover:bg-white/4 transition-all text-left"
                >
                  {isAreaOpen
                    ? <ChevronDown className="h-3.5 w-3.5 text-gray-400 flex-shrink-0" />
                    : <ChevronRight className="h-3.5 w-3.5 text-gray-400 flex-shrink-0" />}
                  <span className="text-[12px] font-semibold text-white flex-1 truncate">{area.title}</span>
                  <span className="text-xs text-gray-500 mr-1">层高 {tierLabel}</span>
                  <span className="text-xs text-gray-400 mr-1">{areaCount > 0 ? `${areaCount} 项` : "未配置"}</span>
                </button>

                {isAreaOpen && (
                  <div className="px-3 pb-3 pt-2 border-t border-white/5 flex flex-col gap-2">
                    {(area.units ?? []).map((unit: CurationUnit) => {
                      const isUnitOpen = !!openUnits[unit.id];
                      const st = unitState(area.id, unit.id);
                      const label = unitLabel(area.id, unit.id);

                      return (
                        <div key={unit.id} className="pl-2 border-l-2 border-white/6 flex flex-col gap-1">
                          <button
                            type="button"
                            onClick={() => setOpenUnits((p) => ({ ...p, [unit.id]: !p[unit.id] }))}
                            className="flex items-center gap-1.5 text-left group py-1"
                          >
                            {isUnitOpen
                              ? <ChevronDown className="h-3 w-3 text-gray-400" />
                              : <ChevronRight className="h-3 w-3 text-gray-400" />}
                            <span className="text-[13px] font-semibold text-gray-200 group-hover:text-white flex-1 truncate">{unit.title}</span>
                            {label ? (
                              <span className="text-xs px-1 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/20 font-medium mr-1 max-w-[180px] truncate">{label}</span>
                            ) : (
                              <span className="text-xs text-gray-400 mr-1">未配置</span>
                            )}
                          </button>

                          {isUnitOpen && (
                            <div className="pl-2">
                              <CeilingPicker
                                selectedId={st.ceil?.[0]}
                                custom={st.custom}
                                recommended={recommended}
                                onSelect={(cid) => selectUnit(area.id, unit.id, cid)}
                                onCustom={(value) => updateUnitCustom(area.id, unit.id, value)}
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

          <button
            type="button"
            onClick={() => onSave(config)}
            disabled={saving}
            className="self-start flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-semibold text-white bg-primary disabled:bg-primary/40 rounded-lg hover:bg-primary/90 transition-all"
          >
            <Save className="h-3 w-3" />
            {saving ? "保存中..." : "保存顶部设计配置"}
          </button>
        </div>
      )}
    </div>
  );
}

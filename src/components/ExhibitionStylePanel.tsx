"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronRight, Save, Wand2, RotateCcw, Copy, Check } from "lucide-react";
import {
  STYLE_ATTR_LIB, STYLE_CATEGORIES, ATTR_KEYS, ATTR_META, TOOL_OPTIONS, NEGATIVE_PROMPT,
  type StyleAttrKey, type ZoneStyleState, type ExhibitionStyleConfig,
  emptyZoneStyle, autoMatchAttrs, getDefaultAttr, buildStylePrompt, findCategory, findSubtype,
} from "@/lib/exhibitionStyleOptions";
import { getAreaLabel } from "@/lib/curationLabels";
import type { CurationArea, CurationData } from "@/lib/curationTypes";

interface ExhibitionStylePanelProps {
  curationData: CurationData | null;
  config: ExhibitionStyleConfig;
  onChange: (config: ExhibitionStyleConfig) => void;
  onSave: (config: ExhibitionStyleConfig) => Promise<void>;
  saving?: boolean;
}

// 汇总展区布展内容文本，供内容感知增强识别关键词。
function zoneContentText(area: CurationArea): string {
  const units = area?.units ?? [];
  const unitText = units
    .map((u) => [u?.title, u?.content].filter(Boolean).join(" "))
    .join(" ");
  return [area?.title, area?.content, unitText].filter(Boolean).join("\n");
}

// ─── Small select ──────────────────────────────────────────────────────────────
function Select({
  value, onChange, children, withEmpty, disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
  withEmpty?: boolean;
  disabled?: boolean;
}) {
  return (
    <select
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className="w-full px-2 py-1.5 text-[12px] rounded-lg bg-background border border-gray-700 text-white focus:outline-none focus:border-primary/50 disabled:opacity-40 disabled:cursor-not-allowed"
    >
      {withEmpty && <option value="">— 请选择 —</option>}
      {children}
    </select>
  );
}

// ─── One attribute card (auto-match / manual override) ─────────────────────────
function AttrCard({
  attrKey, zone, onSet, onReset,
}: {
  attrKey: StyleAttrKey;
  zone: ZoneStyleState;
  onSet: (key: StyleAttrKey, value: string) => void;
  onReset: (key: StyleAttrKey) => void;
}) {
  const value = zone.attrs[attrKey] ?? "";
  const isOver = zone.overrides.includes(attrKey);
  const badge = !value ? "待匹配" : isOver ? "手动" : "匹配";
  const badgeClass = !value
    ? "bg-white/8 text-gray-400"
    : isOver
    ? "bg-amber-500/15 text-amber-400 border border-amber-500/25"
    : "bg-primary/15 text-primary border border-primary/25";

  return (
    <div className={`rounded-lg border p-2.5 flex flex-col gap-1.5 ${isOver ? "border-amber-500/30 bg-amber-500/5" : "border-white/8 bg-white/2"}`}>
      <div className="flex items-center gap-1.5">
        <span className="text-[10px] uppercase tracking-wide text-gray-500">{ATTR_META[attrKey].cn}</span>
        <span className={`ml-auto text-[9px] px-1.5 py-0.5 rounded font-semibold ${badgeClass}`}>{badge}</span>
      </div>
      <Select value={value} onChange={(v) => onSet(attrKey, v)}>
        <option value="">—</option>
        {STYLE_ATTR_LIB[attrKey].map((o) => (
          <option key={o.id} value={o.id}>{o.cn}</option>
        ))}
      </Select>
      {isOver && (
        <button
          type="button"
          onClick={() => onReset(attrKey)}
          className="self-start flex items-center gap-1 text-[9.5px] text-gray-500 hover:text-amber-400 transition-colors"
        >
          <RotateCcw className="h-2.5 w-2.5" /> 恢复匹配
        </button>
      )}
    </div>
  );
}

// ─── Copyable prompt block ─────────────────────────────────────────────────────
function PromptBlock({
  label, text, danger, badge,
}: {
  label: string;
  text: string;
  danger?: boolean;
  badge?: string;
}) {
  const [copied, setCopied] = useState(false);
  const canCopy = text && text !== "—";

  const copy = () => {
    if (!canCopy || !navigator.clipboard) return;
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    });
  };

  return (
    <div className="rounded-lg bg-black/25 border border-white/8 p-2.5 flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <span className="text-[10px] uppercase tracking-wide text-gray-500">{label}</span>
        {badge && <span className="text-[9px] px-1.5 py-0.5 rounded bg-red-500/15 text-red-400 border border-red-500/25 font-semibold">{badge}</span>}
        <button
          type="button"
          onClick={copy}
          disabled={!canCopy}
          className="ml-auto flex items-center gap-1 text-[10px] text-gray-400 hover:text-white disabled:opacity-40 transition-colors"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
          {copied ? "已复制" : "复制"}
        </button>
      </div>
      <p className={`font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-words ${danger ? "text-red-400/80" : "text-gray-200"}`}>
        {text || "—"}
      </p>
    </div>
  );
}

// ─── One zone card ─────────────────────────────────────────────────────────────
function ZoneCard({
  area, label, zone, tool, isOpen, onToggle, onChangeZone,
}: {
  area: CurationArea;
  label: string;
  zone: ZoneStyleState;
  tool: string;
  isOpen: boolean;
  onToggle: () => void;
  onChangeZone: (next: ZoneStyleState) => void;
}) {
  const filled = ATTR_KEYS.filter((k) => zone.attrs[k]).length;
  const overCount = zone.overrides.length;
  const category = findCategory(zone.category);
  const subtype = findSubtype(zone.category, zone.subtype);
  const contentText = zoneContentText(area);

  // 切换展区类型：清空主题分类与 8 维。
  const setCategory = (value: string) => {
    onChangeZone({ ...zone, category: value, subtype: "", attrs: {}, overrides: [] });
  };

  // 选定主题分类：立即应用其 8 维预设。
  const setSubtype = (value: string) => {
    onChangeZone({
      ...zone,
      subtype: value,
      attrs: value ? autoMatchAttrs(zone.category, value) : {},
      overrides: [],
    });
  };

  const smartMatch = () => {
    if (!zone.subtype) return;
    onChangeZone({ ...zone, attrs: autoMatchAttrs(zone.category, zone.subtype), overrides: [] });
  };

  const setAttr = (key: StyleAttrKey, value: string) => {
    const overrides = zone.overrides.includes(key) ? zone.overrides : [...zone.overrides, key];
    onChangeZone({ ...zone, attrs: { ...zone.attrs, [key]: value }, overrides });
  };

  const resetAttr = (key: StyleAttrKey) => {
    const def = getDefaultAttr(zone.category, zone.subtype, key);
    onChangeZone({
      ...zone,
      attrs: { ...zone.attrs, [key]: def },
      overrides: zone.overrides.filter((k) => k !== key),
    });
  };

  const prompt = buildStylePrompt(zone, tool, contentText);

  return (
    <div className="rounded-lg border border-white/8 overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center gap-2 px-3 py-2.5 bg-white/2 hover:bg-white/4 transition-all text-left"
      >
        {isOpen ? <ChevronDown className="h-3.5 w-3.5 text-gray-500 flex-shrink-0" /> : <ChevronRight className="h-3.5 w-3.5 text-gray-500 flex-shrink-0" />}
        <span className="text-[12px] font-semibold text-white flex-1 truncate">
          <span className="text-primary">{label}</span>
          <span className="text-gray-600"> · </span>
          {area.title}
        </span>
        <span className="text-[10px] text-gray-500 mr-1">
          {subtype ? `${subtype.cn} · ${filled}/8` : "未配置"}
          {overCount > 0 ? ` · ${overCount} 覆写` : ""}
        </span>
      </button>

      {isOpen && (
        <div className="px-4 pb-4 pt-3 flex flex-col gap-4 border-t border-white/5">
          {/* Base settings：展区类型 → 主题分类 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-gray-500">展区类型 *</label>
              <Select value={zone.category} onChange={setCategory} withEmpty>
                {STYLE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.cn}（{c.subtypes.length}）</option>
                ))}
              </Select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-gray-500">主题分类 *</label>
              <Select value={zone.subtype} onChange={setSubtype} withEmpty disabled={!zone.category}>
                {(category?.subtypes ?? []).map((s) => (
                  <option key={s.cn} value={s.cn}>{s.cn}</option>
                ))}
              </Select>
            </div>
          </div>

          <button
            type="button"
            onClick={smartMatch}
            disabled={!zone.subtype}
            className="self-start flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-white bg-primary disabled:bg-primary/30 disabled:cursor-not-allowed rounded-lg hover:bg-primary/90 transition-all"
          >
            <Wand2 className="h-3 w-3" />
            智能匹配 8 维属性
          </button>

          {/* 8 attribute cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
            {ATTR_KEYS.map((k) => (
              <AttrCard key={k} attrKey={k} zone={zone} onSet={setAttr} onReset={resetAttr} />
            ))}
          </div>

          {/* Bilingual two-part prompt output */}
          <div className="flex flex-col gap-2">
            <PromptBlock label="中文提示词 · 两段式" text={prompt.cn} />
            <PromptBlock label="English Prompt · 2-Part" text={prompt.en} />
            <PromptBlock label="负向词" text={NEGATIVE_PROMPT} danger badge="必加" />
            <p className="text-[10px] text-gray-500 leading-relaxed">
              「通用风格」由 8 维属性合成，「内容专属」基于本展区布展内容自动识别场景元素增强。
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main panel ────────────────────────────────────────────────────────────────
export default function ExhibitionStylePanel({
  curationData, config, onChange, onSave, saving = false,
}: ExhibitionStylePanelProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [openAreas, setOpenAreas] = useState<Record<string, boolean>>({});

  const areas = curationData?.areas ?? [];

  const updateZone = (areaId: string, next: ZoneStyleState) => {
    onChange({ ...config, zones: { ...config.zones, [areaId]: next } });
  };

  const configuredCount = areas.filter((a) => config.zones[a.id]?.subtype).length;

  return (
    <div className="rounded-xl border border-white/8 overflow-hidden">
      <button
        type="button"
        onClick={() => setCollapsed((p) => !p)}
        className="w-full flex items-center gap-2 px-4 py-3 bg-white/3 hover:bg-white/5 transition-all text-left"
      >
        {collapsed ? <ChevronRight className="h-4 w-4 text-gray-500" /> : <ChevronDown className="h-4 w-4 text-gray-500" />}
        <span className="text-sm font-bold text-white flex-1">各展区智能风格匹配（11 大类 · 100+ 主题 · 内容感知）</span>
        <span className="text-[11px] text-gray-500 mr-2">
          {configuredCount > 0 ? `已配置 ${configuredCount}/${areas.length} 展区` : "基于展区类型与主题分类自动匹配 8 维风格"}
        </span>
      </button>

      {!collapsed && (
        <div className="px-4 pb-4 pt-2 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <p className="text-[11px] text-gray-500 flex-1 min-w-[200px]">
              为每个展区选定展区类型与主题分类，一键智能匹配「艺术风格 / 文化 / 情绪 / 时代 / 材质 / 色彩 / 叙事 / 场景」8 维属性，任一维度可手动覆写；系统结合本展区布展内容生成「通用风格 + 内容专属」两段式中英双语 AIGC 提示词。
            </p>
            <div className="flex items-center gap-1.5">
              <label className="text-[10px] text-gray-500">AIGC 工具</label>
              <Select value={config.tool} onChange={(v) => onChange({ ...config, tool: v })}>
                {TOOL_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.cn}</option>)}
              </Select>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            {areas.map((area, aIdx: number) => {
              const zone = config.zones[area.id] ?? emptyZoneStyle();
              return (
                <ZoneCard
                  key={area.id}
                  area={area}
                  label={getAreaLabel(aIdx, areas.length)}
                  zone={zone}
                  tool={config.tool}
                  isOpen={!!openAreas[area.id]}
                  onToggle={() => setOpenAreas((p) => ({ ...p, [area.id]: !p[area.id] }))}
                  onChangeZone={(next) => updateZone(area.id, next)}
                />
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
            {saving ? "保存中..." : "保存风格配置"}
          </button>
        </div>
      )}
    </div>
  );
}

"use client";

import React, { useMemo, useState } from "react";
import { DoorOpen, Copy, CheckCircle2, Save, Wand2, Loader2, Sparkles } from "lucide-react";
import {
  PREFACE_TYPES, LIGHT_ENV, SIGHTLINE_FOCUS, HEIGHT_COMP, PREFACE_TOOLS,
  buildPrefacePrompt, recommendPrefaceTypes,
  type PrefaceDesignConfig,
} from "@/lib/prefaceDesignOptions";
import type { ArchConditionConfig } from "@/lib/archConditionOptions";
import type { CurationArea, CurationData } from "@/lib/curationTypes";

interface PrefaceDesignPanelProps {
  curationData: CurationData | null;
  archCondition?: ArchConditionConfig | null;
  styleText?: string;
  museumType?: string; // 组合文本，供「宜」推荐关键词匹配
  config: PrefaceDesignConfig | null;
  saving: boolean;
  onChange: (c: PrefaceDesignConfig) => void;
  onSave: (c: PrefaceDesignConfig) => void;
  onAdvise?: () => void;
  advising?: boolean;
  adviseRationale?: string;
  canOptimize?: boolean;
  optimizing?: boolean;
  optimizeStreaming?: string;
  optimizeResult?: { cn: string; en: string } | null;
  onOptimize?: () => void;
}

const ctrl = "w-full px-2 py-1.5 text-xs rounded bg-background border border-gray-700 text-gray-100 focus:outline-none focus:border-primary/50";

function CopyBtn({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button"
      onClick={() => { navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1400); }}
      className={`flex items-center gap-1 px-2 py-0.5 text-xs font-semibold rounded border transition-all flex-shrink-0 ${
        ok ? "bg-emerald-500/15 border-emerald-500/25 text-emerald-400"
           : "bg-primary/10 border-primary/25 text-primary hover:bg-primary hover:text-white"}`}>
      {ok ? <CheckCircle2 className="h-3 w-3" /> : <Copy className="h-3 w-3" />}{ok ? "已复制" : "复制"}
    </button>
  );
}

export default function PrefaceDesignPanel({
  curationData, archCondition, styleText, museumType,
  config, saving, onChange, onSave,
  onAdvise, advising, adviseRationale,
  canOptimize, optimizing, optimizeStreaming, optimizeResult, onOptimize,
}: PrefaceDesignPanelProps) {
  const area0: CurationArea | null = (curationData?.areas ?? [])[0] ?? null;
  const area0Cond = area0?.id ? archCondition?.areas?.[area0.id] : undefined;
  const ceilingHcm: number | undefined = area0Cond?.ceilingH;
  const recommended = useMemo(() => recommendPrefaceTypes(museumType), [museumType]);

  const seed = useMemo(
    () => (config ? buildPrefacePrompt(config, area0, area0Cond, styleText, museumType) : { cn: "", en: "" }),
    [config, area0, area0Cond, styleText, museumType],
  );

  if (!area0) {
    return (
      <div className="glass-panel p-4 text-sm text-gray-400">
        请先在「01 策展大纲」生成含序厅（首部分）的策划大纲。
      </div>
    );
  }
  if (!config) return <div className="glass-panel p-4 text-sm text-gray-400">加载序厅配置中…</div>;

  const patch = (p: Partial<PrefaceDesignConfig>) => onChange({ ...config, ...p });

  return (
    <div className="glass-panel p-4 flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center gap-2 flex-wrap">
        <DoorOpen className="h-4 w-4 text-primary" />
        <span className="text-sm font-bold text-white">序厅设计</span>
        <span className="text-[13px] text-gray-400">· 首部分「{area0.title}」</span>
        <div className="flex-1" />
        <button type="button" onClick={onAdvise} disabled={advising}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-400 hover:bg-amber-500/25 disabled:opacity-50">
          {advising ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
          AI 智能建议
        </button>
      </div>
      <p className="text-[13px] text-gray-400 leading-relaxed -mt-1">
        序厅是全馆「第一印象 + 主题定调 + 情绪开关」。依 01 序厅内容 + 02 层高/顶 + 03 风格自动建议，可手选 7 类型与四关键参数，结果生成独立的序厅整体效果图 prompt。
      </p>
      {adviseRationale && (
        <div className="text-xs text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded p-2 leading-relaxed">
          <span className="font-semibold">设计思路：</span>{adviseRationale}
        </div>
      )}

      {/* 序厅一句话 */}
      <label className="flex flex-col gap-1">
        <span className="text-xs font-semibold text-gray-200">序厅一句话（北极星，15–25 字，有意象 + 张力 + 排他性）</span>
        <textarea value={config.oneLine} onChange={(e) => patch({ oneLine: e.target.value })}
          rows={2} placeholder="例：从纷扰的城市，走入静默的国殇"
          className={ctrl + " resize-y"} />
      </label>

      {/* 序厅类型 */}
      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-semibold text-gray-200">序厅类型（按馆类型推荐，标「宜」；只设 1 主类型）</span>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-1.5">
          {PREFACE_TYPES.map((t) => {
            const sel = config.type === t.id;
            const rec = recommended.has(t.id);
            return (
              <button key={t.id} type="button" onClick={() => patch({ type: t.id })}
                className={`relative text-left px-2.5 py-2 rounded-lg border transition-all ${
                  sel ? "bg-primary/15 border-primary/60" : "bg-background border-gray-700 hover:border-gray-600"}`}>
                {rec && <span className="absolute top-1 right-1 text-[10px] px-1 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-semibold">宜</span>}
                <div className={`text-xs font-semibold ${sel ? "text-primary" : "text-gray-100"}`}>{t.label}</div>
                <div className="text-[11px] text-gray-400 mt-0.5">{t.model}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 四关键参数 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-gray-200">层高补偿{ceilingHcm ? `（序厅 ${(ceilingHcm / 100).toFixed(1)}m）` : ""}</span>
          <select value={config.heightComp} onChange={(e) => patch({ heightComp: e.target.value })} className={ctrl}>
            {HEIGHT_COMP.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-gray-200">视线第一焦点</span>
          <select value={config.sightline} onChange={(e) => patch({ sightline: e.target.value })} className={ctrl}>
            {SIGHTLINE_FOCUS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-gray-200">光环境</span>
          <select value={config.lightEnv} onChange={(e) => patch({ lightEnv: e.target.value })} className={ctrl}>
            {LIGHT_ENV.map((o) => <option key={o.id} value={o.id}>{o.label} · {o.colorTemp} · {o.contrast}</option>)}
          </select>
        </label>
      </div>

      {/* 主形象墙 + 自定义 */}
      <label className="flex flex-col gap-1">
        <span className="text-xs font-semibold text-gray-200">核心焦点 / 主形象墙（只设 1 个绝对焦点）</span>
        <textarea value={config.focalWall} onChange={(e) => patch({ focalWall: e.target.value })}
          rows={2} placeholder="例：中央独立展柜内独自打光的镇厅文物，背景为暗调岩层剖面装置"
          className={ctrl + " resize-y"} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-xs font-semibold text-gray-200">自定义补充（可选）</span>
        <textarea value={config.custom ?? ""} onChange={(e) => patch({ custom: e.target.value })}
          rows={2} placeholder="材质、声环境、过渡音乐、出口指向等菜单未覆盖的设定" className={ctrl + " resize-y"} />
      </label>

      {/* 出图引擎 */}
      <label className="flex flex-col gap-1 max-w-[200px]">
        <span className="text-xs font-semibold text-gray-200">出图引擎</span>
        <select value={config.tool ?? "mj"} onChange={(e) => patch({ tool: e.target.value })} className={ctrl}>
          {PREFACE_TOOLS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      </label>

      {/* 出图 prompt 预览 */}
      <div className="flex flex-col gap-2 border-t border-white/10 pt-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          <span className="text-xs font-semibold text-gray-100">序厅整体效果图 prompt</span>
          <div className="flex-1" />
          <button type="button" onClick={onOptimize} disabled={optimizing || !canOptimize}
            title={canOptimize ? "" : "配置模型 API Key 后可用"}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded bg-primary/10 border border-primary/25 text-primary hover:bg-primary hover:text-white disabled:opacity-40">
            {optimizing ? <Loader2 className="h-3 w-3 animate-spin" /> : <Wand2 className="h-3 w-3" />}
            AI 优化出图描述
          </button>
        </div>

        <PromptBlock label="中文" text={seed.cn} />
        <PromptBlock label="English" text={seed.en} />

        {optimizing && optimizeStreaming && (
          <div className="text-[11px] text-gray-400 bg-background/60 border border-gray-700 rounded p-2 max-h-24 overflow-auto whitespace-pre-wrap">{optimizeStreaming}</div>
        )}
        {optimizeResult && (
          <div className="flex flex-col gap-2 bg-emerald-500/5 border border-emerald-500/20 rounded p-2">
            <div className="text-[11px] font-semibold text-emerald-400">AI 优化版</div>
            <PromptBlock label="中文" text={optimizeResult.cn} />
            <PromptBlock label="English" text={optimizeResult.en} />
          </div>
        )}
      </div>

      {/* Save */}
      <div className="flex justify-end">
        <button type="button" onClick={() => onSave(config)} disabled={saving}
          className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg bg-primary/15 border border-primary/30 text-primary hover:bg-primary hover:text-white disabled:opacity-50">
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          保存序厅设计配置
        </button>
      </div>
    </div>
  );
}

function PromptBlock({ label, text }: { label: string; text: string }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <span className="text-[11px] font-semibold text-gray-400">{label}</span>
        <div className="flex-1" />
        {text && <CopyBtn text={text} />}
      </div>
      <div className="text-[11px] text-gray-200 bg-background/60 border border-gray-700 rounded p-2 leading-relaxed whitespace-pre-wrap">{text || "（配置后自动生成）"}</div>
    </div>
  );
}

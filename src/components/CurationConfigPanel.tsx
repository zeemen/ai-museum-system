"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  ChevronDown,
  ChevronUp,
  CheckSquare,
  Square,
  Sparkles,
  Loader2,
  Save,
  Check,
  Upload,
  FileText,
  X,
} from "lucide-react";
import { VENUES, themeOptionsFor } from "@/lib/venueTypes";
import { getAreaLabel } from "@/lib/curationLabels";

export interface CurationConfig {
  selectedVenues: string[];    // 大类（多选）
  selectedSubtypes: string[];  // 子分类（多选，跨大类）
  selectedThemes: string[];    // 主题（多选，随子分类联动）
  areaCount: number;
  unitCounts: number[];
  subPartitionCounts: number[][];
  // true = 不指定部分/单元/组数量，由 AI 依据内容自动规划划分
  autoStructure?: boolean;
  // 基于客户现有大纲整合优化模式
  useExisting?: boolean;
  // 客户已有大纲全文（粘贴或读取自文本文件）
  existingOutline?: string;
  // 现有大纲文件名（仅用于展示）
  existingOutlineName?: string;
  // 调整幅度权重 0-100：0=最大限度保留原文，100=允许较大幅度重组优化
  reviseWeight?: number;
}

const DEFAULT_REVISE_WEIGHT = 30;

interface CurationConfigPanelProps {
  defaultAreaCount?: number;
  initialConfig?: CurationConfig;
  isGenerating: boolean;
  onGenerate: (config: CurationConfig) => void;
  onSaveConfig?: (config: CurationConfig) => Promise<void>;
  savingConfig?: boolean;
}

const CH_NUMS = ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];

// 现有大纲上传大小上限（与服务器端 /api/parse-document 保持一致）
const MAX_UPLOAD_MB = 10;
const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;

export default function CurationConfigPanel({
  defaultAreaCount = 3,
  initialConfig,
  isGenerating,
  onGenerate,
  onSaveConfig,
  savingConfig = false,
}: CurationConfigPanelProps) {
  const [selectedSubtypes, setSelectedSubtypes] = useState<string[]>(() => initialConfig?.selectedSubtypes ?? []);
  const [selectedThemes, setSelectedThemes] = useState<string[]>(() => initialConfig?.selectedThemes ?? []);
  const [autoStructure, setAutoStructure] = useState(() => initialConfig?.autoStructure ?? false);
  const [useExisting, setUseExisting] = useState(() => initialConfig?.useExisting ?? false);
  const [existingOutline, setExistingOutline] = useState(() => initialConfig?.existingOutline ?? "");
  const [existingOutlineName, setExistingOutlineName] = useState(() => initialConfig?.existingOutlineName ?? "");
  const [parsingFile, setParsingFile] = useState(false);
  const [reviseWeight, setReviseWeight] = useState(() => initialConfig?.reviseWeight ?? DEFAULT_REVISE_WEIGHT);
  const [savedTick, setSavedTick] = useState(false);
  const [areaCount, setAreaCount] = useState(() => initialConfig?.areaCount ?? defaultAreaCount);
  const [unitCounts, setUnitCounts] = useState<number[]>(() =>
    initialConfig?.unitCounts ?? Array(initialConfig?.areaCount ?? defaultAreaCount).fill(2)
  );
  const [subPartitionCounts, setSubPartitionCounts] = useState<number[][]>(() =>
    initialConfig?.subPartitionCounts ??
    Array(initialConfig?.areaCount ?? defaultAreaCount).fill(null).map(() => [2, 2])
  );
  const [expandedTypes, setExpandedTypes] = useState<Record<string, boolean>>(() => {
    const venues = Object.keys(VENUES);
    const savedSubs = initialConfig?.selectedSubtypes ?? [];
    const expanded = venues.filter((v) => VENUES[v].子分类.some((s) => savedSubs.includes(s)));
    if (expanded.length) return Object.fromEntries(expanded.map((v) => [v, true]));
    return Object.fromEntries(venues.slice(0, 2).map((v) => [v, true]));
  });

  // Sync unitCounts length with areaCount
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync array length to areaCount prop
    setUnitCounts((prev) => {
      if (prev.length === areaCount) return prev;
      const next = [...prev];
      while (next.length < areaCount) next.push(2);
      return next.slice(0, areaCount);
    });
  }, [areaCount]);

  // Sync subPartitionCounts shape with areaCount + unitCounts
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync nested counts to areaCount/unitCounts props
    setSubPartitionCounts((prev) => {
      let changed = false;
      const next = Array.from({ length: areaCount }, (_, i) => {
        const unitN = unitCounts[i] ?? 2;
        const arr = prev[i] ?? [];
        if (arr.length === unitN) return arr;
        changed = true;
        const a = [...arr];
        while (a.length < unitN) a.push(2);
        return a.slice(0, unitN);
      });
      if (prev.length !== areaCount) changed = true;
      return changed ? next : prev;
    });
  }, [areaCount, unitCounts]);

  const themeChoices = useMemo(() => themeOptionsFor(selectedSubtypes), [selectedSubtypes]);

  // 大类为派生：某大类下有任一子分类被选中即视为选中（不再手动勾选大类）
  const selectedVenues = useMemo(
    () => Object.keys(VENUES).filter((v) => VENUES[v].子分类.some((s) => selectedSubtypes.includes(s))),
    [selectedSubtypes]
  );
  const venueSelectedCount = (venue: string) =>
    VENUES[venue].子分类.filter((s) => selectedSubtypes.includes(s)).length;

  const toggleSubtype = (sub: string) => {
    const nextSubs = selectedSubtypes.includes(sub)
      ? selectedSubtypes.filter((s) => s !== sub)
      : [...selectedSubtypes, sub];
    const allowed = new Set(themeOptionsFor(nextSubs));
    setSelectedSubtypes(nextSubs);
    setSelectedThemes((prev) => prev.filter((t) => allowed.has(t)));
  };

  const toggleTheme = (theme: string) =>
    setSelectedThemes((prev) =>
      prev.includes(theme) ? prev.filter((t) => t !== theme) : [...prev, theme]
    );

  const toggleCategory = (cat: string) =>
    setExpandedTypes((prev) => ({ ...prev, [cat]: !prev[cat] }));

  const buildConfig = (): CurationConfig => ({
    selectedVenues,
    selectedSubtypes,
    selectedThemes,
    areaCount,
    unitCounts,
    subPartitionCounts,
    autoStructure,
    useExisting,
    existingOutline: useExisting ? existingOutline : "",
    existingOutlineName: useExisting ? existingOutlineName : "",
    reviseWeight,
  });

  const handleOutlineFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    if (file.size > MAX_UPLOAD_BYTES) {
      alert(`文件过大（最大 ${MAX_UPLOAD_MB}MB，当前 ${(file.size / 1024 / 1024).toFixed(1)}MB）。请压缩后重试，或直接粘贴大纲内容。`);
      return;
    }
    const isText = /\.(txt|md|markdown|json|csv|text)$/i.test(file.name);
    const isDoc = /\.(docx|pdf)$/i.test(file.name);
    if (!isText && !isDoc) {
      alert("支持 .txt / .md / .json / .docx / .pdf。旧版 .doc 请另存为 .docx，或复制内容粘贴到下方文本框。");
      return;
    }
    // 纯文本：浏览器端直接读取，零开销
    if (isText) {
      const reader = new FileReader();
      reader.onload = () => {
        setExistingOutline(String(reader.result ?? ""));
        setExistingOutlineName(file.name);
      };
      reader.onerror = () => alert("文件读取失败，请重试或直接粘贴大纲内容。");
      reader.readAsText(file);
      return;
    }
    // Word / PDF：上传到服务器解析为文本
    setParsingFile(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/parse-document", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "解析失败");
      setExistingOutline(String(data.text ?? ""));
      setExistingOutlineName(file.name);
    } catch (err) {
      alert(`解析失败：${err instanceof Error ? err.message : "未知错误"}。可改用复制粘贴的方式。`);
    } finally {
      setParsingFile(false);
    }
  };

  const clearExistingOutline = () => {
    setExistingOutline("");
    setExistingOutlineName("");
  };

  const handleGenerate = () => {
    if (selectedSubtypes.length === 0) {
      alert("请至少选择一个子分类（展馆类型）！");
      return;
    }
    if (useExisting && !existingOutline.trim()) {
      alert("已启用「现有大纲整合优化」，请先上传或粘贴现有大纲内容！");
      return;
    }
    onGenerate(buildConfig());
  };

  const handleSaveConfig = async () => {
    if (!onSaveConfig) return;
    await onSaveConfig(buildConfig());
    setSavedTick(true);
    setTimeout(() => setSavedTick(false), 2000);
  };

  return (
    <div className="flex flex-col gap-8">
      {/* Section 1: Exhibition Type Multi-Select */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-base font-bold text-white">
            展馆类型与功能定位
            <span className="text-sm font-normal text-primary ml-2">
              （已选 {selectedVenues.length} 大类 · {selectedSubtypes.length} 子分类 · {selectedThemes.length} 主题）
            </span>
          </h4>
        </div>
        <p className="text-sm text-gray-500 mb-4 leading-relaxed">
          点击展馆大类标题展开/收起，勾选其下的子分类即自动归入该大类；再按需选择内容主题。空间美学及部分风格将在后续阶段单独配置。
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {Object.entries(VENUES).map(([venue, cfg]) => {
            const isExpanded = !!expandedTypes[venue];
            const venueChecked = selectedVenues.includes(venue);
            return (
              <div key={venue} className="rounded-xl bg-white/2 border border-white/5 overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleCategory(venue)}
                  aria-expanded={isExpanded}
                  title="展开/收起子分类"
                  className="w-full flex items-center justify-between px-4 py-3 text-left group"
                >
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5">
                      <span className={`text-sm font-bold ${venueChecked ? "text-primary" : "text-gray-300"}`}>{venue}</span>
                      {venueChecked && (
                        <span className="text-[11px] text-primary font-normal">已选 {venueSelectedCount(venue)}</span>
                      )}
                    </span>
                    <span className="block text-[11px] text-gray-500 mt-0.5">{cfg.desc}</span>
                  </span>
                  {isExpanded
                    ? <ChevronUp className="h-3.5 w-3.5 text-gray-500 group-hover:text-gray-300 flex-shrink-0 ml-2" />
                    : <ChevronDown className="h-3.5 w-3.5 text-gray-500 group-hover:text-gray-300 flex-shrink-0 ml-2" />}
                </button>
                {isExpanded && (
                  <div className="border-t border-white/5 p-3 grid grid-cols-2 gap-2">
                    {cfg.子分类.map((opt) => {
                      const checked = selectedSubtypes.includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => toggleSubtype(opt)}
                          className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-sm text-left transition-all border ${
                            checked
                              ? "bg-primary/15 border-primary/40 text-white"
                              : "bg-white/2 border-white/5 text-gray-400 hover:text-white hover:bg-white/5"
                          }`}
                        >
                          {checked ? <CheckSquare className="h-3 w-3 text-primary flex-shrink-0" /> : <Square className="h-3 w-3 flex-shrink-0" />}
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Section: 内容主题（随所选子分类联动） */}
      <div>
        <h4 className="text-base font-bold text-white mb-2">
          内容主题聚焦
          <span className="text-sm font-normal text-gray-500 ml-2">（随所选子分类联动，可多选）</span>
        </h4>
        {selectedSubtypes.length === 0 ? (
          <p className="text-sm text-gray-600">选择子分类后，这里显示可选的内容主题。</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {themeChoices.map((theme) => {
              const checked = selectedThemes.includes(theme);
              return (
                <button
                  key={theme}
                  type="button"
                  onClick={() => toggleTheme(theme)}
                  className={`px-3 py-1.5 rounded-full text-sm transition-all border ${
                    checked
                      ? "bg-primary/15 border-primary/40 text-white"
                      : "bg-white/2 border-white/5 text-gray-400 hover:text-white hover:bg-white/5"
                  }`}
                >
                  {theme}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Section: Integrate an existing client outline */}
      <div className="border-t border-white/5 pt-6 flex flex-col gap-4">
        <div className="flex items-start justify-between gap-4 rounded-xl bg-white/2 border border-white/5 p-4">
          <div className="flex-1">
            <span className="text-sm font-bold text-white">基于现有大纲整合优化（可选）</span>
            <p className="text-[11px] text-gray-500 mt-1 leading-relaxed">
              {useExisting
                ? "已启用：客户已有较完整的大纲，AI 将在【保留原部分/单元/组划分结构】的前提下，结合项目资料对内容进行整合、补充与优化，而非从零生成。"
                : "若客户已完成或接近完成布展大纲，可开启此项：AI 将在保留原结构的基础上整合优化，而不是从头策划。"}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={useExisting}
            onClick={() => setUseExisting((v) => !v)}
            title="切换 基于现有大纲整合优化"
            className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors ${
              useExisting ? "bg-primary" : "bg-white/15"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                useExisting ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        {useExisting && (
          <div className="flex flex-col gap-4 rounded-xl bg-white/2 border border-white/5 p-4">
            {/* Upload / paste outline */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-bold text-white">现有大纲内容</label>
                <label className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded border border-white/10 transition-all ${parsingFile ? "opacity-60 cursor-wait text-gray-400" : "cursor-pointer text-gray-300 hover:bg-white/5 hover:text-white"}`}>
                  {parsingFile ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />}
                  {parsingFile ? "解析中…" : "上传文件"}
                  <input
                    type="file"
                    accept=".txt,.md,.markdown,.json,.csv,.text,.docx,.pdf"
                    className="hidden"
                    disabled={parsingFile}
                    onChange={handleOutlineFile}
                  />
                </label>
              </div>
              {existingOutlineName && (
                <div className="flex items-center gap-2 mb-2 text-[11px] text-primary">
                  <FileText className="h-3 w-3 flex-shrink-0" />
                  <span className="truncate">{existingOutlineName}</span>
                  <button
                    type="button"
                    onClick={clearExistingOutline}
                    title="清除已读取的文件内容"
                    className="ml-auto text-gray-500 hover:text-white transition-colors"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )}
              <textarea
                value={existingOutline}
                onChange={(e) => setExistingOutline(e.target.value)}
                rows={8}
                placeholder="在此粘贴客户已有的策展/布展大纲全文（支持直接粘贴 Word、PDF 复制的文本）。AI 将以此为基础进行整合、补充与优化，并保留其部分/单元划分结构。"
                className="w-full rounded-lg bg-black/20 border border-white/10 px-3 py-2.5 text-[13px] text-gray-200 leading-relaxed resize-y focus:outline-none focus:border-primary/50 placeholder:text-gray-600"
              />
              <p className="text-[10px] text-gray-500 mt-1">
                {existingOutline.trim().length > 0
                  ? `约 ${existingOutline.trim().length} 字`
                  : `支持上传 .txt / .md / .json / .docx / .pdf（单文件 ≤ ${MAX_UPLOAD_MB}MB），或直接粘贴。`}
              </p>
            </div>

            {/* Adjustment weight */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-bold text-white">
                  调整幅度权重：<span className="text-primary ml-1">{reviseWeight}%</span>
                </label>
                {onSaveConfig && (
                  <button
                    type="button"
                    onClick={handleSaveConfig}
                    disabled={savingConfig}
                    title="保存当前现有大纲与调整权重设置"
                    className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded transition-all disabled:opacity-50 text-gray-300 border border-white/10 hover:bg-white/5 hover:text-white"
                  >
                    {savingConfig
                      ? <Loader2 className="h-3 w-3 animate-spin" />
                      : savedTick
                        ? <Check className="h-3 w-3 text-emerald-400" />
                        : <Save className="h-3 w-3" />}
                    {savingConfig ? "保存中..." : savedTick ? "已保存" : "保存设置"}
                  </button>
                )}
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={reviseWeight}
                onChange={(e) => setReviseWeight(Number(e.target.value))}
                className="w-full accent-primary"
              />
              <div className="flex justify-between text-[10px] text-gray-500 mt-1">
                <span>0% 最大限度保留原文（仅查漏补缺、润色）</span>
                <span>100% 允许较大幅度重组优化</span>
              </div>
              <p className="text-[10px] text-gray-500 mt-1.5 leading-relaxed">
                注：无论权重高低，AI 都不会对部分、展示单元的划分结构做大的增删，仅在结构骨架不变的前提下调整内容。
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Section 2: Structure planning */}
      {!useExisting && (
      <div className="border-t border-white/5 pt-6 flex flex-col gap-5">
        {/* Auto-plan toggle */}
        <div className="flex items-start justify-between gap-4 rounded-xl bg-white/2 border border-white/5 p-4">
          <div className="flex-1">
            <span className="text-sm font-bold text-white">部分 / 单元 / 组划分方式</span>
            <p className="text-[11px] text-gray-500 mt-1 leading-relaxed">
              {autoStructure
                ? "AI 自动规划：不指定数量，由 AI 依据生成的内容大纲与布展大纲内容，自动规划各部分、单元、组的数量并匹配内容。"
                : "手动指定：按下方设定的部分/单元/组数量进行划分，生成的内容大纲与布展大纲将匹配到你指定的结构中。"}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoStructure}
            onClick={() => setAutoStructure((v) => !v)}
            title="切换 AI 自动规划 / 手动指定划分"
            className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors ${
              autoStructure ? "bg-primary" : "bg-white/15"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                autoStructure ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        {autoStructure ? (
          <div className="flex items-center gap-2 rounded-lg bg-primary/5 border border-primary/15 px-4 py-3">
            <Sparkles className="h-4 w-4 text-primary flex-shrink-0" />
            <span className="text-[12px] text-gray-300">
              已启用 <span className="text-primary font-semibold">AI 自动规划</span>：部分、单元、组的数量与内容将由 AI 依据策展逻辑自动生成（建议 3-7 个部分，含序厅与尾厅）。
            </span>
            {onSaveConfig && (
              <button
                type="button"
                onClick={handleSaveConfig}
                disabled={savingConfig}
                className="ml-auto flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded transition-all disabled:opacity-50 text-gray-300 border border-white/10 hover:bg-white/5 hover:text-white"
              >
                {savingConfig
                  ? <Loader2 className="h-3 w-3 animate-spin" />
                  : savedTick
                    ? <Check className="h-3 w-3 text-emerald-400" />
                    : <Save className="h-3 w-3" />}
                {savingConfig ? "保存中..." : savedTick ? "已保存" : "保存设置"}
              </button>
            )}
          </div>
        ) : (
        <>
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-bold text-white">
              拟划分部分数量：
              <span className="text-primary ml-1">{areaCount} 个</span>
            </label>
            {onSaveConfig && (
              <button
                type="button"
                onClick={handleSaveConfig}
                disabled={savingConfig}
                title="保存当前部分/单元/组数量设置，下次进入自动恢复"
                className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded transition-all disabled:opacity-50 text-gray-300 border border-white/10 hover:bg-white/5 hover:text-white"
              >
                {savingConfig
                  ? <Loader2 className="h-3 w-3 animate-spin" />
                  : savedTick
                    ? <Check className="h-3 w-3 text-emerald-400" />
                    : <Save className="h-3 w-3" />}
                {savingConfig ? "保存中..." : savedTick ? "已保存" : "保存设置"}
              </button>
            )}
          </div>
          <div className="flex items-center gap-4">
            <input
              type="range"
              min={2}
              max={8}
              value={areaCount}
              onChange={(e) => setAreaCount(Number(e.target.value))}
              className="flex-1 max-w-sm accent-primary"
            />
            <span className="text-xl font-bold text-primary w-6 text-center">{areaCount}</span>
          </div>
        </div>

        {/* Per-area cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {Array.from({ length: areaCount }, (_, areaIdx) => {
            const areaLabel = getAreaLabel(areaIdx, areaCount);

            const unitN = unitCounts[areaIdx] ?? 2;
            const spArr = subPartitionCounts[areaIdx] ?? [];

            return (
              <div key={areaIdx} className="p-3.5 rounded-xl bg-white/2 border border-white/5 flex flex-col gap-3">
                <span className="text-sm font-bold text-primary">{areaLabel}</span>

                {/* Unit count */}
                <div>
                  <label className="text-[11px] text-gray-400 block mb-1">
                    展示单元数量：{unitN} 个
                  </label>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    value={unitN}
                    onChange={(e) => {
                      const next = [...unitCounts];
                      next[areaIdx] = Number(e.target.value);
                      setUnitCounts(next);
                    }}
                    className="w-full accent-primary"
                  />
                </div>

                {/* Per-unit sub-partition sliders */}
                <div className="pl-3 border-l-2 border-white/5 flex flex-col gap-1.5">
                  <span className="text-[10px] text-gray-500">各单元组数量：</span>
                  {Array.from({ length: unitN }, (_, unitIdx) => {
                    const spVal = spArr[unitIdx] ?? 2;
                    const uChNum = CH_NUMS[unitIdx + 1] ?? String(unitIdx + 1);
                    return (
                      <div key={unitIdx}>
                        <label className="text-[10px] text-gray-500 block">
                          第{uChNum}单元 组：{spVal} 个
                        </label>
                        <input
                          type="range"
                          min={1}
                          max={5}
                          value={spVal}
                          onChange={(e) => {
                            const next = subPartitionCounts.map((arr) => [...arr]);
                            if (!next[areaIdx]) next[areaIdx] = [];
                            next[areaIdx][unitIdx] = Number(e.target.value);
                            setSubPartitionCounts(next);
                          }}
                          className="w-full accent-violet-500"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
        </>
        )}
      </div>
      )}

      {/* Generate Button */}
      <div className="border-t border-white/5 pt-5 flex justify-end">
        <button
          type="button"
          onClick={handleGenerate}
          disabled={isGenerating}
          className="px-6 py-3 text-base font-semibold text-white bg-primary disabled:bg-primary/50 rounded-lg shadow-lg shadow-primary/20 hover:bg-primary/95 flex items-center gap-2 transition-all"
        >
          {isGenerating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          {isGenerating ? "AI Agent 生成中..." : "智能生成策划大纲"}
        </button>
      </div>
    </div>
  );
}

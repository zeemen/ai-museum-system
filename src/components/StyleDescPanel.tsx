"use client";

import React, { useState, useEffect } from "react";
import { X } from "lucide-react";
import { STYLE_PRESETS } from "@/lib/stylePresets";
export { STYLE_PRESETS } from "@/lib/stylePresets";
export type { StylePreset } from "@/lib/stylePresets";

interface StyleDescPanelProps {
  value: string;
  onChange: (v: string) => void;
}

export default function StyleDescPanel({ value, onChange }: StyleDescPanelProps) {
  const [activePresetIds, setActivePresetIds] = useState<string[]>([]);

  // Reset chips when value is cleared externally
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset chips when value cleared externally
    if (!value) setActivePresetIds([]);
  }, [value]);

  const togglePreset = (id: string) => {
    const next = activePresetIds.includes(id)
      ? activePresetIds.filter((p) => p !== id)
      : [...activePresetIds, id];
    setActivePresetIds(next);
    const combined = STYLE_PRESETS.filter((p) => next.includes(p.id))
      .map((p) => p.text)
      .join("\n\n");
    onChange(combined);
  };

  const handleClear = () => {
    setActivePresetIds([]);
    onChange("");
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div>
          <label className="text-sm font-bold text-white">
            展陈要求及整体风格细化描述
            {activePresetIds.length > 0 && (
              <span className="text-sm font-normal text-primary ml-2">
                （已选 {activePresetIds.length} 个风格）
              </span>
            )}
          </label>
          <p className="text-[11px] text-gray-500 mt-0.5">
            可多选风格模板组合叠加，选中后可在文本框中自由编辑细化
          </p>
        </div>
        {(value || activePresetIds.length > 0) && (
          <button
            type="button"
            onClick={handleClear}
            className="flex items-center gap-1 text-[11px] text-gray-500 hover:text-gray-300 transition-colors flex-shrink-0"
          >
            <X className="h-3 w-3" />
            清空
          </button>
        )}
      </div>

      {/* Preset chips */}
      <div className="flex flex-wrap gap-2">
        {STYLE_PRESETS.map((preset) => {
          const isActive = activePresetIds.includes(preset.id);
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => togglePreset(preset.id)}
              className={`flex flex-col items-start px-3 py-2 rounded-lg border text-left transition-all ${
                isActive
                  ? "bg-primary/15 border-primary/50 text-white"
                  : "bg-white/2 border-white/5 text-gray-400 hover:border-white/15 hover:text-white"
              }`}
            >
              <span className={`text-sm font-semibold leading-tight ${isActive ? "text-primary" : ""}`}>
                {isActive && <span className="mr-0.5">✓</span>}
                {preset.label}
              </span>
              <span className="text-[10px] text-gray-500 mt-0.5 leading-tight">
                {preset.tags.join(" · ")}
              </span>
            </button>
          );
        })}
      </div>

      <textarea
        className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-background border border-gray-800 text-white focus:outline-none focus:border-primary/50 resize-none leading-relaxed"
        rows={5}
        placeholder="请在此输入整体空间美学要求，或点击上方风格模板快速填入（支持多选叠加）。例如：主色调选用深蓝色与太空灰，墙面采用拉丝不锈钢，需要包含一条流畅的参观环线。"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

"use client";

import React from "react";
import { AlertCircle, Loader2, Save } from "lucide-react";
import AreaStylePanel from "@/components/AreaStylePanel";
import ExhibitionStylePanel from "@/components/ExhibitionStylePanel";
import type { CurationOutlineData } from "@/components/CurationOutlineEditor";
import type { ExhibitionStyleConfig } from "@/lib/exhibitionStyleOptions";

interface DisplayStylePanelProps {
  curationData: CurationOutlineData | null;
  // 各展区智能风格匹配（风格库 + 8 维属性 + 中英双语提示词）
  exhibitionStyle: ExhibitionStyleConfig | null;
  savingExhibitionStyle: boolean;
  onExhibitionStyleChange: (config: ExhibitionStyleConfig) => void;
  onExhibitionStyleSave: (config: ExhibitionStyleConfig) => Promise<void>;
  // 各展区布展风格（各展区/单元/子分区空间风格，编辑后写回策展输出）
  onAreaStyleSave: (data: CurationOutlineData) => Promise<void>;
  savingAreaStyle: boolean;
  // 整体风格细节描述（全局空间设计偏好，驱动后续展示设计生成）
  globalStyleDesc: string;
  savingGlobalStyleDesc: boolean;
  onGlobalStyleDescChange: (text: string) => void;
  onGlobalStyleDescSave: (text: string) => Promise<void>;
}

export default function DisplayStylePanel({
  curationData,
  exhibitionStyle,
  savingExhibitionStyle,
  onExhibitionStyleChange,
  onExhibitionStyleSave,
  onAreaStyleSave,
  savingAreaStyle,
  globalStyleDesc,
  savingGlobalStyleDesc,
  onGlobalStyleDescChange,
  onGlobalStyleDescSave,
}: DisplayStylePanelProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between border-b border-white/5 pb-3">
        <div>
          <h3 className="text-lg font-bold text-white">展示风格配置</h3>
          <p className="text-sm text-gray-500 mt-0.5">为各展区/单元/子分区设定空间风格，并补充整体风格细节，作为全局输入贯穿后续展示设计生成</p>
        </div>
      </div>

      {!curationData && (
        <div className="p-4 rounded-lg bg-red-500/10 text-red-400 border border-red-500/20 text-sm flex items-center gap-2">
          <AlertCircle className="h-4 w-4" />
          请先完成 Stage 01 [策展大纲] 后再配置展示风格。
        </div>
      )}

      {curationData && (
        <>
          {/* 各展区智能风格匹配 — 风格库 + 8 维属性自动匹配 + 中英双语提示词 */}
          {exhibitionStyle && (
            <ExhibitionStylePanel
              curationData={curationData}
              config={exhibitionStyle}
              onChange={onExhibitionStyleChange}
              onSave={onExhibitionStyleSave}
              saving={savingExhibitionStyle}
            />
          )}

          {/* 各展区布展风格 — 各展区/单元/子分区空间风格（自由文本编辑） */}
          <AreaStylePanel
            curationData={curationData}
            onSave={onAreaStyleSave}
            saving={savingAreaStyle}
          />

          {/* 整体风格细节描述 — 全局空间美学偏好，驱动后续展示设计生成 */}
          <div className="glass-panel p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-white/5 pb-2">
              <div>
                <h4 className="text-base font-bold text-white">整体风格细节描述</h4>
                <p className="text-[12px] text-gray-500 mt-0.5">补充说明空间美学方向或设计偏好，将作为全局输入贯穿「空间总体设计」与各专项子 Agent 的生成</p>
              </div>
              <button
                type="button"
                onClick={() => onGlobalStyleDescSave(globalStyleDesc)}
                disabled={savingGlobalStyleDesc}
                className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-primary/80 hover:bg-primary disabled:bg-primary/40 rounded transition-all flex-shrink-0"
              >
                {savingGlobalStyleDesc ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                {savingGlobalStyleDesc ? "保存中..." : "保存"}
              </button>
            </div>
            <textarea
              rows={3}
              value={globalStyleDesc}
              onChange={(e) => onGlobalStyleDescChange(e.target.value)}
              placeholder="例如：科技感强烈，整体偏暗调赛博朋克风格，希望融入中国传统纹样元素，预算偏向高端材料..."
              className="w-full px-3 py-2 text-sm rounded-lg bg-background border border-gray-700 text-white focus:outline-none focus:border-primary/50 placeholder-gray-600 resize-none leading-relaxed"
            />
          </div>
        </>
      )}
    </div>
  );
}

"use client";

import React from "react";
import { FileText, LayoutGrid } from "lucide-react";

// 在各展区/单元/子分区只读展示「内容大纲」与「布展大纲」，
// 作为空间子 Agent 的输入依据，供用户对照查看。
interface NodeOutlineRefProps {
  contentOutline?: string;   // 内容大纲（展示内容与叙事要点）
  content?: string;          // 布展大纲（布展、陈列与空间形式要求）
}

export default function NodeOutlineRef({ contentOutline, content }: NodeOutlineRefProps) {
  const co = (contentOutline ?? "").trim();
  const ct = (content ?? "").trim();
  if (!co && !ct) return null;

  return (
    <div className="flex flex-col gap-1.5 rounded border border-white/8 bg-white/3 p-2">
      {co && (
        <div className="flex flex-col gap-0.5">
          <span className="flex items-center gap-1 text-[10px] font-semibold text-sky-400/80">
            <FileText className="h-2.5 w-2.5" /> 内容大纲
          </span>
          <p className="text-[11px] text-gray-400 leading-relaxed whitespace-pre-wrap">{co}</p>
        </div>
      )}
      {ct && (
        <div className="flex flex-col gap-0.5">
          <span className="flex items-center gap-1 text-[10px] font-semibold text-amber-400/80">
            <LayoutGrid className="h-2.5 w-2.5" /> 布展大纲
          </span>
          <p className="text-[11px] text-gray-400 leading-relaxed whitespace-pre-wrap">{ct}</p>
        </div>
      )}
    </div>
  );
}

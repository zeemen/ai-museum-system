"use client";

import React, { useRef, useState } from "react";
import { Upload, Loader2, FileText, ChevronDown, ChevronUp, X } from "lucide-react";
import { ARCH_DRAWING_LABEL } from "@/lib/docCategories";
import { UnreadBadge, type UploadedFile } from "@/components/ProjectFilesPanel";
import { PARSEABLE_HINT } from "@/lib/uploadFormats";
import { DRAWING_ACCEPT, MAX_DRAWINGS_PER_CALL } from "@/lib/drawingFormats";

interface ArchDrawingPanelProps {
  fileList: UploadedFile[];
  uploading: boolean;
  onUpload: (file: File, docTypeLabel: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export default function ArchDrawingPanel({ fileList, uploading, onUpload, onDelete }: ArchDrawingPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [collapsed, setCollapsed] = useState(false);
  const entries = fileList.filter((f) => f.docTypeLabel === ARCH_DRAWING_LABEL);

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    await onUpload(file, ARCH_DRAWING_LABEL);
  };

  return (
    <div className="glass-panel p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between border-b border-white/5 pb-2 gap-3">
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="flex items-center gap-1.5 group flex-1 text-left min-w-0"
        >
          {collapsed
            ? <ChevronDown className="h-3.5 w-3.5 text-gray-500 group-hover:text-gray-300 flex-shrink-0" />
            : <ChevronUp className="h-3.5 w-3.5 text-gray-500 group-hover:text-gray-300 flex-shrink-0" />}
          <div>
            <h4 className="text-base font-bold text-white">建筑图纸上传</h4>
            <p className="text-[12px] text-gray-500 mt-0.5">
              上传建筑平面图、立面图、剖面图等图纸，作为空间设计的基础依据{entries.length > 0 ? `（已上传 ${entries.length} 份）` : ""}
            </p>
            <p className="text-[11px] text-gray-600 mt-0.5">
              <span className="text-emerald-500/80">.png / .jpg / .webp</span> 会交给视觉模型识读图纸内容（最多 {MAX_DRAWINGS_PER_CALL} 张）；
              <span className="text-amber-500/80">.dwg / .dxf / .svg</span> 原件会完整存档，但当前模型还读不了，
              需要 AI 看懂请先从 CAD 导出图片；.pdf 只能读出文字层。{PARSEABLE_HINT} 则走正文解析。
            </p>
          </div>
        </button>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold text-white bg-primary/80 hover:bg-primary disabled:bg-primary/40 rounded-lg transition-all flex-shrink-0"
        >
          {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
          上传图纸
        </button>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={DRAWING_ACCEPT}
        className="hidden"
        onChange={handleChange}
      />

      {!collapsed && (
        entries.length === 0 ? (
          <p className="text-[12px] text-gray-600 py-1.5">尚未上传建筑图纸，点击右上角「上传图纸」添加。</p>
        ) : (
          <div className="flex flex-col gap-1.5">
            {entries.map((f) => (
              <div key={f.id} className="flex items-center gap-2 text-sm px-2.5 py-1.5 rounded bg-white/2 border border-white/5 group/entry">
                <FileText className="h-3.5 w-3.5 text-gray-500 flex-shrink-0" />
                <span className="text-gray-300 truncate flex-1 min-w-0">{f.name}</span>
                <UnreadBadge file={f} />
                <span className="text-gray-500 text-[11px] flex-shrink-0">{f.size} KB</span>
                <button
                  type="button"
                  onClick={() => onDelete(f.id)}
                  className="flex-shrink-0 opacity-0 group-hover/entry:opacity-100 p-0.5 rounded text-gray-600 hover:text-red-400 hover:bg-red-500/10 transition-all"
                  title="删除"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )
      )}
    </div>
  );
}

"use client";

import React, { useRef, useState } from "react";
import { Upload, Loader2, FileText, Link2, ChevronDown, ChevronUp, CheckCircle2, Plus, X } from "lucide-react";
import { PARSEABLE_ACCEPT, PARSEABLE_HINT } from "@/lib/uploadFormats";
import { usageOf, MAX_PROJECT_TEXT_CHARS, MAX_PROJECT_KB } from "@/lib/uploadQuota";
import { DOC_CATEGORIES, COLOR_CLASSES, ARCH_DRAWING_LABEL } from "@/lib/docCategories";

export interface UploadedFile {
  id: string;
  name: string;
  docTypeLabel?: string;
  size: number;
  url?: string;
  status: string;
  createdAt: string;
  /**
   * 正文是否真的被读取出来了。false 表示这份材料只登记了文件名——
   * 格式不可解析，或解析失败（例如扫描版 PDF）。AI 读不到它的内容。
   */
  hasText?: boolean;
  /** 正文字数。用于算配额用量——正文本身不下发给浏览器。 */
  textChars?: number;
  /** 是否已作为图片存到卷上。图片没有正文，但会交给视觉模型看。 */
  hasImage?: boolean;
}

/**
 * 正文未被读取时的提示。此前这种文件传上去和可解析文件长得一模一样，
 * 用户会以为 AI 已经读到了内容——实际只登记了一个文件名。
 */
export function UnreadBadge({ file }: { file: UploadedFile }) {
  if (file.url) return null;

  // 图片没有正文，但会作为图像交给视觉模型——那是可用内容，不该报警。
  if (file.hasImage) {
    return (
      <span
        className="text-[10px] px-1 py-0.5 rounded bg-sky-500/10 text-sky-300/90 border border-sky-500/20 flex-shrink-0"
        title="已作为图像保存，运行空间设计时会交给视觉模型识读"
      >
        视觉模型可读
      </span>
    );
  }

  if (file.hasText !== false) return null;
  return (
    <span
      className="text-[10px] px-1 py-0.5 rounded bg-amber-500/10 text-amber-400/90 border border-amber-500/20 flex-shrink-0"
      title={`仅登记了文件名，正文未被读取，AI 读不到它的内容。可解析的类型为 ${PARSEABLE_HINT}`}
    >
      未读取正文
    </span>
  );
}

interface ProjectFilesPanelProps {
  sourceDocTypes: string[];
  fileList: UploadedFile[];
  uploading: boolean;
  onUpload: (file: File, docTypeLabel: string) => Promise<void>;
  onAddUrl: (url: string, docTypeLabel: string) => void;
  onDelete: (id: string) => void;
}

export default function ProjectFilesPanel({
  sourceDocTypes,
  fileList,
  uploading,
  onUpload,
  onAddUrl,
  onDelete,
}: ProjectFilesPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [panelCollapsed, setPanelCollapsed] = useState(false);
  const [pendingLabel, setPendingLabel] = useState<string>("");
  const [urlInputLabel, setUrlInputLabel] = useState<string>("");
  const [urlDraft, setUrlDraft] = useState<string>("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    owner: true,
    research: false,
    curation: false,
  });

  const handleFileItemClick = (fullLabel: string) => {
    setPendingLabel(fullLabel);
    inputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !pendingLabel) return;
    e.target.value = "";
    await onUpload(file, pendingLabel);
    setPendingLabel("");
  };

  const handleUrlToggle = (fullLabel: string) => {
    if (urlInputLabel === fullLabel) {
      setUrlInputLabel("");
      setUrlDraft("");
    } else {
      setUrlInputLabel(fullLabel);
      setUrlDraft("");
    }
  };

  const handleUrlConfirm = (fullLabel: string) => {
    const trimmed = urlDraft.trim();
    if (!trimmed) return;
    onAddUrl(trimmed, fullLabel);
    setUrlInputLabel("");
    setUrlDraft("");
  };

  const filesByLabel = fileList.reduce<Record<string, UploadedFile[]>>((acc, f) => {
    const key = f.docTypeLabel ?? "其他";
    return { ...acc, [key]: [...(acc[key] ?? []), f] };
  }, {});

  const knownLabels = new Set<string>(
    DOC_CATEGORIES.flatMap(cat => cat.docs.map(doc => `[${cat.label}] ${doc.label}`))
  );
  const unmatchedFiles = fileList.filter(f => {
    const key = f.docTypeLabel ?? "其他";
    // 建筑图纸 已迁至 02 展示空间，左侧资料中心不再展示
    return !knownLabels.has(key) && key !== ARCH_DRAWING_LABEL;
  });

  return (
    <div className="glass-panel p-5 flex flex-col gap-4">
      <button
        type="button"
        onClick={() => setPanelCollapsed((v) => !v)}
        className="flex items-center justify-between border-b border-white/5 pb-2 group w-full text-left"
      >
        <h3 className="text-base font-bold text-white">项目资料中心</h3>
        {panelCollapsed
          ? <ChevronDown className="h-4 w-4 text-gray-500 group-hover:text-gray-300 transition-colors flex-shrink-0" />
          : <ChevronUp className="h-4 w-4 text-gray-500 group-hover:text-gray-300 transition-colors flex-shrink-0" />
        }
      </button>

      {!panelCollapsed && (
      <>
      <input
        ref={inputRef}
        type="file"
        accept={`${PARSEABLE_ACCEPT},.doc,.png,.jpg,.jpeg,.pptx`}
        className="hidden"
        onChange={handleFileChange}
      />

      {uploading && (
        <div className="flex items-center gap-2 text-sm text-primary py-1">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>文件解析中...</span>
        </div>
      )}

      {(() => {
        const used = usageOf(fileList);
        const textPct = Math.min(100, Math.round((used.textChars / MAX_PROJECT_TEXT_CHARS) * 100));
        const tight = textPct >= 80;
        return (
          <div className="flex items-center gap-2 text-[11px] mb-1.5">
            <span className="text-gray-500 flex-shrink-0">资料用量</span>
            <div className="h-1 flex-1 max-w-[160px] bg-white/10 rounded overflow-hidden">
              <div
                className={`h-full ${tight ? "bg-amber-500" : "bg-emerald-500/70"}`}
                style={{ width: `${textPct}%` }}
              />
            </div>
            <span className={tight ? "text-amber-500" : "text-gray-500"}>
              正文 {used.textChars.toLocaleString()} / {MAX_PROJECT_TEXT_CHARS.toLocaleString()} 字
            </span>
            <span className="text-gray-600">
              · 容量 {(used.kb / 1024).toFixed(1)} / {(MAX_PROJECT_KB / 1024).toFixed(0)} MB
            </span>
            <span className="text-gray-600" title="正文会被注入 AI 提示词，并按生成批次重复发送，因此直接决定调用成本">
              （正文越多，每次生成的调用成本越高）
            </span>
          </div>
        );
      })()}
      <p className="text-[11px] text-gray-600 leading-relaxed">
        {PARSEABLE_HINT} 会被读取正文供 AI 使用；建筑图纸请传到下方「建筑图纸上传」，图片会交给视觉模型识读；其余格式（.doc/.pptx）仅登记文件名。
      </p>

      <div className="flex flex-col gap-2">
        {DOC_CATEGORIES.map((cat) => {
          const colors = COLOR_CLASSES[cat.color];
          const isExpanded = !!expanded[cat.key];

          return (
            <div key={cat.key} className="rounded-lg border border-white/5 overflow-hidden">
              <button
                type="button"
                onClick={() => setExpanded((prev) => ({ ...prev, [cat.key]: !prev[cat.key] }))}
                className="w-full flex items-center justify-between px-3 py-2 bg-white/2 hover:bg-white/4 transition-all"
              >
                <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold border ${colors.badge}`}>
                  {cat.label}
                </span>
                {isExpanded
                  ? <ChevronUp className="h-3 w-3 text-gray-500" />
                  : <ChevronDown className="h-3 w-3 text-gray-500" />}
              </button>

              {isExpanded && (
                <div className="flex flex-col divide-y divide-white/3">
                  {cat.docs.map((doc) => {
                    const fullLabel = `[${cat.label}] ${doc.label}`;
                    const isSelected = sourceDocTypes.includes(fullLabel);
                    const entries = filesByLabel[fullLabel] ?? [];
                    const isUrl = doc.inputType === "url";
                    const showUrlInput = urlInputLabel === fullLabel;

                    return (
                      <div key={doc.id} className="flex flex-col gap-1 px-3 py-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {isSelected && (
                              <CheckCircle2 className="h-3 w-3 text-emerald-400 flex-shrink-0" />
                            )}
                            <span className={`text-sm truncate ${isSelected ? "text-white" : "text-gray-400"}`}>
                              {doc.label}
                            </span>
                            {entries.length > 0 && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/20 text-primary font-semibold flex-shrink-0">
                                {entries.length}
                              </span>
                            )}
                          </div>

                          {isUrl ? (
                            <button
                              type="button"
                              onClick={() => handleUrlToggle(fullLabel)}
                              className={`flex items-center gap-1 text-[11px] px-2 py-1 rounded transition-all flex-shrink-0 ${
                                showUrlInput ? "bg-emerald-500/15 text-emerald-300" : colors.uploadBtn
                              }`}
                            >
                              <Link2 className="h-2.5 w-2.5" />
                              添加链接
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleFileItemClick(fullLabel)}
                              disabled={uploading}
                              className={`flex items-center gap-1 text-[11px] px-2 py-1 rounded transition-all flex-shrink-0 ${colors.uploadBtn} disabled:opacity-40`}
                            >
                              <Upload className="h-2.5 w-2.5" />
                              上传
                            </button>
                          )}
                        </div>

                        {/* URL inline input */}
                        {isUrl && showUrlInput && (
                          <div className="flex items-center gap-1.5 pl-1 mt-0.5">
                            <input
                              type="url"
                              autoFocus
                              placeholder="https://example.com"
                              value={urlDraft}
                              onChange={(e) => setUrlDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") handleUrlConfirm(fullLabel);
                                if (e.key === "Escape") { setUrlInputLabel(""); setUrlDraft(""); }
                              }}
                              className="flex-1 min-w-0 px-2 py-1 text-[11px] rounded bg-background border border-gray-700 text-white focus:outline-none focus:border-emerald-500/50 placeholder-gray-600"
                            />
                            <button
                              type="button"
                              onClick={() => handleUrlConfirm(fullLabel)}
                              disabled={!urlDraft.trim()}
                              className="flex-shrink-0 p-1 rounded bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 disabled:opacity-40 transition-all"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                        )}

                        {/* Entries (files or URLs) */}
                        {entries.map((f) => (
                          <div key={f.id} className="flex items-center gap-1.5 pl-4 text-[11px] text-gray-500 group/entry">
                            {f.url ? (
                              <>
                                <Link2 className="h-2.5 w-2.5 flex-shrink-0" />
                                <a
                                  href={f.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="truncate text-emerald-400 hover:text-emerald-300 hover:underline flex-1 min-w-0"
                                >
                                  {f.name}
                                </a>
                              </>
                            ) : (
                              <>
                                <FileText className="h-2.5 w-2.5 flex-shrink-0" />
                                <span className="truncate flex-1 min-w-0">{f.name}</span>
                                <UnreadBadge file={f} />
                                <span className="flex-shrink-0">{f.size} KB</span>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => onDelete(f.id)}
                              className="flex-shrink-0 opacity-0 group-hover/entry:opacity-100 p-0.5 rounded text-gray-600 hover:text-red-400 hover:bg-red-500/10 transition-all"
                              title="删除"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {unmatchedFiles.length > 0 && (
        <div className="border-t border-white/5 pt-3 flex flex-col gap-1.5">
          <span className="text-[11px] text-gray-500 font-semibold">其他上传文件</span>
          {unmatchedFiles.map((f) => (
            <div key={f.id} className="flex items-center gap-2 text-sm px-2 py-1.5 rounded bg-white/2 border border-white/5 group/entry">
              {f.docTypeLabel && f.docTypeLabel !== "其他" && (
                <span className="text-[10px] text-gray-600 flex-shrink-0 truncate max-w-[80px]">{f.docTypeLabel}</span>
              )}
              <span className="text-gray-300 truncate flex-1 min-w-0">{f.name}</span>
              <UnreadBadge file={f} />
              <span className="text-gray-500 flex-shrink-0">{f.size} KB</span>
              <button
                type="button"
                onClick={() => onDelete(f.id)}
                className="flex-shrink-0 opacity-0 group-hover/entry:opacity-100 p-0.5 rounded text-gray-600 hover:text-red-400 hover:bg-red-500/10 transition-all"
                title="删除"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
      </>
      )}
    </div>
  );
}

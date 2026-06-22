"use client";

import React, { useRef, useEffect, useState } from "react";
import { Activity, Loader2, ChevronDown, ChevronUp, Terminal, X, CheckCircle2, AlertCircle } from "lucide-react";

interface AgentMonitorPanelProps {
  logs: string[];
  streamingText?: string;
  isRunning: boolean;
  runningLabel?: string;
  onClearLogs?: () => void;
}

function classifyLog(text: string): "error" | "success" | "active" | "default" {
  const t = text.toLowerCase();
  if (t.includes("失败") || t.includes("错误") || t.includes("error") || t.includes("exception")) return "error";
  if (t.includes("完成") || t.includes("成功") || t.includes("done") || t.includes("已应用")) return "success";
  if (t.includes("启动") || t.includes("运行") || t.includes("start") || t.includes("正在")) return "active";
  return "default";
}

const LOG_COLOR: Record<string, string> = {
  error:   "text-red-400",
  success: "text-emerald-400",
  active:  "text-indigo-300",
  default: "text-gray-400",
};

export default function AgentMonitorPanel({
  logs,
  streamingText = "",
  isRunning,
  runningLabel,
  onClearLogs,
}: AgentMonitorPanelProps) {
  const [collapsed, setCollapsed] = useState(false);
  const logEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll logs to bottom on new entries
  useEffect(() => {
    if (!collapsed) {
      logEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [logs, collapsed]);

  // Expand automatically when a run starts
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync UI to isRunning prop change
    if (isRunning) setCollapsed(false);
  }, [isRunning]);

  const hasContent = logs.length > 0 || isRunning;

  return (
    <div className="glass-panel overflow-hidden">
      {/* Header */}
      <div
        className="flex items-center gap-2 px-3 py-2.5 cursor-pointer select-none"
        onClick={() => setCollapsed((v) => !v)}
      >
        <div className={`flex items-center justify-center w-5 h-5 rounded ${isRunning ? "text-primary" : "text-gray-500"}`}>
          {isRunning
            ? <Activity className="h-3.5 w-3.5 animate-pulse" />
            : <Terminal className="h-3.5 w-3.5" />
          }
        </div>
        <span className="flex-1 text-[12px] font-bold text-gray-300 uppercase tracking-wider">
          大模型运行监控
        </span>
        {isRunning && (
          <span className="flex items-center gap-1 text-[10px] font-semibold text-primary bg-primary/10 px-1.5 py-0.5 rounded-full border border-primary/20">
            <Loader2 className="h-2.5 w-2.5 animate-spin" />
            运行中
          </span>
        )}
        {!isRunning && logs.length > 0 && (
          <span className="text-[10px] text-gray-600">{logs.length} 条</span>
        )}
        {collapsed
          ? <ChevronDown className="h-3.5 w-3.5 text-gray-600 ml-1" />
          : <ChevronUp className="h-3.5 w-3.5 text-gray-600 ml-1" />
        }
      </div>

      {/* Body */}
      {!collapsed && (
        <div className="px-3 pb-3 flex flex-col gap-2">
          {/* Running label */}
          {isRunning && runningLabel && (
            <div className="flex items-center gap-1.5 text-[11px] text-primary font-semibold px-2 py-1 rounded bg-primary/8 border border-primary/15">
              <Loader2 className="h-3 w-3 animate-spin flex-shrink-0" />
              {runningLabel}
            </div>
          )}

          {/* Idle state */}
          {!isRunning && !hasContent && (
            <div className="py-4 text-center text-[11px] text-gray-600">
              暂无运行记录
            </div>
          )}

          {/* Log area */}
          {logs.length > 0 && (
            <div className="relative">
              <div className="h-44 overflow-y-auto font-mono text-[10.5px] bg-black/50 rounded border border-white/5 p-2.5 flex flex-col gap-0.5">
                {logs.map((line, i) => {
                  const kind = classifyLog(line);
                  return (
                    <div key={i} className={`leading-relaxed flex gap-1.5 ${LOG_COLOR[kind]}`}>
                      {kind === "error" && <AlertCircle className="h-3 w-3 flex-shrink-0 mt-[1px]" />}
                      {kind === "success" && <CheckCircle2 className="h-3 w-3 flex-shrink-0 mt-[1px]" />}
                      {(kind === "active" || kind === "default") && (
                        <span className="text-gray-700 flex-shrink-0">›</span>
                      )}
                      <span>{line}</span>
                    </div>
                  );
                })}
                <div ref={logEndRef} />
              </div>

              {/* Clear button */}
              {onClearLogs && !isRunning && (
                <button
                  onClick={(e) => { e.stopPropagation(); onClearLogs(); }}
                  className="absolute top-1.5 right-1.5 p-0.5 text-gray-600 hover:text-gray-400 hover:bg-white/5 rounded transition-colors"
                  title="清除日志"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          )}

          {/* Streaming text preview */}
          {streamingText && (
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-1 text-[10px] text-emerald-400/80 font-semibold">
                <Loader2 className="h-2.5 w-2.5 animate-spin" />
                实时输出 · {streamingText.length} 字符
              </div>
              <div className="max-h-28 overflow-y-auto font-mono text-[10px] text-emerald-300/60 bg-black/50 p-2 rounded border border-emerald-500/10 leading-relaxed break-all whitespace-pre-wrap">
                {streamingText}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

"use client";

// 版本变更记录与内容回滚的弹层。
import type { AgentOutput } from "@/lib/db";


/** {@link AgentOutput} 加上界面会读的版本元信息字段。 */
export type VersionEntry = AgentOutput & {
  version?: number;
  comment?: string;
  createdAt?: string;
};

interface VersionComparePanelProps {
  versions: VersionEntry[];
  onClose: () => void;
}

export default function VersionComparePanel({ versions, onClose }: VersionComparePanelProps) {
  return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="glass-panel w-full max-w-3xl flex flex-col max-h-[85vh] bg-slate-900 border-gray-800 shadow-2xl">
            <div className="p-5 border-b border-white/5 flex items-center justify-between">
              <h3 className="text-base font-bold text-white">版本变更记录与内容回滚</h3>
              <button
                onClick={() => onClose()}
                className="text-gray-400 hover:text-white px-2 py-1 rounded text-sm hover:bg-white/5"
              >
                关闭
              </button>
            </div>
            <div className="p-5 overflow-y-auto flex-1 flex flex-col gap-4">
              {versions.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-12">暂无版本历史记录，多次生成与人工修改将自动保存版本。</p>
              ) : (
                versions.map((ver) => (
                  <div key={ver.id} className="p-4 rounded bg-white/2 border border-white/5 flex flex-col gap-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold text-primary">版本 v{ver.version}</span>
                      <span className="text-[11px] text-gray-500">{new Date(ver.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="text-sm text-gray-300 italic">备注: {ver.comment}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
  );
}

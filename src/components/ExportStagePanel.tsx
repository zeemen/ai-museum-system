"use client";

// Stage 08「方案导出」：Word / Excel 两个导出入口。
// 从 page.tsx 拆出；对外只依赖项目 id 与 07 的合成结果。
import { AlertCircle, Download, FileSpreadsheet, FileText } from "lucide-react";
import type { SpSynthResult } from "@/lib/promptSubPartitionRunner";

interface ExportStagePanelProps {
  projectId: string;
  /** 07 的合成结果；为空时提示导出的 Excel 里四平台提示词列会是空白。 */
  synthOut: Record<string, SpSynthResult>;
}

export default function ExportStagePanel({ projectId, synthOut }: ExportStagePanelProps) {
  return (
        <div className="flex flex-col gap-6">
          <div className="border-b border-white/5 pb-3">
            <h3 className="text-lg font-bold text-white flex items-center gap-1.5">
              整合方案一键导出
            </h3>
            <p className="text-sm text-gray-500 mt-1">下载 Word 格式策展大纲与 Excel 格式组空间设计 Prompt 矩阵</p>
          </div>

          {Object.keys(synthOut).length === 0 && (
            <div className="p-4 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20 text-sm flex items-center gap-2">
              <AlertCircle className="h-4 w-4" />
              提示：07 Prompt 集成尚未合成，您依然可以导出，但 Excel 中四平台提示词列将为空白。
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-6">
            {/* Word document docx export */}
            <div className="p-6 rounded-xl bg-white/2 border border-white/5 flex flex-col gap-4 items-center text-center">
              <div className="h-16 w-16 rounded-full bg-blue-500/10 text-blue-400 flex items-center justify-center mb-1">
                <FileText className="h-8 w-8" />
              </div>
              <div>
                <h4 className="text-base font-bold text-white">展馆概念策划方案报告 (.docx)</h4>
                <p className="text-sm text-gray-500 mt-1 max-w-xs">包含策展定位、内容大纲、布展清单、以及 6 个子 Agent 输出的建筑动线和灯光等空间说明。</p>
              </div>
              <a
                href={`/api/projects/${projectId}/export?format=word`}
                download
                className="px-6 py-2.5 text-sm font-semibold text-white bg-primary rounded-lg shadow-lg hover:bg-primary/95 flex items-center gap-1.5 mt-2 transition-all"
              >
                <Download className="h-4 w-4" />
                导出 Word 报告文档
              </a>
            </div>

            {/* Excel spreadsheets xlsx export */}
            <div className="p-6 rounded-xl bg-white/2 border border-white/5 flex flex-col gap-4 items-center text-center">
              <div className="h-16 w-16 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center mb-1">
                <FileSpreadsheet className="h-8 w-8" />
              </div>
              <div>
                <h4 className="text-base font-bold text-white">效果图 7 Part Prompt 表格 (.xlsx)</h4>
                <p className="text-sm text-gray-500 mt-1 max-w-xs">将各个分部分、单元的 7 维度特征集成表打包，并内置适配 Midjourney、SD 等引擎的生图渲染词。</p>
              </div>
              <a
                href={`/api/projects/${projectId}/export?format=excel`}
                download
                className="px-6 py-2.5 text-sm font-semibold text-white bg-accent rounded-lg shadow-lg hover:bg-accent/95 flex items-center gap-1.5 mt-2 transition-all"
              >
                <Download className="h-4 w-4" />
                导出 Excel 组 Prompt 矩阵
              </a>
            </div>
          </div>
        </div>
  );
}

"use client";

// 各阶段底部的「人工审核与版本管理」条：评分 + 批注 + 打开版本对比。
// 导出阶段不显示，由调用方控制。
import React from "react";
import { CheckCircle2, Lock, Star } from "lucide-react";

interface ReviewFeedbackBarProps {
  rating: number;
  comment: string;
  onRatingChange: (rating: number) => void;
  onCommentChange: (comment: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onOpenVersions: () => void;
}

export default function ReviewFeedbackBar({
  rating,
  comment,
  onRatingChange,
  onCommentChange,
  onSubmit,
  onOpenVersions,
}: ReviewFeedbackBarProps) {
  return (
        <div className="mt-8 border-t border-white/5 pt-6 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h4 className="text-base font-bold text-white flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              人机协同：人工审核与版本管理
            </h4>
            <button
              onClick={onOpenVersions}
              className="text-sm text-primary hover:text-white transition-colors"
            >
              查看历史生成版本对比
            </button>
          </div>

          <form onSubmit={onSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-5 items-end bg-white/2 p-4 rounded-xl border border-white/5">
            <div className="flex flex-col gap-1.5 md:col-span-1">
              <label className="text-sm text-gray-400">方案质量评分</label>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => onRatingChange(star)}
                    className="p-0.5 text-amber-400"
                  >
                    <Star className={`h-5 w-5 ${rating >= star ? "fill-amber-400" : ""}`} />
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5 md:col-span-2">
              <label className="text-sm text-gray-400">修改批注或反馈建议</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="在此处填写对当前阶段 AI 方案的优化建议，锁定后即可向下游流转"
                  value={comment}
                  onChange={(e) => onCommentChange(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm rounded bg-background border border-gray-800 text-white focus:outline-none focus:border-primary/50"
                />
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-primary rounded shadow-md hover:bg-primary/95 transition-all flex items-center gap-1.5"
                >
                  <Lock className="h-3.5 w-3.5" />
                  审核锁定通过
                </button>
              </div>
            </div>
          </form>
        </div>
  );
}

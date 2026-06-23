export interface DocItem {
  id: string;
  label: string;
  inputType?: "file" | "url"; // defaults to "file"
}

export interface DocCategory {
  key: string;
  label: string;
  color: string;
  docs: DocItem[];
}

export const DOC_CATEGORIES: DocCategory[] = [
  {
    key: "owner",
    label: "业主提供",
    color: "blue",
    docs: [
      { id: "owner_brief",       label: "项目基本情况书" },
      { id: "owner_tender",      label: "招标文件" },
      { id: "owner_task",        label: "设计任务书" },
      { id: "owner_reference",   label: "客户提供参考资料" },
      { id: "owner_requirement", label: "甲方意见与要求说明" },
    ],
  },
  {
    key: "research",
    label: "资料收集整理",
    color: "emerald",
    docs: [
      { id: "res_case",     label: "同类展馆参考案例" },
      { id: "res_industry", label: "行业背景研究报告" },
      { id: "res_culture",  label: "城市/地方文化研究资料" },
      { id: "res_audience", label: "目标受众调研分析" },
      { id: "res_compete",  label: "竞品/竞争项目分析" },
      { id: "res_archive",  label: "历史资料与图像档案" },
      { id: "res_outline",  label: "现有内容大纲" },
      { id: "res_unit",     label: "部分或单元资料" },
      { id: "res_website",  label: "网站链接", inputType: "url" },
    ],
  },
  {
    key: "curation",
    label: "策展方法",
    color: "violet",
    docs: [
      { id: "cur_concept",  label: "展馆策展理念文档" },
      { id: "cur_method",   label: "策展方法论手册" },
      { id: "cur_standard", label: "展示设计规范标准" },
      { id: "cur_brand",    label: "品牌/VI 视觉指引" },
      { id: "cur_prompt",   label: "提示词框架参考文档" },
    ],
  },
];

export const COLOR_CLASSES: Record<string, { badge: string; chip: string; chipActive: string; uploadBtn: string }> = {
  blue: {
    badge:      "bg-blue-500/10 text-blue-400 border-blue-500/20",
    chip:       "border-white/5 text-gray-400 hover:border-blue-400/30 hover:text-blue-300",
    chipActive: "bg-blue-500/15 border-blue-400/50 text-blue-200",
    uploadBtn:  "text-blue-400 hover:text-blue-200 hover:bg-blue-500/10",
  },
  emerald: {
    badge:      "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    chip:       "border-white/5 text-gray-400 hover:border-emerald-400/30 hover:text-emerald-300",
    chipActive: "bg-emerald-500/15 border-emerald-400/50 text-emerald-200",
    uploadBtn:  "text-emerald-400 hover:text-emerald-200 hover:bg-emerald-500/10",
  },
  violet: {
    badge:      "bg-violet-500/10 text-violet-400 border-violet-500/20",
    chip:       "border-white/5 text-gray-400 hover:border-violet-400/30 hover:text-violet-300",
    chipActive: "bg-violet-500/15 border-violet-400/50 text-violet-200",
    uploadBtn:  "text-violet-400 hover:text-violet-200 hover:bg-violet-500/10",
  },
};

// 建筑图纸上传已迁至「02 展示空间」首个模块；保留原标签以兼容历史文件。
export const ARCH_DRAWING_LABEL = "[业主提供] 建筑图纸";

/** Resolve human-readable doc type label from a doc id */
export function resolveDocLabel(id: string): string {
  for (const cat of DOC_CATEGORIES) {
    const doc = cat.docs.find((d) => d.id === id);
    if (doc) return `[${cat.label}] ${doc.label}`;
  }
  return id;
}

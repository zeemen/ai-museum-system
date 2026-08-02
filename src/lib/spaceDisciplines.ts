// 空间总体设计（原「主案设计」）— 归属 Stage 02 展示空间，独立于展示设计子学科
export const MASTER_DISCIPLINE = {
  id: "master_design", label: "空间总体设计", role: "空间总体设计师", color: "blue",
} as const;

// Stage 06 展示设计 — 5 个专项子 Agent
export const DISPLAY_DISCIPLINES = [
  { id: "exhibit_design", label: "展品展项",   role: "展品展项陈列设计师",   color: "purple" },
  { id: "wall_design",    label: "展立面",     role: "展立面材质造型设计师", color: "amber"  },
  { id: "graphic_design", label: "展示平面",   role: "展示平面图形设计师",   color: "rose"   },
  { id: "digital_design", label: "多媒体互动", role: "多媒体互动系统设计师", color: "cyan"   },
  { id: "lighting_design", label: "灯光照明",  role: "灯光照明专项设计师",   color: "yellow" },
] as const;

// 全部子 Agent（运行器、RAG、导出按 id 索引，顺序无关）
export const SPACE_DISCIPLINES = [MASTER_DISCIPLINE, ...DISPLAY_DISCIPLINES] as const;

export type DisciplineId = typeof SPACE_DISCIPLINES[number]["id"];

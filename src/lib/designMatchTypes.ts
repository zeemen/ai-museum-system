// Client-safe — no server imports
//
// 04 展示设计各子 Agent（展品展项 / 展立面 / 平面图形 / 多媒体互动 / 灯光照明）
// 共享的「AI 智能匹配 + 资料上传」基础类型与通用工具。各子 Agent 的组配置
// 结构一致（areas → units → subPartitions[字段数组 + custom]），故匹配的提示词
// 构建、菜单库清单、结果校验均可复用。

import { effectiveSubPartitions } from "./effectiveSubPartitions";
import type { CurationData, CurationArea, CurationUnit } from "./curationTypes";

// 模块级上传资料（如展品展项清单、材质样册、点位表等）。
export interface UploadedMaterial {
  name: string;
  text: string;
  // For image materials (png/jpg/jpeg/webp): base64 payload (with or without
  // the `data:<mime>;base64,` prefix) + mime type. When present the call is
  // routed to the multimodal "visual" model and the image is sent to it.
  imageBase64?: string;
  mimeType?: string;
  /**
   * 图片在卷上的相对路径（相对 data/）。新上传的图片走这个字段，
   * imageBase64 仅为兼容早期写法保留——两者都存在时以 imagePath 为准。
   */
  imagePath?: string;
}

// 单个配置组的描述：字段名、中文标题、最大可选数、菜单库选项。
export interface MatchGroup {
  field: string;
  title: string;
  max: number;
  options: Array<{ id: string; label: string; desc: string }>;
}

// 将上传资料拼接为提示词文本（限制总长度，避免超长）。
export function formatMaterialsForPrompt(materials?: UploadedMaterial[], max = 4000): string {
  if (!materials?.length) return "";
  const joined = materials
    .map((m) => `# ${m.name}\n${m.text}`)
    .join("\n\n")
    .trim();
  return joined.length > max ? joined.slice(0, max) + "\n…（内容过长已截断）" : joined;
}

// 供 AI 匹配提示词使用的菜单库清单（id + 标签 + 释义）。
export function optionLibraryText(groups: MatchGroup[]): string {
  return groups.map((g) => {
    const items = g.options.map((o) => `${o.id} ${o.label}（${o.desc}）`).join("；");
    const limit = g.max === 1 ? "单选" : `最多选 ${g.max} 项`;
    return `${g.field.toUpperCase()} ${g.title}（${limit}）: ${items}`;
  }).join("\n");
}

// 为匹配输出构建 JSON 骨架（含每个有效组的各字段占位）。
export function buildMatchSkeleton(curationData: CurationData, groups: MatchGroup[]): string {
  const areas: CurationArea[] = curationData.areas ?? [];
  const fieldStub = `{ ${groups.map((g) => `"${g.field}": []`).join(", ")}, "custom": "" }`;
  return "{\n  \"areas\": {\n" + areas.map((area) => {
    const unitEntries = (area.units ?? []).map((unit: CurationUnit) => {
      const spEntries = effectiveSubPartitions(unit)
        .map((sp) => `            "${sp.id}": ${fieldStub}`)
        .join(",\n");
      return `        "${unit.id}": {\n          "subPartitions": {\n${spEntries}\n          }\n        }`;
    }).join(",\n");
    return `      "${area.id}": {\n        "units": {\n${unitEntries}\n        }\n      }`;
  }).join(",\n") + "\n  }\n}";
}

// 单元级骨架（顶部设计等「只划分到单元」的学科）：每个单元一套字段，不下钻组。
export function buildUnitMatchSkeleton(curationData: CurationData, groups: MatchGroup[]): string {
  const areas: CurationArea[] = curationData.areas ?? [];
  const fieldStub = `{ ${groups.map((g) => `"${g.field}": []`).join(", ")}, "custom": "" }`;
  return "{\n  \"areas\": {\n" + areas.map((area) => {
    const unitEntries = (area.units ?? [])
      .map((unit) => `        "${unit.id}": ${fieldStub}`)
      .join(",\n");
    return `      "${area.id}": {\n        "units": {\n${unitEntries}\n        }\n      }`;
  }).join(",\n") + "\n  }\n}";
}

// 把 AI 返回的某组选择裁剪为合法值（校验 id 存在性 + 限制数量），并保留 custom。
export function sanitizeMatchNode(
  raw: Record<string, unknown> | null | undefined,
  groups: MatchGroup[]
): Record<string, string[] | string> {
  const out: Record<string, string[] | string> = {};
  for (const g of groups) {
    const value = raw?.[g.field];
    const ids = Array.isArray(value)
      ? (value as unknown[]).filter(
          (id): id is string => typeof id === "string" && g.options.some((o) => o.id === id)
        )
      : [];
    out[g.field] = [...new Set(ids)].slice(0, g.max);
  }
  const customRaw = raw?.custom;
  const custom = typeof customRaw === "string" ? customRaw.trim() : "";
  if (custom) out.custom = custom;
  return out;
}

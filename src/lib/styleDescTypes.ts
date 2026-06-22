// Client-safe — no server imports
import { STYLE_PRESETS } from "./stylePresets";
import type { CurationData } from "./curationTypes";

export interface NodeStyleDesc {
  presetIds: string[];
  customText: string;
}

export interface UnitStyleDescNode {
  style: NodeStyleDesc;
  subPartitions: Record<string, NodeStyleDesc>;
}

export interface AreaStyleDescNode {
  style: NodeStyleDesc;
  units: Record<string, UnitStyleDescNode>;
}

export interface StyleDescConfig {
  areas: Record<string, AreaStyleDescNode>;
}

export function buildDefaultStyleDescConfig(curationData: CurationData): StyleDescConfig {
  const areas: Record<string, AreaStyleDescNode> = {};
  for (const area of (curationData?.areas ?? [])) {
    const units: Record<string, UnitStyleDescNode> = {};
    for (const unit of (area.units ?? [])) {
      const subPartitions: Record<string, NodeStyleDesc> = {};
      for (const sp of (unit.subPartitions ?? [])) {
        subPartitions[sp.id] = { presetIds: [], customText: "" };
      }
      units[unit.id] = { style: { presetIds: [], customText: "" }, subPartitions };
    }
    areas[area.id] = { style: { presetIds: [], customText: "" }, units };
  }
  return { areas };
}

export function getNodeStyleText(node: NodeStyleDesc): string {
  const presetTexts = STYLE_PRESETS
    .filter(p => node.presetIds.includes(p.id))
    .map(p => p.text)
    .join("\n\n");
  return [presetTexts, node.customText].filter(Boolean).join("\n\n");
}

export function hasAnyStyle(config: StyleDescConfig): boolean {
  return Object.values(config.areas).some(area => {
    if (getNodeStyleText(area.style)) return true;
    return Object.values(area.units).some(unit => {
      if (getNodeStyleText(unit.style)) return true;
      return Object.values(unit.subPartitions).some(sp => !!getNodeStyleText(sp));
    });
  });
}

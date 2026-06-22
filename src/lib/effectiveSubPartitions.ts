// Client-safe — no server imports
import type { CurationUnit, CurationSubPartition } from "./curationTypes";
//
// 「单一组视同单元」规则：
//  · 单元未再细分（subPartitions 为空）→ 单元自身视作唯一组，其 id 等于单元 id。
//  · 单元仅有 1 个组 → 该组即视同单元（标记 isUnitWhole=true），
//    沿用该组自身的 id 与内容（保持既有配置 key 不变），不再作为「单元下的一个细分」。
//  · 单元有 ≥2 个组 → 各组按真实细分处理（isUnitWhole=false）。
// 各展示设计子 Agent（展品展项 / 展立面 / 平面 / 多媒体 / 灯光）与 06 提示词注入、
// AI 匹配均以「有效组」为最小配置粒度，故此规则在各执行步骤的参数/配置传递中统一生效。

export interface EffectiveSubPartition {
  id: string;
  title: string;
  content?: string;
  contentOutline?: string;
  style?: string;
  isUnitWhole: boolean; // true 表示该「组」实为单元整体（单元未细分，或仅有单一组）
}

export function effectiveSubPartitions(unit: CurationUnit): EffectiveSubPartition[] {
  const sps: CurationSubPartition[] = unit?.subPartitions ?? [];

  // 仅有 1 个组：视同单元整体，但沿用该组自身 id / 内容（保持配置 key 不变）。
  if (sps.length === 1) {
    const sp = sps[0];
    return [
      {
        id: sp.id,
        title: sp.title,
        content: sp.content,
        contentOutline: sp.contentOutline,
        style: sp.style,
        isUnitWhole: true,
      },
    ];
  }

  if (sps.length > 1) {
    return sps.map((sp) => ({
      id: sp.id,
      title: sp.title,
      content: sp.content,
      contentOutline: sp.contentOutline,
      style: sp.style,
      isUnitWhole: false,
    }));
  }

  // 单元未细分 → 单元自身视同组（id 沿用单元 id）
  return [
    {
      id: unit.id,
      title: unit.title,
      content: unit.content,
      contentOutline: unit.contentOutline,
      style: unit.style,
      isUnitWhole: true,
    },
  ];
}

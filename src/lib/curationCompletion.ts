/**
 * 判定整馆的 07 提示词是否已全部合成——项目能否标记为「已归档」的唯一依据。
 *
 * 背景：07 改成按组逐个运行之后，原先在 agentRunner 里那条「跑完
 * prompt_integration 就把项目置为 completed」失去了落点（随 5fa70f8 删除），
 * 项目一直停在 "prompting"，首页的「已归档」计数永远是 0。
 *
 * 不能改成「跑完任意一组就置位」：首页把 completed 当作已归档来计数，
 * 跑完第一个组就归档会让这个数字虚高，比不置位更糟。
 *
 * 期望集合一律用 effectiveSubPartitions 推导，不自己数 unit.subPartitions——
 * 「单元未细分」与「仅有单一组」两种情况下组 id 的取法有专门规则（见该模块注释），
 * 重新推导必然走样，而走样的表现是「永远差一个、永远归档不了」这种极难查的症状。
 *
 * key 的拼法由调用方以 keyOf 注入（实际传的是 promptSubPartitionRunner.spKey）：
 * 一来不在这里复制一份 key 格式、避免两处漂移，二来本模块因此不必 import 那个
 * 带 db/llm 依赖的运行器，可以脱离 Next 单独跑断言——这个仓库没有测试框架，
 * 可测性只能靠设计换。
 */

import { effectiveSubPartitions } from "./effectiveSubPartitions";
import type { CurationData, CurationArea, CurationUnit } from "./curationTypes";

export type SpKeyFn = (areaId: string, unitId: string, spId: string) => string;

/** 整馆所有「有效组」的 key，按部分→单元→组的顺序展开。 */
export function expectedSpKeys(curationData: CurationData | null | undefined, keyOf: SpKeyFn): string[] {
  return (curationData?.areas ?? []).flatMap((area: CurationArea) =>
    (area.units ?? []).flatMap((unit: CurationUnit) =>
      effectiveSubPartitions(unit).map((sp) => keyOf(area.id, unit.id, sp.id))
    )
  );
}

/**
 * 是否每个有效组都已经有合成结果。
 *
 * 大纲里一个有效组都没有时返回 false：那说明 01 还没产出可用结构，
 * 「零个组全部完成」在数学上成立，但把这种项目标成已归档显然不对。
 */
export function isCurationFullySynthesized(
  curationData: CurationData | null | undefined,
  doneKeys: readonly string[],
  keyOf: SpKeyFn
): boolean {
  const expected = expectedSpKeys(curationData, keyOf);
  if (expected.length === 0) return false;
  const done = new Set(doneKeys);
  return expected.every((key) => done.has(key));
}

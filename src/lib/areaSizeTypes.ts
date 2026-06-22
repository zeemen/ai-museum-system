import type { CurationData, CurationArea, CurationUnit, CurationSubPartition } from "./curationTypes";

export interface SubPartitionSize {
  area: number; // m²
}

export interface UnitSize {
  area: number; // m²
  subPartitions: Record<string, SubPartitionSize>;
}

export interface AreaSize {
  area: number; // m²
  units: Record<string, UnitSize>;
}

export interface AreaSizeConfig {
  totalExhibitionArea: number; // m² 总布展面积
  areas: Record<string, AreaSize>;
}

export function buildDefaultAreaSizeConfig(
  curationData: CurationData,
  totalArea: number
): AreaSizeConfig {
  const areas: CurationArea[] = curationData?.areas ?? [];
  const areaCount = areas.length;
  const defaultAreaSize = areaCount > 0 ? Math.floor(totalArea / areaCount) : 0;

  const areasConfig: Record<string, AreaSize> = {};
  for (const area of areas) {
    const units: CurationUnit[] = area.units ?? [];
    const unitCount = units.length;
    const defaultUnitSize = unitCount > 0 ? Math.floor(defaultAreaSize / unitCount) : 0;

    const unitsConfig: Record<string, UnitSize> = {};
    for (const unit of units) {
      const sps: CurationSubPartition[] = unit.subPartitions ?? [];
      const spCount = sps.length;
      const defaultSpSize = spCount > 0 ? Math.floor(defaultUnitSize / spCount) : 0;

      const spsConfig: Record<string, SubPartitionSize> = {};
      for (const sp of sps) {
        spsConfig[sp.id] = { area: defaultSpSize };
      }
      unitsConfig[unit.id] = { area: defaultUnitSize, subPartitions: spsConfig };
    }
    areasConfig[area.id] = { area: defaultAreaSize, units: unitsConfig };
  }

  return { totalExhibitionArea: totalArea, areas: areasConfig };
}

// Client-safe — pure type definitions, no runtime imports.
//
// Precise shape of the loosely-structured `curationData` object that flows
// through the curation → design → prompt pipeline. Derived from every field
// access across src/**. Optional fields (`?`) are those read defensively
// (`?.` / `?? default`) or assigned conditionally somewhere in the codebase.

/** Smallest configurable unit of exhibition space. */
export interface CurationSubPartition {
  id: string;
  title: string;
  style: string;
  content: string;
  contentOutline?: string;
}

/** A display unit within an area; may be divided into sub-partitions. */
export interface CurationUnit {
  id: string;
  title: string;
  style: string;
  content: string;
  contentOutline?: string;
  subPartitions: CurationSubPartition[];
}

/** A key exhibit / installation highlighted for an area. */
export interface CurationExhibit {
  id: string;
  title: string;
  content: string;
}

/** A major exhibition zone. */
export interface CurationArea {
  id: string;
  title: string;
  style: string;
  content: string;
  contentOutline?: string;
  units: CurationUnit[];
  exhibits?: CurationExhibit[];
}

/** Root curation outline for a project. */
export interface CurationData {
  name: string;
  theme: string;
  positioning: string;
  curationOutline?: string;
  /** Legacy global style fallback. */
  styleDesc?: string;
  areas: CurationArea[];
}

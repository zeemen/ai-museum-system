// 方法论 skill 注册表 —— 以阶段 / disciplineId 为 key，作为系统提示词资产随代码打包。
// 取代运行时读取父目录「01-07」文件夹的脆弱 RAG（部署后父目录不存在会丢失方法论）。
import { CURATION_METHODOLOGY } from "./curation";
import { MASTER_DESIGN_METHODOLOGY } from "./masterDesign";
import { EXHIBIT_DESIGN_METHODOLOGY } from "./exhibitDesign";
import { WALL_DESIGN_METHODOLOGY } from "./wallDesign";
import { GRAPHIC_DESIGN_METHODOLOGY } from "./graphicDesign";
import { MULTIMEDIA_DESIGN_METHODOLOGY } from "./multimediaDesign";
import { LIGHTING_DESIGN_METHODOLOGY } from "./lightingDesign";

// key 同时覆盖 agentRunner 的 stage（curation）与 spaceAgentRunner 的 disciplineId（02-07）。
const STAGE_METHODOLOGIES: Record<string, string> = {
  curation: CURATION_METHODOLOGY,
  master_design: MASTER_DESIGN_METHODOLOGY,
  exhibit_design: EXHIBIT_DESIGN_METHODOLOGY,
  wall_design: WALL_DESIGN_METHODOLOGY,
  graphic_design: GRAPHIC_DESIGN_METHODOLOGY,
  digital_design: MULTIMEDIA_DESIGN_METHODOLOGY,
  lighting_design: LIGHTING_DESIGN_METHODOLOGY,
};

const STAGE_LABELS: Record<string, string> = {
  curation: "展馆策划",
  master_design: "空间总体设计",
  exhibit_design: "展品展项",
  wall_design: "展立面",
  graphic_design: "展示平面",
  digital_design: "多媒体互动",
  lighting_design: "灯光照明",
  space_design: "空间设计",
  prompt_integration: "Prompt 集成",
};

export function getMethodology(stage: string): string {
  return STAGE_METHODOLOGIES[stage] ?? "";
}

export function getStageLabel(stage: string): string {
  return STAGE_LABELS[stage] ?? stage;
}

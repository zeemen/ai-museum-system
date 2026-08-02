import { db } from "./db";
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from "docx";
import * as XLSX from "xlsx";
import { buildPromptRows, type BuildRowsParams } from "./promptAssembler";
import { spKey, SpSynthResult, loadConfigs } from "./promptSubPartitionRunner";

// ── 导出阶段读取的持久化 payload 形状（02 主案设计输出 + 01 策展输出，区别于 curationTypes） ──
/** 02「空间设计」各子 Agent 的分区文本块（按 area_id 检索）。 */
interface SpaceDesignPart {
  area_id: string;
  text?: string;
}
/** 02「空间设计」输出 content：各专业 → SpaceDesignPart[]。 */
interface SpaceDesignContent {
  master_design?: SpaceDesignPart[];
  exhibit_design?: SpaceDesignPart[];
  wall_design?: SpaceDesignPart[];
  digital_design?: SpaceDesignPart[];
  lighting_design?: SpaceDesignPart[];
}
/** 01「策展」输出 content（导出 Word 用的原始大纲 JSON）。 */
interface CurationDocUnit {
  title: string;
  sub_partitions?: string[];
}
interface CurationDocArea {
  area_title: string;
  area_theme: string;
  area_content: string;
  units?: CurationDocUnit[];
}
interface CurationExportContent {
  curation_outline?: { location: string; philosophy: string; derivation: string };
  content_outline?: CurationDocArea[];
}

// Generate Word Document (.docx) representing the complete Exhibition proposal
export async function generateWordDocument(projectId: string): Promise<Buffer> {
  const project = db.getProject(projectId);
  if (!project) throw new Error("Project not found");

  const curation = db.getOutput(projectId, "curation")?.content as CurationExportContent | undefined;
  const space = db.getOutput(projectId, "space_design")?.content as SpaceDesignContent | undefined;

  const children: Paragraph[] = [];

  // Cover title
  children.push(
    new Paragraph({
      text: "AI辅助展馆策划设计系统",
      heading: HeadingLevel.HEADING_2,
      spacing: { after: 200 }
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: project.name,
          bold: true,
          size: 48,
        })
      ],
      spacing: { after: 400 }
    }),
    new Paragraph({
      children: [
        new TextRun({ text: "核心主题: ", bold: true }),
        new TextRun(project.theme),
      ],
      spacing: { after: 200 }
    }),
    new Paragraph({
      children: [
        new TextRun({ text: "空间定位: ", bold: true }),
        new TextRun(project.style),
      ],
      spacing: { after: 200 }
    }),
    new Paragraph({
      children: [
        new TextRun({ text: "设计规模: ", bold: true }),
        new TextRun(project.scale),
      ],
      spacing: { after: 800 }
    })
  );

  // 1. Curation Outline Section
  children.push(
    new Paragraph({
      text: "一、策展方案设计大纲",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 }
    })
  );

  if (curation?.curation_outline) {
    const cur = curation.curation_outline;
    children.push(
      new Paragraph({ text: "1.1 展馆定位", heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 100 } }),
      new Paragraph({ text: cur.location, spacing: { after: 200 } }),
      new Paragraph({ text: "1.2 策展大纲与理念", heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 100 } }),
      new Paragraph({ text: cur.philosophy, spacing: { after: 200 } }),
      new Paragraph({ text: "1.3 故事线创意推导", heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 100 } }),
      new Paragraph({ text: cur.derivation, spacing: { after: 200 } })
    );
  } else {
    children.push(new Paragraph({ text: "暂无策划生成数据。", spacing: { after: 200 } }));
  }

  // 2. Display Outline Section
  children.push(
    new Paragraph({
      text: "二、展示内容分区规划",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 }
    })
  );

  if (curation?.content_outline) {
    const outline = curation.content_outline;
    for (const area of outline) {
      children.push(
        new Paragraph({ text: `部分: ${area.area_title}`, heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 100 } }),
        new Paragraph({
          children: [
            new TextRun({ text: "核心主题: ", bold: true }),
            new TextRun(area.area_theme),
          ],
          spacing: { after: 100 }
        }),
        new Paragraph({
          children: [
            new TextRun({ text: "展示内容概要: ", bold: true }),
            new TextRun(area.area_content),
          ],
          spacing: { after: 200 }
        })
      );

      if (area.units) {
        children.push(
          new Paragraph({
            children: [new TextRun({ text: "展示单元结构:", bold: true })],
            spacing: { after: 100 }
          })
        );
        for (const u of area.units) {
          children.push(
            new Paragraph({
              text: `• ${u.title} (分分区: ${u.sub_partitions?.join(", ") || "无"})`,
              indent: { left: 360 },
              spacing: { after: 100 }
            })
          );
        }
      }
    }
  }

  // 3. Space Design Section
  children.push(
    new Paragraph({
      text: "三、空间设计与细部规程",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 }
    })
  );

  if (space) {
    for (const a of project.areas) {
      children.push(
        new Paragraph({ text: `部分设计规程: ${a.title}`, heading: HeadingLevel.HEADING_2, spacing: { before: 300, after: 100 } })
      );

      // Add 6 sub-agents specifications
      const m = space.master_design?.find((p) => p.area_id === a.id)?.text;
      const e = space.exhibit_design?.find((p) => p.area_id === a.id)?.text;
      const w = space.wall_design?.find((p) => p.area_id === a.id)?.text;
      const d = space.digital_design?.find((p) => p.area_id === a.id)?.text;
      const l = space.lighting_design?.find((p) => p.area_id === a.id)?.text;

      const specs = [
        { name: "空间总体设计说明 (Part 2)", text: m },
        { name: "展品展项设计说明 (Part 3)", text: e },
        { name: "展立面设计说明 (Part 4)", text: w },
        { name: "多媒体展项说明 (Part 5)", text: d },
        { name: "灯光照明说明 (Part 6)", text: l }
      ];

      for (const spec of specs) {
        if (spec.text) {
          children.push(
            new Paragraph({
              children: [new TextRun({ text: spec.name, bold: true, color: "4f46e5" })],
              spacing: { before: 150, after: 50 }
            }),
            new Paragraph({
              text: spec.text,
              indent: { left: 180 },
              spacing: { after: 150 }
            })
          );
        }
      }
    }
  } else {
    children.push(new Paragraph({ text: "暂无空间生成数据。", spacing: { after: 200 } }));
  }

  const doc = new Document({
    sections: [{
      properties: {},
      children: children
    }]
  });

  return await Packer.toBuffer(doc);
}

// Generate Excel Spreadsheet (.xlsx) — sub-partition space design prompt matrix
// Columns: hierarchy (部分/单元/组) + 展示内容 + 展品展项 + 多媒体展项 +
//          效果图中文叙述 + 四大生图平台提示词
export async function generateExcelDocument(projectId: string): Promise<Buffer> {
  const project = db.getProject(projectId);
  if (!project) throw new Error("Project not found");

  const curationData = db.getOutput(projectId, "curation")?.content as BuildRowsParams["curationData"] | undefined;
  if (!curationData) throw new Error("策划大纲数据未找到，请先完成策划阶段");

  const spaceOut: BuildRowsParams["spaceOut"] =
    (db.getOutput(projectId, "space_design")?.content as BuildRowsParams["spaceOut"] | undefined) ?? {};
  const archCondition =
    (db.getOutput(projectId, "arch_condition")?.content as BuildRowsParams["archCondition"]) ?? null;
  const areaConfig =
    (db.getOutput(projectId, "space_config")?.content as BuildRowsParams["areaConfig"]) ?? null;
  const museumType: string = project.type ?? project.style ?? "博物馆展厅";

  const configs = loadConfigs(projectId);

  const promptRows = buildPromptRows({
    curationData,
    spaceOut,
    archCondition,
    areaConfig,
    museumType,
    configs,
    cameraAngle: "eye_level",
    resolution: "4K",
    aspectRatio: "16:9",
  });

  const integration = db.getOutput(projectId, "prompt_integration")?.content as
    | { subPartitions?: Record<string, SpSynthResult> }
    | undefined;
  const synthSps: Record<string, SpSynthResult> = integration?.subPartitions ?? {};

  const headers = [
    "部分", "单元", "组",
    "展示内容",
    "展品展项配置",
    "展墙立面配置",
    "展示平面配置",
    "多媒体展项配置",
    "灯光照明配置",
    "效果图中文叙述",
    "即梦提示词",
    "Midjourney提示词",
    "Nano Banana提示词",
    "GPT Image提示词",
    "推荐平台",
    "负向词",
  ];

  const dataRows = promptRows.map((row) => {
    const key = spKey(row.areaId, row.unitId, row.spId);
    const synth = synthSps[key] as SpSynthResult | undefined;
    return [
      row.areaTitle,
      row.unitTitle,
      row.spTitle,
      row.components.contentOutline || row.components.layoutContent,
      row.components.exhibitDesign,
      row.components.wallDesign,
      row.components.graphicDesign,
      row.components.multimediaDesign,
      row.components.lighting,
      synth?.cnNarrative || synth?.deterministicCn || row.assembled,
      synth?.engines?.jimeng ?? "",
      synth?.engines?.midjourney ?? "",
      synth?.engines?.nanoBanana ?? "",
      synth?.engines?.gptImage ?? "",
      synth?.recommend ?? "",
      synth?.negative ?? "",
    ];
  });

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([headers, ...dataRows]);

  ws["!cols"] = [
    { wch: 16 }, // 部分
    { wch: 16 }, // 单元
    { wch: 18 }, // 组
    { wch: 30 }, // 展示内容
    { wch: 30 }, // 展品展项配置
    { wch: 30 }, // 展墙立面配置
    { wch: 30 }, // 展示平面配置
    { wch: 30 }, // 多媒体展项配置
    { wch: 30 }, // 灯光照明配置
    { wch: 42 }, // 效果图中文叙述
    { wch: 52 }, // 即梦
    { wch: 52 }, // Midjourney
    { wch: 46 }, // Nano Banana
    { wch: 46 }, // GPT Image
    { wch: 24 }, // 推荐平台
    { wch: 32 }, // 负向词
  ];

  // Freeze header row and first 3 hierarchy columns
  (ws as Record<string, unknown>)["!freeze"] = { xSplit: 3, ySplit: 1 };

  // Taller header row
  ws["!rows"] = [{ hpt: 32 }];

  XLSX.utils.book_append_sheet(wb, ws, "组设计Prompt矩阵");

  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  return buf as Buffer;
}

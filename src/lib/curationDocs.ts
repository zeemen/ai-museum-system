// 01 策展大纲版块的三份可下载 Word 文档：
//  - 策展大纲（curation）：策展理念/叙事主线，不映射展区
//  - 内容大纲（content）：每个展区/单元/子分区的「展示内容」(contentOutline)，一一对应
//  - 布展大纲（layout）： 每个展区/单元/子分区的「布展设计」(content)，一一对应
import { db } from "./db";
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from "docx";
import type { CurationData } from "./curationTypes";

export type CurationDocKind = "curation" | "content" | "layout";

const DOC_TITLES: Record<CurationDocKind, string> = {
  curation: "策展大纲",
  content: "内容大纲",
  layout: "布展大纲",
};

function coverParagraphs(name: string, theme: string, positioning: string, docTitle: string): Paragraph[] {
  return [
    new Paragraph({ text: "AI辅助展馆策划设计系统", heading: HeadingLevel.HEADING_3, spacing: { after: 120 } }),
    new Paragraph({ children: [new TextRun({ text: `${name} · ${docTitle}`, bold: true, size: 40 })], spacing: { after: 300 } }),
    new Paragraph({ children: [new TextRun({ text: "核心主题：", bold: true }), new TextRun(theme || "—")], spacing: { after: 120 } }),
    new Paragraph({ children: [new TextRun({ text: "核心定位：", bold: true }), new TextRun(positioning || "—")], spacing: { after: 400 } }),
  ];
}

// Split a long text into paragraphs by blank lines / newlines for nicer docx flow.
function bodyParagraphs(text: string): Paragraph[] {
  const blocks = (text ?? "").split(/\n{1,}/).map((s) => s.trim()).filter(Boolean);
  if (blocks.length === 0) return [new Paragraph({ children: [new TextRun({ text: "（待生成）", italics: true })], spacing: { after: 160 } })];
  return blocks.map((b) => new Paragraph({ text: b, spacing: { after: 160 } }));
}

function buildCurationDoc(data: CurationData | null | undefined, projectName: string): Paragraph[] {
  const children = coverParagraphs(data?.name ?? projectName, data?.theme ?? "", data?.positioning ?? "", "策展大纲");
  children.push(new Paragraph({ text: "策展总纲", heading: HeadingLevel.HEADING_1, spacing: { before: 300, after: 160 } }));
  children.push(...bodyParagraphs(data?.curationOutline ?? ""));
  return children;
}

// Walk 展区/单元/子分区 and emit a heading + the chosen text field per node.
function buildTreeDoc(data: CurationData | null | undefined, projectName: string, kind: "content" | "layout"): Paragraph[] {
  const field = kind === "content" ? "contentOutline" : "content";
  const children = coverParagraphs(data?.name ?? projectName, data?.theme ?? "", data?.positioning ?? "", DOC_TITLES[kind]);

  const areas = data?.areas ?? [];
  for (const area of areas) {
    children.push(new Paragraph({ text: `展区：${area.title ?? ""}`, heading: HeadingLevel.HEADING_1, spacing: { before: 300, after: 120 } }));
    children.push(...bodyParagraphs(area?.[field] ?? ""));

    // 布展大纲附带展区的重点展项
    if (kind === "layout" && Array.isArray(area.exhibits) && area.exhibits.length > 0) {
      for (const ex of area.exhibits) {
        children.push(new Paragraph({ children: [new TextRun({ text: `重点展项：${ex.title ?? ""}`, bold: true })], spacing: { before: 100, after: 60 } }));
        children.push(...bodyParagraphs(ex.content ?? ""));
      }
    }

    for (const unit of (area.units ?? [])) {
      children.push(new Paragraph({ text: `单元：${unit.title ?? ""}`, heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 100 } }));
      children.push(...bodyParagraphs(unit?.[field] ?? ""));

      for (const sp of (unit.subPartitions ?? [])) {
        children.push(new Paragraph({ text: `子分区：${sp.title ?? ""}`, heading: HeadingLevel.HEADING_3, spacing: { before: 160, after: 80 } }));
        children.push(...bodyParagraphs(sp?.[field] ?? ""));
      }
    }
  }
  return children;
}

export async function generateCurationDoc(projectId: string, kind: CurationDocKind): Promise<Buffer> {
  const project = db.getProject(projectId);
  if (!project) throw new Error("Project not found");
  const data = db.getOutput(projectId, "curation")?.content as CurationData | undefined;
  if (!data) throw new Error("策划大纲尚未生成，请先在 01 策展大纲版块生成。");

  const children = kind === "curation"
    ? buildCurationDoc(data, project.name)
    : buildTreeDoc(data, project.name, kind);

  const doc = new Document({ sections: [{ properties: {}, children }] });
  return Packer.toBuffer(doc);
}

export function curationDocTitle(kind: CurationDocKind): string {
  return DOC_TITLES[kind];
}

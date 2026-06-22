import { NextRequest, NextResponse } from "next/server";
import { generateWordDocument, generateExcelDocument } from "@/lib/exporter";
import { db } from "@/lib/db";
import { errorMessage } from "@/lib/errors";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const project = db.getProject(id);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const { searchParams } = new URL(req.url);
    const format = searchParams.get("format");

    if (format === "excel") {
      const buffer = await generateExcelDocument(id);
      
      const response = new NextResponse(new Uint8Array(buffer));
      response.headers.set(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      response.headers.set(
        "Content-Disposition",
        `attachment; filename="${encodeURIComponent(project.name)}_prompts_matrix.xlsx"`
      );
      return response;
    } else {
      // Default to Word docx
      const buffer = await generateWordDocument(id);
      
      const response = new NextResponse(new Uint8Array(buffer));
      response.headers.set(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      );
      response.headers.set(
        "Content-Disposition",
        `attachment; filename="${encodeURIComponent(project.name)}_exhibition_proposal.docx"`
      );
      return response;
    }
  } catch (err: unknown) {
    console.error("Export error:", err);
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}

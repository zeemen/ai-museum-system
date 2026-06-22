import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { generateCurationDoc, curationDocTitle, CurationDocKind } from "@/lib/curationDocs";
import { errorMessage } from "@/lib/errors";

const VALID: CurationDocKind[] = ["curation", "content", "layout"];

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

    const docParam = new URL(req.url).searchParams.get("doc") as CurationDocKind | null;
    const kind: CurationDocKind = docParam && VALID.includes(docParam) ? docParam : "layout";

    const buffer = await generateCurationDoc(id, kind);
    const response = new NextResponse(new Uint8Array(buffer));
    response.headers.set(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    );
    response.headers.set(
      "Content-Disposition",
      `attachment; filename="${encodeURIComponent(`${project.name}_${curationDocTitle(kind)}`)}.docx"`
    );
    return response;
  } catch (err: unknown) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}

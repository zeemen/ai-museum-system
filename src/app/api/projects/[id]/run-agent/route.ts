import { NextRequest } from "next/server";
import { runAgentStage, CurationParams, AgentStreamCallback } from "@/lib/agentRunner";
import { db } from "@/lib/db";
import { resolveModelOverride } from "@/lib/modelResolve";
import { errorMessage } from "@/lib/errors";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();
  const { stage, hallTypes, hallSubtypes, hallThemes, styleDesc, areaCount, unitCounts, subPartitionCounts, autoStructure, existingOutline, reviseWeight } = body;

  if (!stage) {
    return new Response(JSON.stringify({ error: "Stage is required." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const curationParams: CurationParams | undefined =
    stage === "curation" && hallTypes && hallTypes.length > 0
      ? { hallTypes, hallSubtypes: hallSubtypes ?? [], hallThemes: hallThemes ?? [], areaCount: areaCount ?? 3, unitCounts: unitCounts ?? [], subPartitionCounts: subPartitionCounts ?? [], styleDesc: styleDesc ?? undefined, autoStructure: !!autoStructure, existingOutline: existingOutline ?? undefined, reviseWeight: typeof reviseWeight === "number" ? reviseWeight : undefined }
      : undefined;

  const spaceStyleDesc: string | undefined =
    stage === "space_design" ? (styleDesc ?? undefined) : undefined;

  // Model selection: the per-user 运行参数设置 (文字/视觉 provider+model) wins;
  // the API key is sourced server-side per provider; falls back to the admin
  // global model. These stages are text-only, so resolution uses the text model.
  const modelOverride = resolveModelOverride(body);

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: object) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      };

      const onStream: AgentStreamCallback = ({ type, text }) => send({ type, text });

      try {
        const output = await runAgentStage(id, stage, curationParams, spaceStyleDesc, modelOverride, onStream);
        const task = db.getTask(id, stage);
        send({ type: "done", output, taskLogs: task?.logs ?? [] });
      } catch (err: unknown) {
        send({ type: "error", msg: errorMessage(err) });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}

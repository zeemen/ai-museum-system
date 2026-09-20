import { NextRequest } from "next/server";
import { runSpaceSubAgent, DisciplineId } from "@/lib/spaceAgentRunner";
import { AgentStreamCallback } from "@/lib/agentRunner";
import { resolveModelOverride } from "@/lib/modelResolve";
import { hasArchDrawings } from "@/lib/projectDrawings";
import type { UploadedMaterial } from "@/lib/designMatchTypes";
import { errorMessage } from "@/lib/errors";
import { authorizeProject } from "@/lib/authz";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const auth = await authorizeProject(id);
  if (auth.denied) return auth.denied;
  const body = await req.json();
  const { disciplineId, areaConfig, spaceCondition, archCondition, styleDescConfig, exhibitConfig, wallConfig, graphicConfig, lightingConfig, multimediaConfig, styleDescText } = body;

  if (!disciplineId) {
    return new Response(JSON.stringify({ error: "disciplineId is required." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Materials for the active discipline decide text vs visual model.
  const disciplineMaterials: UploadedMaterial[] | undefined =
    disciplineId === "exhibit_design" ? exhibitConfig?.materials
    : disciplineId === "wall_design" ? wallConfig?.materials
    : disciplineId === "graphic_design" ? graphicConfig?.materials
    : disciplineId === "lighting_design" ? lightingConfig?.materials
    : disciplineId === "digital_design" ? multimediaConfig?.materials
    : undefined;
  // 图纸也是图像：有图纸就必须走视觉模型，否则图片会被发给文字模型。
  const modelOverride = resolveModelOverride(body, disciplineMaterials, hasArchDrawings(id));

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: object) =>
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));

      const onStream: AgentStreamCallback = ({ type, text }) => send({ type, text });

      try {
        const output = await runSpaceSubAgent(
          id,
          disciplineId as DisciplineId,
          modelOverride,
          onStream,
          areaConfig ?? undefined,
          spaceCondition ?? undefined,
          archCondition ?? undefined,
          styleDescConfig ?? undefined,
          exhibitConfig ?? undefined,
          wallConfig ?? undefined,
          lightingConfig ?? undefined,
          multimediaConfig ?? undefined,
          styleDescText ?? undefined
        );
        send({ type: "done", disciplineId, areas: output.areas, updatedAt: output.updatedAt });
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

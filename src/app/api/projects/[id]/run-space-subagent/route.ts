import { NextRequest } from "next/server";
import { runSpaceSubAgent, DisciplineId } from "@/lib/spaceAgentRunner";
import { AgentStreamCallback, ModelOverride } from "@/lib/agentRunner";
import { errorMessage } from "@/lib/errors";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();
  const { disciplineId, provider, modelName, apiKey, apiBase, areaConfig, spaceCondition, archCondition, styleDescConfig, exhibitConfig, wallConfig, lightingConfig, multimediaConfig, styleDescText } = body;

  if (!disciplineId) {
    return new Response(JSON.stringify({ error: "disciplineId is required." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const modelOverride: ModelOverride | undefined =
    provider && modelName && apiKey
      ? { provider, modelName, apiKey, apiBase: apiBase ?? undefined }
      : undefined;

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

import { NextRequest } from "next/server";
import { runPromptSubPartition } from "@/lib/promptSubPartitionRunner";
import { spKey } from "@/lib/promptSubPartitionRunner";
import { AgentStreamCallback } from "@/lib/agentRunner";
import { resolveModelOverride } from "@/lib/modelResolve";
import { authorizeProject } from "@/lib/authz";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const auth = await authorizeProject(id);
  if (auth.denied) return auth.denied;
  const body = await req.json();
  const { areaId, unitId, spId, cameraAngle, resolution, aspectRatio } = body;

  if (!areaId || !unitId || !spId) {
    return new Response(JSON.stringify({ error: "areaId, unitId and spId are required." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const modelOverride = resolveModelOverride(body);

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: object) =>
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));

      const onStream: AgentStreamCallback = ({ type, text }) => send({ type, text });

      try {
        const output = await runPromptSubPartition(
          id, areaId, unitId, spId,
          { cameraAngle, resolution, aspectRatio, modelOverride },
          onStream,
        );
        send({ type: "done", key: spKey(areaId, unitId, spId), spOutput: output });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        send({ type: "error", msg });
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

import { NextRequest } from "next/server";
import { runPromptArea } from "@/lib/promptAgentRunner";
import { AgentStreamCallback, ModelOverride } from "@/lib/agentRunner";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();
  const { areaId, provider, modelName, apiKey, apiBase } = body;

  if (!areaId) {
    return new Response(JSON.stringify({ error: "areaId is required." }), {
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
        const output = await runPromptArea(id, areaId, modelOverride, onStream);
        send({ type: "done", areaId, areaOutput: output });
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

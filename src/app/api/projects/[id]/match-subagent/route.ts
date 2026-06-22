import { NextRequest } from "next/server";
import { runSubAgentAutoMatch } from "@/lib/designAutoMatch";
import { AgentStreamCallback, ModelOverride } from "@/lib/agentRunner";
import { errorMessage } from "@/lib/errors";

// AI 智能匹配各子分区配置参数，支持 04 展示设计全部 4 个子 Agent
// （exhibit_design / wall_design / lighting_design / digital_design）。
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();
  const {
    disciplineId, provider, modelName, apiKey, apiBase,
    areaConfig, spaceCondition, archCondition, styleDescConfig,
    materials, styleDescText,
  } = body;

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
        const config = await runSubAgentAutoMatch(
          id,
          disciplineId,
          modelOverride,
          areaConfig ?? undefined,
          spaceCondition ?? undefined,
          archCondition ?? undefined,
          styleDescConfig ?? undefined,
          materials ?? undefined,
          styleDescText ?? undefined,
          onStream
        );
        send({ type: "done", disciplineId, config });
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

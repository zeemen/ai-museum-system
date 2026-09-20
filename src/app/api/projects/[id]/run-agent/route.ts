import { NextRequest } from "next/server";
import { runAgentStage, CurationParams, AgentStreamCallback } from "@/lib/agentRunner";
import { db } from "@/lib/db";
import { resolveModelOverride } from "@/lib/modelResolve";
import { errorMessage } from "@/lib/errors";
import { authorizeProject } from "@/lib/authz";

/**
 * runAgentStage 实际实现了的阶段。
 *
 * stage 会直接成为 db 里 task / output 的键，此前这里只判空不判值：任意字符串
 * 都能落库，并且会走到「没有该阶段专属指令」的分支上，照样调模型、照样写库，
 * 产出一份内容不对却看起来正常的输出。
 *
 * 07 的 prompt_integration 不在此列——它已改由 run-prompt-sp（分平台并行改写）
 * 承担，agentRunner 里那条旧路径已随本次提交删除。
 */
const RUNNABLE_STAGES = new Set(["curation", "space_design"]);

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const auth = await authorizeProject(id);
  if (auth.denied) return auth.denied;
  const body = await req.json();
  const { stage, hallTypes, hallSubtypes, hallThemes, styleDesc, areaCount, unitCounts, subPartitionCounts, autoStructure, existingOutline, reviseWeight } = body;

  if (!stage) {
    return new Response(JSON.stringify({ error: "Stage is required." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (!RUNNABLE_STAGES.has(stage)) {
    return new Response(
      JSON.stringify({ error: `不支持的阶段「${stage}」。` }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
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

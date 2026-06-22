import { NextRequest } from "next/server";
import { runAgentStage, CurationParams, ModelOverride, AgentStreamCallback } from "@/lib/agentRunner";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { errorMessage } from "@/lib/errors";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();
  const { stage, hallTypes, hallSubtypes, hallThemes, styleDesc, areaCount, unitCounts, subPartitionCounts, autoStructure, existingOutline, reviseWeight, provider, modelName, apiKey, apiBase } = body;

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

  const session = await getSession();
  const isAdmin = session.role === "admin";
  const dbKeys = db.getApiKeys() as Record<string, string>;

  // Resolve provider/model: request body takes priority; fall back to user's saved preference
  let effectiveProvider = provider;
  let effectiveModel = modelName;
  if (!effectiveProvider && session.userId) {
    const user = db.getUser(session.userId);
    if (user?.preferredProvider) {
      effectiveProvider = user.preferredProvider;
      effectiveModel = user.preferredModel ?? "";
    }
  }

  // Global 文字模型 takes priority for this text-only stage (credentials from
  // admin-configured keys). Falls back to per-run / user-preference selection.
  const globalText = db.getModelSelection("text");
  let modelOverride: ModelOverride | undefined = globalText
    ? { provider: globalText.provider, modelName: globalText.model, apiKey: globalText.apiKey, apiBase: globalText.apiBase || undefined }
    : undefined;
  // Admin can supply their own apiKey; users always use admin-configured DB key
  if (!modelOverride && effectiveProvider && effectiveModel) {
    const resolvedApiKey = (isAdmin && apiKey) ? apiKey : dbKeys[effectiveProvider];
    if (resolvedApiKey) {
      modelOverride = {
        provider: effectiveProvider,
        modelName: effectiveModel,
        apiKey: resolvedApiKey,
        apiBase: (isAdmin && apiBase) ? apiBase : (dbKeys[`${effectiveProvider}_base`] ?? undefined),
      };
    }
  }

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

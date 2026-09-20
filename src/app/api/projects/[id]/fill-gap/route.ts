import { NextRequest } from "next/server";
import { callLLM } from "@/lib/agentRunner";
import { resolveModelOverride } from "@/lib/modelResolve";
import { db } from "@/lib/db";
import type { ApiKeyStore } from "@/lib/db";
import { errorMessage } from "@/lib/errors";
import { authorizeProject, denialMessage } from "@/lib/authz";
import { buildGapFillPrompt, minCharsFor, parseNewUnitResponse } from "@/lib/gapFillPrompt";
import type { GapLevel, GapFillContext } from "@/lib/gapFillPrompt";

/**
 * 补写大纲里某一段空缺的布展正文。
 *
 * 为一段 150 字重跑整份大纲要十分钟，还会把用户已满意的其余几万字一起换掉。
 * 这条路径只补那一段，其余内容一个字不动。
 *
 * 走 SSE 而不是一次性 JSON，有三个实测出来的理由：
 *   1. 实测一次补写耗时 31.7 秒，已贴近网关的整请求超时边界——慢一点就是 502，
 *      而用户确实撞到过。流式连接持续有数据流动，不受这个限制。
 *   2. 一次性请求不会出现在大模型监视窗口里（那个窗口只渲染 SSE 事件），
 *      用户盯着转圈无从判断模型有没有在工作，只能来问。
 *   3. 三十秒的空白等待和看着文字流出来，是完全不同的体感。
 *
 * 上下文由客户端提交，服务端不读项目数据——编辑器里可能有尚未保存的修改，
 * 以库里的旧值为准反而会补出接不上的段落。
 */

const SYSTEM_PROMPT =
  "你是资深展馆策展人。你只输出被要求的那一段正文本身，不加任何前言、标题、编号、引号或 Markdown 包裹。";

const LEVELS: readonly GapLevel[] = ["area", "unit", "sp", "newUnit"];
const LEVEL_LABEL: Record<GapLevel, string> = {
  area: "部分", unit: "展示单元", sp: "组", newUnit: "新增展示单元",
};

/** 中文约 1 字符 ≈ 1 token，按下限的 4 倍留余量，并保证一个下限值。 */
function maxTokensFor(level: GapLevel): number {
  return Math.max(1200, minCharsFor(level) * 4);
}

/** 早期校验失败时也用 SSE 回，让前端只需处理一种响应形态。 */
function sseError(msg: string): Response {
  const body = `data: ${JSON.stringify({ type: "error", msg })}\n\n`;
  return new Response(body, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" },
  });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const auth = await authorizeProject(id);
  if (auth.denied) return sseError(denialMessage(auth.reason));

  const body = await req.json();
  const level = body?.level as GapLevel;
  const context = (body?.context ?? {}) as GapFillContext;

  if (!LEVELS.includes(level)) return sseError(`level 必须是 ${LEVELS.join(" / ")} 之一。`);

  const modelOverride = resolveModelOverride(body);
  if (!modelOverride?.apiKey) {
    return sseError("未配置可用模型，无法补写。请先在「运行参数设置」中选择文字模型。");
  }

  const effectiveKeys: ApiKeyStore = {
    ...db.getApiKeys(),
    [modelOverride.provider]: modelOverride.apiKey,
    ...(modelOverride.apiBase ? { [`${modelOverride.provider}_base`]: modelOverride.apiBase } : {}),
  };

  const prompt = buildGapFillPrompt(level, context);
  const target =
    level === "sp" ? context.spTitle : level === "unit" ? context.unitTitle : context.areaTitle;

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: object) =>
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));

      // 主链路的 log() 写 stdout，这条路径起初一行日志都没有——于是「补全到底有没有
      // 真的调模型」在服务端无从查证。补全最容易让人怀疑「是不是本地拼的」，最该留痕。
      const startedAt = Date.now();
      console.log(
        `[fill-gap:${id}] level=${level} 提示词 ${prompt.length} 字符，` +
        `模型 ${modelOverride.provider}/${modelOverride.modelName}`
      );

      send({
        type: "log",
        text: `补写${LEVEL_LABEL[level]}「${target ?? ""}」的布展大纲正文（不少于 ${minCharsFor(level)} 字）…`,
      });
      send({
        type: "log",
        text: `模型 ${modelOverride.provider} / ${modelOverride.modelName}，提示词 ${prompt.length} 字符。`,
      });

      try {
        const text = await callLLM(
          modelOverride.provider,
          modelOverride.modelName,
          SYSTEM_PROMPT,
          prompt,
          0.7,
          maxTokensFor(level),
          effectiveKeys,
          (chunk: string) => send({ type: "chunk", text: chunk })
        );

        const cleaned = text.trim();
        const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);

        if (!cleaned) {
          // 与产品其余部分一致：不拿占位内容顶替，直接说清楚。
          console.log(`[fill-gap:${id}] ❌ 模型返回空内容，耗时 ${elapsed}s`);
          send({ type: "error", msg: "模型没有返回内容。请检查 API Key 与账户额度，然后重试。" });
          return;
        }

        console.log(`[fill-gap:${id}] ✅ 模型返回 ${cleaned.length} 字符，耗时 ${elapsed}s`);

        if (level === "newUnit") {
          const { title, content } = parseNewUnitResponse(cleaned);
          if (!title) {
            // 标题留空是刻意的（见 parseNewUnitResponse）：随手编一个属于伪造内容。
            send({ type: "log", text: "⚠️ 模型未按格式给出单元标题，正文已保留，请自行补一个标题。" });
          }
          send({ type: "log", text: `✅ 已提议 1 个展示单元${title ? `「${title}」` : ""}，耗时 ${elapsed}s。请检查后保存。` });
          send({ type: "done", text: content, title });
          return;
        }

        send({ type: "log", text: `✅ 已补写 ${cleaned.length} 字，耗时 ${elapsed}s。请检查后保存。` });
        send({ type: "done", text: cleaned });
      } catch (err: unknown) {
        const msg = errorMessage(err);
        console.log(`[fill-gap:${id}] ❌ ${msg}`);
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

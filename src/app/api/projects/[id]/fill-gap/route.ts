import { NextRequest } from "next/server";
import { callLLM } from "@/lib/agentRunner";
import { resolveModelOverride } from "@/lib/modelResolve";
import { db } from "@/lib/db";
import type { ApiKeyStore } from "@/lib/db";
import { errorMessage } from "@/lib/errors";
import { buildGapFillPrompt, minCharsFor } from "@/lib/gapFillPrompt";
import type { GapLevel, GapFillContext } from "@/lib/gapFillPrompt";

/**
 * 补写大纲里某一段空缺的布展正文。
 *
 * 为一段 150 字重跑整份大纲要十分钟，还会把用户已经满意的其余几万字一起换掉。
 * 这条路径只补那一段，其余内容一个字不动。
 *
 * 上下文由客户端提交，服务端不读项目数据——编辑器里可能有尚未保存的修改，
 * 以库里的旧值为准反而会补出接不上的段落。
 *
 * 返回纯文本而非 JSON：一段话没有结构，套 JSON 只是凭空多一种失败模式
 * （引号未转义、括号未配平），而那正是这个产品一直在处理的那类故障。
 */

const SYSTEM_PROMPT =
  "你是资深展馆策展人。你只输出被要求的那一段正文本身，不加任何前言、标题、编号、引号或 Markdown 包裹。";

const LEVELS: readonly GapLevel[] = ["area", "unit", "sp"];

/** 中文约 1 字符 ≈ 1 token，按下限的 4 倍留余量，并保证一个下限值。 */
function maxTokensFor(level: GapLevel): number {
  return Math.max(1200, minCharsFor(level) * 4);
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();
  const level = body?.level as GapLevel;
  const context = (body?.context ?? {}) as GapFillContext;

  if (!LEVELS.includes(level)) {
    return Response.json(
      { error: `level 必须是 ${LEVELS.join(" / ")} 之一。` },
      { status: 400 }
    );
  }

  if (!db.getProject(id)) {
    return Response.json({ error: "项目不存在。" }, { status: 404 });
  }

  const modelOverride = resolveModelOverride(body);
  if (!modelOverride?.apiKey) {
    return Response.json(
      { error: "未配置可用模型，无法补写。请先在「运行参数设置」中选择文字模型。" },
      { status: 400 }
    );
  }

  const effectiveKeys: ApiKeyStore = {
    ...db.getApiKeys(),
    [modelOverride.provider]: modelOverride.apiKey,
    ...(modelOverride.apiBase ? { [`${modelOverride.provider}_base`]: modelOverride.apiBase } : {}),
  };

  // 主链路的 log() 写 stdout，这条新路径起初一行日志都没有——于是「补全到底有没有
  // 真的调模型」在服务端无从查证。补全是最容易让人怀疑「是不是本地拼的」的功能，
  // 恰恰最该留痕。
  const prompt = buildGapFillPrompt(level, context);
  const startedAt = Date.now();
  console.log(
    `[fill-gap:${id}] level=${level} 提示词 ${prompt.length} 字符，` +
    `模型 ${modelOverride.provider}/${modelOverride.modelName}`
  );

  try {
    const text = await callLLM(
      modelOverride.provider,
      modelOverride.modelName,
      SYSTEM_PROMPT,
      prompt,
      0.7,
      maxTokensFor(level),
      effectiveKeys
    );

    const cleaned = text.trim();
    const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);

    if (!cleaned) {
      // 与产品其余部分一致：不拿占位内容顶替，直接说清楚。
      console.log(`[fill-gap:${id}] ❌ 模型返回空内容，耗时 ${elapsed}s`);
      return Response.json(
        { error: "模型没有返回内容。请检查 API Key 与账户额度，然后重试。" },
        { status: 502 }
      );
    }

    console.log(`[fill-gap:${id}] ✅ 模型返回 ${cleaned.length} 字符，耗时 ${elapsed}s`);
    return Response.json({ text: cleaned });
  } catch (err: unknown) {
    console.log(`[fill-gap:${id}] ❌ ${errorMessage(err)}`);
    return Response.json({ error: errorMessage(err) }, { status: 502 });
  }
}

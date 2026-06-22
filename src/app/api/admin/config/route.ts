import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";

// Secret fields that must never be returned to the client. Non-sensitive
// connection settings (base URLs, default model names) are still exposed.
const SECRET_KEY_FIELDS = ["openai", "gemini", "deepseek", "kimi", "qwen"] as const;

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "服务器内部错误";
}

export async function GET() {
  try {
    const session = await getSession();
    if (!session.userId) {
      return NextResponse.json({ error: "未登录" }, { status: 401 });
    }
    if (session.role !== "admin") {
      return NextResponse.json({ error: "权限不足" }, { status: 403 });
    }

    const configs = db.getModelConfigs();
    // Strip secret values before sending to the browser; the UI relies on
    // keyStatus to show whether each provider is configured and from where.
    const keys: Record<string, string> = { ...db.getApiKeys() };
    for (const field of SECRET_KEY_FIELDS) delete keys[field];
    const keyStatus = db.getApiKeyStatus();

    return NextResponse.json({ configs, keys, keyStatus });
  } catch (err: unknown) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session.userId) {
      return NextResponse.json({ error: "未登录" }, { status: 401 });
    }
    if (session.role !== "admin") {
      return NextResponse.json({ error: "权限不足" }, { status: 403 });
    }

    const body = await req.json();
    const { keys, configs } = body;

    if (keys && typeof keys === "object") {
      // Drop blank secret fields so empty inputs never overwrite a configured
      // key (e.g. one supplied via env, which the client receives masked).
      const toSave: Record<string, string> = { ...keys };
      for (const field of SECRET_KEY_FIELDS) {
        if (toSave[field] === undefined || toSave[field] === "") delete toSave[field];
      }
      db.saveApiKeys(toSave);
    }

    if (configs && Array.isArray(configs)) {
      for (const config of configs) {
        db.saveModelConfig(config);
      }
    }

    // Echo back sanitized status only — never the resolved secret values.
    return NextResponse.json({ success: true, keyStatus: db.getApiKeyStatus(), configs: db.getModelConfigs() });
  } catch (err: unknown) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}

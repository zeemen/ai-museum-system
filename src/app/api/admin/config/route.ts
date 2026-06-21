import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";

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
    const keys = db.getApiKeys();
    return NextResponse.json({ configs, keys });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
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

    if (keys) {
      db.saveApiKeys(keys);
    }

    if (configs && Array.isArray(configs)) {
      for (const config of configs) {
        db.saveModelConfig(config);
      }
    }

    return NextResponse.json({ success: true, keys: db.getApiKeys(), configs: db.getModelConfigs() });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

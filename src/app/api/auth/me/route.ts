import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { errorMessage } from "@/lib/errors";

export async function GET() {
  try {
    const session = await getSession();
    if (!session.userId) {
      return NextResponse.json({ error: "未登录" }, { status: 401 });
    }

    const user = db.getUser(session.userId);
    if (!user) {
      return NextResponse.json({ error: "用户不存在" }, { status: 401 });
    }

    return NextResponse.json({
      userId: user.id,
      username: user.username,
      role: user.role,
      displayName: user.displayName,
      preferredProvider: user.preferredProvider,
      preferredModel: user.preferredModel,
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session.userId) {
      return NextResponse.json({ error: "未登录" }, { status: 401 });
    }

    const user = db.getUser(session.userId);
    if (!user) {
      return NextResponse.json({ error: "用户不存在" }, { status: 401 });
    }

    const { preferredProvider, preferredModel, displayName } = await req.json();

    const updated = {
      ...user,
      ...(preferredProvider !== undefined && { preferredProvider }),
      ...(preferredModel !== undefined && { preferredModel }),
      ...(displayName !== undefined && { displayName }),
    };

    db.saveUser(updated);

    if (displayName) {
      session.displayName = displayName;
      await session.save();
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}

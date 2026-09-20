import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { errorMessage } from "@/lib/errors";

export async function GET() {
  try {
    const session = await getSession();
    if (!session.userId || session.role !== "admin") {
      return NextResponse.json({ error: "权限不足" }, { status: 403 });
    }

    const users = db.getUsers().map((u) => {
      const lastLogin = db.getLastLogin(u.id);
      return {
        id: u.id,
        username: u.username,
        role: u.role,
        displayName: u.displayName,
        preferredProvider: u.preferredProvider,
        preferredModel: u.preferredModel,
        createdAt: u.createdAt,
        lastLoginAt: lastLogin?.at,
        lastLoginIp: lastLogin?.ip,
      };
    });

    return NextResponse.json(users);
  } catch (err: unknown) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session.userId || session.role !== "admin") {
      return NextResponse.json({ error: "权限不足" }, { status: 403 });
    }

    const { username, password, role, displayName } = await req.json();

    if (!username || !password) {
      return NextResponse.json({ error: "用户名和密码不能为空" }, { status: 400 });
    }

    if (db.getUserByUsername(username)) {
      return NextResponse.json({ error: "用户名已存在" }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const newUser = db.saveUser({
      id: `user_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      username,
      passwordHash,
      role: role === "admin" ? "admin" : "user",
      displayName: displayName || username,
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json({
      id: newUser.id,
      username: newUser.username,
      role: newUser.role,
      displayName: newUser.displayName,
      createdAt: newUser.createdAt,
    }, { status: 201 });
  } catch (err: unknown) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}

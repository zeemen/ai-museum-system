import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { errorMessage } from "@/lib/errors";

const SEED_ADMIN_USERNAME = "admin";
const SEED_ADMIN_PASSWORD = "admin123";

async function ensureSeedAdmin() {
  const users = db.getUsers();
  if (users.length > 0) return;

  const passwordHash = await bcrypt.hash(SEED_ADMIN_PASSWORD, 10);
  db.saveUser({
    id: "user_admin_seed",
    username: SEED_ADMIN_USERNAME,
    passwordHash,
    role: "admin",
    displayName: "系统管理员",
    createdAt: new Date().toISOString(),
  });
}

export async function POST(req: NextRequest) {
  try {
    const { username, password } = await req.json();

    if (!username || !password) {
      return NextResponse.json({ error: "请输入用户名和密码" }, { status: 400 });
    }

    await ensureSeedAdmin();

    const user = db.getUserByUsername(username);
    if (!user) {
      return NextResponse.json({ error: "用户名或密码错误" }, { status: 401 });
    }

    const passwordMatch = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatch) {
      return NextResponse.json({ error: "用户名或密码错误" }, { status: 401 });
    }

    const session = await getSession();
    session.userId = user.id;
    session.username = user.username;
    session.role = user.role;
    session.displayName = user.displayName;
    await session.save();

    return NextResponse.json({
      userId: user.id,
      username: user.username,
      role: user.role,
      displayName: user.displayName,
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}

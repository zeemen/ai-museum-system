import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { errorMessage } from "@/lib/errors";
import { resolveClientIp } from "@/lib/clientIp";
import { resolveSeedPassword, SEED_ADMIN_USERNAME, MIN_SEED_PASSWORD_LENGTH } from "@/lib/seedAdmin";
import { isCompromisedPassword } from "@/lib/weakPasswords";

/**
 * 库为空时创建初始管理员。密码绝不写在代码里——仓库是公开的，
 * 站点是公网可达的，字面量等于把管理员账号连同口令一起公布。
 * 详见 lib/seedAdmin。
 */
async function ensureSeedAdmin() {
  const users = db.getUsers();
  if (users.length > 0) return;

  const seed = resolveSeedPassword();
  const passwordHash = await bcrypt.hash(seed.password, 10);
  db.saveUser({
    id: "user_admin_seed",
    username: SEED_ADMIN_USERNAME,
    passwordHash,
    role: "admin",
    displayName: "系统管理员",
    createdAt: new Date().toISOString(),
  });

  if (seed.rejectedWeakEnv) {
    console.warn(
      `[seed] SEED_ADMIN_PASSWORD 少于 ${MIN_SEED_PASSWORD_LENGTH} 位，已忽略并改用随机密码。`
    );
  }
  if (seed.source === "env") {
    console.log(`[seed] 已创建初始管理员「${SEED_ADMIN_USERNAME}」，密码取自 SEED_ADMIN_PASSWORD。`);
    return;
  }

  // 随机密码只在此刻打印一次：不写进库、不落到任何文件，日志之外无处可查。
  const line = "=".repeat(64);
  console.log(
    `\n${line}\n` +
    `[seed] 已创建初始管理员账号\n` +
    `[seed]   用户名：${SEED_ADMIN_USERNAME}\n` +
    `[seed]   密码：  ${seed.password}\n` +
    `[seed] 这串密码仅此一次打印，请立即登录并在「用户管理」中修改。\n` +
    `[seed] 想避免密码出现在日志里，请预先配置 SEED_ADMIN_PASSWORD 环境变量。\n` +
    `${line}\n`
  );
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

    // 登录审计。落库失败不能把已经成功的登录变成 500——会话已经建立了，
    // 这里再抛错只会让用户看到「登录失败」却其实已经登录。
    try {
      const { ip, forwardedFor, userAgent } = resolveClientIp(req.headers);
      db.recordLogin({
        id: `login_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        userId: user.id,
        username: user.username,
        ip,
        forwardedFor,
        userAgent,
        at: new Date().toISOString(),
      });
      console.log(`[login] ${user.username} from ${ip}${forwardedFor ? ` (via ${forwardedFor})` : ""}`);
    } catch (err) {
      console.error("[login] 登录日志写入失败:", errorMessage(err));
    }

    // 登录这一瞬间是唯一能拿到口令明文的时刻——库里只有 bcrypt 哈希，
    // 事后无从判断。明文用完即弃，不写库、不进日志。
    const compromised = isCompromisedPassword(password);
    if (compromised) {
      console.warn(
        `[security] 账号「${user.username}」(${user.role}) 使用的是已知泄露口令，` +
        `登录来源 ${resolveClientIp(req.headers).ip}。请立即在「用户管理」中修改。`
      );
    }

    return NextResponse.json({
      passwordCompromised: compromised,
      userId: user.id,
      username: user.username,
      role: user.role,
      displayName: user.displayName,
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}

// Runs once when a Next.js server instance starts, before it serves any
// request (both Node.js and Edge runtimes). Used to fail fast on an insecure
// session configuration rather than silently booting with a forgeable cookie
// secret — see `src/lib/sessionConfig.ts`.
import { resolveSessionPassword } from "@/lib/sessionConfig";

export function register() {
  try {
    resolveSessionPassword();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    // Next.js otherwise keeps the server up and answers every request with a
    // 500, which reads like an unrelated app bug. Exit instead so the platform
    // reports a failed deploy with this reason in the logs.
    console.error(`[启动中止] 会话配置不安全：${message}`);
    if (process.env.NEXT_RUNTIME === "nodejs") {
      process.exit(1);
    }
    throw err;
  }
}

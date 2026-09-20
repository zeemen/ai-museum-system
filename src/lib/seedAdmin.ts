/**
 * 初始管理员账号的密码来源。
 *
 * ## 为什么不能写在代码里
 * 这个仓库是公开的，站点是公网可达的。密码字面量一旦进源码，等于把管理员
 * 账号连同口令一起公布——库为空时（全新部署，或 db.json 丢失后重建）
 * 任何人照着代码就能登进来。
 *
 * ## 规则
 * 密码只有两个来源：运维配置的 SEED_ADMIN_PASSWORD，或当场随机生成。
 * 代码里不留任何可登录的字面量，一个都不留。
 *
 * 随机生成的密码由调用方打印到服务端日志，只此一次。日志的可见范围
 * （能访问部署面板的人）远小于公开仓库，且提示会要求立即修改。
 * 想完全避免密码出现在日志里，就配 SEED_ADMIN_PASSWORD。
 */
import crypto from "crypto";

/** 初始管理员用户名。不是秘密，写死无妨。 */
export const SEED_ADMIN_USERNAME = "admin";

/** 环境变量提供的密码至少要有这么长，否则视为弱口令弃用。 */
export const MIN_SEED_PASSWORD_LENGTH = 8;

/** 随机生成时的最短长度（randomBytes(18) 的 base64url 为 24 字符）。 */
export const GENERATED_PASSWORD_LENGTH = 24;

export interface SeedPassword {
  password: string;
  /** env：来自 SEED_ADMIN_PASSWORD；generated：当场随机生成。 */
  source: "env" | "generated";
  /** 配了 SEED_ADMIN_PASSWORD 但太短，已忽略并改用随机密码。 */
  rejectedWeakEnv?: boolean;
}

/**
 * 解析初始管理员密码。
 *
 * 环境变量太弱时**不报错也不照用**，而是退回随机生成：报错会让全新部署
 * 彻底没法创建账号，照用则把弱口令挂到公网管理员上。退回随机既不卡住，
 * 也不降低强度，同时用 rejectedWeakEnv 让调用方能说清发生了什么。
 */
export function resolveSeedPassword(env: NodeJS.ProcessEnv = process.env): SeedPassword {
  const configured = env.SEED_ADMIN_PASSWORD?.trim();

  if (configured && configured.length >= MIN_SEED_PASSWORD_LENGTH) {
    return { password: configured, source: "env" };
  }

  const password = crypto.randomBytes(18).toString("base64url");
  return {
    password,
    source: "generated",
    // 空白/未配置属正常路径，只有「配了但太弱」才需要告知
    ...(configured ? { rejectedWeakEnv: true } : {}),
  };
}

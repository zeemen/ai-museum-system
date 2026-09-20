/**
 * 从请求头里取客户端 IP，用于登录审计。
 *
 * ## 为什么不直接用某个「真实 IP」字段
 * Next 16 的 NextRequest 没有 .ip（15 起移除，那本来就是 Vercel 专有的），
 * 部署在 Railway 这类反代后面时，唯一的来源就是转发头。
 *
 * ## x-forwarded-for 的最左一段是客户端可以自己写的
 * 代理只会在链路**右侧追加**自己看到的对端地址。客户端如果自带
 * `X-Forwarded-For: 1.2.3.4`，到达应用时会变成 `1.2.3.4, <真实地址>`。
 * 取最左段是拿到「真实客户端地址」的标准做法（代理层数未知时没有更好的选择），
 * 但它同时意味着**这个值不可信**。
 *
 * 所以这里同时留档原始链路：日志里只有一个漂亮的 IP，事后根本分不清真伪；
 * 有了链路，一眼就能看出 `1.2.3.4, 198.51.100.9` 这种伪造痕迹。
 *
 * ## 长度上限
 * 请求头完全由匿名客户端控制，而这个项目的库是单个 JSON 文件。
 * 不设上限等于允许往库里塞任意大的字符串。
 */

/** IPv6 文本形式的最大长度（含 IPv4-mapped 写法）。 */
export const MAX_IP_LENGTH = 45;

/** 留档的原始转发链上限——够看清伪造痕迹，又不至于被灌爆。 */
export const MAX_CHAIN_LENGTH = 200;

/** 留档的 User-Agent 上限。 */
export const MAX_UA_LENGTH = 200;

export interface ClientIpInfo {
  /** 归一化后的客户端 IP；取不到时为 "unknown"，绝不为空串。 */
  ip: string;
  /** 原始 x-forwarded-for 链路，仅在有多段（即存在代理跳数）时留档。 */
  forwardedFor?: string;
  userAgent?: string;
}

const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const IPV6_CHARS = /^[0-9a-f:]+$/i;

function isIpv4(value: string): boolean {
  const m = IPV4.exec(value);
  if (!m) return false;
  return m.slice(1).every((octet) => {
    const n = Number(octet);
    // 前导零（"01"）在不同解析器里含义不一致，直接拒掉
    return n <= 255 && String(n) === octet;
  });
}

function isIpv6(value: string): boolean {
  if (!value.includes(":") || !IPV6_CHARS.test(value)) return false;
  // "::" 表示一段连续的零，出现两次就无法确定展开方式
  return value.split("::").length <= 2;
}

/**
 * 去掉方括号与端口，并把 IPv4-mapped IPv6 折回 IPv4，
 * 使同一个来访者在日志里只有一种写法。非法值返回 null。
 */
export function normalizeIp(raw: string): string | null {
  let value = raw.trim();
  if (!value || value.length > MAX_IP_LENGTH + 16) return null; // +16 容纳方括号与端口

  if (value.startsWith("[")) {
    const close = value.indexOf("]");
    if (close < 0) return null;
    value = value.slice(1, close); // "[2001:db8::1]:443" → "2001:db8::1"
  } else if (value.split(":").length === 2) {
    // 只有一个冒号 → IPv4:port。IPv6 至少两个冒号，不会被误砍。
    value = value.slice(0, value.indexOf(":"));
  }

  const mapped = /^::ffff:(.+)$/i.exec(value);
  if (mapped && isIpv4(mapped[1])) value = mapped[1];

  if (value.length > MAX_IP_LENGTH) return null;
  if (!isIpv4(value) && !isIpv6(value)) return null;
  return value;
}

function truncate(value: string, max: number): string {
  return value.length > max ? value.slice(0, max) : value;
}

/**
 * 按 x-forwarded-for → x-real-ip → cf-connecting-ip 的顺序取第一个合法地址。
 * 某一来源的值非法时跳到下一个，而不是把垃圾字符串当 IP 记进审计日志。
 */
export function resolveClientIp(headers: Headers): ClientIpInfo {
  const chain = headers.get("x-forwarded-for") ?? "";
  const segments = chain.split(",").map((s) => s.trim()).filter(Boolean);

  const candidates = [
    segments[0],
    headers.get("x-real-ip"),
    headers.get("cf-connecting-ip"),
  ];

  let ip = "unknown";
  for (const candidate of candidates) {
    if (!candidate) continue;
    const normalized = normalizeIp(candidate);
    if (normalized) {
      ip = normalized;
      break;
    }
  }

  const ua = headers.get("user-agent");
  return {
    ip,
    // 只有一段说明没有额外跳数可审计，不必重复存一遍
    forwardedFor: segments.length > 1 ? truncate(chain.trim(), MAX_CHAIN_LENGTH) : undefined,
    userAgent: ua ? truncate(ua, MAX_UA_LENGTH) : undefined,
  };
}

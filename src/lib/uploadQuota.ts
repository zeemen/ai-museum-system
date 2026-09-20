/**
 * 项目级上传配额——为控制 token 成本而设。
 *
 * ## 成本模型
 * 上传资料的正文会被注入策展提示词，而分批生成把**同一份提示词重发**
 * ⌈部分数 ÷ 2⌉ 次：20 个部分就是 10 次。所以正文字数是带乘数的成本项。
 *
 *   输入 token ≈ (基础提示词 + 资料正文) × 批次数
 *
 * 实测：11.3 万字符正文、20 个部分，一次策展约 79 万输入 token。
 *
 * ## 为什么卡两个口径
 * 字节数和正文字数关系很弱，谁也代替不了谁：
 *  - 扫描版 PDF 10MB 抽不出一个字 → 占磁盘，不花 token；
 *  - 纯文本 500KB 能抽出 50 万字 → 不占磁盘，烧一大笔 token。
 * 字节数做粗筛（防塞大文件），正文字数管真实成本。
 *
 * ## 阈值的依据
 * buildCurationPrompt 对每类资料截断在 256,000 字符，超出部分根本进不了
 * 提示词。所以正文上限定在注入上限之内——再往上只会让用户传了个寂寞，
 * 还白占配额。
 */

// ⚠️ 单位是 KB，不是字节。
// FileAsset.size 全链路都以 KB 存储与展示（客户端发的是 Math.round(file.size/1024)）。
// 这里若按字节写，阈值会凭空宽松 1024 倍，配额形同虚设——名字带上 _KB 就是为了
// 让任何人在读到这行时不可能搞错。
/** 单个文件上限（KB）。 */
export const MAX_FILE_KB = 10 * 1024;

/** 单项目累计上限（KB，粗筛）。 */
export const MAX_PROJECT_KB = 50 * 1024;

/** 单项目累计正文字符上限（真实成本闸门）。 */
export const MAX_PROJECT_TEXT_CHARS = 200_000;

/** 只统计这两个字段，其余字段与成本无关。 */
interface QuotaFile {
  /** 单位 KB。 */
  size?: number | null;
  /** 服务端持有完整正文。 */
  parsedText?: string | null;
  /**
   * 客户端只拿到字数。正文动辄十几万字，没必要为了画一条用量条
   * 把它整份下发给浏览器——给个计数就够了。
   */
  textChars?: number | null;
}

export interface QuotaUsage {
  /** 单位 KB。 */
  kb: number;
  textChars: number;
}

export interface QuotaCheck {
  ok: boolean;
  /** 不通过时的中文说明，可直接展示给用户。 */
  reason?: string;
  /** 算上本次上传之后的用量，供界面显示「已用 / 上限」。 */
  usage: QuotaUsage;
}

const mb = (kb: number) => `${(kb / 1024).toFixed(0)}MB`;
const num = (n: number) => n.toLocaleString("en-US");

/** 统计一批文件的用量。字段缺失的历史记录按 0 计，不让统计崩掉。 */
export function usageOf(files: QuotaFile[]): QuotaUsage {
  let kb = 0;
  let textChars = 0;
  for (const f of files ?? []) {
    kb += typeof f?.size === "number" ? f.size : 0;
    // 按字符数而非字节数：中文一个字三字节，按字节会凭空严三倍
    if (typeof f?.parsedText === "string") textChars += f.parsedText.length;
    else if (typeof f?.textChars === "number") textChars += f.textChars;
  }
  return { kb, textChars };
}

/**
 * 判断这次上传是否还在配额内。
 *
 * 三道闸按「最容易理解的先报」排序：单文件过大是用户最直观的错误，
 * 先说它；再说项目容量；最后说正文总量。
 */
export function checkUpload(
  existing: QuotaFile[],
  incoming: { size: number; textChars: number }  // size 单位 KB
): QuotaCheck {
  const before = usageOf(existing);
  const usage: QuotaUsage = {
    kb: before.kb + (incoming.size || 0),
    textChars: before.textChars + (incoming.textChars || 0),
  };

  if (incoming.size > MAX_FILE_KB) {
    return {
      ok: false,
      usage,
      reason: `单个文件不得超过 ${mb(MAX_FILE_KB)}（本次 ${(incoming.size / 1024).toFixed(1)}MB）。`,
    };
  }

  if (usage.kb > MAX_PROJECT_KB) {
    return {
      ok: false,
      usage,
      reason:
        `本项目资料容量已达上限 ${mb(MAX_PROJECT_KB)}（已用 ${mb(before.kb)}，` +
        `本次 ${(incoming.size / 1024).toFixed(1)}MB）。请先删除不再需要的资料。`,
    };
  }

  if (usage.textChars > MAX_PROJECT_TEXT_CHARS) {
    // 数字必须给全：只说「超限」用户不知道该删多少
    return {
      ok: false,
      usage,
      reason:
        `本项目资料正文已达上限 ${num(MAX_PROJECT_TEXT_CHARS)} 字（已用 ${num(before.textChars)} 字，` +
        `本次 ${num(incoming.textChars)} 字）。正文会被注入 AI 提示词并按批次重复发送，` +
        `超量会显著推高调用成本。请先删除不再需要的资料，或精简后再传。`,
    };
  }

  return { ok: true, usage };
}

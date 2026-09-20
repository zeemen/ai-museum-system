// 从 Excel 工作簿里抽取纯文本，供 AI 读取。
//
// 逐个工作表转成 CSV：CSV 保留了行列结构，比把单元格拍平成一串字更利于模型理解
// 表格。工作表名一并带上——「报价明细」「面积分配」这类名字本身就是重要上下文。
import * as XLSX from "xlsx";

/** 单个工作簿最多抽取的字符数。 */
const MAX_CHARS = 200_000;

/**
 * 按工作表顺序抽取全表文本。
 *
 * 读取选项刻意收紧：不解析公式、不生成 HTML、不读样式。这些都是解析不可信文件时
 * 用不到却会扩大攻击面的能力（cellFormula 本身默认就是关闭的，这里显式写出来是为了
 * 让意图明确，避免以后有人顺手打开）。
 */
export function extractXlsxText(input: Buffer): string {
  // SheetJS 对认不出的输入非常宽容：会把纯文本甚至随机二进制当成单表 CSV 解析出来，
  // 结果是一堆乱码被当作正文存下来并喂给模型。.xlsx 必定是 ZIP（PK\x03\x04 开头），
  // 先卡一道，把改了扩展名的文本/图片挡在外面。
  if (input.length < 4 || input[0] !== 0x50 || input[1] !== 0x4b || input[2] !== 0x03 || input[3] !== 0x04) {
    throw new Error("不是有效的 .xlsx 文件（缺少 ZIP 文件头）");
  }

  const workbook = XLSX.read(input, {
    type: "buffer",
    cellFormula: false,
    cellHTML: false,
    cellStyles: false,
  });

  const parts: string[] = [];
  let total = 0;

  for (const name of workbook.SheetNames) {
    const sheet = workbook.Sheets[name];
    if (!sheet) continue;

    const csv = XLSX.utils.sheet_to_csv(sheet, { blankrows: false }).trim();
    if (!csv) continue; // 空表跳过，不要在正文里留一堆只有表名的噪声

    const block = `【工作表：${name}】\n${csv}`;
    parts.push(block);
    total += block.length;
    if (total >= MAX_CHARS) break; // 早退，避免继续转换后面的大表
  }

  return parts.join("\n\n").slice(0, MAX_CHARS).trim();
}

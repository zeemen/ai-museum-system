// Excel 正文抽取。工作簿在用例里现场生成，不放二进制夹具。
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as XLSX from "xlsx";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODULE = pathToFileURL(path.join(HERE, "..", "src", "lib", "xlsxText.ts")).href;
const { extractXlsxText } = await import(MODULE);

/** 用若干「表名 → 二维数组」造一个 xlsx Buffer。 */
function buildXlsx(sheets: Record<string, unknown[][]>): Buffer {
  const wb = XLSX.utils.book_new();
  for (const [name, rows] of Object.entries(sheets)) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), name);
  }
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}

test("多工作表按顺序抽取，表名带进正文", () => {
  const buf = buildXlsx({
    "面积分配": [["展区", "面积"], ["序厅", 120], ["主展区", 800]],
    "报价明细": [["项目", "金额"], ["多媒体", 500000]],
  });
  const text = extractXlsxText(buf);
  assert.match(text, /【工作表：面积分配】/);
  assert.match(text, /【工作表：报价明细】/);
  assert.ok(text.indexOf("面积分配") < text.indexOf("报价明细"), "应保持工作表顺序");
});

test("保留行列结构（转成 CSV 而不是拍平）", () => {
  const text = extractXlsxText(buildXlsx({ "S": [["展区", "面积"], ["序厅", 120]] }));
  assert.match(text, /展区,面积/);
  assert.match(text, /序厅,120/);
});

test("空工作表被跳过，不留只有表名的噪声", () => {
  const text = extractXlsxText(buildXlsx({ "有内容": [["a", 1]], "空表": [] }));
  assert.match(text, /【工作表：有内容】/);
  assert.ok(!text.includes("空表"), "空表不应出现在正文里");
});

test("中文与特殊字符原样保留", () => {
  const text = extractXlsxText(buildXlsx({ "S": [["展陈设计", "含,逗号"], ["引\"号", "换行后"]] }));
  assert.match(text, /展陈设计/);
  assert.match(text, /含,逗号|"含,逗号"/);
});

test("公式单元格取缓存值，不把公式文本当正文", () => {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([["数量", "单价", "合计"]]);
  // 第二行 C 列是公式，带缓存结果 300
  ws["A2"] = { t: "n", v: 10 };
  ws["B2"] = { t: "n", v: 30 };
  ws["C2"] = { t: "n", v: 300, f: "A2*B2" };
  ws["!ref"] = "A1:C2";
  XLSX.utils.book_append_sheet(wb, ws, "S");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;

  const text = extractXlsxText(buf);
  assert.match(text, /300/, "应取公式的缓存结果");
  assert.ok(!text.includes("A2*B2"), "公式文本不应出现在正文里");
});

test("超大工作簿被截断", () => {
  const rows = Array.from({ length: 20000 }, (_, i) => [`行${i}`, "x".repeat(40)]);
  const text = extractXlsxText(buildXlsx({ "大表": rows }));
  assert.ok(text.length <= 200_000, `应截断到 20 万字以内，实际 ${text.length}`);
  assert.ok(text.length > 10_000, "截断不等于丢空");
});

test("改了扩展名的文本/二进制被拒绝，而不是解析成乱码", () => {
  // SheetJS 本身很宽容：喂纯文本给它会得到一张乱码单表（实测 "这根本不是 xlsx"
  // 会变成 "è¿æ ¹æ¬ä¸æ¯ xlsx"）。那堆乱码会被当正文存下来喂给模型，所以先卡 ZIP 头。
  assert.throws(() => extractXlsxText(Buffer.from("这根本不是 xlsx")), /ZIP 文件头/);
  assert.throws(() => extractXlsxText(Buffer.alloc(0)), /ZIP 文件头/);
  assert.throws(() => extractXlsxText(Buffer.from([0x00, 0xff, 0x13, 0x37])), /ZIP 文件头/);
  assert.throws(() => extractXlsxText(Buffer.from("\x89PNG\r\n\x1a\n")), /ZIP 文件头/);
});

test("ZIP 头正确但内容不是 Excel，仍然抛错而不是返回空", () => {
  const fakeZip = Buffer.concat([Buffer.from("PK\x03\x04"), Buffer.from("garbage".repeat(20))]);
  assert.throws(() => extractXlsxText(fakeZip));
});

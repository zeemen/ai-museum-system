// 守住「选择器允许的格式」与「真能解析的格式」不再漂移。
//
// 这个 bug 的成因就是同一份格式清单在解析接口、accept、客户端预判断里各写一遍，
// 结果 .xlsx/.pptx/图片选得中却读不出内容，而读得出的 .txt/.md/.json 反而没列进去。
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODULE = pathToFileURL(path.join(HERE, "..", "src", "lib", "uploadFormats.ts")).href;
const {
  isParseableFile, isPlainTextFile,
  PARSEABLE_ACCEPT, PARSEABLE_EXTENSIONS, PLAIN_TEXT_EXTENSIONS,
} = await import(MODULE);

test("能解析的格式判定为可解析", () => {
  for (const f of ["a.txt","a.md","a.markdown","a.json","a.csv","a.text","a.docx","a.pdf","a.epub","a.xlsx"]) {
    assert.equal(isParseableFile(f), true, `${f} 应可解析`);
  }
});

test("解析不了的格式一律判定为不可解析", () => {
  // .doc 服务端明确拒绝；其余没有解析分支
  for (const f of ["a.doc","a.pptx","a.png","a.jpg","a.jpeg","a.webp","a.dwg","a.dxf","a.svg"]) {
    assert.equal(isParseableFile(f), false, `${f} 不应被当成可解析`);
  }
});

test("纯文本与富文档分开判定（决定走浏览器端读取还是服务端解析）", () => {
  assert.equal(isPlainTextFile("a.txt"), true);
  assert.equal(isPlainTextFile("a.md"), true);
  assert.equal(isPlainTextFile("a.docx"), false, "docx 要走 mammoth，不能当纯文本读");
  assert.equal(isPlainTextFile("a.pdf"), false, "pdf 要走 unpdf");
  assert.equal(isPlainTextFile("a.epub"), false, "epub 是 zip，必须走解包解析");
  assert.equal(isPlainTextFile("a.xlsx"), false, "xlsx 是 zip，必须走 SheetJS");
});

test("扩展名大小写不敏感", () => {
  for (const f of ["A.PDF","B.DocX","C.TXT","D.Md","E.EPUB"]) {
    assert.equal(isParseableFile(f), true, `${f} 应可解析`);
  }
});

test("没有扩展名、或扩展名恰好出现在文件名中间，都不算可解析", () => {
  assert.equal(isParseableFile("README"), false);
  assert.equal(isParseableFile("pdf"), false, "整个文件名就是 pdf、没有点，不算");
  assert.equal(isParseableFile("my.pdf.zip"), false, "真实扩展名是 zip");
  assert.equal(isParseableFile("my.zip.pdf"), true, "真实扩展名是 pdf");
});

test("accept 串覆盖且仅覆盖全部可解析扩展名", () => {
  const inAccept = PARSEABLE_ACCEPT.split(",").map((x: string) => x.replace(/^\./, ""));
  assert.deepEqual([...inAccept].sort(), [...PARSEABLE_EXTENSIONS].sort(),
    "accept 与可解析清单必须完全一致——两者漂移正是这个 bug 的成因");
});

test("纯文本清单是可解析清单的子集", () => {
  for (const e of PLAIN_TEXT_EXTENSIONS) {
    assert.ok(PARSEABLE_EXTENSIONS.includes(e), `${e} 应在可解析清单里`);
  }
});

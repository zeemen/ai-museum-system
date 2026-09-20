// EPUB 正文抽取。
//
// 测试用的 epub 在这里现场生成，不往仓库里塞二进制夹具——EPUB 就是个结构固定的
// ZIP，生成出来比存一个看不见内容的文件更说明问题。
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import JSZip from "jszip";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODULE = pathToFileURL(path.join(HERE, "..", "src", "lib", "epubText.ts")).href;
const { extractEpubText, htmlToText } = await import(MODULE);

/** 造一本结构完整的 EPUB：container.xml → content.opf → spine 两章。 */
async function buildEpub(chapters: { id: string; file: string; html: string }[]): Promise<Buffer> {
  const zip = new JSZip();
  zip.file("mimetype", "application/epub+zip", { compression: "STORE" });
  zip.file("META-INF/container.xml",
    `<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">`
    + `<rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`);
  const manifest = chapters.map((c) => `<item id="${c.id}" href="${c.file}" media-type="application/xhtml+xml"/>`).join("");
  const spine = chapters.map((c) => `<itemref idref="${c.id}"/>`).join("");
  zip.file("OEBPS/content.opf",
    `<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" version="2.0" unique-identifier="bid">`
    + `<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>展陈设计参考书</dc:title>`
    + `<dc:identifier id="bid">urn:uuid:test-0001</dc:identifier><dc:language>zh</dc:language></metadata>`
    + `<manifest><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>${manifest}</manifest>`
    + `<spine toc="ncx">${spine}</spine></package>`);
  zip.file("OEBPS/toc.ncx",
    `<?xml version="1.0"?><ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">`
    + `<head><meta name="dtb:uid" content="urn:uuid:test-0001"/></head><docTitle><text>展陈设计参考书</text></docTitle>`
    + `<navMap>${chapters.map((c, i) => `<navPoint id="n${i}" playOrder="${i + 1}"><navLabel><text>${c.id}</text></navLabel><content src="${c.file}"/></navPoint>`).join("")}</navMap></ncx>`);
  for (const c of chapters) zip.file(`OEBPS/${c.file}`, c.html);
  return zip.generateAsync({ type: "nodebuffer", mimeType: "application/epub+zip" });
}

const page = (title: string, body: string) =>
  `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml">`
  + `<head><title>${title}</title></head><body>${body}</body></html>`;

test("按 spine 顺序抽取全书正文", async () => {
  const buf = await buildEpub([
    { id: "c1", file: "c1.xhtml", html: page("第一章", "<h1>第一章 序厅设计</h1><p>序厅是第一印象。</p>") },
    { id: "c2", file: "c2.xhtml", html: page("第二章", "<h1>第二章 灯光照明</h1><p>重点照明决定层次。</p>") },
  ]);
  const text = await extractEpubText(buf);
  assert.match(text, /序厅是第一印象/);
  assert.match(text, /重点照明决定层次/);
  assert.ok(text.indexOf("序厅是第一印象") < text.indexOf("重点照明决定层次"), "章节顺序应与 spine 一致");
});

test("剥离 script 与 style，其内容不得混进正文", async () => {
  const buf = await buildEpub([{
    id: "c1", file: "c1.xhtml",
    html: page("第一章", `<style>.x{color:red}</style><p>正文可见</p><script>var leaked="不该出现"</script>`),
  }]);
  const text = await extractEpubText(buf);
  assert.match(text, /正文可见/);
  assert.ok(!text.includes("不该出现"), "script 内容不得进入正文");
  assert.ok(!text.includes("color:red"), "style 内容不得进入正文");
});

test("HTML 实体被解码，块级标签转成换行", async () => {
  const buf = await buildEpub([{
    id: "c1", file: "c1.xhtml",
    html: page("第一章", "<p>设计&amp;施工</p><p>甲&lt;乙</p><p>上行<br/>下行</p>"),
  }]);
  const text = await extractEpubText(buf);
  assert.match(text, /设计&施工/);
  assert.match(text, /甲<乙/);
  assert.match(text, /上行\n下行/);
  assert.ok(!text.includes("&amp;"), "不应残留未解码实体");
});

test("单个坏章节不影响整本书（能读多少读多少）", async () => {
  const buf = await buildEpub([
    { id: "c1", file: "c1.xhtml", html: page("好章节", "<p>这一章是好的</p>") },
    { id: "c_missing", file: "missing.xhtml", html: page("占位", "<p>x</p>") },
    { id: "c3", file: "c3.xhtml", html: page("好章节2", "<p>这一章也是好的</p>") },
  ]);
  // 把中间那章从 zip 里删掉，制造读取失败
  const zip = await JSZip.loadAsync(buf);
  zip.remove("OEBPS/missing.xhtml");
  const broken = await zip.generateAsync({ type: "nodebuffer", mimeType: "application/epub+zip" });

  const text = await extractEpubText(broken);
  assert.match(text, /这一章是好的/);
  assert.match(text, /这一章也是好的/, "坏章节之后的内容仍应被读到");
});

test("整本读不出文字时返回空串，交给调用方提示", async () => {
  const buf = await buildEpub([{ id: "c1", file: "c1.xhtml", html: page("空", "<p></p><div></div>") }]);
  assert.equal((await extractEpubText(buf)).trim(), "");
});

test("不是 EPUB 的数据会抛错，而不是悄悄返回空内容", async () => {
  await assert.rejects(() => extractEpubText(Buffer.from("这根本不是一个 epub 文件")));
});

test("超长的书会被截断，不把上下文撑爆", async () => {
  // 每章 20 万字，三章共 60 万字，超过 50 万字上限
  const chapter = (n: number) => ({
    id: `c${n}`, file: `c${n}.xhtml`,
    html: page(`第${n}章`, `<p>${"字".repeat(200_000)}</p>`),
  });
  const buf = await buildEpub([chapter(1), chapter(2), chapter(3)]);
  const text = await extractEpubText(buf);
  assert.ok(text.length <= 500_000, `应截断到 50 万字以内，实际 ${text.length}`);
  assert.ok(text.length > 100_000, "截断不等于丢空，仍应保留大量正文");
});

// ── htmlToText 直接测试 ──
// epub 包的 getChapter() 已经会剥 script/style，整条管线测不到这里的同类处理，
// 所以对这个纯函数单独下断言，让它不至于变成没人验证过的代码。

test("htmlToText：剥掉 script 与 style 的内容", () => {
  assert.equal(htmlToText("<style>.x{color:red}</style><p>正文</p>"), "正文");
  assert.equal(htmlToText('<script>var a="泄露"</script><p>正文</p>'), "正文");
  assert.ok(!htmlToText("<style>.a{b:c}</style>x").includes("b:c"));
});

test("htmlToText：块级标签转换行，行内标签直接去掉", () => {
  assert.equal(htmlToText("<p>一</p><p>二</p>"), "一\n二");
  assert.equal(htmlToText("上<br/>下"), "上\n下");
  assert.equal(htmlToText("<span>甲</span><em>乙</em>"), "甲乙");
  assert.equal(htmlToText("<li>甲</li><li>乙</li>"), "甲\n乙");
});

test("htmlToText：解码常见 HTML 实体", () => {
  assert.equal(htmlToText("<p>A&amp;B</p>"), "A&B");
  assert.equal(htmlToText("<p>&lt;标签&gt;</p>"), "<标签>");
  assert.equal(htmlToText("<p>&quot;引号&quot;</p>"), '"引号"');
  assert.equal(htmlToText("<p>&#39;撇号&#39;</p>"), "'撇号'");
  assert.equal(htmlToText("<p>空&nbsp;格</p>"), "空 格");
});

test("htmlToText：压缩多余空白，不产生三连空行", () => {
  assert.ok(!/\n{3,}/.test(htmlToText("<p>一</p><p></p><p></p><p>二</p>")));
  assert.equal(htmlToText("<p>多     空格</p>"), "多 空格");
});

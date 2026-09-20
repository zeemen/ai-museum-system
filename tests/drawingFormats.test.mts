// 图纸格式的两分：能喂给视觉模型的，和只能先存着的。
//
// 这个区分必须显式存在，否则两头都会错：
//  - 把 .dwg 当「读不了」就顺手不存 → 将来换上能识读的模型时，历史图纸一片空白；
//  - 把 .svg 当「图片」直接发给视觉模型 → 各家官方支持列表里都没有 SVG
//    （Gemini 明确只支持 PNG/JPEG/WEBP/HEIC/HEIF），换来的是一次 API 报错而非识图。
//
// 所以：存盘白名单要宽（留住原件），送模型白名单要窄（只送真能读的）。
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODULE = pathToFileURL(path.join(HERE, "..", "src", "lib", "drawingFormats.ts")).href;
const {
  VISION_EXTENSIONS, ARCHIVE_EXTENSIONS, STORABLE_EXTENSIONS, VISION_MIME,
  isVisionReadable, isArchiveOnly, isStorableUpload, visionMimeFor, DRAWING_ACCEPT,
} = await import(MODULE);

test("CAD 与 SVG 会被存下来，但不会被送给视觉模型", () => {
  for (const f of ["平面图.dwg", "立面.dxf", "剖面.svg"]) {
    assert.equal(isStorableUpload(f), true, `${f} 必须落盘——不存就等于将来换模型时手里是空的`);
    assert.equal(isVisionReadable(f), false, `${f} 现有模型读不了，送过去只会换来报错`);
    assert.equal(isArchiveOnly(f), true, f);
  }
});

test("位图格式既落盘也送模型", () => {
  for (const f of ["a.png", "b.jpg", "c.jpeg", "d.webp", "e.gif"]) {
    assert.equal(isStorableUpload(f), true, f);
    assert.equal(isVisionReadable(f), true, f);
    assert.equal(isArchiveOnly(f), false, f);
  }
});

test("两张白名单不得重叠——一个格式不可能既能读又只能存", () => {
  const overlap = VISION_EXTENSIONS.filter((e: string) => ARCHIVE_EXTENSIONS.includes(e));
  assert.deepEqual(overlap, [], `重叠：${overlap.join(",")}`);
});

test("每个可识读格式都必须有对应 MIME，否则发出去没法声明类型", () => {
  for (const ext of VISION_EXTENSIONS) {
    assert.ok(VISION_MIME[ext], `${ext} 缺少 MIME 映射`);
    assert.match(VISION_MIME[ext], /^image\//, `${ext} 的 MIME 不是 image/*`);
  }
});

test("MIME 由我们自己存下的扩展名推导，不依赖浏览器上报的类型", () => {
  // 浏览器对 .dwg 常常上报空字符串，对 .jpg 可能给 image/jpeg 也可能不给。
  // 存盘路径的扩展名是我们自己写的，才是可靠来源。
  assert.equal(visionMimeFor("uploads/proj_1/file_2.png"), "image/png");
  assert.equal(visionMimeFor("uploads/proj_1/file_2.jpg"), "image/jpeg");
  assert.equal(visionMimeFor("uploads/proj_1/file_2.jpeg"), "image/jpeg");
  assert.equal(visionMimeFor("uploads/proj_1/file_2.webp"), "image/webp");
  assert.equal(visionMimeFor("uploads/proj_1/file_2.dwg"), undefined, "读不了的格式不该给出 MIME");
  assert.equal(visionMimeFor("uploads/proj_1/file_2.svg"), undefined);
});

test("扩展名大小写不敏感", () => {
  for (const f of ["A.DWG", "B.Dxf", "C.SVG", "D.PNG", "E.JpG"]) {
    assert.equal(isStorableUpload(f), true, f);
  }
  assert.equal(isVisionReadable("D.PNG"), true);
  assert.equal(isVisionReadable("A.DWG"), false);
});

test("非图纸格式不走落盘这条路", () => {
  for (const f of ["说明.docx", "报告.pdf", "表.xlsx", "笔记.txt", "存档.zip", "无扩展名"]) {
    assert.equal(isStorableUpload(f), false, `${f} 不该被当图纸原件落盘`);
    assert.equal(isVisionReadable(f), false, f);
  }
});

test("accept 串覆盖全部可落盘格式——选得中的就必须存得下", () => {
  // 上一个同形状的 bug：选择器允许选的格式和真能处理的格式各写一份，结果漂移。
  const accepted = DRAWING_ACCEPT.split(",").map((s: string) => s.trim());
  for (const ext of STORABLE_EXTENSIONS) {
    assert.ok(accepted.includes(`.${ext}`), `.${ext} 能落盘却不在 accept 里，用户根本选不到`);
  }
  for (const a of accepted) {
    const ext = a.replace(/^\./, "");
    if (ext === "pdf") continue; // pdf 走文本解析，不落盘，是有意为之
    assert.ok(STORABLE_EXTENSIONS.includes(ext), `accept 里的 ${a} 落不了盘，选了等于白选`);
  }
});

test("STORABLE_EXTENSIONS 恰好是两张白名单之和，没有漏项", () => {
  assert.deepEqual(
    [...STORABLE_EXTENSIONS].sort(),
    [...VISION_EXTENSIONS, ...ARCHIVE_EXTENSIONS].sort()
  );
});

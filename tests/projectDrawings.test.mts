// 建筑图纸 → 视觉模型 的整条链路：落盘、读回、选模型、删除清理。
//
// fileStore 与 db 的根目录都由模块加载时的 process.cwd() 决定，所以先切到临时目录
// 再动态 import，绝不碰仓库里真实的 data/。
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const mod = (n: string) => pathToFileURL(path.join(HERE, "..", "src", "lib", `${n}.ts`)).href;

const TMP = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "museum-draw-"));
fs.mkdirSync(path.join(TMP, "data"));
process.chdir(TMP);
const DB_FILE = path.join(TMP, "data", "db.json");

const fileStore = await import(mod("fileStore"));
const { loadArchDrawings, hasArchDrawings, MAX_DRAWINGS_PER_CALL } = await import(mod("projectDrawings"));
const { resolveModelOverride, materialsToImages } = await import(mod("modelResolve"));

const ARCH = "[业主提供] 建筑图纸";
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex"); // 够当作图片字节用

function seed(files: unknown[], apiKeys: Record<string, string> = {}) {
  fs.writeFileSync(DB_FILE, JSON.stringify({
    projects: [{ id: "p1", name: "P", areas: [], createdBy: "u1" }],
    files, tasks: [], outputs: [], model_configs: [], option_menus: [],
    review_feedbacks: [], export_artifacts: [], output_versions: [],
    api_keys: apiKeys, users: [],
  }, null, 2), "utf-8");
}

const drawingRecord = (id: string, imagePath?: string) => ({
  id, projectId: "p1", name: `${id}.png`, path: "", type: "file", size: 1,
  docTypeLabel: ARCH, imagePath, mimeType: imagePath ? "image/png" : undefined,
  status: "success", createdAt: new Date().toISOString(),
});

test("图片落盘后能按相对路径读回，且不进 db.json", () => {
  seed([]);
  const rel = fileStore.saveImage("p1", "f1", "image/png", PNG);
  assert.equal(rel, "uploads/p1/f1.png");
  assert.ok(fs.existsSync(path.join(TMP, "data", rel)), "文件应真的落到卷上");
  assert.deepEqual(fileStore.readImage(rel), PNG);
  assert.ok(!fs.readFileSync(DB_FILE, "utf-8").includes(PNG.toString("base64")),
    "db.json 里不应出现图片内容");
});

test("只接受白名单内的图片类型", () => {
  assert.equal(fileStore.isStorableImage("image/png"), true);
  assert.equal(fileStore.isStorableImage("image/jpeg"), true);
  assert.equal(fileStore.isStorableImage("application/pdf"), false);
  assert.equal(fileStore.isStorableImage(undefined), false);
  assert.throws(() => fileStore.saveImage("p1", "f2", "application/pdf", PNG));
});

test("项目/文件标识里的路径穿越被挡下", () => {
  for (const bad of ["../escape", "a/b", "..", "p1/../.."]) {
    assert.throws(() => fileStore.saveImage(bad, "f", "image/png", PNG), /非法|越界/);
    assert.throws(() => fileStore.saveImage("p1", bad, "image/png", PNG), /非法|越界/);
  }
});

test("readImage 不会读到 uploads 目录之外", () => {
  fs.writeFileSync(path.join(TMP, "data", "db-secret.json"), "机密");
  assert.equal(fileStore.readImage("../data/db-secret.json"), undefined);
  assert.equal(fileStore.readImage("../../etc/hosts"), undefined);
});

test("只取建筑图纸，其它资料不混进来", () => {
  const rel = fileStore.saveImage("p1", "d1", "image/png", PNG);
  seed([
    drawingRecord("d1", rel),
    { ...drawingRecord("other"), docTypeLabel: "[业主提供] 招标文件", imagePath: rel, mimeType: "image/png" },
  ]);
  const imgs = loadArchDrawings("p1");
  assert.equal(imgs.length, 1, "只应取到建筑图纸那一张");
  assert.equal(imgs[0].mimeType, "image/png");
  assert.equal(imgs[0].base64, PNG.toString("base64"));
});

test("磁盘文件丢失的记录被跳过，不影响其余图纸", () => {
  const ok = fileStore.saveImage("p1", "ok", "image/png", PNG);
  seed([drawingRecord("gone", "uploads/p1/不存在.png"), drawingRecord("ok", ok)]);
  const imgs = loadArchDrawings("p1");
  assert.equal(imgs.length, 1, "缺文件的那条应被跳过而不是整体失败");
});

test(`单次调用最多附带 ${MAX_DRAWINGS_PER_CALL} 张图纸`, () => {
  const recs = [];
  for (let i = 0; i < MAX_DRAWINGS_PER_CALL + 4; i++) {
    recs.push(drawingRecord(`d${i}`, fileStore.saveImage("p1", `m${i}`, "image/png", PNG)));
  }
  seed(recs);
  assert.equal(loadArchDrawings("p1").length, MAX_DRAWINGS_PER_CALL);
});

test("hasArchDrawings 只看元数据，不需要磁盘上真有文件", () => {
  seed([drawingRecord("d1", "uploads/p1/并不存在.png")]);
  assert.equal(hasArchDrawings("p1"), true, "选模型阶段只该查元数据");
  seed([{ ...drawingRecord("d1"), imagePath: undefined }]);
  assert.equal(hasArchDrawings("p1"), false, "没落盘的图纸不算");
});

test("有图纸时必须选视觉模型，否则图片会被发给文字模型", () => {
  seed([], {
    gemini: "k-visual", openai: "k-text",
    text_model_provider: "openai", text_model_name: "gpt-text",
    visual_model_provider: "gemini", visual_model_name: "gemini-visual",
  });
  const withoutImages = resolveModelOverride({}, undefined, false);
  assert.equal(withoutImages?.modelName, "gpt-text", "无图像时走文字模型");

  const withDrawings = resolveModelOverride({}, undefined, true);
  assert.equal(withDrawings?.modelName, "gemini-visual", "有图纸时必须切到视觉模型");
});

test("删除项目时连带清掉它的上传目录", () => {
  fileStore.saveImage("p1", "x1", "image/png", PNG);
  const dir = path.join(TMP, "data", "uploads", "p1");
  assert.ok(fs.existsSync(dir));
  fileStore.deleteProjectImages("p1");
  assert.ok(!fs.existsSync(dir), "项目目录应被整个删掉");
});

test("删除单张图片不影响同项目其它图片", () => {
  const a = fileStore.saveImage("p1", "a", "image/png", PNG);
  const b = fileStore.saveImage("p1", "b", "image/png", PNG);
  fileStore.deleteImage(a);
  assert.equal(fileStore.readImage(a), undefined);
  assert.deepEqual(fileStore.readImage(b), PNG);
  fileStore.deleteImage(undefined); // 不该抛
  fileStore.deleteImage("../../etc/hosts"); // 越界路径应被忽略
});

// ── 设计面板参考资料：图片同样改为存卷、配置里只留路径 ──

test("参考资料图片按 imagePath 从卷上读回", () => {
  seed([]);
  const rel = fileStore.saveImage("p1", "mat1", "image/png", PNG);
  const imgs = materialsToImages([
    { name: "材质样册.png", text: "", imagePath: rel, mimeType: "image/png" },
  ]);
  assert.equal(imgs.length, 1);
  assert.equal(imgs[0].base64, PNG.toString("base64"));
  assert.equal(imgs[0].mimeType, "image/png");
});

test("早期内联的 imageBase64 仍然兼容", () => {
  const imgs = materialsToImages([
    { name: "旧图.png", text: "", imageBase64: "AAAA", mimeType: "image/jpeg" },
  ]);
  assert.deepEqual(imgs, [{ base64: "AAAA", mimeType: "image/jpeg" }]);
});

test("两者都在时以 imagePath 为准", () => {
  const rel = fileStore.saveImage("p1", "mat2", "image/png", PNG);
  const imgs = materialsToImages([
    { name: "x.png", text: "", imagePath: rel, imageBase64: "陈旧内容", mimeType: "image/png" },
  ]);
  assert.equal(imgs[0].base64, PNG.toString("base64"), "应读磁盘而不是用旧的内联内容");
});

test("磁盘文件缺失的资料被跳过，纯文本资料不产生图像", () => {
  const rel = fileStore.saveImage("p1", "mat3", "image/png", PNG);
  const imgs = materialsToImages([
    { name: "没了.png", text: "", imagePath: "uploads/p1/不存在.png", mimeType: "image/png" },
    { name: "说明.txt", text: "这是文字资料" },
    { name: "在的.png", text: "", imagePath: rel, mimeType: "image/png" },
  ]);
  assert.equal(imgs.length, 1, "只应剩下真实存在的那张图");
});

test("有图片资料时同样会切到视觉模型", () => {
  seed([], {
    gemini: "k-visual", openai: "k-text",
    text_model_provider: "openai", text_model_name: "gpt-text",
    visual_model_provider: "gemini", visual_model_name: "gemini-visual",
  });
  const rel = fileStore.saveImage("p1", "mat4", "image/png", PNG);
  const withImage = resolveModelOverride({}, [{ name: "a.png", text: "", imagePath: rel, mimeType: "image/png" }]);
  assert.equal(withImage?.modelName, "gemini-visual");
  const textOnly = resolveModelOverride({}, [{ name: "a.txt", text: "文字" }]);
  assert.equal(textOnly?.modelName, "gpt-text");
});

// ── CAD / SVG：存得下，但不送模型 ────────────────────────────────────────
//
// 用户的诉求是「先保留 CAD 和 SVG，以便将来切换到能理解它们的大模型」。
// 这个诉求有两个必要条件，缺一不可：
//   1. 原件真的落在卷上——否则将来换了模型，手里是空的；
//   2. 现在不送给读不了它们的模型——否则每次运行都换来一次 API 报错。
// 下面四条把这两件事都钉住。

test("CAD 原件真的写到了卷上（将来换模型时才有东西可用）", () => {
  const dwg = Buffer.from("AC1032-fake-dwg-bytes");
  const rel = fileStore.saveUpload("p1", "f_dwg", "一层平面图.dwg", dwg);

  assert.equal(rel, "uploads/p1/f_dwg.dwg");
  assert.ok(fs.existsSync(path.join(TMP, "data", rel)), "文件必须真的存在于卷上");
  assert.deepEqual(fileStore.readImage(rel), dwg, "读回来的字节必须与写进去的一致");
});

test("只有 CAD 的项目：图纸不进视觉模型，也不会把调用切到视觉模型", () => {
  fileStore.saveUpload("p1", "f_dwg", "平面.dwg", Buffer.from("dwg"));
  fileStore.saveUpload("p1", "f_dxf", "立面.dxf", Buffer.from("dxf"));
  seed([
    { id: "f_dwg", projectId: "p1", docTypeLabel: ARCH, name: "平面.dwg", imagePath: "uploads/p1/f_dwg.dwg", archiveOnly: true, status: "success" },
    { id: "f_dxf", projectId: "p1", docTypeLabel: ARCH, name: "立面.dxf", imagePath: "uploads/p1/f_dxf.dxf", archiveOnly: true, status: "success" },
  ]);

  assert.deepEqual(loadArchDrawings("p1"), [], "CAD 送过去只会换来 API 报错");
  assert.equal(hasArchDrawings("p1"), false,
    "不能因为「有图纸记录」就切到视觉模型——那是一次声称带图却一张都没带的昂贵空调用");
});

test("SVG 同样只存不送（各家视觉接口的支持列表里都没有它）", () => {
  fileStore.saveUpload("p1", "f_svg", "轴测.svg", Buffer.from("<svg/>"));
  seed([
    { id: "f_svg", projectId: "p1", docTypeLabel: ARCH, name: "轴测.svg", imagePath: "uploads/p1/f_svg.svg", mimeType: "image/svg+xml", status: "success" },
  ]);
  assert.deepEqual(loadArchDrawings("p1"), []);
  assert.equal(hasArchDrawings("p1"), false);
});

test("CAD 与位图混在一起时，只挑出位图，CAD 不干扰", () => {
  fileStore.saveUpload("p1", "f_dwg", "平面.dwg", Buffer.from("dwg"));
  fileStore.saveUpload("p1", "f_png", "效果图.png", PNG);
  seed([
    { id: "f_dwg", projectId: "p1", docTypeLabel: ARCH, name: "平面.dwg", imagePath: "uploads/p1/f_dwg.dwg", archiveOnly: true, status: "success" },
    { id: "f_png", projectId: "p1", docTypeLabel: ARCH, name: "效果图.png", imagePath: "uploads/p1/f_png.png", mimeType: "image/png", status: "success" },
  ]);

  const imgs = loadArchDrawings("p1");
  assert.equal(imgs.length, 1, "只有那张 png 该被带上");
  assert.equal(imgs[0].mimeType, "image/png");
  assert.equal(imgs[0].base64, PNG.toString("base64"));
  assert.equal(hasArchDrawings("p1"), true);
});

test("MIME 按落盘扩展名推导，浏览器上报错了也不受影响", () => {
  fileStore.saveUpload("p1", "f_jpg", "现场.jpg", PNG);
  seed([
    // 浏览器把 .jpg 报成了空字符串：真实发生过的情况
    { id: "f_jpg", projectId: "p1", docTypeLabel: ARCH, name: "现场.jpg", imagePath: "uploads/p1/f_jpg.jpg", mimeType: "", status: "success" },
  ]);
  const imgs = loadArchDrawings("p1");
  assert.equal(imgs.length, 1, "不能因为浏览器没给 MIME 就把这张图丢了");
  assert.equal(imgs[0].mimeType, "image/jpeg");
});

test("不在白名单里的格式一律拒绝落盘（别把 zip 当图纸原件存进卷）", () => {
  assert.throws(() => fileStore.saveUpload("p1", "f_zip", "打包.zip", Buffer.from("PK")), /不支持的图纸格式/);
  assert.throws(() => fileStore.saveUpload("p1", "f_none", "无扩展名", Buffer.from("x")), /不支持的图纸格式/);
});

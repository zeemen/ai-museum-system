/**
 * 四个生图平台的标识与展示名。
 *
 * 与 promptSkills.ts 分开的唯一原因：那个模块要用 fs 读 skill 文件，是服务端专用；
 * 而平台列表和标签客户端组件也要用（07 面板逐平台渲染）。合在一起会把 node:fs
 * 拖进浏览器包，构建直接失败。
 */

export type RenderPlatform = "midjourney" | "jimeng" | "nanoBanana" | "gptImage";

/** 顺序即 UI 展示顺序。 */
export const RENDER_PLATFORMS: readonly RenderPlatform[] = [
  "nanoBanana",
  "jimeng",
  "gptImage",
  "midjourney",
] as const;

export const PLATFORM_LABELS: Record<RenderPlatform, string> = {
  midjourney: "Midjourney",
  jimeng: "即梦 Jimeng",
  nanoBanana: "Nano Banana / Imagen",
  gptImage: "GPT Image / ChatGPT",
};

/** 03 / 04 / 05 的工具下拉共用同一份表，不再各自维护一套 id。 */
export const PLATFORM_OPTIONS: readonly { id: RenderPlatform; label: string }[] =
  RENDER_PLATFORMS.map((id) => ({ id, label: PLATFORM_LABELS[id] }));

/**
 * 把历史存下的工具 id 归一到四平台。
 *
 * 统一之前 03/04/05 各有一套词表：03/05 是 mj|sd|jm|dalle，04 是 mj|jimeng|sd|nano，
 * 07 是 midjourney|jimeng|nanoBanana|gptImage——四套四种写法。
 *
 * 已停用的 sd / dalle 落到 nanoBanana 而不是默认的 midjourney：这些 id 在旧代码里
 * **不追加任何后缀**（只有 mj 会加 `--ar/--v/--style raw`），落到 midjourney 会让
 * 存量项目的提示词凭空多出 MJ 参数。保住原有行为比对齐默认值重要。
 */
const LEGACY_ALIASES: Record<string, RenderPlatform> = {
  mj: "midjourney",       midjourney: "midjourney",
  jm: "jimeng",           jimeng: "jimeng",
  nano: "nanoBanana",     nanoBanana: "nanoBanana",
  gpt: "gptImage",        gptImage: "gptImage",
  sd: "nanoBanana",       dalle: "nanoBanana",
};

export function normalizeRenderPlatform(tool: string | null | undefined): RenderPlatform {
  return LEGACY_ALIASES[(tool ?? "").trim()] ?? "midjourney";
}

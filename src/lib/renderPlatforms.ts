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

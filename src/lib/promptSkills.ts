/**
 * 07 Prompt 集成 · 四个生图平台的 skill 加载。
 *
 * 每个平台有自己的提示词哲学——MJ 是关键词权重 + --参数，即梦是中文三段式，
 * Nano Banana 要整段叙事，GPT Image 要规格说明书式结构。让一次生成同时伺候四种写法，
 * 四者互相稀释；所以每个平台各用自己的 skill 单独调用一次。
 *
 * 服务端专用：读 prompt-skills/ 下由 scripts/sync-skills.mjs 从 .skill 包解压出的 markdown，
 * 与 db.ts 的 process.cwd() 读盘范式一致。
 */

import fs from "fs";
import path from "path";
import { RENDER_PLATFORMS as PLATFORM_LIST, type RenderPlatform } from "./renderPlatforms";

export { RENDER_PLATFORMS, PLATFORM_LABELS, type RenderPlatform } from "./renderPlatforms";

/** skill 包目录名，与 prompt-skills/ 下解压出的目录一一对应。 */
const SKILL_DIRS: Record<RenderPlatform, string> = {
  midjourney: "midjourney-exhibition-render-prompt",
  jimeng: "jimeng-exhibition-render-prompt",
  nanoBanana: "nano-banana-exhibition-render-prompt",
  gptImage: "chatgpt-image-exhibition-render-prompt",
};

const SKILL_ROOT = path.join(process.cwd(), "prompt-skills");

/** 四份包里的 vocabulary.md 字节完全相同，任取一份即可。 */
const SHARED_VOCABULARY_FROM: RenderPlatform = "midjourney";

const cache = new Map<RenderPlatform, string>();

function read(relative: string): string {
  const file = path.join(SKILL_ROOT, relative);
  try {
    return fs.readFileSync(file, "utf-8");
  } catch {
    // 不静默降级：缺文件说明 .skill 没解压，此时若退回内置字符串，
    // 用户会以为 skill 生效了，而实际上四个平台又回到了同一套泛化规则。
    throw new Error(
      `Prompt 集成 skill 缺失：${file}。请在项目根目录运行 npm run skills:sync 从 .skill 包解压。`
    );
  }
}

/** 去掉 YAML frontmatter——那是 skill 的装载元数据，对模型没用。 */
function stripFrontmatter(md: string): string {
  const match = /^---\r?\n[\s\S]*?\r?\n---\r?\n/.exec(md);
  return match ? md.slice(match[0].length).trimStart() : md;
}

/**
 * 某平台的 system prompt：共用词库在前，平台规则在后。
 *
 * 顺序是有意的——四次调用共享同一段词库前缀，支持 prompt caching 的模型商可以整段命中缓存，
 * 反过来拼就命不中。词库必须带上：SKILL.md 里「查 references/vocabulary.md 取词」的指令
 * 若没有对应内容，就成了模型够不着的死引用。
 */
export function loadPlatformSkill(platform: RenderPlatform): string {
  const cached = cache.get(platform);
  if (cached) return cached;

  const vocabulary = read(path.join(SKILL_DIRS[SHARED_VOCABULARY_FROM], "references", "vocabulary.md"));
  const skill = read(path.join(SKILL_DIRS[platform], "SKILL.md"));

  const composed =
    `# 展馆展陈中英双语词库（下文 references/vocabulary.md 即指本节）\n\n` +
    `${stripFrontmatter(vocabulary)}\n\n---\n\n` +
    `${stripFrontmatter(skill)}`;

  cache.set(platform, composed);
  return composed;
}

/** 供构建期/启动期自检：四个平台的 skill 是否都读得到。 */
export function assertSkillsAvailable(): void {
  for (const platform of PLATFORM_LIST) loadPlatformSkill(platform);
}

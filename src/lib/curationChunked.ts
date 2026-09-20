/**
 * 01 策展大纲的分批生成——整份一次性生成连续失败后的退路。
 *
 * 为什么需要它：一份完整大纲要求「部分 contentOutline 与 content 各≥300字、
 * 单元各≥200字、组各≥150字、重点展项≥300字」，三个部分就能到三四万字符。
 * 在这个体量的嵌套 JSON 里，模型偶发写坏一个括号或引号是常态；线上首例故障
 * 就是 deepseek-v4-pro 在第 21656 字符处多闭了一层 `]`。自动重试能救大部分，
 * 但重试的是同一个大体量任务，出错概率并没有下降。分批把单次产出压到原来的
 * 几分之一，是从概率上解决而不是碰运气。
 *
 * 为什么是两趟而不是直接切：
 *   第 1 趟只要「总纲 + 部分清单」——输出很小，几乎不会写坏；
 *   第 2 趟起每批带着总纲和完整清单去写 AREAS_PER_CHUNK 个部分的详情。
 * 每一批都看得见全局，叙事主线、情绪曲线、部分之间的递进关系才接得上。
 * 若各批互不知情地闷头写，拼出来的会是几段各说各话的文字。
 *
 * 本模块刻意不 import agentRunner：发请求这件事由调用方以 `callJson` 注入。
 * 一来避免与 agentRunner 形成循环依赖，二来这个仓库没有测试框架，可测性只能
 * 靠设计换——注入之后，提示词拼装与合并逻辑都能脱离 Next 单独跑断言。
 */

/** 每批生成几个部分。用户 2026-08-02 指定为 2。 */
export const AREAS_PER_CHUNK = 2;

/** 第 1 趟返回的部分清单条目：此时只有编号和标题。 */
export interface AreaStub {
  id: string;
  title: string;
}

/** 用户在策划面板指定的层级数量。自动规划模式下两者都为空，交给模型决定。 */
export interface CurationStructure {
  unitCounts?: number[];
  subPartitionCounts?: number[][];
}

export interface ChunkedDeps {
  /**
   * 发一次请求并返回解析好的 JSON。重试策略由调用方决定——本模块不关心
   * 重试几次，只关心「这一批要到了没有」。
   */
  callJson: (prompt: string, label: string) => Promise<unknown>;
  log: (text: string) => void;
}

const OVERRIDE_HEADER = `

────────────────────────────────
【本次任务调整 —— 覆盖上文的「返回格式」要求】
上文的项目背景、策划参数、内容与字数要求全部继续有效，唯独返回格式以本段为准。`;

/** 第 1 趟：只要总纲和部分清单，不要任何部分详情。 */
export function buildSkeletonPrompt(basePrompt: string): string {
  return `${basePrompt}${OVERRIDE_HEADER}

本次**只完成第一步**：确定展馆名称、主题、定位、策展总纲，以及各部分的清单。
**不要**输出任何部分的详细内容。

只返回如下 JSON（不含 Markdown 包裹）：
{
  "name": "展馆名字",
  "theme": "核心主题",
  "positioning": "核心定位说明",
  "curationOutline": "策展总纲全文，按上文要求 600-1000 字，统领全局、不分部分",
  "areas": [
    { "id": "area-1", "title": "部分一名称" },
    { "id": "area-2", "title": "部分二名称" }
  ]
}

areas 里每项**只写 id 和 title**，不要 style、contentOutline、content、exhibits、units。
部分的数量与先后顺序，按上文【策划参数设定】中的划分要求确定。`;
}

/** 把某一批对应的层级数量规格摘出来，让这批的结构与用户设定一致。 */
function structureSpecFor(
  structure: CurationStructure,
  fromIndex: number,
  toIndex: number
): string {
  const units = structure.unitCounts?.slice(fromIndex, toIndex + 1) ?? [];
  const subs = structure.subPartitionCounts?.slice(fromIndex, toIndex + 1) ?? [];
  if (units.length === 0 && subs.length === 0) {
    return `- 本批各部分的展示单元数量、各单元的组数量：按上文的自动规划要求，由你依据内容体量决定。`;
  }
  const lines: string[] = [];
  if (units.length) lines.push(`- 本批各部分的展示单元数量（依次对应下方待生成的部分）: ${JSON.stringify(units)}`);
  if (subs.length) lines.push(`- 本批各部分各单元的组数量（二维数组，与上一行一一对应）: ${JSON.stringify(subs)}`);
  return lines.join("\n");
}

/**
 * 第 2 趟起：生成 [fromIndex, toIndex] 这一批部分的完整内容。
 *
 * 索引是 0 基的；提示词里对用户展示的序号统一 +1，避免模型把「第 0 部分」
 * 当成一个真的部分。
 */
export function buildChunkPrompt(
  basePrompt: string,
  globals: { name?: string; theme?: string; positioning?: string; curationOutline?: string },
  allStubs: readonly AreaStub[],
  fromIndex: number,
  toIndex: number,
  structure: CurationStructure
): string {
  const roster = allStubs.map((s, i) => `${i + 1}. ${s.title}`).join("\n");
  const assigned = allStubs
    .slice(fromIndex, toIndex + 1)
    .map((s, i) => `第 ${fromIndex + i + 1} 个部分「${s.title}」（id 必须写 "${s.id}"）`)
    .join("；");

  return `${basePrompt}${OVERRIDE_HEADER}

整馆的总纲与部分清单**已经确定**，不得改动：

- 展馆名称：${globals.name ?? ""}
- 核心主题：${globals.theme ?? ""}
- 核心定位：${globals.positioning ?? ""}

策展总纲：
${globals.curationOutline ?? ""}

完整部分清单（共 ${allStubs.length} 个，顺序固定）：
${roster}

**本次只需产出：${assigned}。清单里的其余部分一概不要输出。**
撰写时请扣住上面的策展总纲与完整清单，让本批内容在整体叙事主线与情绪曲线中
承接前一部分、铺垫后一部分，不要写成孤立的段落。

${structureSpecFor(structure, fromIndex, toIndex)}

字段与字数要求完全按上文执行：每个部分含 title、style、contentOutline、content，
配 2 个重点展项（exhibits），下辖展示单元（units），单元下辖三级组（subPartitions）；
部分的 contentOutline 与 content 各≥300字，单元各≥200字，组各≥150字，展项 content≥300字。

只返回如下 JSON（不含 Markdown 包裹），顶层**只有 areas 一个键**：
{
  "areas": [
    { "id": "${allStubs[fromIndex]?.id ?? "area-1"}", "title": "...", "style": "...", "contentOutline": "...", "content": "...", "exhibits": [ ... ], "units": [ ... ] }
  ]
}`;
}

/** 从任意形状里安全取出 areas 数组；取不到就返回空数组，由调用方判定。 */
function areasOf(value: unknown): unknown[] {
  if (!value || typeof value !== "object") return [];
  const areas = (value as { areas?: unknown }).areas;
  return Array.isArray(areas) ? areas : [];
}

function stubsOf(value: unknown): AreaStub[] {
  return areasOf(value)
    .map((a) => {
      if (!a || typeof a !== "object") return null;
      const { id, title } = a as { id?: unknown; title?: unknown };
      if (typeof title !== "string" || !title.trim()) return null;
      return { id: typeof id === "string" && id.trim() ? id : "", title };
    })
    .filter((s): s is AreaStub => s !== null)
    .map((s, i) => ({ id: s.id || `area-${i + 1}`, title: s.title }));
}

/** 把第 1 趟的顶层字段与各批的 areas 合成一份完整大纲。 */
export function mergeCuration(skeleton: unknown, areaBatches: readonly unknown[][]): Record<string, unknown> {
  const base = (skeleton && typeof skeleton === "object" ? { ...(skeleton as Record<string, unknown>) } : {});
  return { ...base, areas: areaBatches.flat() };
}

/** 把 0 基的 [from, to] 批次切片列出来。 */
export function chunkRanges(total: number, size: number = AREAS_PER_CHUNK): Array<[number, number]> {
  const ranges: Array<[number, number]> = [];
  for (let from = 0; from < total; from += size) {
    ranges.push([from, Math.min(from + size - 1, total - 1)]);
  }
  return ranges;
}

/**
 * 分批生成整份策展大纲。
 *
 * 任何一批失败都直接抛出——不再继续细分，也不拿空壳顶替。半份大纲看起来像
 * 成品，下游 02–07 会拿着它一路算下去，比直接失败更难查。
 */
export async function generateCurationInChunks(
  basePrompt: string,
  structure: CurationStructure,
  deps: ChunkedDeps,
  /**
   * 后续批次专用的精简提示词（省略了【客户现有大纲原文】）。
   *
   * 不传则退回用 basePrompt——行为与改动前完全一致，便于对照。
   */
  chunkBasePrompt?: string
): Promise<Record<string, unknown>> {
  const { callJson, log } = deps;

  log(`分批生成 · 第 1 步：先确定总纲与部分清单…`);
  const skeleton = await callJson(buildSkeletonPrompt(basePrompt), "总纲与部分清单");

  const stubs = stubsOf(skeleton);
  if (stubs.length === 0) {
    throw new Error(
      "分批生成失败：模型在第一步没有给出可用的部分清单（areas 为空或缺少 title）。" +
      "请重试；若反复出现，请检查策划参数中的部分/单元/组数量设定。"
    );
  }

  const ranges = chunkRanges(stubs.length);
  log(`部分清单已确定，共 ${stubs.length} 个部分：${stubs.map((s) => s.title).join("、")}`);
  log(`将分 ${ranges.length} 批生成详情，每批 ${AREAS_PER_CHUNK} 个部分。`);

  // 后续批次改用精简提示词：原始大纲已消化进上面的 skeleton（策展总纲），
  // 而总纲由 buildChunkPrompt 单独带给每一批。原文再重复 ranges.length 遍，
  // 省下的是「重复字数 × 批次数」的输入 token。
  const perChunkBase = chunkBasePrompt ?? basePrompt;
  if (chunkBasePrompt && chunkBasePrompt.length < basePrompt.length) {
    const savedPerChunk = basePrompt.length - chunkBasePrompt.length;
    log(
      `每批省略已消化的大纲原文 ${savedPerChunk.toLocaleString()} 字符，` +
      `${ranges.length} 批合计少发约 ${(savedPerChunk * ranges.length).toLocaleString()} 字符。`
    );
  }

  const batches: unknown[][] = [];
  for (const [from, to] of ranges) {
    const label = `第 ${from + 1}–${to + 1} 部分`;
    log(`分批生成 · ${label}（${to - from + 1} 个）…`);
    const prompt = buildChunkPrompt(perChunkBase, (skeleton ?? {}) as Record<string, string>, stubs, from, to, structure);
    const batch = areasOf(await callJson(prompt, label));
    if (batch.length === 0) {
      throw new Error(`分批生成失败：${label} 返回的 areas 为空。请重试。`);
    }
    batches.push(batch);
  }

  const merged = mergeCuration(skeleton, batches);
  const got = (merged.areas as unknown[]).length;
  if (got !== stubs.length) {
    log(`⚠️ 分批完成，但部分数量与清单不符：清单 ${stubs.length} 个，实收 ${got} 个。已按实收内容合并。`);
  } else {
    log(`✅ 分批生成完成，共 ${got} 个部分。`);
  }
  return merged;
}

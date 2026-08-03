/**
 * 为「某一段正文没写」构造一次定向补写请求。
 *
 * 起因：线上一份大纲里，几十个组中有一个组的正文模型没写。为这 150 字重跑
 * 整份大纲要 622 秒，还会把其余几万字全部换掉——用户满意的部分也一起没了。
 * 代价与收益完全不成比例。
 *
 * 这里只补那一段：把总纲、所在部分/单元的标题与正文作为上下文交给模型，
 * 让它写出符合上下文的一段，其余内容一个字不动。
 *
 * 输出是纯文本而不是 JSON。一段话没有结构可言，套一层 JSON 只是凭空多一种
 * 失败模式（引号没转义、括号没配平），而这正是我们一直在处理的那类故障。
 *
 * 层级的字数下限沿用策展提示词里的规定：部分≥300、单元≥200、组≥150。
 */

/**
 * 要补的是哪一级。层级决定字数下限与写作视角。
 *
 * newUnit 与其它三种不同：它不是补一段已有位置的正文，而是为一个没有展示单元
 * 的部分提议一个单元（标题 + 正文）。刻意限定「只提 1 个」——单元怎么划是策展
 * 决策，会直接决定 06/07 为该部分生成几张效果图，不该由模型替用户拍板。给 1 个
 * 起步、用户随时改名或再加，比它一口气划出三四个更可控。
 */
export type GapLevel = "area" | "unit" | "sp" | "newUnit";

export interface GapFillContext {
  /** 展馆名称、核心主题、策展总纲——让补出来的这段接得住整体调性。 */
  museumName?: string;
  theme?: string;
  curationOutline?: string;
  /** 所在部分。补部分正文时，areaContent 为空。 */
  areaTitle?: string;
  areaContent?: string;
  /** 所在单元。补部分正文时不填。 */
  unitTitle?: string;
  unitContent?: string;
  /** 补组正文时填。 */
  spTitle?: string;
  /** 同一单元下的兄弟组标题，用来避免内容重叠。 */
  siblingTitles?: string[];
}

const MIN_CHARS: Record<GapLevel, number> = { area: 300, unit: 200, sp: 150, newUnit: 200 };
const LEVEL_NAME: Record<GapLevel, string> = { area: "部分", unit: "展示单元", sp: "组", newUnit: "展示单元" };

function section(title: string, body: string | undefined): string {
  const t = (body ?? "").trim();
  return t ? `【${title}】\n${t}\n` : "";
}

export function minCharsFor(level: GapLevel): number {
  return MIN_CHARS[level];
}

/**
 * 构造补写提示词。
 *
 * 刻意反复强调「只输出正文」：这段文本会被直接写进编辑器的输入框，任何寒暄、
 * 标题、Markdown 包裹都会变成用户要手工删掉的垃圾。
 */
/**
 * 把「提议一个新单元」的响应拆成标题与正文。
 *
 * 约定第一行是标题、其余是正文。不套 JSON——两个短字段而已，套一层只是凭空多
 * 一种失败模式（引号未转义、括号未配平），这个产品已经为那类故障付过学费。
 *
 * 模型没按格式分行时，把全文当正文、标题留空：留空是诚实的（用户一眼看见要填），
 * 而随手编一个标题属于伪造内容，正是本产品明令不做的事。
 */
export function parseNewUnitResponse(raw: string): { title: string; content: string } {
  const lines = raw.trim().split("\n");
  const first = (lines[0] ?? "").trim().replace(/^(标题|单元标题)\s*[:：]\s*/, "");
  const rest = lines.slice(1).join("\n").trim();

  // 只有一行，或第一行长得像正文而不像标题 → 整体作为正文，标题留空。
  if (!rest || first.length > 40) return { title: "", content: raw.trim() };
  return { title: first, content: rest };
}

export function buildGapFillPrompt(level: GapLevel, ctx: GapFillContext): string {
  const minChars = MIN_CHARS[level];
  const levelName = LEVEL_NAME[level];

  if (level === "newUnit") {
    return `你是资深展馆策展人。下面这个部分目前没有任何展示单元，需要你提议一个。

${section("展馆名称", ctx.museumName)}${section("核心主题", ctx.theme)}${section("策展总纲", ctx.curationOutline)}${section(`该部分「${ctx.areaTitle ?? ""}」的布展大纲`, ctx.areaContent)}
【任务】
为部分「${ctx.areaTitle ?? ""}」提议**一个**展示单元。

【要求】
1. 只提 1 个单元，不要给出多个方案，也不要把它拆成若干单元。
   若该部分内容体量确实需要更多单元，由用户自行增补——这是策展决策。
2. 单元标题简洁凝练，不超过 20 字。
3. 正文写这个单元展示什么内容、如何组织叙事、观众获得什么认知，不少于 ${minChars} 字。
4. 不写空间做法与灯光材质，那是后续模块的事；不出现"S级/A级/B级"这类内部分级字样。

【输出格式】
第一行只写单元标题（不加"标题："等前缀、不加引号）。
第二行起写正文。
除此之外不要输出任何内容——你的输出会被直接拆成标题与正文填入表单。`;
  }

  const target =
    level === "area" ? `部分「${ctx.areaTitle ?? ""}」`
    : level === "unit" ? `部分「${ctx.areaTitle ?? ""}」下的展示单元「${ctx.unitTitle ?? ""}」`
    : `部分「${ctx.areaTitle ?? ""}」/ 单元「${ctx.unitTitle ?? ""}」下的组「${ctx.spTitle ?? ""}」`;

  const siblings = (ctx.siblingTitles ?? []).filter((t) => t && t !== ctx.spTitle);

  // 正在补写的那一级，它自己的正文不能作为上下文喂回去——那正是要模型写的东西，
  // 先给它看容易变成照抄。调用方目前也做了清空，但不该依赖调用方守规矩：
  // 这个模块自己说了算，换任何调用点都成立。
  const areaContext = level === "area" ? "" : ctx.areaContent;
  const unitContext = level === "sp" ? ctx.unitContent : "";

  return `你是资深展馆策展人。现有一份策展大纲已经完成，唯独下面这一处的布展大纲正文空缺，需要你补写。

${section("展馆名称", ctx.museumName)}${section("核心主题", ctx.theme)}${section("策展总纲", ctx.curationOutline)}${section(`所在部分「${ctx.areaTitle ?? ""}」的布展大纲`, areaContext)}${section(`所在单元「${ctx.unitTitle ?? ""}」的布展大纲`, unitContext)}${siblings.length ? `【同级其它${LEVEL_NAME[level]}】\n${siblings.join("、")}\n（内容不要与它们重复）\n` : ""}
【需要补写的位置】
${target}

【要求】
1. 只写这一处的布展大纲正文，不少于 ${minChars} 字。
2. 内容必须扣住上面的策展总纲与所在${level === "sp" ? "部分、单元" : "部分"}的既有正文，承接语境，不要另起炉灶。
3. 写展示什么内容、如何组织叙事、观众获得什么认知，不写空间做法与灯光材质——那是后续模块的事。
4. 不要出现"S级/A级/B级"这类内部分级字样。

【输出格式】
直接输出正文本身，不要任何前言、标题、编号、引号或 Markdown 包裹。你输出的全部内容会被原样填进该${levelName}的正文框。`;
}

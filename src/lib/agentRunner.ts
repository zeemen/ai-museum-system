import { db, Project, AgentTask, AgentOutput, ApiKeyStore } from "./db";
import { resolveMaxTokensCap } from "./modelLimits";
import { resolveLiveMaxTokens } from "./modelDiscoveryCache";
import { getMethodology, getStageLabel } from "./methodologies";
import { errorMessage } from "./errors";
import { generateCurationInChunks, AREAS_PER_CHUNK } from "./curationChunked";
import { callJsonWithRetry, JsonFormatFailure, MAX_JSON_ATTEMPTS } from "./llmJsonRetry";
import { Agent, setGlobalDispatcher } from "undici";

// LLM 调用可能长时间生成（大上下文/推理型模型）。关闭 undici 默认 300s 的
// header/body 超时，避免慢生成被误判为连接 "terminated"；仅保留连接建立超时。
setGlobalDispatcher(new Agent({ headersTimeout: 0, bodyTimeout: 0, connect: { timeout: 30_000 } }));

export interface CurationParams {
  hallTypes: string[];        // 大类
  hallSubtypes?: string[];    // 子分类
  hallThemes?: string[];      // 内容主题
  areaCount: number;
  unitCounts: number[];
  subPartitionCounts: number[][];
  styleDesc?: string;
  // true = 用户未指定部分/单元/组划分，由 AI 依据内容大纲/布展大纲自动规划数量并匹配内容
  autoStructure?: boolean;
  // 客户现有大纲全文：非空时进入「整合优化模式」，在保留原结构前提下补充优化
  existingOutline?: string;
  // 调整幅度权重 0-100：0=最大限度保留原文，100=允许较大幅度重组优化
  reviseWeight?: number;
}

export interface ModelOverride {
  provider: string;
  modelName: string;
  apiKey: string;
  apiBase?: string;
}

export type AgentStreamCallback = (event: { type: "log" | "chunk"; text: string }) => void;

const DEFAULT_API_BASES: Record<string, string> = {
  gemini: "https://generativelanguage.googleapis.com",
  openai: "https://api.openai.com/v1",
  deepseek: "https://api.deepseek.com",
  kimi: "https://api.moonshot.cn/v1",
  qwen: "https://dashscope.aliyuncs.com/compatible-mode/v1",
};

/**
 * 已停服的模型 ID → 该改选什么。
 *
 * DeepSeek 于 2026-07-24 15:59 UTC 下线 deepseek-chat / deepseek-reasoner，
 * 二者分别是 deepseek-v4-flash 的非思考／思考模式。老项目里存着这两个名字，
 * 直接发出去只会拿回供应商一句语焉不详的报错，用户无从下手，所以在发请求前
 * 就明说该换成什么。这里刻意不做静默改写——换模型会改变输出，得由用户自己定。
 */
const RETIRED_MODELS: Record<string, string> = {
  "deepseek-chat": "deepseek-flash",
  "deepseek-reasoner": "deepseek-flash 或 deepseek-v4-pro",

  // Gemini 官方「Previous models」页：2.0 Flash、2.0 Flash-Lite、3.1 Flash-Lite
  // Preview、3 Pro Preview 的端点均已关闭（All of these previous model endpoints
  // are now shut down）。1.5 系列更早，同样不再可用。
  "gemini-2.0-flash": "gemini-3.5-flash",
  "gemini-2.0-flash-exp": "gemini-3.5-flash",
  "gemini-2.0-flash-lite": "gemini-3.1-flash-lite",
  "gemini-1.5-flash": "gemini-3.5-flash",
  "gemini-1.5-pro": "gemini-3.5-flash",
  "gemini-3-pro-preview": "gemini-3.5-flash",
  "gemini-3.1-flash-lite-preview": "gemini-3.1-flash-lite",

  // OpenAI 现行产品线为 GPT-5.6（sol / terra / luna），官方文档已以它为准。
  "gpt-4o": "gpt-5.6",
  "gpt-4o-mini": "gpt-5.6-luna",
  "gpt-4-turbo": "gpt-5.6",
  "o1-mini": "gpt-5.6-terra",
  "o3-mini": "gpt-5.6-terra",
};

/**
 * `omitExistingOutline`：省略【客户现有大纲原文】整块。
 *
 * 分批生成时给后续批次用。第 1 趟已经把这份大纲消化成「策展总纲」，而总纲
 * 由 buildChunkPrompt 单独传给每一批——原文再带一遍是纯粹的重复计费：
 * 实测它占注入正文的 86%，而分批会把同一份提示词重发 ⌈部分数/2⌉ 次。
 */
function buildCurationPrompt(
  params: CurationParams,
  project?: Project,
  files?: import("./db").FileAsset[],
  opts?: { omitExistingOutline?: boolean }
): string {
  const { hallTypes, hallSubtypes, hallThemes, areaCount, unitCounts, subPartitionCounts, styleDesc, autoStructure, existingOutline, reviseWeight } = params;

  // 资料联动：从「项目资料中心」按分类取已解析文本（防止单段过长撑爆提示词）。
  const CONTENT_CAP = 256000;
  const capText = (s: string) => (s.length > CONTENT_CAP ? `${s.slice(0, CONTENT_CAP)}\n…（内容过长，已截断）` : s);
  const pickByLabel = (kw: string) =>
    (files ?? [])
      .filter((f) => (f.docTypeLabel ?? "").includes(kw) && f.parsedText && f.parsedText.trim())
      .map((f) => `〔${f.name}〕\n${f.parsedText!.trim()}`)
      .join("\n\n");
  const outlineFromFiles = pickByLabel("现有内容大纲");
  const unitMaterial = pickByLabel("单元资料");  // 匹配「展区、单元资料」

  // 现有内容大纲：策划面板手填/上传的 existingOutline + 资料中心「现有内容大纲」文件，合并后驱动整合优化模式。
  const effectiveOutline = [existingOutline?.trim(), outlineFromFiles].filter(Boolean).join("\n\n");

  // 整合优化模式：客户已提供较完整大纲，需在保留原结构前提下补充优化，而非从零生成。
  const reviseMode = !!effectiveOutline;
  const weight = Math.min(100, Math.max(0, reviseWeight ?? 30));

  // 划分规格：整合模式沿用现有大纲层级；手动模式按用户指定数量；自动模式由 AI 自行规划。
  const structureSpec = reviseMode
    ? `- 部分/单元/组划分：严格沿用客户现有大纲的既有层级结构，不得对部分、展示单元的划分做大的增删或重组`
    : autoStructure
    ? `- 部分/单元/组划分：用户未指定固定数量，请由你根据内容大纲、布展大纲的内容体量与叙事逻辑【自动规划】各层级数量`
    : `- 拟划分部分数量: ${areaCount} 个
- 各部分展示单元数量: ${JSON.stringify(unitCounts)}
- 各部分各单元组数量（二维数组，subPartitionCounts[部分索引][单元索引]）: ${JSON.stringify(subPartitionCounts)}`;

  const structureRequirement = reviseMode
    ? `部分划分（三级划分框架）：严格沿用客户现有大纲的部分/单元/组划分，不得新增、删除或重新切分部分与展示单元层级；保持原有标题、编号与叙事顺序。将整合优化后的内容逐一匹配进对应层级。每个【部分】【展示单元】【三级组】都必须同时输出两段一一对应的文字：`
    : autoStructure
    ? `部分划分（三级划分框架）：用户未指定部分/单元/组的数量，请你依据策展逻辑与内容体量【自动规划合理的层级数量并把内容匹配进去】：
   - 部分数量建议 3-7 个（含序厅与尾厅），各部分展示单元 1-4 个，各单元组 1-4 个；数量必须服从内容与叙事节奏，宁缺毋滥、不为凑数。
   - 【硬性要求】每一个部分都必须至少含 1 个展示单元，序厅与尾厅同样如此，不得省略。序厅、尾厅这类氛围性空间即使内容单薄，也要给出 1 个统摄全场的展示单元（例如序厅可设「主形象墙与开篇装置」一个单元）。
   - 遵循"序厅建立世界观 → 主题部分层层递进 → 高潮沉浸 → 尾厅价值升华"的叙事结构，并按信息重要性（核心≤10%/重点/辅助）内部分级把控密度，把生成的内容大纲、布展大纲内容合理分配到各部分/单元/组中；分级仅供内部权衡，正文不得出现"S级/A级/B级"等字样。
   每个【部分】【展示单元】【三级组】都必须同时输出两段一一对应的文字：`
    : `部分划分（三级划分框架）：严格按照${areaCount}个部分进行划分。每个【部分】【展示单元】【三级组】都必须同时输出两段一一对应的文字：`;

  const reviseBlock = reviseMode
    ? `【现有大纲整合优化模式 —— 最高优先级】:
客户已提供一份较为完整的展陈大纲，请勿从零重新创作。你的任务是：在【完整保留原大纲的部分/单元/组划分结构】的前提下，结合上方项目资料，对大纲内容进行整合、补充与优化。
- 调整幅度权重：${weight}%（0%＝仅查漏补缺与语言润色、最大限度保留原文；100%＝允许在层级骨架不变的前提下对内容做较大幅度的重组与提升）。请严格按该比例把控改动范围。
- 严禁增删或重新划分部分与展示单元层级；保持原有标题、编号与叙事顺序；仅在内容确有缺漏、错误或与新资料冲突时进行修订。
- 若原大纲某层级缺少「内容大纲」或「布展大纲」，请据其内容补全；若原大纲缺少组，可在不改变上层结构的前提下适度补充。
- 将整合优化后的内容完整匹配进对应的部分/单元/组，并输出与下方完全一致的 JSON 结构。

【客户现有大纲原文】:
${opts?.omitExistingOutline
  ? "（原文已在前一步消化为下方「策展总纲」，此处不再重复。请以策展总纲与部分清单为准。）"
  : capText(effectiveOutline)}

`
    : "";

  // 部分/单元参考资料：资料中心「部分或单元资料」文件内容，要求 AI 按层级匹配融入。
  const unitBlock = unitMaterial
    ? `【部分/单元参考资料 —— 请按内容匹配到对应层级】:
以下是甲方提供的、对应某些部分或单元的素材。请在生成大纲时，将这些内容准确消化、整合并匹配进相应的【部分】或【展示单元】的内容大纲/布展大纲中（不要简单堆砌或原样照搬）：
${capText(unitMaterial)}

`
    : "";

  const projectInfoLines: string[] = [];
  if (project) {
    projectInfoLines.push(`【项目基本情况】:`);
    projectInfoLines.push(`- 项目名称: ${project.name}`);
    if (project.client)         projectInfoLines.push(`- 委托方/甲方: ${project.client}`);
    if (project.location)       projectInfoLines.push(`- 项目地址: ${project.location}`);
    projectInfoLines.push(`- 建筑面积/空间规模: ${project.scale || "未填写"}`);
    if (project.exhibitionArea) projectInfoLines.push(`- 布展区面积: ${project.exhibitionArea} m²`);
    if (project.tempArea)       projectInfoLines.push(`- 临展区面积: ${project.tempArea} m²`);
    if (project.functionalArea) projectInfoLines.push(`- 功能区面积: ${project.functionalArea} m²`);
    if (project.budget)         projectInfoLines.push(`- 项目预算: ${project.budget}`);
    if (project.deadline)       projectInfoLines.push(`- 计划交付时间: ${project.deadline}`);
    if (project.targetAudience) projectInfoLines.push(`- 目标受众群体: ${project.targetAudience}`);
    if (project.theme)          projectInfoLines.push(`- 核心展示主题: ${project.theme}`);
    if (project.purpose)        projectInfoLines.push(`- 建设目的: ${project.purpose}`);
    if (project.restrictions)   projectInfoLines.push(`- 约束与限制: ${project.restrictions}`);
    if (files && files.length > 0) {
      const byType = files.reduce<Record<string, string[]>>((acc, f) => {
        const key = f.docTypeLabel ?? "其他资料";
        return { ...acc, [key]: [...(acc[key] ?? []), f.name] };
      }, {});
      projectInfoLines.push(`- 参考资料文件清单:`);
      for (const [label, names] of Object.entries(byType)) {
        projectInfoLines.push(`  · ${label}: ${names.join("、")}`);
      }
    } else if (project.sourceDocTypes && project.sourceDocTypes.length > 0) {
      projectInfoLines.push(`- 已备文件类型: ${project.sourceDocTypes.join("、")}`);
    }
    projectInfoLines.push("");
  }

  const venueLines = [
    `- 展馆大类 (多选): ${hallTypes.join(", ")}`,
    hallSubtypes && hallSubtypes.length ? `- 子类型 (多选): ${hallSubtypes.join(", ")}` : null,
    hallThemes && hallThemes.length ? `- 内容主题聚焦: ${hallThemes.join(", ")}` : null,
  ].filter(Boolean).join("\n");

  return `你是一个资深的展馆展陈设计策划总监。请为我策划一个展馆的规划设计大纲。

${projectInfoLines.join("\n")}${reviseBlock}${unitBlock}【策划参数设定】:
${venueLines}
${structureSpec}
${styleDesc ? `- 整体风格细节描述（用于指导空间美学方向）: ${styleDesc}\n` : ""}
【生成要求】:
1. 展馆名称：结合类型和风格起一个非常大气、专业、有吸引力的名字。
2. 展馆主题：提炼出一个具有诗意或震撼力的8-16字核心展示主题。
3. 展馆定位：用一句话精练概括展馆建设的宗旨与核心定位。
4. 策展大纲（curationOutline，顶层，不映射到各部分）：撰写一段完整的策展总纲，涵盖策展理念与价值主张、核心叙事主线与情绪曲线、整体部分序列的推导逻辑、观众认知与体验目标。600-1000字，自成体系，统领全局，不分部分。
5. ${structureRequirement}
   - contentOutline（内容大纲）：本层级"展示什么"——展示内容、叙事要点、信息层级、核心展品与知识点，聚焦内容与故事，不写空间布置。
   - content（布展大纲）：本层级"怎么布展"——空间布局、展陈形式与手段、平面布置、色彩材质、灯光与互动等布展设计，聚焦落地呈现。
   - 一级【部分】：含 title、style 空间视觉风格、contentOutline、content；并配 2 个【重点展项】（exhibits，每个含 title + content 描述其多媒体交互手段与表现形式）。
   - 二级【展示单元】：含 title、style、contentOutline、content。
   - 三级【组】（subPartitions）：含 title、style、contentOutline、content。
   - 【结构底线】任何部分的 units 都不得为空数组或缺失——下游的空间设计与提示词生成一律按「组」逐个进行，没有展示单元的部分会整个掉队：不会产出效果图提示词，也不会出现在导出表中。序厅尤其要注意，它的专项设计需要挂在自己的组上才能生效。
   - 字数：部分 contentOutline 与 content 各≥300字；单元各≥200字；组各≥150字；重点展项 content≥300字。
   - 所有内容用中文，详尽具体、避免空洞套话；同一节点的 contentOutline 与 content 必须各有侧重、不得雷同。
6. 返回格式：请务必只返回一个标准的 JSON 对象，不含有任何 Markdown 格式包裹（不需要 \`\`\`json 开头）。

JSON结构示例如下：
{
  "name": "展馆名字",
  "theme": "核心主题",
  "positioning": "核心定位说明",
  "curationOutline": "策展大纲全文：策展理念、叙事主线与情绪曲线、整体部分序列推导逻辑、观众认知与体验目标（600-1000字，不分部分）",
  "areas": [
    {
      "id": "area-1",
      "title": "部分一名称",
      "style": "部分一整体空间风格",
      "contentOutline": "部分一【内容大纲】：展示什么内容、叙事要点、信息层级、核心展品知识点",
      "content": "部分一【布展大纲】：空间布局、展陈形式手段、平面布置、色彩材质、灯光互动",
      "exhibits": [
        { "id": "exhibit-1-1", "title": "重点展项一名称", "content": "重点展项一的多媒体交互表现形式说明" }
      ],
      "units": [
        {
          "id": "unit-1-1",
          "title": "展示单元一",
          "style": "展示单元一空间风格",
          "contentOutline": "单元一【内容大纲】：展示内容与叙事要点",
          "content": "单元一【布展大纲】：布展形式与空间陈列",
          "subPartitions": [
            { "id": "subpart-1-1-1", "title": "三级组一", "style": "三级组一空间视觉风格", "contentOutline": "组一【内容大纲】：展示内容要点", "content": "组一【布展大纲】：平面布置与展陈手段" }
          ]
        }
      ]
    }
  ]
}`;
}

/** What the provider returned, plus why it stopped. */
export interface LLMResult {
  text: string;
  /** Provider-reported stop reason: OpenAI "length"/"stop", Gemini "MAX_TOKENS"/"STOP". Null if none was sent. */
  finishReason: string | null;
}

async function readGeminiStream(response: Response, onToken: (chunk: string) => void): Promise<LLMResult> {
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let fullText = "";
  let buffer = "";
  let finishReason: string | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      const data = line.slice(6).trim();
      if (!data) continue;
      try {
        const json = JSON.parse(data);
        const chunk = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
        if (chunk) { fullText += chunk; onToken(chunk); }
        const reason = json.candidates?.[0]?.finishReason;
        if (reason) finishReason = reason;
      } catch { /* ignore malformed SSE chunks */ }
    }
  }
  return { text: fullText, finishReason };
}

async function readOpenAIStream(response: Response, onToken: (chunk: string) => void): Promise<LLMResult> {
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let fullText = "";
  let buffer = "";
  let finishReason: string | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      const data = line.slice(6).trim();
      if (!data || data === "[DONE]") continue;
      try {
        const json = JSON.parse(data);
        const delta = json.choices?.[0]?.delta?.content ?? "";
        if (delta) { fullText += delta; onToken(delta); }
        // Ground truth for why generation stopped: "length" = hit the output
        // ceiling, "stop" = the model chose to end. Without it, an incomplete
        // response can only be guessed at.
        const reason = json.choices?.[0]?.finish_reason;
        if (reason) finishReason = reason;
      } catch { /* ignore malformed SSE chunks */ }
    }
  }
  return { text: fullText, finishReason };
}

export interface LLMImage {
  base64: string;   // raw base64 or a full `data:<mime>;base64,...` URL
  mimeType: string; // e.g. "image/png"
}

function stripDataUrlPrefix(b64: string): string {
  const idx = b64.indexOf("base64,");
  return idx >= 0 ? b64.slice(idx + 7) : b64;
}
function toImageDataUrl(img: LLMImage): string {
  return img.base64.startsWith("data:") ? img.base64 : `data:${img.mimeType};base64,${img.base64}`;
}

export async function callLLM(
  provider: string,
  model: string,
  systemPrompt: string,
  userPrompt: string,
  temperature: number,
  maxTokens: number,
  apiKeys: ApiKeyStore,
  onToken?: (chunk: string) => void,
  images?: LLMImage[],
  onMeta?: (meta: LLMResult) => void
): Promise<string> {
  const emitMeta = (r: LLMResult): string => { onMeta?.(r); return r.text; };
  const imgs = images ?? [];
  const apiKey = (apiKeys as Record<string, string | undefined>)[provider];

  if (!apiKey) {
    throw new Error(`API key for provider "${provider}" is not configured in Admin panel.`);
  }

  const customBase = (apiKeys as Record<string, string | undefined>)[`${provider}_base`];

  if (provider === "gemini") {
    const base = customBase ?? DEFAULT_API_BASES.gemini;

    const geminiParts: Array<Record<string, unknown>> = [
      { text: `System Instruction: ${systemPrompt}\n\nUser Input:\n${userPrompt}` },
      ...imgs.map((img) => ({ inline_data: { mime_type: img.mimeType, data: stripDataUrlPrefix(img.base64) } })),
    ];

    if (onToken) {
      const url = `${base}/v1beta/models/${model}:streamGenerateContent?key=${apiKey}&alt=sse`;
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            { role: "user", parts: geminiParts },
          ],
          generationConfig: { temperature, maxOutputTokens: maxTokens },
        }),
      });
      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Gemini API Error (Status ${response.status}): ${errText}`);
      }
      return emitMeta(await readGeminiStream(response, onToken));
    }

    const url = `${base}/v1beta/models/${model}:generateContent?key=${apiKey}`;
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          { role: "user", parts: geminiParts },
        ],
        generationConfig: { temperature, maxOutputTokens: maxTokens },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Gemini API Error (Status ${response.status}): ${errText}`);
    }

    const data = await response.json();
    return emitMeta({
      text: data.candidates?.[0]?.content?.parts?.[0]?.text ?? "",
      finishReason: data.candidates?.[0]?.finishReason ?? null,
    });
  }

  // OpenAI-compatible providers: openai, deepseek, kimi, qwen
  const defaultBases: Record<string, string> = {
    openai: "https://api.openai.com/v1/chat/completions",
    deepseek: "https://api.deepseek.com/chat/completions",
    kimi: "https://api.moonshot.cn/v1/chat/completions",
    qwen: "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions",
  };

  const baseUrl = customBase
    ? `${customBase}/chat/completions`
    : (defaultBases[provider] ?? `${DEFAULT_API_BASES[provider] ?? ""}/chat/completions`);

  const response = await fetch(baseUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: imgs.length
            ? [
                { type: "text", text: userPrompt },
                ...imgs.map((img) => ({ type: "image_url", image_url: { url: toImageDataUrl(img) } })),
              ]
            : userPrompt,
        },
      ],
      temperature,
      max_tokens: maxTokens,
      ...(onToken ? { stream: true } : {}),
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`${provider.toUpperCase()} API Error (Status ${response.status}): ${errText}`);
  }

  if (onToken) {
    return emitMeta(await readOpenAIStream(response, onToken));
  }

  const data = await response.json();
  return emitMeta({
    text: data.choices?.[0]?.message?.content ?? "",
    finishReason: data.choices?.[0]?.finish_reason ?? null,
  });
}


// Global Agent Runner Orchestrator
export async function runAgentStage(
  projectId: string,
  stage: string,
  curationParams?: CurationParams,
  styleDesc?: string,
  modelOverride?: ModelOverride,
  onStream?: AgentStreamCallback
): Promise<AgentOutput> {
  const project = db.getProject(projectId);
  if (!project) throw new Error("Project not found");

  const emit = (type: "log" | "chunk", text: string) => onStream?.({ type, text });

  const keys = db.getApiKeys();
  const configs = db.getModelConfigs();
  const config = configs.find(c => c.stage === (stage === "space_design" ? "master_design" : stage));

  const currentTask: AgentTask = {
    id: `task_${projectId}_${stage}`,
    projectId,
    stage,
    status: "running",
    logs: ["Initializing Agent Stage Task...", `Loading methodology skill for stage: ${stage}`],
    updatedAt: new Date().toISOString()
  };
  db.saveTask(currentTask);
  emit("log", "Initializing Agent Stage Task...");
  emit("log", `Loading methodology skill for stage: ${stage}`);

  const startTime = Date.now();

  const log = (text: string) => {
    currentTask.logs.push(text);
    emit("log", text);
    // 同时写一份到 stdout。任务日志存在库里，只有登录进界面、找到那个项目才看得到；
    // 线上排查的人手里通常只有 Railway 日志。重试与分批降级尤其需要事后可查——
    // 它们只在偶发格式错时触发，错过就没有第二次现场。
    // 这里走 log() 的都是里程碑（模型流式输出走的是 emit("chunk")），不会刷屏。
    console.log(`[agent:${stage}:${projectId}] ${text}`);
  };

  try {
    // 方法论 skill：随代码打包的精炼专家方法论，取代运行时读父目录文件夹的脆弱 RAG。
    const methodology = getMethodology(stage);
    log(methodology
      ? `已加载「${getStageLabel(stage)}」方法论 skill（${methodology.length} 字，随应用打包）`
      : `「${getStageLabel(stage)}」暂无方法论 skill，使用基础人设`);
    db.saveTask(currentTask);

    // 项目专属资料（动态，按项目不同）：上传文件清单已在 userPrompt 中纳入上下文。
    const projectFiles = db.getProjectFiles(projectId);

    // 分批兜底专用的精简提示词，仅 curation 阶段会被赋值
    let curationChunkPrompt: string | undefined;

    let output: AgentOutput;

    const hasOverride = !!modelOverride?.apiKey;
    const effectiveProvider = hasOverride ? modelOverride!.provider : (config?.provider ?? "");
    const effectiveModel = hasOverride ? modelOverride!.modelName : (config?.model ?? "");
    const effectiveSystemPrompt = config?.systemPrompt ?? "你是一位资深展馆展陈设计策划专家。请严格按照用户要求生成策划方案，只返回标准JSON。";
    const effectiveTemperature = config?.temperature ?? 0.7;
    // 期望值：覆盖/用户模型时争取更大输出（上限 128k）；再按「模型/供应商」上限钳制，避免超限 400。
    const desiredMaxTokens = hasOverride
      ? Math.max(config?.maxTokens ?? 0, 128000)
      : (config?.maxTokens ?? 8000);
    const effectiveKeys = hasOverride
      ? ({
          ...keys,
          [modelOverride!.provider]: modelOverride!.apiKey,
          ...(modelOverride!.apiBase ? { [`${modelOverride!.provider}_base`]: modelOverride!.apiBase } : {}),
        } as ApiKeyStore)
      : keys;

    // 输出上限：静态表优先；表里没有就问供应商自己。
    //
    // 只在「表里没有」时才发这次请求——模型已登记就完全不触发，正常路径零开销。
    // 而表里没有恰恰是会判错的那种情况：deepseek-flash 漏登记时静默落到 8192，
    // 是真实上限的 1/47，报错却让用户去调一个他调不动的参数。
    let cap = resolveMaxTokensCap(effectiveProvider, effectiveModel);
    if (cap.source !== "model") {
      const liveCap = await resolveLiveMaxTokens(
        effectiveProvider,
        effectiveModel,
        effectiveKeys[effectiveProvider as keyof ApiKeyStore] as string | undefined,
        effectiveKeys[`${effectiveProvider}_base` as keyof ApiKeyStore] as string | undefined
      );
      if (liveCap) {
        cap = { limit: liveCap, source: "live" };
        log(`模型「${effectiveModel}」的输出上限取自供应商接口：${liveCap.toLocaleString()}（内置表中未登记）。`);
      }
    }
    const effectiveMaxTokens = Math.min(desiredMaxTokens, cap.limit);

    // 连供应商也问不到时才告警。不说出来的话，用户只会在十几分钟后收到一句
    // 「请调高 maxTokens」——可他调不动：这里已经把它钳死了。
    if (cap.source !== "model" && cap.source !== "live" && desiredMaxTokens > cap.limit) {
      log(
        `⚠️ 模型「${effectiveModel}」未登记输出上限，且未能从供应商接口取到，` +
        `本次按${cap.source === "provider" ? `供应商 ${effectiveProvider} 的` : "全局"}默认值 ` +
        `max_tokens=${cap.limit.toLocaleString()} 发出（期望 ${desiredMaxTokens.toLocaleString()}）。` +
        `若输出被截断，原因就在这里，而不是你的 maxTokens 配置——请先核对模型名拼写；` +
        `名字无误则需在 src/lib/modelCatalog.ts 中登记它的真实上限。`
      );
    }

    const isRealApiConfigured = hasOverride || (config && config.provider !== "local" && keys[config.provider as keyof typeof keys]);

    if (isRealApiConfigured) {
      // 停服的模型名要在发请求之前拦下：直接发出去只会拿回供应商一句语焉不详的
      // 报错，用户看不出该改什么。老项目的运行参数里存着这些名字，改默认值救不了。
      const replacement = RETIRED_MODELS[effectiveModel];
      if (replacement) {
        const detail =
          `模型「${effectiveModel}」已于 2026-07-24 停止服务，无法调用。` +
          `请在「运行参数设置」中改选 ${replacement} 后重新生成。`;
        log(`❌ ${detail}`);
        throw new Error(detail);
      }

      log(`Invoking live LLM using supplier "${effectiveProvider}" and model "${effectiveModel}"...`);
      db.saveTask(currentTask);

      const systemPrompt = methodology
        ? `${effectiveSystemPrompt}\n\n【专业方法论（务必内化并贯穿全程）】\n${methodology}`
        : effectiveSystemPrompt;

      let userPrompt = `Project Name: ${project.name}\nTheme: ${project.theme}\nScale: ${project.scale}\nStyle: ${project.style}\nRestrictions: ${project.restrictions}\n\n`;
      userPrompt += `Exhibition zones are:\n${project.areas.map(a => `- ${a.title}: Theme: ${a.theme}. Context: ${a.content}`).join("\n")}\n\n`;

      if (projectFiles.length > 0) {
        const byType = projectFiles.reduce<Record<string, string[]>>((acc, f) => {
          const key = f.docTypeLabel ?? "其他资料";
          return { ...acc, [key]: [...(acc[key] ?? []), f.name] };
        }, {});
        userPrompt += `Reference documents uploaded by client:\n`;
        for (const [label, names] of Object.entries(byType)) {
          userPrompt += `- ${label}: ${names.join(", ")}\n`;
        }
        userPrompt += "\n";
      }

      if (stage === "curation") {
        if (curationParams && curationParams.hallTypes.length > 0) {
          userPrompt = buildCurationPrompt(curationParams, project, projectFiles);
          // 分批兜底时后续批次用的精简版。整份一次性生成仍用完整提示词——
          // 那条路径只发一次，没有重复，省无可省。
          curationChunkPrompt = buildCurationPrompt(curationParams, project, projectFiles, {
            omitExistingOutline: true,
          });
        } else {
          userPrompt += "Generate a structured Curation Output in JSON containing: curation_outline (object with location, theme, philosophy, derivation), content_outline (array of zones with units and sub_partitions), display_outline (exhibits and multimedia lists), and part1_prompt (prompt texts). Return ONLY the validated JSON.";
        }
      } else if (stage === "space_design") {
        const curationContent = db.getOutput(projectId, "curation")?.content;
        if (styleDesc) userPrompt += `整体空间风格设计要求：\n${styleDesc}\n\n`;
        userPrompt += `Base Curation Output:\n${JSON.stringify(curationContent)}\n\nGenerate structured Space Design outputs for all 5 disciplines (master_design, exhibit_design, wall_design, digital_design, lighting_design). Return ONLY the validated JSON.`;
      }

      const onToken = onStream ? (chunk: string) => emit("chunk", chunk) : undefined;

      const outputType = stage === "curation" ? "outline" : "spatial";

      // 记录每次请求的规模。模型漏写字段（如某个组没有正文）时，此前只能猜「是不是
      // 资料太多导致的」——提示词长度与 finish_reason 在成功路径上根本没被记录过。
      // 有了这两个数，几次之后规律自然浮现，不必再靠推测。
      // 重试逻辑收在 llmJsonRetry 里：那一层能用假模型精确制造各种失败序列来验证，
      // 留在这里只能靠「等模型哪天真写坏」。这里只负责把 callLLM 绑成它要的 call。
      const callJson = (prompt: string, label: string): Promise<unknown> =>
        callJsonWithRetry(prompt, label, {
          model: effectiveModel,
          log,
          onRetry: () => db.saveTask(currentTask),
          onSuccess: (m) =>
            log(
              `📊 ${label}：提示词 ${m.promptChars.toLocaleString()} 字符，` +
              `响应 ${m.responseChars.toLocaleString()} 字符，` +
              `finish_reason=${m.finishReason ?? "未提供"}，尝试 ${m.attempts} 次。`
            ),
          call: async (p) => {
            let finishReason: string | null = null;
            const text = await callLLM(
              effectiveProvider,
              effectiveModel,
              systemPrompt,
              p,
              effectiveTemperature,
              effectiveMaxTokens,
              effectiveKeys,
              onToken,
              undefined,
              (meta) => { finishReason = meta.finishReason; }
            );
            return { text, finishReason };
          },
        });

      let parsedContent: unknown;
      try {
        parsedContent = await callJson(userPrompt, "整份输出");
      } catch (err: unknown) {
        // 重试改变不了任务体量：同一份几万字符的大纲再问一次，写坏的概率一样。
        // 分批把单次产出压到几分之一，是从概率上解决。只有 01 走这条路——
        // 它的产物天然可按「部分」切开，且切完各批仍能靠总纲维持叙事连贯。
        if (!(err instanceof JsonFormatFailure) || stage !== "curation") throw err;

        log(`❌ ${err.message}`);
        log(`⚠️ 整份大纲连续 ${MAX_JSON_ATTEMPTS} 次格式有误，改为每 ${AREAS_PER_CHUNK} 个部分分批生成。`);
        db.saveTask(currentTask);

        parsedContent = await generateCurationInChunks(
          userPrompt,
          { unitCounts: curationParams?.unitCounts, subPartitionCounts: curationParams?.subPartitionCounts },
          { callJson, log },
          curationChunkPrompt
        );
      }

      output = {
        id: `out_${projectId}_${stage}`,
        projectId, stage,
        type: outputType,
        content: parsedContent,
        isLocked: false,
        updatedAt: new Date().toISOString()
      };
      log(`✅ 大模型真实响应解析成功，已生成结构化内容（${effectiveModel}）。`);

    } else {
      const detail = "未配置 API Key，无法生成内容。请在左侧「运行参数设置」中填写 API Key 后重试。";
      log(`❌ ${detail}`);
      throw new Error(detail);
    }

    db.saveOutput(output);

    currentTask.status = "done";
    currentTask.duration = Math.round((Date.now() - startTime) / 1000);
    log(`Task completed successfully in ${currentTask.duration}s.`);
    db.saveTask(currentTask);

    if (stage === "curation") project.status = "designing";
    else if (stage === "space_design") project.status = "prompting";
    // 原先还有一条 `prompt_integration → "completed"`，随该阶段的旧路径一并删除。
    // 注意这条早已不生效：07 改走 run-prompt-sp 之后就没人再经过这里，而
    // promptSubPartitionRunner 并不设置 project.status——也就是说项目至今
    // 停在 "prompting"，从未被标成 "completed"。这个缺口是既有的，删除没有
    // 改变行为，要补得在 promptSubPartitionRunner 里补。
    db.saveProject(project);

    return output;
  } catch (err: unknown) {
    console.error(`Agent task execution failed for ${stage}:`, err);
    currentTask.status = "error";
    currentTask.error = errorMessage(err);
    log(`Error executing task: ${errorMessage(err)}`);
    db.saveTask(currentTask);
    throw err;
  }
}

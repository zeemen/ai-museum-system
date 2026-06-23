import { db, Project, AgentTask, AgentOutput, ApiKeyStore } from "./db";
import { getMethodology, getStageLabel } from "./methodologies";
import { errorMessage } from "./errors";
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

// max_tokens（输出）上限本质按「模型」而非「供应商」：同一供应商不同模型差异极大
// （deepseek-chat 仅 8192，而 deepseek-v4-pro 达 384000）。先查模型表，再退供应商默认。
const MODEL_MAX_TOKENS: Record<string, number> = {
  "deepseek-v4-pro": 384000,
  "deepseek-reasoner": 65536,
};
const PROVIDER_MAX_TOKENS: Record<string, number> = {
  gemini: 8192,
  openai: 16384,
  deepseek: 8192,
  kimi: 8192,
  qwen: 8192,
};
const DEFAULT_MAX_TOKENS = 8192;

/** 解析某「供应商+模型」允许的输出 max_tokens 上限（模型表优先，供应商兜底）。 */
function maxTokensCap(provider: string, model: string): number {
  return MODEL_MAX_TOKENS[model.trim().toLowerCase()] ?? PROVIDER_MAX_TOKENS[provider] ?? DEFAULT_MAX_TOKENS;
}

function buildCurationPrompt(params: CurationParams, project?: Project, files?: import("./db").FileAsset[]): string {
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
   - 部分数量建议 3-7 个（含序厅与尾厅），各部分展示单元建议 1-4 个，各单元组建议 1-4 个；数量必须服从内容与叙事节奏，宁缺毋滥、不为凑数。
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
${capText(effectiveOutline)}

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

async function readGeminiStream(response: Response, onToken: (chunk: string) => void): Promise<string> {
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let fullText = "";
  let buffer = "";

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
      } catch { /* ignore malformed SSE chunks */ }
    }
  }
  return fullText;
}

async function readOpenAIStream(response: Response, onToken: (chunk: string) => void): Promise<string> {
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let fullText = "";
  let buffer = "";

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
      } catch { /* ignore malformed SSE chunks */ }
    }
  }
  return fullText;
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
  images?: LLMImage[]
): Promise<string> {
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
      return readGeminiStream(response, onToken);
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
    return data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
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
    return readOpenAIStream(response, onToken);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content ?? "";
}

// Pre-defined expert mock data templates for 6 primary museum types
interface MockArea {
  id: string;
  title: string;
  theme: string;
  content: string;
}
interface MockSpatial {
  master: string;
  exhibit: string;
  wall: string;
  graphic: string;
  digital: string;
  lighting: string;
}
interface MockTheme {
  name: string;
  curation: { location: string; theme: string; philosophy: string; derivation: string };
  areas: MockArea[];
  spatial: Record<string, MockSpatial>;
}
const MOCK_THEMES: { [key: string]: MockTheme } = {
  m1: {
    // 城市馆《未来湾区》
    name: "未来城市《未来湾区》",
    curation: {
      location: "定位为引领大湾区未来数字城市规划与科技生态展示的旗舰窗口，展示湾区在低碳零碳、人工智能、立体交通与宜居网络等层面的前沿愿景。",
      theme: "未来城市应该是什么样？——人、技术与自然的未来湾区共生法则。",
      philosophy: "以观众认知与情绪变化为核心，摆脱传统城市规划馆枯燥的数据分类，设计'熟悉现实 → 发现焦虑 → 数字破局 → 蔚蓝高潮 → 留下提问'的情感叙事线。",
      derivation: "从'沙盘数据'推导出'生命体湾区'，利用多维视听和人机对话使观众成为城市的共同规划者。"
    },
    areas: [
      { id: "a1", title: "序厅：湾区呼吸", theme: "城市是一个生命体", content: "通过巨大的浮雕艺术格栅配合呼吸灯光与舒缓音效，将观众引入湾区地貌的宏观演进中。" },
      { id: "a2", title: "第一单元：现实与阵痛", theme: "拥挤、碳排与通勤焦虑", content: "暗场空间，高密度错落投影箱体表现通勤、能耗、噪音等现实痛点，触发反思情绪。" },
      { id: "a3", title: "第二单元：数字新脑", theme: "算法与人工智能的城市重构", content: "亮场科技感，弧形数据环幕配合触控沙盘，观众可互动调配湾区的绿电比例与自动驾驶路线。" },
      { id: "a4", title: "第三单元：蔚蓝湾区", theme: "零碳未来剧场", content: "全馆的高潮，全沉浸三折幕巨幕剧场，演示2050年湾区绿意森林与深海共生的震撼景象。" },
      { id: "a5", title: "尾厅：你眼中的明日", theme: "我们的未来问答", content: "白色温润留白空间，设AI意图生成墙，观众输入对未来的一个愿望，大屏幕上实时生成其定制城市人格。" }
    ],
    spatial: {
      a1: {
        master: "净高 6.5 米，选用暖灰色清水混凝土界面，入口设曲面湾区浮雕主题墙，参观流线宽 3.5 米，开阔舒缓。",
        exhibit: "中心设置长 8 米的'湾区生命曲线'巨型实体艺术雕塑，结合动态机械结构随声音频率呼吸起伏。",
        wall: "浅灰色微水泥饰面，暗缝造型，局部内嵌LED窄发光带勾勒等高线肌理。",
        graphic: "图文版式采用左侧单边对齐，大字选用思源宋体，主色采用 35% 炭黑结合 5% 蔚蓝色，信息层级明确。",
        digital: "艺术雕塑投影投射（4台万级流明投影机融合），感应雷达追踪观众走动在地面荡开数字涟漪。",
        lighting: "色温控制在 3500K 暖白，基础照度 150 Lux，重点照明用 15 度窄角射灯聚焦艺术雕塑，暗场烘托氛围。"
      },
      a2: {
        master: "层高压低至 3.2 米，流线蛇形折线前进，长 25 米的暗色走廊，营造轻度压抑与反思的空间张力。",
        exhibit: "墙体两侧穿插悬挂 12 个废旧钢板焊接的不规则投影铁箱，倾斜交错布置，呈现强烈的工业废墟感。",
        wall: "粗糙锈蚀钢板拼接，接缝留 5mm 深槽，底面透出微弱红色警告光源。",
        graphic: "红黑色系，粗体黑体字，排版错落紧密，数据图表采用亮白反差色，极具视觉冲击力。",
        digital: "铁箱内嵌 21.5 寸液晶屏播放都市喧嚣短片，结合定向玻璃罩扬声器，互不干扰却在空间中形成低声嘈杂。",
        lighting: "色温 4000K 搭配局部 6500K 冰蓝冷光，照度极低（50 Lux），大面积阴影，铁箱底盘投射局部红色警示光。"
      },
      a3: {
        master: "净高 4.2 米，空间呈圆形辐射状，流线呈环形发散，主打极简未来科技风，亮白色乳胶漆搭配银色阳极氧化铝板。",
        exhibit: "中央设置直径 6 米的超精细数字城市半实体沙盘模型，边缘悬浮一圈透明触控信息站屏风。",
        wall: "白色无缝涂料，环形墙体上嵌装大面积超白玻璃隔断与隐蔽弱电检修面板。",
        graphic: "主色采用 60% 白色搭配 30% 科技蓝色，字体采用方正兰亭黑，数据图表呈现数字化网格系统，极具条理。",
        digital: "数字沙盘配备 3 台 4K 激光投影吊装融合，并与透明触控小屏联动，实现多角色城市运行调控游戏。",
        lighting: "大面积发光软膜天花（色温 5000K），照度较高（350 Lux），光线柔和无阴影，凸显沙盘细节。"
      },
      a4: {
        master: "净高挑空至 8.0 米，空间长 30 米宽 18 米，完全对称式双侧通道，为大型弧幕三折影院空间，流线平缓。",
        exhibit: "四周地面设计大面积软包镜面反射地坪，天花设计黑色吸音穿孔铝板，无任何多余实体柜体。",
        wall: "铺设高精度专业投影画幕布（防眩光反射率1.2），局部设计声学软包吸音板。",
        graphic: "屏幕内容即是界面。墙面导视字极少，使用微光雕刻金属字贴在入口走廊处。",
        digital: "12 台激光投影组成 270 度环绕加地面投影的大型沉浸式剧场，配合 7.1 环绕全景声系统。",
        lighting: "投影模式下全场灯光关闭（0 Lux）。开场前与散场后由天花隐蔽蓝绿洗墙灯带进行氛围渲染（色温 4000K）。"
      },
      a5: {
        master: "净高 4.0 米，纯净白盒子风格，流线向右侧出口平滑收束，视线宽敞，明亮温暖。",
        exhibit: "墙面上挂设 20 个极简白色压克力感应问答盒，中间是一个超大弧形水磨石共创愿望台。",
        wall: "米白色微水泥，质感温润细腻，转角做圆弧处理，无任何尖锐棱角。",
        graphic: "主色采用暖灰搭配金色点缀，字体为高雅的思源宋体，文字内容带有哲理性的留白，引人深思。",
        digital: "愿望台配备 4 台感应手写终端，观众书写愿望后，大屏由 AI 实时将愿望转化为水墨风的城市明信片挂在墙上。",
        lighting: "漫反射天花洗墙灯（色温 3000K 暖黄），照度 200 Lux，极度柔和舒适，舒缓眼睛与身心疲劳。"
      }
    }
  },
  m2: {
    // 非遗馆《火与土之间》
    name: "陶瓷非遗《火与土之间》",
    curation: {
      location: "聚焦陶瓷艺术历史与非物质文化遗产传承，通过手工艺、泥土、高温熔烧演变升华，向大众传达传统造物的厚重温度。",
      theme: "器物为何能承载文明？——在泥土、火焰与双手的温存中感知东方器物美学。",
      philosophy: "打破照本宣科的朝代分类，按照造陶的物理过程编排叙事：泥土的静谧 → 火焰的淬炼 → 双手的塑造 → 瓷器的悬浮升华 → 岁月的沉淀。",
      derivation: "以'大地的碎片'为创意载体，将传统非遗的'静'与沉浸式数字艺术的'动'交织，构建有呼吸感的古典展厅。"
    },
    areas: [
      { id: "a1", title: "序厅：泥土的誓言", theme: "大地的泥土是器物的开始", content: "暗场微光，粗糙夯土质感墙面，配合泥土泥沙塑形投影，地面散发泥土自然清香。" },
      { id: "a2", title: "第一单元：烈火淬炼", theme: "1300度的窑火之变", content: "暗红色熔岩光效，仿真砖墙窑炉通道，投影模拟窑炉火焰升腾，热风感微环境系统。" },
      { id: "a3", title: "第二单元：匠人之手", theme: "指尖的拉坯艺术", content: "半敞开暖色原木质感，设置多组全息双手拉坯装置，观众可将手放上模拟拉坯塑形。" },
      { id: "a4", title: "第三单元：青花升华", theme: "极品青花瓷器阵列", content: "明亮极简东方留白，巨大悬浮的半透明青花瓷盘矩阵，灯光缓慢起伏，高雅静谧。" },
      { id: "a5", title: "尾厅：破裂与永恒", theme: "碎瓷片拼贴时间墙", content: "温暖光线，上万块古瓷片拼贴的历史背景墙，观众可拾取一块感应瓷片，在大屏读出其年代故事。" }
    ],
    spatial: {
      a1: {
        master: "净高 5.0 米，粗糙夯土墙，深褐色水磨石地面，通道净宽 2.8 米，呈现古朴踏实的质感。",
        exhibit: "中央设置由黄泥土堆塑而成的'大地的褶皱'实体地景装置，直径 5 米，周围设原木长椅。",
        wall: "天然红砂土夯土饰面，水平分层机理，自然粗犷，不涂保护清漆，保留泥土原始香气。",
        graphic: "主色采用陶土赭石搭配黑灰色，字体为古朴的康熙字典体，排版极其克制，如古籍抄本。",
        digital: "泥土褶皱上投影投射'大地万物演生'粒子动画，配合泥沙摩擦起伏的超低音频音效。",
        lighting: "低照度（80 Lux），色温 2700K 极暖黄，光源全部从地面和腰线以下投射，上层完全隐入黑暗。"
      },
      a2: {
        master: "压低至 2.8 米的仿真穹顶窑道空间，流线呈单向半圆弧形，两侧铺设暗红窑砖，制造包裹性灼热感。",
        exhibit: "两侧窑砖墙内嵌 6 组耐热亚力克烧造模型，内部配置动态可编程红色光纤网。",
        wall: "红焦砖叠砌，局部烧蚀烟熏肌理，灰缝用炭灰水泥填充，表现经历烟火淬炼的过程。",
        graphic: "红白高反差排版，字号粗大，配以火焰光谱数据图，字体选用方正粗雅宋。",
        digital: "窑顶及两侧投影熔岩流淌与窑火升华的 3D 特效，配合风管吹出 38℃ 的温热干燥微风，全感官沉浸。",
        lighting: "色温 1800K–2200K 仿真火焰红黄交织，利用呼吸式动态调光（10-80 Lux），使阴影在墙上如火焰般晃动。"
      },
      a3: {
        master: "净高 3.8 米，开敞中性色调，大面积白栓木格栅天花，地面为米黄色榆木地板，温馨亲和。",
        exhibit: "设置 8 组仿古木质拉坯机互动台，台面中央是一个嵌入式的全息光影盆。",
        wall: "白栓木饰面板干挂，设计模数化凹槽轨道，挂置手绘陶器图纸与老工匠照片。",
        graphic: "墨绿色搭配原木色，字体选用思源宋体，配上细腻的手绘工笔画插图，工艺步骤清晰雅致。",
        digital: "全息光影盆利用红外测距感应，观众双手做拉坯动作时，光影盆中的陶瓷 3D 模型会实时随手势变形缩小或拉高。",
        lighting: "色温 3200K 柔和暖白，基础照度 250 Lux，手部操作区设 500 Lux 的高显指（Ra≥95）重点聚光射灯。"
      },
      a4: {
        master: "净高挑空至 6.0 米，极简白盒子空间，地面为高反光汉白玉石材，流线四面环绕，意境高远。",
        exhibit: "天花用钢丝隐蔽悬吊 108 个大小不一的半透明脱胎青花瓷盘模型，在空中组成海浪起伏矩阵。",
        wall: "纯白色无缝乳胶漆，做艺术留白，不挂任何图文，所有介绍均在展台底部透明字上。",
        graphic: "主色采用天青蓝搭配纯白，字体采用清秀的宋体，版面比例留白率达 70%，极为优雅高贵。",
        digital: "隐蔽激光投影将青花缠枝莲纹动态粒子投射在悬吊瓷盘矩阵上，盘面纹样随空灵古琴声缓缓漂移演变。",
        lighting: "色温 4000K 自然白，基础照度 150 Lux，吊挂瓷盘用超窄角（6度）冰蓝冷光射灯打透，边缘溢出柔和蓝晕。"
      },
      a5: {
        master: "净高 3.6 米，温润暖色调，流线收敛，出口处设计大面积茶磨石地铺，厚重安定。",
        exhibit: "墙面上挂设一整面由 3000 片各朝代碎瓷片拼贴而成的'时间年轮墙'，中间设一个感应读盘桌。",
        wall: "灰色无光微水泥背景，凹凸拼贴古瓷片，瓷片边缘用铜边镶嵌，表现'金缮'的美学概念。",
        graphic: "主色为古铜色搭配灰白，字体为思源宋体，详细介绍每块瓷片的考古年代，版式沉稳方正。",
        digital: "读盘桌上摆放多块古瓷片，观众拿起一片放入圆盘槽内，桌面上立刻投射出该瓷片所属器物的完整 3D 复原动画。",
        lighting: "色温 3000K 暖白光，照度 150 Lux，碎瓷片墙采用线性洗墙灯均匀擦光，凸显每片破损碎瓷片斑驳的岁月肌理。"
      }
    }
  }
};

// Attempts to close an LLM-truncated JSON string caused by hitting output token limits.
// Handles: unterminated strings, trailing commas, unclosed objects/arrays.
function repairTruncatedJson(raw: string): string {
  let s = raw.trim();
  const stack: string[] = [];
  let inString = false;
  let escaped = false;

  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (escaped) { escaped = false; continue; }
    if (ch === "\\" && inString) { escaped = true; continue; }
    if (ch === '"') { inString = !inString; continue; }
    if (!inString) {
      if (ch === "{") stack.push("}");
      else if (ch === "[") stack.push("]");
      else if (ch === "}" || ch === "]") {
        if (stack.length > 0 && stack[stack.length - 1] === ch) stack.pop();
      }
    }
  }

  if (inString) s += '"';
  // Strip any trailing comma that would immediately precede a closing bracket
  s = s.trimEnd().replace(/,\s*$/, "");
  while (stack.length > 0) s += stack.pop();
  // Remove commas before closing brackets introduced by mid-array truncation
  let prev = "";
  while (prev !== s) { prev = s; s = s.replace(/,(\s*[}\]])/g, "$1"); }
  return s;
}

// Fallback logic when no API Key is available
function getMockOutput(
  projectId: string,
  stage: string,
  type: string,
  themeKey: string,
  curationParams?: CurationParams
): AgentOutput {
  const defaultTheme = MOCK_THEMES[themeKey] || MOCK_THEMES.m1;
  const project = db.getProject(projectId);
  const areas: MockArea[] = project ? project.areas : defaultTheme.areas;

  let finalContent: Record<string, unknown> = {};

  if (stage === "curation") {
    const unitCounts = curationParams?.unitCounts ?? areas.map(() => 2);
    const spCounts = curationParams?.subPartitionCounts ?? areas.map(() => [2, 2]);

    finalContent = {
      name: defaultTheme.name,
      theme: defaultTheme.curation.theme,
      positioning: defaultTheme.curation.location,
      curationOutline: `本馆以"${defaultTheme.curation.theme}"为核心策展理念，围绕${defaultTheme.curation.location}展开叙事主线。整体遵循"序厅建立世界观→各部分层层递进→高潮沉浸体验→尾厅价值升华"的情绪曲线，由总览到细分逐级推导部分序列，力求让观众在认知与情感上完成一次完整的体验旅程。（本段为本地模板示例，配置 API Key 后将由 AI 生成完整策展大纲。）`,
      areas: areas.map((a: MockArea, aIdx: number) => {
        const unitCount = unitCounts[aIdx] ?? 2;
        const spCountsForArea: number[] = spCounts[aIdx] ?? Array.from({ length: unitCount }, () => 2);
        const UNIT_NAMES = ["核心展示区", "互动体验区", "延伸探索区", "多媒体展示区"];
        const SP_NAMES = ["主题导引", "重点展示", "互动体验", "延伸探索"];

        return {
          id: a.id,
          title: a.title,
          style: defaultTheme.spatial?.[a.id]?.master?.slice(0, 120) ?? `${a.theme}，现代简约展示空间，净高适宜，流线顺畅。`,
          contentOutline: `${a.title}【内容大纲】：围绕"${a.theme}"组织展示内容，明确该部分的叙事要点、信息层级与核心展品知识点，承接上一部分并引出下一部分。`,
          content: a.content,
          exhibits: [
            {
              id: `exhibit-${a.id}-1`,
              title: `${a.title} 核心装置`,
              content: `以${a.theme}为主题，融合多媒体与实体设计呈现核心展项，通过沉浸式交互装置引导观众深度参与。`
            },
            {
              id: `exhibit-${a.id}-2`,
              title: `${a.title} 互动体验区`,
              content: `围绕${a.theme}打造的沉浸式体验项目，采用投影融合与人机交互技术，增强观众的体验感受。`
            }
          ],
          units: Array.from({ length: unitCount }, (_, uIdx) => {
            const spCount = spCountsForArea[uIdx] ?? 2;
            return {
              id: `unit-${a.id}-${uIdx + 1}`,
              title: `${aIdx + 1}.${uIdx + 1} ${UNIT_NAMES[uIdx] ?? `展示单元${uIdx + 1}`}`,
              style: `${a.theme} 展示单元，${uIdx === 0 ? "主展陈空间风格" : "体验互动空间风格"}`,
              contentOutline: `第${uIdx + 1}展示单元【内容大纲】：聚焦"${a.theme}"的一个认知命题，梳理本单元展示内容、叙事重点与信息密度。`,
              content: `围绕"${a.theme}"主题的第${uIdx + 1}展示单元【布展大纲】，重点呈现该区域的空间布展形式与互动体验，通过精心设计的空间序列引导观众逐步深入了解。`,
              subPartitions: Array.from({ length: spCount }, (_, spIdx) => ({
                id: `sp-${a.id}-${uIdx + 1}-${spIdx + 1}`,
                title: `${aIdx + 1}.${uIdx + 1}.${spIdx + 1} ${SP_NAMES[spIdx] ?? `组${spIdx + 1}`}`,
                style: `${a.theme} 子空间风格，${spIdx === 0 ? "引导氛围型" : "展示体验型"}`,
                contentOutline: `本组【内容大纲】：${a.theme}的具体展示内容与知识点要点。`,
                content: `${a.title}第${uIdx + 1}单元第${spIdx + 1}组【布展大纲】，通过合理的平面布置与展示手段实现该组的呈现目标。`
              }))
            };
          })
        };
      })
    };
  } else if (stage === "space_design") {
    finalContent = {
      master_design: areas.map((a: MockArea) => ({
        area_id: a.id,
        area_title: a.title,
        text: defaultTheme.spatial[a.id]?.master || `空间总体设计: 面积规划, 动线流畅, 净高充足, 风格调性契合: ${a.theme}.`
      })),
      exhibit_design: areas.map((a: MockArea) => ({
        area_id: a.id,
        area_title: a.title,
        text: defaultTheme.spatial[a.id]?.exhibit || `展品展项设计: 展柜设计, 展品阵列, 重点展示手段设计.`
      })),
      wall_design: areas.map((a: MockArea) => ({
        area_id: a.id,
        area_title: a.title,
        text: defaultTheme.spatial[a.id]?.wall || `展立面设计: 墙体结构, 质感肌理, 材质工艺参数.`
      })),
      digital_design: areas.map((a: MockArea) => ({
        area_id: a.id,
        area_title: a.title,
        text: defaultTheme.spatial[a.id]?.digital || `多媒体互动: 声光电集成系统, 体验交互动效描述.`
      })),
      lighting_design: areas.map((a: MockArea) => ({
        area_id: a.id,
        area_title: a.title,
        text: defaultTheme.spatial[a.id]?.lighting || `灯光照明设计: 基础照度, 特点聚焦射灯, 动态色温参数.`
      }))
    };
  } else if (stage === "prompt_integration") {
    const curationOut = db.getOutput(projectId, "curation")?.content as Record<string, unknown> | undefined;
    const spaceOut = db.getOutput(projectId, "space_design")?.content as Record<string, unknown> | undefined;

    interface AreaTextEntry { area_id: string; text: string }
    const findText = (list: unknown, id: string): string | undefined =>
      Array.isArray(list) ? (list as AreaTextEntry[]).find((p) => p.area_id === id)?.text : undefined;

    finalContent = {
      prompts_table: areas.map((a: MockArea) => {
        const p1 = findText((curationOut as { part1_prompt?: unknown } | undefined)?.part1_prompt, a.id) || `Theme: ${defaultTheme.name}. Area: ${a.title}. ${a.theme}`;
        const p2 = findText(spaceOut?.master_design, a.id) || "Standard architectural space description.";
        const p3 = findText(spaceOut?.exhibit_design, a.id) || "Standard exhibit description.";
        const p4 = findText(spaceOut?.wall_design, a.id) || "Standard wall facade description.";
        const p5 = findText(spaceOut?.digital_design, a.id) || "Standard multimedia description.";
        const p6 = findText(spaceOut?.lighting_design, a.id) || "Standard lighting configuration.";

        const baseMJ = `exhibition hall design, ${a.title}, ${p1}, space layout: ${p2}, exhibiting ${p3}, facade design: ${p4}, interactive technology: ${p5}, illuminated by ${p6}, clean rendering, modern interior design, photorealistic, architectural photography, shot on 35mm lens, high-end details, 8k resolution, aspect ratio 16:9 --ar 16:9 --v 6.0`;
        const baseSD = `masterpiece, ultra-detailed architectural concept photography, ${a.title} exhibition room, ${p1}, architecture layout: ${p2}, display vitrines ${p3}, walls: ${p4}, smart screen screens: ${p5}, studio lighting: ${p6}, cinematic render, sharp focus, raytracing`;
        const baseDE = `A professional architectural rendering of an exhibition hall zone called '${a.title}'. The theme is ${a.theme}. The spatial environment is described as: ${p2}. Features: ${p3}. Facade details: ${p4}. Lighting mood: ${p6}. Ultra-modern aesthetic.`;

        return {
          area_id: a.id,
          area_title: a.title,
          part1: p1, part2: p2, part3: p3, part4: p4,
          part5: p5, part6: p6,
          midjourney: baseMJ,
          stable_diffusion: baseSD,
          dalle: baseDE,
          jimeng: baseMJ.replace("--ar 16:9 --v 6.0", "")
        };
      })
    };
  }

  return {
    id: `out_${projectId}_${stage}`,
    projectId,
    stage,
    type,
    content: finalContent,
    isLocked: false,
    updatedAt: new Date().toISOString()
  };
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
  const config = configs.find(c => c.stage === (stage === "space_design" ? "master_design" : stage === "prompt_integration" ? "prompt" : stage));

  let themeKey = "m1";
  if (project.type.includes("未来湾区") || project.type.includes("m1") || project.type.includes("城市")) themeKey = "m1";
  else if (project.type.includes("火与土") || project.type.includes("m2") || project.type.includes("非遗") || project.type.includes("陶瓷")) themeKey = "m2";
  else {
    const matchingMenu = db.getOptionMenus().find(m => m.type === "museum_type" && (project.type.includes(m.label) || m.label.includes(project.type)));
    if (matchingMenu) themeKey = matchingMenu.id;
  }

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
    const effectiveMaxTokens = Math.min(
      desiredMaxTokens,
      maxTokensCap(effectiveProvider, effectiveModel)
    );
    const effectiveKeys = hasOverride
      ? ({
          ...keys,
          [modelOverride!.provider]: modelOverride!.apiKey,
          ...(modelOverride!.apiBase ? { [`${modelOverride!.provider}_base`]: modelOverride!.apiBase } : {}),
        } as ApiKeyStore)
      : keys;

    const isRealApiConfigured = hasOverride || (config && config.provider !== "local" && keys[config.provider as keyof typeof keys]);

    if (isRealApiConfigured) {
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
        } else {
          userPrompt += "Generate a structured Curation Output in JSON containing: curation_outline (object with location, theme, philosophy, derivation), content_outline (array of zones with units and sub_partitions), display_outline (exhibits and multimedia lists), and part1_prompt (prompt texts). Return ONLY the validated JSON.";
        }
      } else if (stage === "space_design") {
        const curationContent = db.getOutput(projectId, "curation")?.content;
        if (styleDesc) userPrompt += `整体空间风格设计要求：\n${styleDesc}\n\n`;
        userPrompt += `Base Curation Output:\n${JSON.stringify(curationContent)}\n\nGenerate structured Space Design outputs for all 5 disciplines (master_design, exhibit_design, wall_design, digital_design, lighting_design). Return ONLY the validated JSON.`;
      } else if (stage === "prompt_integration") {
        const curationContent = db.getOutput(projectId, "curation")?.content;
        const spaceContent = db.getOutput(projectId, "space_design")?.content;
        userPrompt += `Curation Outline:\n${JSON.stringify(curationContent)}\n\nSpace Design Descriptions:\n${JSON.stringify(spaceContent)}\n\nAggregate them into a 7 Part Prompts Matrix table adapting to Midjourney, Stable Diffusion, DALL-E, and Jimeng engines. Return ONLY the validated JSON.`;
      }

      const onToken = onStream ? (chunk: string) => emit("chunk", chunk) : undefined;

      const responseText = await callLLM(
        effectiveProvider,
        effectiveModel,
        systemPrompt,
        userPrompt,
        effectiveTemperature,
        effectiveMaxTokens,
        effectiveKeys,
        onToken
      );

      // Extract JSON from LLM response — handle code blocks, preamble, and trailing text
      let jsonStr = responseText.trim();
      if (jsonStr.includes("```")) {
        const match = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
        if (match) jsonStr = match[1].trim();
      }
      if (!jsonStr.startsWith("{")) {
        const first = jsonStr.indexOf("{");
        const last = jsonStr.lastIndexOf("}");
        if (first >= 0 && last > first) jsonStr = jsonStr.slice(first, last + 1);
      }

      const outputType = stage === "curation" ? "outline" : stage === "space_design" ? "spatial" : "prompts";
      try {
        const parsedContent = JSON.parse(jsonStr);
        output = {
          id: `out_${projectId}_${stage}`,
          projectId, stage,
          type: outputType,
          content: parsedContent,
          isLocked: false,
          updatedAt: new Date().toISOString()
        };
        log(`✅ 大模型真实响应解析成功，已生成结构化内容（${effectiveModel}）。`);
      } catch (e: unknown) {
        // LLM likely hit output token limit — try repairing the truncated JSON first
        let repairedContent: unknown = null;
        try { repairedContent = JSON.parse(repairTruncatedJson(jsonStr)); } catch { /* repair failed */ }

        if (repairedContent !== null) {
          output = {
            id: `out_${projectId}_${stage}`,
            projectId, stage,
            type: outputType,
            content: repairedContent,
            isLocked: false,
            updatedAt: new Date().toISOString()
          };
          log(`⚠️ 模型输出因 Token 限制被截断，已自动修复不完整的 JSON。部分末尾内容可能不完整，建议使用支持更大输出上下文的模型（如 kimi-32k、GPT-4o）。`);
        } else {
          const preview = responseText.slice(0, 300).replace(/\n/g, " ");
          log(`⚠️ JSON解析失败，已回退本地模板。原因: ${errorMessage(e)}。响应预览(前300字): ${preview}`);
          output = getMockOutput(projectId, stage, outputType, themeKey, curationParams);
        }
      }

    } else {
      log(`⚠️ 未检测到 API Key 配置，将使用本地预设模板运行（Mock 模式）。如需真实大模型生成，请在左侧「运行参数设置」中填写 API Key。`);
      await new Promise(resolve => setTimeout(resolve, 1500));
      output = getMockOutput(projectId, stage, stage === "curation" ? "outline" : stage === "space_design" ? "spatial" : "prompts", themeKey, curationParams);
      log(`Successfully loaded predefined expert layout for template: "${themeKey}"`);
    }

    db.saveOutput(output);

    currentTask.status = "done";
    currentTask.duration = Math.round((Date.now() - startTime) / 1000);
    log(`Task completed successfully in ${currentTask.duration}s.`);
    db.saveTask(currentTask);

    if (stage === "curation") project.status = "designing";
    else if (stage === "space_design") project.status = "prompting";
    else if (stage === "prompt_integration") project.status = "completed";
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

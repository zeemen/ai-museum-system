---
name: chatgpt-image-exhibition-render-prompt
description: 为 OpenAI ChatGPT Images（GPT Image / image2 系列）撰写展馆/展厅/博物馆等室内效果图文生图与图像编辑提示词。当用户需要适配 ChatGPT 生图的效果图 prompt、规格说明书式结构化提示词、草图/毛坯照片转效果图（sketch-to-render）、精准局部替换展项材质、画面内精确文字（标题板/导视/图文展板）、全景动线叙事图，或多轮对话式迭代改图时使用。覆盖其"四段式结构、显式约束、change only X 编辑范式、引号文字排版指令、角色设定"等专属写法与展馆展陈专业词汇。
---

# ChatGPT Images 2.0 展馆室内效果图提示词

## 核心认知

ChatGPT 图像模型**极其听话、指令遵循最强**，提示词哲学是"结构 + 目标"：按固定顺序写，并声明图像用途。它不像 Midjourney 那样吃关键词权重，也不像 Nano Banana 那样偏爱整段叙事——**带标签的结构化短段落（规格说明书式）响应最佳**。中英文均可。

## 提示词结构（四段式 + 用途声明）

```
【用途】一幅用于方案汇报的展馆室内效果图（让模型选对"模式"和精细度）
【场景】展馆类型、展区、空间尺寸、建筑结构、不可更改条件
【主体】核心展项（名称/位置/尺寸/造型/内容/互动）+ 布局动线 + 材质灯光
【约束】机位、构图、渲染质量、排除项、画幅
```

规则：

- **格式自由但顺序固定**：极简句、描述段落、类JSON、标签式都行；复杂需求用带标签的短段落+换行，不要一大段长文。
- **写实要直说**：写 "photorealistic" 强烈激活照片级模式；"real photograph, taken on a real camera" 也有效。详细相机参数只会被宽泛解读，别指望精确物理模拟。
- **约束显式化**：排除项和不变项明确写——"no watermark""保持布局不变""不改变层高"。它听显式指令，不猜隐含意图。
- **画幅明确要求**：结尾写 "Use aspect ratio 16:9"，否则默认出方形图。
- **角色设定开场**（可选但有效）："Act as a senior museum exhibition designer with 20 years of experience..." 会显著改变输出调性；列表式结构化输入信息密度最高。

## 图内精确文字（它的王牌能力）

- 文字渲染精度约99%，支持多行中文。每处文字**单独引号标注 + 排版指令**：
  `headline text "文明的足迹" in bold sans-serif, dark bronze, centered on the timeline wall`
- 难拼的词逐字母拼出；正文长文不要硬生成，改为"整齐的中文排版块占位，不生成真实长篇文字，不出现乱码"，后期PS排版。
- 结尾加 `Render text verbatim. No extra text, no watermarks.`

## 迭代与编辑（change only X 范式）

- **局部替换范式**："仅将白色展柜替换为胡桃木展柜。保持相机角度、空间照明、地面反射和周围展项不变。"（change only X + keep everything else the same）
- **每轮迭代重复保留清单**，防止画面漂移——保留项不写就会丢。
- **迭代优于堆砌**：先用干净的基础提示词出图，再用单点小改（"让灯光暖一点"）逐步优化，比一次写超长提示词更容易调试。3–4轮迭代是常态工作流。
- **草图/白模转效果图**（sketch-to-render）：上传SU白模或毛坯照片 + "Render this into a photorealistic museum exhibition hall: walnut display cases, 3000K track lighting, terrazzo floor. Keep the spatial structure exactly as shown."
- **全景动线叙事**：支持 "cinematic ultra-wide panoramic single-take" 与 "left to right progression"，可表达"左入口→中央核心展项→右出口"的参观动线。

## 参考文件

- **references/vocabulary.md**：展馆中英双语词库（类型/区域/结构/材质/灯光/展陈/多媒体/镜头/渲染风格/负面约束）。
- **references/examples.md**：ChatGPT 完整实战示例（结构化规格版、角色设定版、sketch-to-render、局部替换、全景叙事、多轮迭代对话）。

## 七条铁律

1. 用途声明放第一句——"用于方案汇报/投标/宣传"决定模型的精细度取向。
2. 硬约束（空间尺寸、柱网、展项数量、机位）写在前半部分，风格词放最后。
3. 展项写清"1个核心+2–4个辅助+1个视觉终点"，数量用"恰好/仅/左右各1个"锁死。
4. 文字内容引号+排版指令逐处标注；长正文走"排版占位"策略。
5. 编辑时每轮只改一处，且重复完整保留清单。
6. 材质注明部位与反射程度、灯光注明色温——显式写出，不让它猜。
7. 它也可当"提示词作家"：让它把方案改写成 Nano Banana / 即梦 / Midjourney 各自的适配版本。

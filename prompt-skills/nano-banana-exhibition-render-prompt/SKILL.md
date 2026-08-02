---
name: nano-banana-exhibition-render-prompt
description: 为谷歌 Nano Banana（Gemini 图像模型）撰写展馆/展厅/博物馆等室内效果图文生图与图生图提示词。当用户需要适配 Nano Banana 的效果图 prompt、用其做展馆空间叙事图、平面图/白模转3D效果图、Blueprint平立剖面图、多轮对话式精修灯光材质、多张效果图保持风格一致时使用。覆盖其"叙事性段落、正向描述、摄影器材术语、参考图合成、伪代码控形"等专属写法与展馆展陈专业词汇。
---

# Nano Banana（Gemini Image）展馆室内效果图提示词

## 核心认知

Nano Banana 的第一原则：**"描述场景，不要罗列关键词"（Describe the scene, don't list keywords）**。它的核心优势是语言理解——一段叙事性、描述性的完整段落，几乎总比一串逗号分隔的词效果好。把它当成一位摄影师/设计师，用创意总监的口吻写 brief。英文最佳，中文可用。

## 提示词结构

推荐骨架：`主体 Subject → 场景 Location → 构图 Composition → 动作/叙事 Action → 材质与灯光 → 风格 Style → 比例与分辨率`

- **空间叙事化**：写完整句子交代空间关系——"In the center sits an 8-meter illuminated topographical sand table, surrounded by a U-shaped circulation path"，而非 "sand table, U-shape, 8m"。
- **关键内容放句首**：最重要的元素（空间类型、核心展项）放段落开头。
- **正向描述，不用否定句**：写 "a quiet empty gallery" 而非 "a gallery with no people"；排除项改写成期望状态。模型对否定约束处理不可靠。
- **图内文字**：写 clear legible text saying "长江"，引号包裹，可指定字体与位置。
- **比例与分辨率直接写进提示词**："16:9 aspect ratio, 4K resolution"。
- **摄影器材术语精确**：相机型号、焦段、光圈、布光角度它都能准确理解——"captured on a Canon EOS R5 with a 24mm lens at f/8, warm key light raking down at 30 degrees"。这是它区别于其他模型的精准区。
- **真实感瑕疵**：加 "dust particles in the light beams, subtle film grain" 等细节锚点，显著提升照片级真实度。

## 迭代与改图（多轮对话是它的主场）

- 生成后**用自然语言逐轮微调**，不重写整段："Make the lighting warmer, around 3000K" / "Replace the wall panels with walnut veneer, keep everything else unchanged"。
- **参考图合成**：支持多张参考图（十余张），每张明确职责——"Use image 1 for spatial structure, image 2 for material palette, image 3 for lighting mood"。跨图一致性（风格/人物/IP）是其王牌能力，适合做整套展区系列图。

## 展馆专属高阶玩法

- **平面图转3D效果图**："Based on the uploaded 2D floor plan, generate a photorealistic interior rendering of this exhibition hall..."
- **设计方案汇报板**："Generate a professional museum exhibition design presentation board in a single image: one large main perspective on top, three smaller views below (artifact gallery, multimedia zone, top-down 3D floor plan), 16:9."
- **Blueprint/技术图纸**："Create an orthographic blueprint of this exhibition space..."；纯结构输出用 "clay render, pure white diffuse material, no textures, geometry only"。
- **伪代码控形**（多元素复杂构图防"属性串味"）：

```
Define WALL_A as vertical solid oak panels, warm ochre, 9m tall.
Define CENTERPIECE as an 8m illuminated topographical sand table.
Define LIGHTING as warm 3000K key light from above at 30 degrees, subtle ambient fill.
Define HUMAN_SCALE as two visitors in dark coats, slightly blurred, left foreground.
Compose: WALL_A flanking both sides, CENTERPIECE in center, LIGHTING from above, HUMAN_SCALE at left edge.
Style: photoreal museum architectural photography, cinematic, 16:9, 4K.
```

## 参考文件

- **references/vocabulary.md**：展馆中英双语词库（类型/区域/结构/材质/灯光/展陈/多媒体/镜头/渲染风格/负面约束的正面化表达）。
- **references/examples.md**：Nano Banana 完整实战示例（叙事段落版、伪代码版、平面图转3D版、汇报板版、多轮迭代对话）。

## 七条铁律

1. 写完整段落，不写关键词串——这是与其他模型最大的区别。
2. 排除项一律改写为正向期望状态。
3. 一张图聚焦一个空间节点，说清镜头覆盖范围与前中后景。
4. 展项写清位置、尺寸、数量与互动方式；屏幕类注明"flush with wall, no TV bezel, subdued brightness"。
5. 相机、焦段、光圈、光位、色温全部写具体——它听得懂。
6. 迭代用多轮对话逐点修改，每轮只改一两处。
7. 系列图用参考图锁定风格与空间结构，保证全套展区图统一。

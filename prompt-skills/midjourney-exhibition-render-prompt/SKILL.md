---
name: midjourney-exhibition-render-prompt
description: 为 Midjourney 撰写展馆/展厅/博物馆/科技馆等室内效果图提示词。当用户需要适配 Midjourney 的效果图 prompt、展馆概念氛围图/情绪板/竞标气氛图、多方案风格探索（--chaos/--sref）、Midjourney 参数配置（--ar/--style raw/--stylize/--no），或把中文展馆需求转写为 MJ 英文关键词+参数格式时使用。覆盖其"词序权重、主体前置、关键词短语+参数体系、建筑师风格锚点"等专属写法与展馆展陈专业词汇。
---

# Midjourney 展馆室内效果图提示词

## 核心认知

Midjourney 是**关键词短语 + `--参数`**体系，与自然语言模型（即梦/Nano Banana/ChatGPT）完全不同。两条命脉：

1. **词序权重**：靠前的 token 权重显著更高——主体必须放最前面。从 "beautiful cinematic photo of..." 开头是常见错误，应先写真正要看到的东西。
2. **它擅长氛围，不擅长精确**：MJ 会臆造几何结构，**不能当作对真实空间的精确渲染**。定位是概念阶段、情绪板、竞标气氛图；精确方案表达用垫图或换模型。

仅英文。最佳长度约 60–120 词，过长稀释权重。

## 提示词结构（按重要性降序拼装）

```
[主体：空间类型+核心展项] + [主体细节：展陈元素] + [环境：空间结构/尺度] + [材质] + [色彩] + [灯光与时间] + [风格/建筑师锚点] + [氛围] + [镜头与摄影术语] + --参数
```

建筑/室内专业公式：

```
[视角类型] + [空间类型与风格] + [关键材质] + [场地与环境] + [时间与光照] + [氛围与渲染风格] + [--参数]
```

写法要点：

- **材质和光是拉开专业差距的两个杠杆**："concrete walls" 只得普通盒子；"board-formed concrete with bronze-framed glazing" 才是可讨论的方案。材质写"名称+表面处理"，灯光写"类型+色温+作用对象"。
- **建筑师/事务所锚点**锁定整体调性：Tadao Ando、Kengo Kuma、Zaha Hadid、David Chipperfield、MIR studio style。
- **描述想要的，而非不想要的**；排除元素一律走 `--no` 参数。
- **质量词不再堆砌**：V7 起 "8k, masterpiece, ultra detailed" 类词基本被忽略，写 photorealistic、architectural visualization 即可。
- 摄影术语有效：24mm wide-angle、one-point perspective、eye-level、tilt-shift lens、volumetric lighting、chiaroscuro。

## 必备参数

| 参数 | 用途 | 展馆常用值 |
|---|---|---|
| `--ar` | 宽高比 | 汇报横版 `--ar 16:9`；序厅竖版 `--ar 9:16`；全景 `--ar 21:9` |
| `--style raw` | 降低自动风格化 | 效果图必加，保持几何与结构线条干净 |
| `--stylize` / `--s` | 风格化强度 | 准确优先 `--s 50–150`；氛围优先 `--s 250–500` |
| `--no` | 排除元素 | `--no people, text, fisheye, clutter, oversaturated` |
| `--sref` | 风格参考图 | 整套展区图统一风格的关键 |
| `--chaos` / `--c` | 多样性 | 方案探索期 `--c 20–40` 出多方向；定稿期不加 |
| `--oref` | 物体/空间参考 | 锁定同一空间跨图一致 |
| `--v` | 模型版本 | 用当前版本 |

## 迭代与工作流

- **概念发散**：短提示词 + `--chaos` 批量出方向，选中后 Vary/种子锁定构图。
- **风格统一**：同一展馆系列图固定同一张 `--sref`，只替换空间描述。
- **局部修正**：用 Vary Region（局部重绘）修具体展项和材质，不重写整段。
- **垫图控形**：SU白模截图垫图 + 提示词 + `--iw` 权重，让空间结构可控、材质光影交给 MJ。

## 参考文件

- **references/vocabulary.md**：展馆中英双语词库（MJ 取英文列；类型/结构/材质/灯光/展陈/镜头/渲染风格/负面词）。
- **references/examples.md**：Midjourney 完整实战示例（科技馆、历史博物馆、新中式馆、元宇宙沉浸馆、系列图与垫图工作流）。

## 七条铁律

1. 主体前置：第一句就是"a futuristic science museum hall with..."，不用形容词开场白。
2. 短语式书写，逗号分段，不写完整长句。
3. 材质写工艺细节、灯光写光位色温——这两条决定专业度。
4. 排除走 `--no`，正文只写要什么。
5. `--ar` + `--style raw` 是展馆效果图的默认后缀。
6. 一张 `--sref` 统一整套图风格，别靠运气。
7. 概念氛围找 MJ，精确还原换 Nano Banana / 垫图工作流——别让它干不擅长的活。

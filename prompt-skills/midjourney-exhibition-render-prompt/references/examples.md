# Midjourney 展馆效果图提示词实战示例

全部为英文关键词短语 + 参数格式，主体前置。复制后替换内容即可。

## 示例1：科技馆主展厅（汇报横版）

```
Interior of a futuristic science museum exhibition hall, a massive curved LED video wall displaying flowing data visualization, floating holographic display pods at center, parametric curved walls in anodized aluminum, matte gray epoxy floor, dark ambient lighting with blue LED strip accents, volumetric light beams, eye-level one-point perspective, 24mm wide-angle lens, architectural photography, photorealistic architectural visualization, Unreal Engine 5 render --ar 16:9 --style raw --no people, text, fisheye
```

## 示例2：历史博物馆通高序厅（竖版）

```
Historical museum chronicle hall, grand foyer with central-axis symmetrical composition, full-height 8m void, dark flamed granite walls with aged copper inlay, mirror-polished dark granite floor, low ambient light, 10-degree narrow-beam museum spotlights on bronze artifacts in freestanding glass vitrines, 3000K warm solemn lighting, low-angle hero shot looking up, Tadao Ando atmosphere, photorealistic, Octane render, cinematic --ar 9:16 --style raw --no crowd, glare, oversaturated
```

## 示例3：新中式文旅馆

```
Modern Zen cultural exhibition space, suspended gauze screens with ink-wash landscape projections floating at center, light wood lattice walls with generous white negative space, matte gray stone slab floor with subtle water-ripple reflections, warm hidden cove lighting at 2700K, soft tea-colored accent spotlights, tranquil ethereal atmosphere, Kengo Kuma aesthetic, eye-level view, 35mm lens, architectural photography, photorealistic --ar 16:9 --style raw --no clutter, bright colors, text
```

## 示例4：元宇宙沉浸空间（氛围优先）

```
Metaverse immersive wrap-around exhibition space, five-sided projection walls dissolving into digital particle fields, mirror-polished stainless steel surfaces extending the space infinitely, ultra-low ambient light, dynamic RGB gradient glow, holographic digital human installation, low 3m ceiling cave-like enveloping, wide-angle 24mm spatial tension, cyberpunk cinematic mood, photorealistic 8K Octane render --ar 16:9 --stylize 350 --no text, watermark
```

## 示例5：概念探索期（批量发散）

```
Minimalist corporate brand showroom, central product pedestal under a single dramatic spotlight, board-formed concrete walls, bronze-framed glass partitions, polished terrazzo floor, morning light through clerestory windows, David Chipperfield aesthetic, quiet luxury atmosphere, architectural visualization --ar 16:9 --style raw --chaos 30
```

> `--chaos 30` 一次出四个差异方向，选中方向后去掉 chaos、锁定种子（--seed）进入细化。

## 系列图风格统一工作流

1. 先生成一张满意的基准图，取图URL作为风格锚。
2. 后续每个展区提示词末尾统一加：`--sref <基准图URL> --sw 200`
3. 只替换空间与展项描述，材质/灯光/风格词保持不变。
4. 同一空间跨图锁定结构用 `--oref <空间参考图URL>`。

## 垫图（白模控形）工作流

```
<SU白模截图URL> historical museum exhibition hall, blue brick walls, dark stone floor, track spotlights washing the walls at 3000K, freestanding glass vitrines, eye-level wide angle, photorealistic architectural visualization --ar 16:9 --style raw --iw 1.5 --no text, clutter
```

> `--iw` 控制垫图影响力：结构要严保时调高（1.5–2），只要氛围参考时调低（0.5–1）。

## 常用后缀速查

- 标准效果图：`--ar 16:9 --style raw`
- 氛围探索：`--ar 16:9 --stylize 400 --chaos 25`
- 排除家居感：`--no sofas, residential furniture, curtains`
- 排除杂乱：`--no clutter, unnecessary decorations, placeholder text`
- 展柜玻璃问题：正文加 `anti-reflective ultra-clear glass vitrines`，`--no glare, messy reflections`

# ChatGPT Images 2.0 展馆效果图提示词实战示例

结构：用途 → 场景 → 主体 → 约束。带标签的短段落响应最佳。复制后替换内容即可。

## 示例1：结构化规格版 —— 历史博物馆展厅

```
A photorealistic interior architectural photograph of a history museum exhibition hall, for a design competition submission.

Space: 8m ceiling, concrete frame structure, 1200 sqm floor area; keep the existing structure unchanged.
Centerpiece: a 6m-wide timeline wall with headline text "文明的足迹" in bold sans-serif, dark bronze, centered on the wall.
Supporting exhibits: exactly two rows of glass display cases with oak bases containing ceramic artifacts, flanking the timeline wall.
Materials: warm beige limestone-textured walls, polished terrazzo floor with brass inlay strips.
Lighting: 3000K track spotlights at 45-degree angles, dramatic chiaroscuro on artifacts, subdued ambient.
Camera: 24mm wide-angle lens, 1.6m eye-level, one-point perspective, symmetrical composition.
Quality: photorealistic, cinematic color grading, high detail.
Use aspect ratio 16:9. Render text verbatim. No extra text, no watermarks.
```

## 示例2：角色设定 + 列表输入 —— 纪念馆序厅

```
Act as a senior museum exhibition designer with 20 years of experience in cultural heritage venues. Generate a photorealistic interior visualization with these specs:

- Venue: prelude hall of an educator memorial museum, 300 sqm, 9m ceiling
- Centerpiece: a monumental spirit sculpture at center
- Surroundings: immersive panoramic projection on the curved perimeter wall
- Ceiling: parametric starlight installation
- Style: modern minimalist, solemn and warm
- Lighting: low-key warm ambient, focused beams on the sculpture, volumetric light
- Camera: ultra-wide 24mm, eye level, symmetrical composition
- Figures: 2 visitors for scale, not blocking the sculpture
- Output: photoreal, 8K detail, aspect ratio 16:9
```

## 示例3：Sketch-to-Render（白模/毛坯转效果图）

```
Render the uploaded white-model screenshot into a photorealistic museum exhibition hall. Keep the spatial structure, wall positions and ceiling height exactly as shown. Materials: dark gray micro-cement walls, walnut veneer display cases, matte terrazzo floor. Lighting: 3000K warm track spotlights washing the exhibition walls, hidden LED strips at the floor coves. Add exactly three glass vitrines along the left wall and one central interactive touch table. Eye-level view as in the model. Aspect ratio 16:9, photorealistic, high detail.
```

## 示例4：局部替换编辑（change only X 范式）

```
仅将中央的白色展台替换为深色胡桃木展台，尺寸与位置不变。保持相机角度、空间照明、地面反射、墙面材质和周围所有展项完全不变。
```

下一轮继续改时**重复保留清单**：

```
把洗墙光色温调暖到2700K，压暗背景。保持胡桃木展台、相机角度、地面反射和其余展项不变。
```

## 示例5：全景动线叙事图

```
Cinematic ultra-wide panoramic single-take of a history museum flowing from entrance hall to main gallery, left to right progression: left side shows the entry staircase and orientation wall; center shows a monumental artifact plinth under a skylight; right side shows the enfilade gallery openings receding into the distance. Continuous polished travertine floor. Warm 3000K lighting evolving from morning light (left) to midday brightness (right). Eye-level medium shot. Wall signage shows clear legible text "序厅" on the left and "历史长廊" on the right. Photorealistic, architectural photography, aspect ratio 21:9.
```

## 多轮迭代对话示例

- 第2轮：`Make the lighting warmer and more dramatic, reduce the green tones in the projection, keep everything else the same.`
- 第3轮：`Replace the perforated aluminum wall panels with walnut veneer, keep the layout, lighting and all exhibits unchanged.`

## 要点速查

- 每处文字 = 引号 + 字体 + 颜色 + 位置 + 对齐，逐处单独标注。
- 长正文策略：写"整齐的中文排版块占位，不生成真实长篇文字，不出现乱码"，后期再排版。
- 相机参数只写意图（wide-angle、eye-level、one-point perspective），不堆光圈快门。
- 保留项必须每轮重写一遍，否则画面会漂移。

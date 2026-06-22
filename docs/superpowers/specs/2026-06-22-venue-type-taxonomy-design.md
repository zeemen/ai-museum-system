# 「展馆类型与功能定位」馆类型分类重构 — 设计文档

日期：2026-06-22
模块：策展配置（Stage 01 策展）/ `CurationConfigPanel`

## 背景与问题

当前「展馆类型与功能定位」模块（`src/components/CurationConfigPanel.tsx`）的选项**复用了美学风格分类** `STYLE_CATEGORIES`（来自 `src/lib/exhibitionStyleData.ts`），其条目是*设计风格派系*——如「庄重叙事派」「历史厚重古典派」「现代极简白盒子」——而非*馆类型*。这与模块名「展馆类型与功能定位」语义不符：用户在策展阶段需要的是**这是一座什么馆**（综合博物馆 / 纪念馆 / 科技科普馆…），而不是它将来长什么样（美学风格）。

参考产品 `XGT-prompt`（`/Users/zeemenzhou/App_develop/XGT-prompt/lib/agent/config.ts` 的 `VENUES`）已有一套成熟的**馆类型分类**：大类 → 子分类 → 主题 → 基调，且主题/基调随子分类联动。本次将其馆类型部分移植进来，替换现有的风格派生分类。

## 目标

把「展馆类型与功能定位」改造为真正的馆类型分类，层级为：

```
大类（多选） → 子分类（多选，跨大类） → 主题（多选，随所选子分类联动）
```

**不引入基调**——基调属于空间美学，保留在后续「03 展示风格」阶段配置，符合本模块「空间美学及具体展区风格将在后续阶段单独个性化配置」的既有定位。

## 已确认的范围决策

1. **采用维度**：大类 → 子分类 → 主题（**不含**基调 / 总基调）。
2. **大类选法**：**多选大类**（跨大类），每个大类下多选子分类，主题为所选子分类（跨大类）联动并集。保留现状的多类型灵活性，而非 XGT 的单大类。
3. **旧数据**：**不迁移**。旧 `selectedTypes`（风格词）与新馆类型词汇不通，旧项目进面板需重新选择。项目处于开发期（`db.json` 未入库），无需写迁移。

## 架构与组件

### 1. 数据层 — 新建 `src/lib/venueTypes.ts`

从 XGT `VENUES` 移植 **19 个大类**，去掉 `基调` / `子分类基调`，为每个大类补一句 `desc`（功能定位提示，呼应模块名）。

```ts
export interface VenueConfig {
  desc: string;                       // 一句话功能定位提示
  子分类: string[];                    // 二级，多选
  子分类主题: Record<string, string[]>; // 每个子分类的内容主题（联动用）
}

export const VENUES: Record<string, VenueConfig> = {
  综合博物馆: { desc: "...", 子分类: [...], 子分类主题: {...} },
  // …共 19 个大类
};

// 主题联动：所选子分类（可跨大类）→ 对应主题去重合并，保持稳定顺序
export function themeOptionsFor(selectedSubtypes: string[]): string[];
```

19 个大类（移植自 XGT，原样保留中文键与子分类）：综合博物馆、遗址博物馆、非遗博物馆、主题博物馆、自然博物馆、科技科普馆、能源科普馆、规划发展馆、纪念馆、文化主题馆、发展史类展馆、思政类展馆、艺术馆、行业产业馆、工人文化宫、新质生产力、企业品牌馆、文旅消费体验馆、研学教育馆。

不再从 `STYLE_CATEGORIES` 派生 `EXHIBITION_TYPES_DB`（该派生逻辑从 `CurationConfigPanel` 移除）。`STYLE_CATEGORIES` 本身不动——它仍服务于「03 展示风格」阶段。

### 2. 数据模型 — `CurationConfig`（`CurationConfigPanel.tsx`）

`selectedTypes: string[]` 替换为三个结构化字段：

```ts
export interface CurationConfig {
  selectedVenues: string[];    // 大类（多选）
  selectedSubtypes: string[];  // 子分类（多选，跨大类）
  selectedThemes: string[];    // 主题（多选，随子分类联动）
  // 以下字段不变：
  areaCount, unitCounts, subPartitionCounts,
  autoStructure?, useExisting?, existingOutline?, existingOutlineName?, reviseWeight?
}
```

- **校验**：至少选 1 个大类（`selectedVenues.length >= 1`）；子分类/主题可选但建议。原「请至少选择一个展馆类型」提示改为针对大类。
- **联动维护**：当某子分类被取消选择时，其独有的、不再被任何已选子分类覆盖的主题需从 `selectedThemes` 中剔除（避免悬挂主题）。同理大类取消时清掉其下已选子分类与相应主题。
- **持久化**：沿用现有 save/load（`onSaveConfig` / `initialConfig`）。旧字段 `selectedTypes` 不再读取。

### 3. UI — `CurationConfigPanel`

保留现有「可折叠分类卡片」骨架，语义升级为三级：

- **大类区**：每张卡 = 一个大类。
  - 卡头：复选框（选中大类本身，多选）+ 大类名 + `desc`（功能定位）+ 展开/收起箭头。
  - 展开体：该大类的**子分类** chips（多选，复用现有 chip 样式）。
- **主题区**（新增，位于大类区下方）：
  - 当 `selectedSubtypes.length >= 1` 时出现，展示 `themeOptionsFor(selectedSubtypes)` 的**主题** chips（多选）。
  - 未选子分类时显示占位提示（如「选择子分类后显示可选内容主题」）。
- **计数提示**：更新为「已选 N 个大类 · M 个子分类 · K 个主题」。

子分区/单元数量规划、现有大纲整合、生成按钮等其余区块保持不变。

### 4. 串联 agent 与下游

- **`page.tsx`**（curation 提交与初始化）：
  - curation body 由 `body.hallTypes = config.selectedTypes` 改为发送三字段：`hallTypes = selectedVenues`、`hallSubtypes = selectedSubtypes`、`hallThemes = selectedThemes`。
  - `designAutoMatch` 关键词猜测（约 line 302）与 init（约 line 251）改用 `selectedVenues + selectedSubtypes` 拼接，替代旧 `selectedTypes`。
- **`agentRunner.ts`**：
  - `CurationParams` 扩展：新增 `hallSubtypes: string[]`、`hallThemes: string[]`（`hallTypes` 现指大类）。
  - curation prompt 中原单行 `- 展馆功能类型 (多选): ${hallTypes.join(", ")}` 改为三行：
    ```
    - 展馆大类: <hallTypes>
    - 子类型: <hallSubtypes>            （为空则省略此行）
    - 内容主题聚焦: <hallThemes>         （为空则省略此行）
    ```
  - 既有「至少一个 hallTypes 才注入」的守卫（约 line 759）逻辑不变，按大类判断。

## 数据流

```
用户在 CurationConfigPanel 选择 大类→子分类→主题
   └─ buildConfig() → CurationConfig { selectedVenues, selectedSubtypes, selectedThemes, … }
        ├─ onSaveConfig() 持久化（stage: curation_config）
        └─ onGenerate() → page.tsx 组装 body { hallTypes, hallSubtypes, hallThemes, areaCount, … }
             └─ POST run-agent → agentRunner.CurationParams → curation prompt 三行馆类型描述 → LLM 生成大纲
```

## 错误处理

- Panel：未选大类时阻断生成并提示（沿用 `alert` 风格，与现有一致）。
- 联动：`themeOptionsFor` 对未知子分类/空输入返回 `[]`，不抛错。
- 取消选择时同步清理悬挂的子分类/主题，保证 `selectedSubtypes`/`selectedThemes` 始终是当前所选大类/子分类的子集。

## 测试与验证

本项目无测试框架（沿用既有验证标准）：

- `npx tsc --noEmit` 零错误。
- `npm run lint` 零错误零警告。
- `npm run dev` 启动后登录请求 `/projects/[id]` 返回 200、无运行时错误；客户端 chunk 含新馆类型文案（如某大类名/「内容主题聚焦」）。
- 人工冒烟：选 1 大类 → 勾子分类 → 主题区联动出现并可多选 → 生成大纲请求体含三字段。

## 影响文件清单

- 新增：`src/lib/venueTypes.ts`
- 改：`src/components/CurationConfigPanel.tsx`（数据模型 + UI + 校验 + 联动）
- 改：`src/app/projects/[id]/page.tsx`（body 组装、init、designAutoMatch 关键词）
- 改：`src/lib/agentRunner.ts`（`CurationParams` + curation prompt）
- 不动：`src/lib/exhibitionStyleData.ts`（仍服务 03 展示风格）

## 不做（YAGNI）

- 不引入基调 / 总基调。
- 不做旧数据迁移 / 关键词映射。
- 不改「03 展示风格」阶段的分类来源。
- 不引入单大类约束（保持多选大类）。

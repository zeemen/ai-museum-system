# 「展馆类型与功能定位」馆类型分类重构 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把策展阶段「展馆类型与功能定位」从复用美学风格分类，改为真正的馆类型三级分类（大类多选 → 子分类多选 → 主题联动多选），并串联到 curation agent。

**Architecture:** 新建独立馆类型数据文件 `venueTypes.ts`（移植自 XGT-prompt 的 `VENUES`，去掉基调）；重构 `CurationConfig` 为三个结构化字段；`CurationConfigPanel` 升级为三级 UI（大类卡头可勾选 + 子分类 chips + 联动主题区）；`page.tsx` 发送三字段并修正下游关键词；`agentRunner` 的 curation prompt 渲染三行馆类型描述。

**Tech Stack:** Next.js 16 (App Router, client components)、React 19、TypeScript、Tailwind、lucide-react。本项目**无测试框架**，验证用 `npx tsc --noEmit` + `npm run lint` + dev 服务器登录冒烟（与既有惯例一致）。

参考来源：`/Users/zeemenzhou/App_develop/XGT-prompt/lib/agent/config.ts`（`VENUES`，第 24–533 行）。
设计文档：`docs/superpowers/specs/2026-06-22-venue-type-taxonomy-design.md`。

## File Structure

- **新增** `src/lib/venueTypes.ts` — 馆类型数据（19 大类 → 子分类 → 子分类主题）+ `themeOptionsFor` 联动函数。单一职责：馆类型分类数据与查询。
- **改** `src/lib/agentRunner.ts` — `CurationParams` 扩展 `hallSubtypes?` / `hallThemes?`；curation prompt 渲染三行。
- **改** `src/components/CurationConfigPanel.tsx` — `CurationConfig` 数据模型 + 三级 UI + 校验 + 联动清理。
- **改** `src/app/projects/[id]/page.tsx` — curation body 三字段、init、designAutoMatch 关键词。
- **不动** `src/lib/exhibitionStyleData.ts`（`STYLE_CATEGORIES` 仍服务 03 展示风格）。

---

### Task 1: 新建馆类型数据 `src/lib/venueTypes.ts`

**Files:**
- Create: `src/lib/venueTypes.ts`
- Reference (read-only): `/Users/zeemenzhou/App_develop/XGT-prompt/lib/agent/config.ts:24-533`

- [ ] **Step 1: 写接口、helper 与文件骨架（含一个完整大类示例）**

先写下接口、联动函数，以及第一个大类「综合博物馆」的完整数据作为格式范例：

```ts
// src/lib/venueTypes.ts
// 馆类型分类（移植自 XGT-prompt VENUES，去掉基调/子分类基调）。
// 层级：大类 → 子分类（多选）→ 子分类主题（随子分类联动）。desc 为一句话功能定位。

export interface VenueConfig {
  desc: string;                          // 一句话功能定位
  子分类: string[];                       // 二级，多选
  子分类主题: Record<string, string[]>;   // 每个子分类的内容主题（联动）
}

export const VENUES: Record<string, VenueConfig> = {
  综合博物馆: {
    desc: "综合收藏与通史叙事，城市/省域文明的会客厅",
    子分类: ["综合性博物馆", "城市历史博物馆", "省级历史博物馆", "民族博物馆", "民俗博物馆", "通史陈列馆"],
    子分类主题: {
      综合性博物馆: ["文明通史", "青铜礼器", "陶瓷玉器", "书画典籍", "民俗生活", "革命近代"],
      城市历史博物馆: ["城市起源", "古代城建", "近代开埠", "市井民俗", "工商发展", "当代变迁"],
      省级历史博物馆: ["史前文明", "青铜文化", "历代沿革", "民族融合", "名人乡贤", "红色记忆"],
      民族博物馆: ["服饰刺绣", "节庆习俗", "歌舞乐器", "民居建筑", "信仰图腾", "手工技艺"],
      民俗博物馆: ["岁时节令", "婚丧礼俗", "农耕渔猎", "市井百业", "民间信仰", "老字号"],
      通史陈列馆: ["远古先民", "王朝更替", "经济文化", "对外交流", "近代变革", "当代发展"],
    },
  },
  // ⬇ 其余 18 个大类在 Step 2 按相同格式补齐
};

/** 主题联动：所选子分类（可跨大类）→ 对应主题去重合并，保持稳定顺序（按 VENUES 声明序）。 */
export function themeOptionsFor(selectedSubtypes: string[]): string[] {
  if (!selectedSubtypes.length) return [];
  const set = new Set(selectedSubtypes);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const v of Object.values(VENUES)) {
    for (const [sub, themes] of Object.entries(v.子分类主题)) {
      if (!set.has(sub)) continue;
      for (const t of themes) {
        if (!seen.has(t)) { seen.add(t); out.push(t); }
      }
    }
  }
  return out;
}

/** 某子分类属于哪个大类（取消大类时清理子分类用）。 */
export function venueOfSubtype(subtype: string): string | undefined {
  for (const [venue, cfg] of Object.entries(VENUES)) {
    if (cfg.子分类.includes(subtype)) return venue;
  }
  return undefined;
}
```

- [ ] **Step 2: 补齐其余 18 个大类（机械移植）**

打开参考文件 `/Users/zeemenzhou/App_develop/XGT-prompt/lib/agent/config.ts`（第 24–533 行的 `VENUES`）。对每个大类：
1. 复制其 `子分类` 数组与 `子分类主题` 对象，**原样保留**中文键与值。
2. **删除** 该大类里的 `基调:` 数组与 `子分类基调:` 对象（本模块不要基调）。
3. 在大类顶部加一行 `desc`（功能定位），用下表给定文案：

| 大类 | desc |
|---|---|
| 综合博物馆 | 综合收藏与通史叙事，城市/省域文明的会客厅（已在 Step 1） |
| 遗址博物馆 | 依托考古/遗存原址，呈现地层、墓葬与文明探源 |
| 非遗博物馆 | 活态传承传统技艺、美术、戏剧与民俗 |
| 主题博物馆 | 围绕单一专题（钱币/陶瓷/丝绸等）深度收藏与解读 |
| 自然博物馆 | 地质、古生物、动植物与生态系统的自然史叙事 |
| 科技科普馆 | 互动体验为主，普及基础科学与前沿科技 |
| 能源科普馆 | 聚焦电力/新能源/油气等能源行业科普 |
| 规划发展馆 | 城市/园区/国土空间规划与未来愿景展示 |
| 纪念馆 | 缅怀人物与重大事件，肃穆庄重的纪念叙事 |
| 文化主题馆 | 市井生活、民俗风情、年代记忆等地域文化 |
| 发展史类展馆 | 党史/校史/院史/企业史等机构发展历程 |
| 思政类展馆 | 廉政/法制/国家认同等思想政治教育 |
| 艺术馆 | 美术/书法/雕塑/摄影/数字艺术的审美展陈 |
| 行业产业馆 | 电力/铁路/汽车/金融等行业产业成就 |
| 工人文化宫 | 劳模工匠、工运历史与职工文体服务 |
| 新质生产力 | 人工智能/量子/低空经济等新兴产业前沿 |
| 企业品牌馆 | 企业形象、产品体验与品牌文化展示 |
| 文旅消费体验馆 | 沉浸式光影、网红打卡与文旅消费体验 |
| 研学教育馆 | 安全/创客/自然探索等青少年研学教育 |

完成后 `VENUES` 应含 **19 个大类**，每个都有 `desc` + `子分类` + `子分类主题`，且无任何 `基调` 字段。

- [ ] **Step 3: 类型检查通过**

Run: `npx tsc --noEmit`
Expected: 退出码 0，无错误。

- [ ] **Step 4: 自检数据完整性（无基调残留、19 大类）**

Run:
```bash
node -e "const s=require('fs').readFileSync('src/lib/venueTypes.ts','utf8'); console.log('大类数:', (s.match(/^  [^ \n:]+: \{$/gm)||[]).length); console.log('基调残留:', /基调/.test(s));"
```
Expected: `大类数: 19`、`基调残留: false`。

- [ ] **Step 5: Commit**

```bash
git add src/lib/venueTypes.ts
git commit -m "feat(curation): add museum venue-type taxonomy (大类→子分类→主题)"
```

---

### Task 2: agentRunner 接受并渲染馆类型三字段

**Files:**
- Modify: `src/lib/agentRunner.ts:5-17`（`CurationParams`）、`:37`（解构）、`:109`（prompt 行）

- [ ] **Step 1: 扩展 `CurationParams`**

把 `src/lib/agentRunner.ts` 第 6 行 `hallTypes: string[];` 之后插入两个可选字段（保持其余字段不变）：

```ts
export interface CurationParams {
  hallTypes: string[];        // 大类
  hallSubtypes?: string[];    // 子分类
  hallThemes?: string[];      // 内容主题
  areaCount: number;
  unitCounts: number[];
  subPartitionCounts: number[][];
  styleDesc?: string;
  autoStructure?: boolean;
  existingOutline?: string;
  reviseWeight?: number;
}
```

- [ ] **Step 2: 解构新字段**

第 37 行解构语句改为：

```ts
  const { hallTypes, hallSubtypes, hallThemes, areaCount, unitCounts, subPartitionCounts, styleDesc, autoStructure, existingOutline, reviseWeight } = params;
```

- [ ] **Step 3: 渲染三行馆类型描述**

把第 109 行（`- 展馆功能类型 (多选): ${hallTypes.join(", ")}`）整行替换为：

```ts
- 展馆大类 (多选): ${hallTypes.join(", ")}${hallSubtypes && hallSubtypes.length ? `\n- 子类型 (多选): ${hallSubtypes.join(", ")}` : ""}${hallThemes && hallThemes.length ? `\n- 内容主题聚焦: ${hallThemes.join(", ")}` : ""}
```

（守卫第 759 行 `curationParams.hallTypes.length > 0` 不变——`hallTypes` 现指大类。）

- [ ] **Step 4: 类型检查通过**

Run: `npx tsc --noEmit`
Expected: 退出码 0。

- [ ] **Step 5: Commit**

```bash
git add src/lib/agentRunner.ts
git commit -m "feat(curation): render 大类/子类型/主题 in curation prompt"
```

---

### Task 3: 重构 CurationConfigPanel（数据模型 + 三级 UI）+ page.tsx 串联

> 这两处一起改并一起提交，避免中间态 `tsc` 不通过（page.tsx 读 `config.selectedTypes`）。

**Files:**
- Modify: `src/components/CurationConfigPanel.tsx`（接口、state、校验、UI、联动）
- Modify: `src/app/projects/[id]/page.tsx:251`、`:302`、`:400-403`

- [ ] **Step 1: 换数据源 import 并删除旧派生 DB**

`CurationConfigPanel.tsx` 顶部：把
```ts
import { STYLE_CATEGORIES } from "@/lib/exhibitionStyleData";

const EXHIBITION_TYPES_DB: Record<string, { desc: string; options: string[] }> = Object.fromEntries(
  STYLE_CATEGORIES.map((c) => [c.cn, { desc: c.en, options: c.subtypes.map((s) => s.cn) }])
);
```
替换为：
```ts
import { VENUES, themeOptionsFor, venueOfSubtype } from "@/lib/venueTypes";
```

- [ ] **Step 2: 改 `CurationConfig` 接口**

把 `selectedTypes: string[];` 替换为三字段：
```ts
export interface CurationConfig {
  selectedVenues: string[];    // 大类（多选）
  selectedSubtypes: string[];  // 子分类（多选，跨大类）
  selectedThemes: string[];    // 主题（多选，随子分类联动）
  areaCount: number;
  unitCounts: number[];
  subPartitionCounts: number[][];
  autoStructure?: boolean;
  useExisting?: boolean;
  existingOutline?: string;
  existingOutlineName?: string;
  reviseWeight?: number;
}
```

- [ ] **Step 3: 改组件 state 与初始化**

把 `selectedTypes` state 替换为三个 state（删除原 `selectedTypes` 行）：
```ts
  const [selectedVenues, setSelectedVenues] = useState<string[]>(() => initialConfig?.selectedVenues ?? []);
  const [selectedSubtypes, setSelectedSubtypes] = useState<string[]>(() => initialConfig?.selectedSubtypes ?? []);
  const [selectedThemes, setSelectedThemes] = useState<string[]>(() => initialConfig?.selectedThemes ?? []);
```

把 `expandedTypes` 初始化（依赖 `EXHIBITION_TYPES_DB`/`STYLE_CATEGORIES` 的那段）替换为基于 `VENUES`：
```ts
  const [expandedTypes, setExpandedTypes] = useState<Record<string, boolean>>(() => {
    const venues = Object.keys(VENUES);
    if (initialConfig?.selectedVenues?.length) {
      return Object.fromEntries(initialConfig.selectedVenues.map((v) => [v, true]));
    }
    return Object.fromEntries(venues.slice(0, 2).map((v) => [v, true]));
  });
```

- [ ] **Step 4: 改选择/联动逻辑**

删除旧 `toggleType`，新增大类/子分类/主题三个 toggle，并在取消时清理悬挂项：
```ts
  const toggleVenue = (venue: string) =>
    setSelectedVenues((prev) => {
      if (prev.includes(venue)) {
        // 取消大类：连带清掉其下已选子分类，并重算主题
        const subs = VENUES[venue]?.子分类 ?? [];
        setSelectedSubtypes((ps) => {
          const nextSubs = ps.filter((s) => !subs.includes(s));
          setSelectedThemes((pt) => pt.filter((t) => themeOptionsFor(nextSubs).includes(t)));
          return nextSubs;
        });
        return prev.filter((v) => v !== venue);
      }
      return [...prev, venue];
    });

  const toggleSubtype = (sub: string) =>
    setSelectedSubtypes((prev) => {
      const next = prev.includes(sub) ? prev.filter((s) => s !== sub) : [...prev, sub];
      // 选子分类时确保其大类已选；取消后清理悬挂主题
      const venue = venueOfSubtype(sub);
      if (venue && !prev.includes(sub)) setSelectedVenues((pv) => (pv.includes(venue) ? pv : [...pv, venue]));
      setSelectedThemes((pt) => pt.filter((t) => themeOptionsFor(next).includes(t)));
      return next;
    });

  const toggleTheme = (theme: string) =>
    setSelectedThemes((prev) =>
      prev.includes(theme) ? prev.filter((t) => t !== theme) : [...prev, theme]
    );
```

- [ ] **Step 5: 改 buildConfig 与校验**

`buildConfig` 改为输出三字段：
```ts
  const buildConfig = (): CurationConfig => ({
    selectedVenues,
    selectedSubtypes,
    selectedThemes,
    areaCount,
    unitCounts,
    subPartitionCounts,
    autoStructure,
    useExisting,
    existingOutline: useExisting ? existingOutline : "",
    existingOutlineName: useExisting ? existingOutlineName : "",
    reviseWeight,
  });
```

`handleGenerate` 校验改为：
```ts
    if (selectedVenues.length === 0) {
      alert("请至少选择一个展馆大类！");
      return;
    }
```

- [ ] **Step 6: 改大类区 UI（卡头可勾选 + 子分类 chips）**

把 Section 1 的标题计数与卡片渲染替换为：
```tsx
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-base font-bold text-white">
            展馆类型与功能定位
            <span className="text-sm font-normal text-primary ml-2">
              （已选 {selectedVenues.length} 大类 · {selectedSubtypes.length} 子分类 · {selectedThemes.length} 主题）
            </span>
          </h4>
        </div>
        <p className="text-sm text-gray-500 mb-4 leading-relaxed">
          按功能定位与内容属性选择展馆大类，再细选子分类与内容主题。空间美学及展区风格将在后续阶段单独配置。
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {Object.entries(VENUES).map(([venue, cfg]) => {
            const isExpanded = !!expandedTypes[venue];
            const venueChecked = selectedVenues.includes(venue);
            return (
              <div key={venue} className="rounded-xl bg-white/2 border border-white/5 overflow-hidden">
                <div className="w-full flex items-center justify-between px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleVenue(venue)}
                    className="flex items-start gap-2 text-left flex-1 min-w-0"
                  >
                    {venueChecked
                      ? <CheckSquare className="h-3.5 w-3.5 text-primary flex-shrink-0 mt-0.5" />
                      : <Square className="h-3.5 w-3.5 text-gray-500 flex-shrink-0 mt-0.5" />}
                    <span className="min-w-0">
                      <span className={`text-sm font-bold ${venueChecked ? "text-white" : "text-gray-300"}`}>{venue}</span>
                      <span className="block text-[11px] text-gray-500 mt-0.5">{cfg.desc}</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleCategory(venue)}
                    title="展开/收起子分类"
                    className="ml-2 flex-shrink-0 text-gray-500 hover:text-gray-300"
                  >
                    {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </button>
                </div>
                {isExpanded && (
                  <div className="border-t border-white/5 p-3 grid grid-cols-2 gap-2">
                    {cfg.子分类.map((opt) => {
                      const checked = selectedSubtypes.includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => toggleSubtype(opt)}
                          className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-sm text-left transition-all border ${
                            checked
                              ? "bg-primary/15 border-primary/40 text-white"
                              : "bg-white/2 border-white/5 text-gray-400 hover:text-white hover:bg-white/5"
                          }`}
                        >
                          {checked ? <CheckSquare className="h-3 w-3 text-primary flex-shrink-0" /> : <Square className="h-3 w-3 flex-shrink-0" />}
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
```

- [ ] **Step 7: 新增主题联动区（大类区之后、现有大纲区之前）**

在大类 `</div>` 区块结束后、`{/* Section: Integrate an existing client outline */}` 之前插入：
```tsx
      {/* Section: 内容主题（随所选子分类联动） */}
      <div>
        <h4 className="text-base font-bold text-white mb-2">
          内容主题聚焦
          <span className="text-sm font-normal text-gray-500 ml-2">（随所选子分类联动，可多选）</span>
        </h4>
        {selectedSubtypes.length === 0 ? (
          <p className="text-sm text-gray-600">选择子分类后，这里显示可选的内容主题。</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {themeOptionsFor(selectedSubtypes).map((theme) => {
              const checked = selectedThemes.includes(theme);
              return (
                <button
                  key={theme}
                  type="button"
                  onClick={() => toggleTheme(theme)}
                  className={`px-3 py-1.5 rounded-full text-sm transition-all border ${
                    checked
                      ? "bg-primary/15 border-primary/40 text-white"
                      : "bg-white/2 border-white/5 text-gray-400 hover:text-white hover:bg-white/5"
                  }`}
                >
                  {theme}
                </button>
              );
            })}
          </div>
        )}
      </div>
```

- [ ] **Step 8: 改 page.tsx 初始化（line ~251）**

把 `setCurationConfig({ selectedTypes: cfgContent?.selectedTypes ?? [], …})` 中的 `selectedTypes` 行替换为三字段：
```ts
        setCurationConfig({
          selectedVenues: cfgContent?.selectedVenues ?? [],
          selectedSubtypes: cfgContent?.selectedSubtypes ?? [],
          selectedThemes: cfgContent?.selectedThemes ?? [],
          areaCount: areas.length,
          unitCounts: areas.map((a) => (a.units ?? []).length),
          subPartitionCounts: areas.map((a) =>
            (a.units ?? []).map((u) => (u.subPartitions ?? []).length)
          ),
        });
```
（`cfgContent` 的类型即 `CurationConfig`，新字段自动可用。）

- [ ] **Step 9: 改 page.tsx designAutoMatch 关键词（line ~302）**

把 `(cfgContent?.selectedTypes ?? []).join(" ")` 替换为大类+子分类拼接：
```ts
          [...(cfgContent?.selectedVenues ?? []), ...(cfgContent?.selectedSubtypes ?? [])].join(" "),
```

- [ ] **Step 10: 改 page.tsx curation body（line ~400）**

把
```ts
        body.hallTypes = config.selectedTypes;
```
替换为：
```ts
        body.hallTypes = config.selectedVenues;
        body.hallSubtypes = config.selectedSubtypes;
        body.hallThemes = config.selectedThemes;
```

- [ ] **Step 11: 类型检查 + lint**

Run: `npx tsc --noEmit && npx eslint "src/app/projects/[id]/page.tsx" src/components/CurationConfigPanel.tsx src/lib/venueTypes.ts`
Expected: 退出码 0，无错误无警告。

- [ ] **Step 12: Commit**

```bash
git add src/components/CurationConfigPanel.tsx "src/app/projects/[id]/page.tsx"
git commit -m "feat(curation): 3-level venue-type UI + wire 大类/子分类/主题 to agent"
```

---

### Task 4: 验证（dev 冒烟）

**Files:** 无改动，仅验证。

- [ ] **Step 1: 启动 dev 服务器**

```bash
rm -f /tmp/dev.log; (npm run dev > /tmp/dev.log 2>&1 &) ; echo started
until grep -qiE "Ready in|Error:" /tmp/dev.log; do sleep 0.5; done; tail -5 /tmp/dev.log
```
Expected: 出现 `✓ Ready in …`，无编译错误。

- [ ] **Step 2: 登录并请求项目页（触发编译）**

```bash
curl -s -c /tmp/cj.txt -o /dev/null -w 'login=%{http_code}\n' -X POST http://localhost:3003/api/auth/login -H 'Content-Type: application/json' -d '{"username":"admin","password":"'"$ADMIN_PASSWORD"'"}'
curl -s -b /tmp/cj.txt -o /dev/null -w 'project=%{http_code}\n' http://localhost:3003/projects/proj_1780247680545
sleep 2; grep -iE "⨯|error|Failed to compile" /tmp/dev.log | grep -viE "middleware|lockfile" || echo "no errors"
```
Expected: `login=200`、`project=200`、`no errors`。
（若该项目 ID 不存在，改用任意现有项目 ID；任意 200 + 无错误即可。）

- [ ] **Step 3: 确认新文案进入编译产物**

```bash
echo "综合博物馆: $(grep -rl '综合博物馆' .next/ 2>/dev/null | wc -l)"; echo "内容主题聚焦: $(grep -rl '内容主题聚焦' .next/ 2>/dev/null | wc -l)"
```
Expected: 两者均 ≥ 1。

- [ ] **Step 4: 停止 dev 服务器并清理**

```bash
pkill -f "next dev --port 3003" 2>/dev/null; pkill -f "next-server" 2>/dev/null; rm -f /tmp/cj.txt; echo done
```

- [ ] **Step 5: 标记完成**

无需提交（仅验证）。在最终回复中报告 tsc/lint/dev 结果。

---

## Self-Review

**1. Spec coverage：**
- 数据层 `venueTypes.ts`（19 大类、去基调、`themeOptionsFor`）→ Task 1 ✓
- 数据模型三字段 + 校验 ≥1 大类 + 不迁移旧数据 → Task 3 Step 2/3/5 ✓
- UI 三级（大类卡头勾选 + 子分类 chips + 联动主题区）→ Task 3 Step 6/7 ✓
- 联动悬挂清理 → Task 3 Step 4 ✓
- agent 三行输入 + 守卫不变 → Task 2 ✓
- page 串联（body/init/designAutoMatch）→ Task 3 Step 8/9/10 ✓
- 不动 exhibitionStyleData → 计划未触碰 ✓
- 验证 tsc/lint/dev 冒烟 → Task 3 Step 11 + Task 4 ✓

**2. Placeholder scan：** Task 1 Step 2 是「机械移植 + 给定 desc 表」，含完整 helper 代码与一个完整大类范例，源文件行号明确——非占位符。其余步骤均含完整代码。✓

**3. Type consistency：** `CurationConfig` 三字段名 `selectedVenues/selectedSubtypes/selectedThemes` 在 Panel(Task3)、page(Task3) 一致；`CurationParams` 新字段 `hallSubtypes/hallThemes` 在 agentRunner(Task2) 与 page body(Task3 Step10) 一致；`themeOptionsFor`/`venueOfSubtype` 在 Task1 定义、Task3 使用，签名一致。✓

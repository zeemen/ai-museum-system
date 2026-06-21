// 展馆目录主题板系列化设计 · 选项库
// 蓝本：02-主案设计/展馆目录-主题板设计/aigc_exhibition_titleboard_system_v2_storage.html
// Client-safe — 纯数据，无服务端依赖。

export interface TBOption {
  label: string; // 下拉显示用短标签
  cn: string;    // 提示词中文片段
  en: string;    // 提示词英文片段
}
export type TBLib = Record<string, TBOption>;

export interface SwatchOption {
  id: string;
  cn: string;
  hex: string;       // 代表色（UI 圆点/树节点）
  en: string;
  hslFrom: string;   // §5.1 斜向渐变起点（HSL，如 "210,60%,15%"）
  hslTo: string;     // §5.1 斜向渐变终点
}
export interface MotifOption {
  id: string;
  cn: string;
  en: string;
}

// ── 立体字工艺 ──────────────────────────────────────────────────────────────
export const CRAFT_TITLE: TBLib = {
  acrylic_led:   { label: "亚克力发光字 · LED 内打光", cn: "亚克力发光立体字,LED 内打光通体发光", en: "illuminated acrylic dimensional letters with internal LED, fully glowing characters" },
  carved_led:    { label: "背雕亚克力 · LED 背光勾边", cn: "背雕亚克力字,LED 背光晕染勾边", en: "reverse-cut acrylic letters with LED halo backlight" },
  brass_brushed: { label: "哑光微拉丝黄铜字 · 全馆标准", cn: "哑光微拉丝黄铜立体字,暗调暖金", en: "matte micro-brushed dark brass dimensional letters, warm restrained tone" },
  metal_brushed: { label: "阳极氧化拉丝不锈钢 · 亚光", cn: "阳极氧化拉丝不锈钢立体字,亚光质感", en: "anodized brushed stainless steel dimensional letters, matte finish" },
  brass_gilded:  { label: "黄铜贴金箔字 · 典雅", cn: "黄铜贴金箔立体字,典雅温暖", en: "gilded brass dimensional letters, warm classical luxury" },
  mirror_steel:  { label: "镜面不锈钢字 · 反射", cn: "镜面不锈钢立体字,反射感", en: "mirror-polished stainless steel letters, high reflection" },
  uv_flat:       { label: "UV 平面字 · 无厚度", cn: "UV 打印平面字,无立体厚度", en: "flat UV-printed lettering, no dimensional depth" },
  wood_carved:   { label: "实木雕刻字 · 温润", cn: "实木雕刻立体字,温润手感", en: "solid wood carved dimensional letters, warm tactile" },
  stone_carved:  { label: "石材雕刻字 · 凿刻", cn: "石材雕刻立体字,凿刻肌理", en: "stone-carved dimensional letters with chisel texture" },
  foam_painted:  { label: "雕刻泡沫烤瓷字 · 大尺寸", cn: "雕刻泡沫加喷漆烤瓷,大尺寸轻量", en: "carved foam letters with painted ceramic finish, large lightweight" },
  led_pixel:     { label: "LED 像素点阵字 · 数字感", cn: "LED 像素点阵发光字,数字感", en: "LED pixel-matrix dimensional letters, digital aesthetic" },
  cast_bronze:   { label: "铸铜立体字 · 纪念厚重", cn: "铸铜立体字,纪念性厚重", en: "cast bronze dimensional letters, monumental weight" },
  "3d_print":    { label: "3D 打印异形字 · 定制", cn: "3D 打印异形立体字,定制造型", en: "3D-printed sculptural letters, custom organic forms" },
};

// ── 展板基础材质 ────────────────────────────────────────────────────────────
export const MAT_PANEL: TBLib = {
  wood_veneer:     { label: "木饰面板 · 自然温润", cn: "木饰面板背景,自然温润", en: "wood veneer background panel, natural warm tones" },
  metal_panel:     { label: "金属饰面板 · 工业", cn: "金属饰面板背景,工业质感", en: "metal panel background, industrial sleek finish" },
  acrylic_back:    { label: "背漆亚克力 · 通透", cn: "背漆亚克力背景,通透高光", en: "back-painted acrylic background, glossy depth" },
  microcement:     { label: "微水泥 · 当代无缝", cn: "微水泥背景,无缝当代质感", en: "microcement background, seamless contemporary finish" },
  fabric_panel:    { label: "织物面板 · 柔和肌理", cn: "织物面板背景,纤维肌理柔和", en: "fabric upholstered panel, soft textile texture" },
  stone_panel:     { label: "石材饰面 · 自然纹理", cn: "石材饰面背景,自然纹理", en: "natural stone panel background, organic veining" },
  uv_glass:        { label: "UV 超白玻璃 · 精致反光", cn: "UV 打印超白玻璃背景,精致反光", en: "UV-printed low-iron glass panel, refined reflection" },
  led_back:        { label: "LED 背光膜 · 均匀发光", cn: "LED 背光膜面板,均匀发光", en: "LED-backlit translucent panel, even glow" },
  raw_concrete:    { label: "清水混凝土 · 工业素朴", cn: "清水混凝土背景,工业素朴", en: "exposed concrete background, raw industrial" },
  xuan_paper:      { label: "宣纸装裱木框 · 东方", cn: "宣纸装裱木框,东方雅致", en: "rice paper mounted wood frame, oriental refined" },
  weathered_steel: { label: "耐候锈钢 · 历史感", cn: "耐候锈钢背景,工业历史感", en: "weathering corten steel panel, industrial historical patina" },
  printed_canvas:  { label: "喷绘油画布 · 绘画质感", cn: "喷绘油画布背景,绘画质感", en: "printed canvas panel, painterly texture" },
};

// ── 安装方式 ────────────────────────────────────────────────────────────────
export const MOUNT: TBLib = {
  hidden_frame:    { label: "暗框安装 · 无边框", cn: "暗框安装,无可见边框", en: "hidden frame mount, no visible bezel" },
  floating_offset: { label: "离墙浮装 5cm", cn: "离墙浮装 5cm,投影阴影", en: "floating offset 5cm from wall, soft drop shadow" },
  pin_dots:        { label: "点状钉接 · 裸露固定", cn: "点状钉接,裸露固定点", en: "exposed pin-dot fixings, visible mounting points" },
  magnetic:        { label: "磁吸式可换板", cn: "磁吸式可换板", en: "magnetic mounting for swappable panels" },
  recess_inset:    { label: "凹龛嵌入 · 与墙齐平", cn: "凹龛嵌入,与墙齐平", en: "recessed inset flush with wall surface" },
  freestanding:    { label: "独立式落地自立", cn: "独立式落地自立", en: "freestanding floor-mounted panel" },
  ceiling_hang:    { label: "顶部悬挂式", cn: "顶部悬挂式", en: "ceiling-suspended panel" },
  track_slide:     { label: "轨道滑移可活动", cn: "轨道滑移可活动", en: "track-mounted sliding panel" },
};

// ── 主标题字体 ──────────────────────────────────────────────────────────────
export const FONT_TITLE: TBLib = {
  sans_heavy:      { label: "思源黑体 Heavy / 汉仪旗黑 85W · 全馆标准", cn: "思源黑体 Heavy（汉仪旗黑 85W）,Bold 700 字重", en: "Source Han Sans Heavy (HanYi QiHei 85W), bold 700 weight" },
  serif_classic:   { label: "思源宋体 · 衬线典雅", cn: "思源宋体,衬线典雅", en: "Source Han Serif, classical refined serif" },
  sans_modern:     { label: "思源黑体 · 现代", cn: "思源黑体,无衬线现代", en: "Source Han Sans, modern sans-serif clarity" },
  fzfys:           { label: "方正风雅宋 · 文人", cn: "方正风雅宋,文人雅致", en: "FZ Fengya Song, literati-refined serif" },
  mincho_bold:     { label: "思源宋粗 · 庄重", cn: "思源宋粗,有力庄重", en: "Source Han Serif Bold, monumental weighty" },
  kaiti:           { label: "楷体 · 古朴书卷", cn: "楷体,古朴书卷气", en: "Kaiti script, classical scholarly" },
  callig:          { label: "书法字体 · 笔意", cn: "书法字体,笔意飞扬", en: "calligraphic brush script, expressive" },
  mono_tech:       { label: "等宽科技字 · 理性", cn: "等宽科技字,数字理性", en: "monospaced tech typography, digital rational" },
  hanyi_chuanmei:  { label: "汉仪传媒粗黑 · 媒体", cn: "汉仪传媒粗黑,媒体感", en: "HanYi bold display, editorial impact" },
};

// 正文字体（仅 UI 选择，不进提示词）
export const BODY_FONTS: { id: string; label: string }[] = [
  { id: "sans_modern",   label: "思源黑体" },
  { id: "serif_classic", label: "思源宋体" },
  { id: "fangsong",      label: "仿宋 · 典雅" },
];

// ── 版式骨架 ────────────────────────────────────────────────────────────────
export const LAYOUT: TBLib = {
  center_axial:     { label: "中轴对称", cn: "中轴对称版式,主标题居中,副标题下方居中", en: "center-axial layout, main title centered with subtitle below" },
  left_align:       { label: "左对齐", cn: "左对齐版式,编号左上角,主标题左中", en: "left-aligned layout, number top-left and title middle-left" },
  grid_anchor:      { label: "网格锚点", cn: "网格锚点版式,主标题左下,副标题右上", en: "grid-anchor layout, title bottom-left and subtitle top-right" },
  vertical_chinese: { label: "中式竖排", cn: "中式竖排版式,主标题右侧从上至下竖书", en: "traditional Chinese vertical layout, title running top-to-bottom on the right" },
  full_bleed:       { label: "满版大色面", cn: "满版式,标题大尺寸近溢出,大色面", en: "full-bleed layout with oversized title near edge" },
  archival:         { label: "档案式", cn: "档案式版式,编号 + 标题 + 短引文条", en: "archival index layout with number, title and short epigraph" },
};

// ── 装饰风格 / 底纹强度 ──────────────────────────────────────────────────────
export const DECOR: TBLib = {
  minimal:          { label: "极简留白", cn: "极简留白,大色面无底纹", en: "minimalist negative space, solid color field no pattern" },
  pattern_dense:    { label: "密纹满铺", cn: "密纹满铺底图", en: "dense allover pattern background" },
  geometric:        { label: "几何分割", cn: "几何分割构图", en: "geometric segmented composition" },
  classical_motif:  { label: "古典纹样", cn: "古典纹样底图(回纹/云纹/水波)", en: "classical Chinese motif background (key fret, cloud, wave)" },
  digital_particle: { label: "数字粒子", cn: "数字粒子流光底图", en: "digital particle flow background" },
  ink_wash_bg:      { label: "水墨晕染", cn: "水墨晕染背景", en: "ink-wash bleeding background" },
  archival_texture: { label: "档案肌理", cn: "档案纸张肌理与印刷网纹", en: "archival paper texture with print halftone" },
  rust_texture:     { label: "锈蚀肌理", cn: "锈蚀肌理质感", en: "rust-textured patina surface" },
  gradient_color:   { label: "色块渐变", cn: "大色块渐变", en: "large color-field gradient" },
};

// ── 色彩体系（展区专属主色） ─────────────────────────────────────────────────
// 每色携带 §5.1「135° 斜向渐变」起止 HSL；indigo/forest/slate/ochre 严格对应说明书四大展区色区间。
export const COLOR_PALETTE: SwatchOption[] = [
  { id: "indigo",   cn: "深蓝→黛青", hex: "#2C4869", en: "deep blue to dark teal",      hslFrom: "210,60%,15%", hslTo: "190,50%,10%" }, // §5.1 第一展区
  { id: "forest",   cn: "青金→墨绿", hex: "#1F4A3C", en: "lapis blue to deep green",     hslFrom: "220,65%,20%", hslTo: "160,40%,12%" }, // §5.1 第二展区
  { id: "slate",    cn: "深空紫→藏青", hex: "#3A3358", en: "deep violet to navy",         hslFrom: "280,40%,15%", hslTo: "230,55%,10%" }, // §5.1 第三展区
  { id: "ochre",    cn: "暖赭石→绯红", hex: "#7A4A2E", en: "warm ochre to crimson",       hslFrom: "25,50%,25%",  hslTo: "350,45%,15%" }, // §5.1 第四展区
  { id: "cinnabar", cn: "朱砂红",   hex: "#A8392B", en: "cinnabar red",                hslFrom: "8,60%,30%",   hslTo: "350,45%,18%" },
  { id: "ink",      cn: "墨黑",     hex: "#1E1B17", en: "ink black",                  hslFrom: "40,10%,12%",  hslTo: "30,8%,6%" },
  { id: "celadon",  cn: "青瓷绿",   hex: "#5A6E5A", en: "celadon green",              hslFrom: "120,14%,32%", hslTo: "150,20%,20%" },
  { id: "gold",     cn: "金黄",     hex: "#9A7B36", en: "antique gold",               hslFrom: "42,50%,38%",  hslTo: "35,45%,26%" },
  { id: "wine",     cn: "酒红",     hex: "#6B2737", en: "wine red",                   hslFrom: "345,45%,28%", hslTo: "330,40%,16%" },
  { id: "rust",     cn: "锈红",     hex: "#8E4A2B", en: "rust red",                   hslFrom: "18,55%,32%",  hslTo: "8,45%,20%" },
  { id: "aqua",     cn: "湖青",     hex: "#3D7886", en: "lake teal",                  hslFrom: "192,45%,34%", hslTo: "205,50%,22%" },
  { id: "paper",    cn: "暖白",     hex: "#E8DFC9", en: "warm off-white",             hslFrom: "45,28%,82%",  hslTo: "40,22%,72%" }, // §3.1 暖白基底
];

// ── 底纹母题（展区专属） ─────────────────────────────────────────────────────
export const MOTIFS: MotifOption[] = [
  { id: "wave",       cn: "水波江河", en: "wave river motif" },
  { id: "mountain",   cn: "山岭峰峦", en: "mountain peak motif" },
  { id: "cloud",      cn: "云气祥云", en: "cloud auspicious motif" },
  { id: "thunder",    cn: "回纹雷纹", en: "key-fret thunder motif" },
  { id: "flower",     cn: "花卉植物", en: "floral botanical motif" },
  { id: "geometric",  cn: "抽象几何", en: "abstract geometric motif" },
  { id: "pixel",      cn: "像素网格", en: "pixel grid motif" },
  { id: "circuit",    cn: "电路科技", en: "circuit tech motif" },
  { id: "ink_splash", cn: "水墨泼洒", en: "ink-splash motif" },
  { id: "archival",   cn: "档案文献", en: "archival document motif" },
  { id: "gear",       cn: "齿轮机械", en: "gear mechanical motif" },
  { id: "star",       cn: "星空",     en: "starfield motif" },
  { id: "leaf",       cn: "树叶植物", en: "leaf botanical motif" },
  { id: "topo",       cn: "地形等高线", en: "topographic contour motif" },
];

// ── 编号风格 / 层级 / 引擎 ───────────────────────────────────────────────────
export const NUM_STYLES: { id: string; label: string }[] = [
  { id: "chinese", label: "中文数字（一/二/三）" },
  { id: "roman",   label: "罗马数字（Ⅰ/Ⅱ/Ⅲ）" },
  { id: "arabic",  label: "阿拉伯数字（1/1.1）" },
  { id: "part",    label: "PART 01 / UNIT 01" },
];

export const LEVEL_OPTIONS: { id: "1" | "2" | "3"; label: string }[] = [
  { id: "3", label: "3 级（展区 / 单元 / 子分区）" },
  { id: "2", label: "2 级（展区 / 单元）" },
  { id: "1", label: "1 级（仅展区）" },
];

export const AI_TOOLS: { id: string; label: string }[] = [
  { id: "mj",    label: "Midjourney" },
  { id: "sd",    label: "Stable Diffusion / Flux" },
  { id: "jm",    label: "即梦 / 可灵" },
  { id: "dalle", label: "DALL·E 3" },
];

// 尺寸（米 [w,h]）与立体字高度（mm）默认值，全馆统一阶梯
export const SIZE_DEFAULTS: Record<"part" | "unit" | "group", [number, number]> = {
  part:  [3.6, 2.8],
  unit:  [2.4, 2.4],
  group: [1.5, 2.0],
};
export const TITLEH_DEFAULTS: Record<"part" | "unit" | "group", number> = {
  part: 280,
  unit: 180,
  group: 120,
};

// §6 引擎基底统一后缀（说明书指定 v6.0 / style raw / stylize 250）。
export const MJ_SUFFIX = " --style raw --stylize 250 --v 6.0";

// ─── 三级分别设计 · 选项库（参考《展馆主题板AI辅助设计系统》） ───────────────────

/** 安装方式（剖面 / 结构）。 */
export const MOUNT_MODES: TBLib = {
  inset:           { label: "嵌入式 · 平墙", cn: "嵌入式安装,板面与墙面齐平", en: "flush inset mount, panel level with wall" },
  protrude:        { label: "凸出式 · 悬浮感", cn: "凸出墙面 30-80mm,具悬浮层级感", en: "protruding mount 30-80mm off wall, floating hierarchy" },
  floating:        { label: "悬浮式 · 背光", cn: "离墙 80-150mm 悬浮,背部洗光", en: "floating mount 80-150mm off wall with back wash light" },
  freestanding:    { label: "落地式独立隔墙", cn: "落地式独立隔墙,自承重双面饰面", en: "freestanding floor-to-ceiling partition wall, self-supporting double-sided finish" },
  embedded_wall:   { label: "嵌入建筑主体墙", cn: "嵌入建筑主体承重墙,凹龛一体化", en: "embedded into the primary architectural load-bearing wall, integrated recess" },
  relief_backer:   { label: "浮雕结构背板", cn: "浮雕结构背板,多层立体堆叠造型", en: "bas-relief structural backer panel, layered dimensional sculpted form" },
  semi_floating:   { label: "挂墙式半悬空背板", cn: "挂墙式半悬空背板,上挂下离墙投影阴影", en: "wall-hung semi-floating backer panel, top-fixed with cast shadow gap below" },
  cable_island:    { label: "钢丝吊挂中岛背板", cn: "钢丝吊挂中岛背板,顶部钢索悬吊于展厅中部", en: "steel-cable ceiling-suspended island backer panel, hung mid-gallery" },
  double_pillar:   { label: "立体双面立柱", cn: "立体双面立柱,四面或双面落地展示柱", en: "freestanding double-sided dimensional pillar, floor-mounted display column" },
  thin_wallmount:  { label: "贴墙式轻量化挂板", cn: "贴墙式轻量化挂板,超薄铝蜂窝贴墙", en: "wall-mounted lightweight thin panel, ultra-slim aluminum honeycomb against wall" },
  metal_bracket:   { label: "独立金属展架支托", cn: "独立金属展架支托,外露金属框架支撑", en: "freestanding metal display rack support, exposed metal frame bracket" },
};

/** 展板基材档（全馆统一档位）。完整分类材质库见 ./titleBoardMaterials，此处再导出派生查表。 */
export { MAT_TIERS } from "./titleBoardMaterials";

/** 照明方式。 */
export const LIGHTING: TBLib = {
  wallwash: { label: "顶部洗墙灯", cn: "顶部 LED 线性洗墙照明", en: "top LED linear wall-wash lighting" },
  track:    { label: "轨道射灯", cn: "LED 轨道射灯重点照明", en: "LED track spotlight accent lighting" },
  spot:     { label: "可调角度射灯", cn: "可调角度 LED 射灯", en: "adjustable-angle LED spotlight" },
  backlight:{ label: "氛围背光", cn: "悬浮背部氛围灯带", en: "floating back ambient light strip" },
};

/** 色温。§3.3 要求全馆统一 3200K±150K（暖白），列首即标准值。 */
export const COLOR_TEMPS: { id: string; label: string; en: string }[] = [
  { id: "3200K", label: "3200K 暖白 · 全馆标准", en: "3200K warm-white light" },
  { id: "3000K", label: "3000K 暖光", en: "3000K warm light" },
  { id: "3500K", label: "3500K 暖中性", en: "3500K warm-neutral light" },
  { id: "4000K", label: "4000K 中性", en: "4000K neutral light" },
];

/** 信息密度。 */
export const INFO_DENSITY: { id: string; label: string; en: string }[] = [
  { id: "low",  label: "低 · 身份确立", en: "low information density, identity-establishing" },
  { id: "mid",  label: "中 · 章节展开", en: "medium information density, chapter-unfolding" },
  { id: "high", label: "高 · 内容抵达", en: "high information density, content-rich" },
];

/** 图版图形分级重点。 */
export const GRAPHIC_FOCUS: TBLib = {
  emblem:   { label: "标识图形为主", cn: "大尺度标识/徽志图形", en: "large emblematic identity graphic" },
  map:      { label: "地图索引", cn: "展区位置地图索引", en: "location map and wayfinding index" },
  timeline: { label: "时间轴", cn: "时间轴/断代条", en: "timeline / chronological bar" },
  data:     { label: "数据图表", cn: "数据可视化图表", en: "data visualization charts" },
  image:    { label: "图片为主", cn: "组照网格图片", en: "organized photo grid" },
};

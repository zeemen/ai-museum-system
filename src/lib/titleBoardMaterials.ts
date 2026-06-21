// 标题板基础材质库（依《展馆标题板基础材质大全》分八大类整理）。
// MAT_TIERS（全馆基材档）由本库派生，保留全部历史 id 以兼容已存配置。

export type MaterialCat =
  | "metal" | "stone" | "wood" | "glass" | "acrylic" | "cement" | "textile" | "composite";

export interface BaseMaterial {
  id: string;
  cat: MaterialCat;
  label: string; // 菜单短名
  cn: string;    // 提示词中文
  en: string;    // 提示词英文
}

export const MATERIAL_CATEGORIES: { id: MaterialCat; cn: string; en: string }[] = [
  { id: "metal",     cn: "金属类", en: "metal" },
  { id: "stone",     cn: "石材类", en: "stone" },
  { id: "wood",      cn: "木材类", en: "wood" },
  { id: "glass",     cn: "玻璃类", en: "glass" },
  { id: "acrylic",   cn: "亚克力/有机", en: "acrylic / organic" },
  { id: "cement",    cn: "水泥/混凝土", en: "cement / concrete" },
  { id: "textile",   cn: "纺织/软质", en: "textile / soft" },
  { id: "composite", cn: "复合/新型", en: "composite / new-tech" },
];

// 约 60 种代表材质；id 以 *_ 唯一。历史 id（standard…art_fabric）原样保留。
export const BASE_MATERIALS: BaseMaterial[] = [
  // ── 金属类 ──
  { id: "standard",        cat: "metal", label: "标准档·铝塑板", cn: "铝塑板基材,氟碳/烤漆面,性价比", en: "aluminum composite panel, fluorocarbon coated, cost-effective" },
  { id: "advanced",        cat: "metal", label: "进阶档·阳极氧化铝", cn: "阳极氧化铝板,微孔吸音蜂窝背衬", en: "anodized aluminum panel, micro-perforated acoustic honeycomb backing" },
  { id: "premium",         cat: "metal", label: "高端档·金属面板", cn: "拉丝不锈钢/铜板,PVD 镀膜蚀刻", en: "brushed stainless/bronze panel, PVD-coated etched finish" },
  { id: "brushed_steel",   cat: "metal", label: "拉丝不锈钢", cn: "拉丝不锈钢,发丝纹,现代耐指纹易清洁", en: "hairline brushed stainless steel, modern fingerprint-resistant" },
  { id: "mirror_steel",    cat: "metal", label: "镜面不锈钢", cn: "8K 镜面不锈钢,高反射扩大空间感", en: "8K mirror-polished stainless steel, high reflectivity" },
  { id: "sandblast_steel", cat: "metal", label: "喷砂不锈钢", cn: "喷砂哑光雾面不锈钢,柔和不反光", en: "sandblasted matte misty stainless steel, soft non-glare" },
  { id: "etched_steel",    cat: "metal", label: "蚀刻不锈钢", cn: "化学蚀刻不锈钢,定制纹样深浅可控", en: "chemically etched stainless steel, custom relief pattern" },
  { id: "ripple_steel",    cat: "metal", label: "水波纹不锈钢", cn: "冲压水波纹不锈钢,动态光影艺术感", en: "stamped water-ripple stainless steel, dynamic light play" },
  { id: "perforated_metal",cat: "metal", label: "穿孔/蜂窝金属", cn: "激光穿孔/蜂窝金属板,透光透声肌理丰富", en: "laser-perforated/honeycomb metal panel, light-and-sound permeable" },
  { id: "titanium_plate",  cat: "metal", label: "钛金板(镀钛)", cn: "镀钛金属板,钛金/玫瑰金/黑钛,高光泽豪华", en: "titanium-plated panel, gold/rose-gold/black, lustrous luxury" },
  { id: "brushed_titan",   cat: "metal", label: "拉丝古铜钛金", cn: "拉丝古铜钛金面板,沉稳厚重历史庄重感", en: "brushed antique-bronze titanium panel, solemn historical gravitas" },
  { id: "brass_etched",    cat: "metal", label: "黄铜蚀刻板", cn: "黄铜蚀刻填漆,精细文字图案永久保存", en: "etched brass with inlaid paint, fine permanent lettering" },
  { id: "aged_copper",     cat: "metal", label: "做旧铜板(黄铜/青铜)", cn: "做旧铜板(黄铜/青铜),自然氧化包浆斑驳", en: "antiqued copper sheet (brass/bronze), oxidized mottled patina" },
  { id: "corten_steel",    cat: "metal", label: "耐候钢板", cn: "耐候钢板,自然锈蚀工业粗犷时间感", en: "weathering Corten steel, naturally rusted industrial raw tone" },
  { id: "matte_lacquer",   cat: "metal", label: "哑光超精细烤漆", cn: "哑光超精细烤漆饰面,无尘喷涂细腻无反光", en: "ultra-fine matte baked-lacquer finish, silky non-glare" },

  // ── 石材类 ──
  { id: "marble",          cat: "stone", label: "大理石", cn: "天然大理石,纹理自然光泽高档", en: "natural marble, organic veining, glossy upscale" },
  { id: "dark_stone",      cat: "stone", label: "深色花岗岩/大理石", cn: "深色花岗岩/大理石,天然石材厚重质感", en: "dark granite/marble slab, heavy natural stone texture" },
  { id: "ink_marble",      cat: "stone", label: "水墨纹理大理石/岩板", cn: "水墨纹理大理石/岩板,黑白流云肌理东方写意", en: "ink-wash veined marble/sintered slab, oriental flowing grain" },
  { id: "sandstone",       cat: "stone", label: "砂岩", cn: "砂岩,颗粒感温暖自然", en: "sandstone, grainy warm natural texture" },
  { id: "travertine",      cat: "stone", label: "洞石", cn: "洞石,孔洞肌理古罗马质感", en: "travertine, porous Roman-classical texture" },
  { id: "slate_stone",     cat: "stone", label: "板岩", cn: "板岩,层理清晰劈裂面质感", en: "slate, cleaved layered stone face" },
  { id: "bluestone",       cat: "stone", label: "青石/麻石", cn: "青石/麻石,古朴沉稳中式", en: "blue/grey granite stone, austere Chinese tone" },
  { id: "sinter_slab",     cat: "stone", label: "岩板", cn: "大规格岩板,耐高温零渗透现代高端", en: "large-format sintered stone, heat-proof zero-porosity modern" },
  { id: "translucent_stone",cat:"stone", label: "透光石/云石", cn: "透光石/云石,背光梦幻科技感", en: "translucent onyx stone, backlit dreamy glow" },
  { id: "quartz_stone",    cat: "stone", label: "石英石", cn: "石英石,硬度高耐磨花色多", en: "engineered quartz stone, hard durable varied pattern" },
  { id: "terrazzo",        cat: "stone", label: "水磨石(无机/环氧)", cn: "水磨石(无机/环氧),骨料点缀磨光平整", en: "terrazzo (inorganic/epoxy), aggregate fleck polished" },
  { id: "solid_surface",   cat: "stone", label: "人造石", cn: "人造石(亚克力/石英),无缝热弯温润细腻", en: "artificial solid-surface (acrylic/quartz), seamless thermoformed" },

  // ── 木材类 ──
  { id: "oak",             cat: "wood", label: "橡木", cn: "橡木,纹理粗犷硬度高耐久", en: "oak, bold grain, hard and durable" },
  { id: "walnut",          cat: "wood", label: "胡桃木", cn: "胡桃木,深色高贵纹理优美", en: "walnut, dark noble elegant grain" },
  { id: "bamboo_wood",     cat: "wood", label: "竹木", cn: "竹木,环保纹理独特中式生态", en: "bamboo timber, eco unique-grain natural" },
  { id: "charred_wood",    cat: "wood", label: "碳化木", cn: "碳化木,防腐防虫深色稳定日式", en: "charred shou-sugi-ban wood, dark stable Japanese tone" },
  { id: "wood_grille",     cat: "wood", label: "木格栅", cn: "实木格栅,通透光影层次中式日式", en: "solid-wood slatted grille, permeable layered light" },
  { id: "old_ship_wood",   cat: "wood", label: "老船木/旧木", cn: "老船木/旧木,沧桑历史感唯一性", en: "reclaimed old-ship timber, weathered historical character" },
  { id: "carved_wood",     cat: "wood", label: "实木雕刻添色", cn: "实木雕刻填色,木纹温润自然人文", en: "solid-wood carved and color-inlaid, humanistic warmth" },
  { id: "tech_veneer",     cat: "wood", label: "科技木皮", cn: "科技木皮,纹理均匀环保仿真木纹", en: "engineered recon wood veneer, uniform eco woodgrain" },

  // ── 玻璃类 ──
  { id: "tempered_glass",  cat: "glass", label: "钢化玻璃", cn: "钢化玻璃,安全高强度可大面积", en: "tempered glass, safe high-strength large-format" },
  { id: "laminated_glass", cat: "glass", label: "夹胶玻璃", cn: "夹胶玻璃,安全碎后不脱落可夹丝夹画", en: "laminated glass, safe shatter-retentive interlayer" },
  { id: "wired_glass",     cat: "glass", label: "夹丝玻璃", cn: "夹丝玻璃,金属丝夹心防爆艺术", en: "wire-mesh laminated glass, artistic shatterproof" },
  { id: "lacquer_glass",   cat: "glass", label: "烤漆玻璃", cn: "背烤漆玻璃,颜色均匀光洁可书写", en: "back-painted lacquer glass, even glossy color" },
  { id: "frosted_glass",   cat: "glass", label: "磨砂玻璃", cn: "磨砂玻璃,半通透柔和隐私", en: "frosted glass, semi-translucent soft privacy" },
  { id: "changhong_glass", cat: "glass", label: "长虹玻璃", cn: "长虹玻璃,竖条纹朦胧复古现代", en: "fluted reeded glass, vertical-ribbed retro-modern" },
  { id: "ultra_white_glass",cat:"glass", label: "超白玻璃", cn: "超白低铁玻璃,高透无绿边精品展示", en: "ultra-clear low-iron glass, high-clarity no green tint" },
  { id: "led_glass",       cat: "glass", label: "发光玻璃/LED玻璃", cn: "内置灯珠发光玻璃,科技感夜间效果", en: "embedded-LED light glass, high-tech glowing effect" },
  { id: "ar_glass",        cat: "glass", label: "亚光防反射夹胶玻璃", cn: "亚光防反射夹胶玻璃,AR 镀膜消眩光", en: "matte anti-reflective laminated AR glass, glare-free" },

  // ── 亚克力/有机 ──
  { id: "clear_acrylic",   cat: "acrylic", label: "透明亚克力", cn: "透明亚克力,高透轻量易加工", en: "clear acrylic, high-transparency lightweight" },
  { id: "color_acrylic",   cat: "acrylic", label: "彩色亚克力", cn: "彩色半透明亚克力,色彩丰富", en: "colored translucent acrylic, vivid palette" },
  { id: "frosted_acrylic", cat: "acrylic", label: "磨砂亚克力", cn: "磨砂亚克力,柔和扩散光不刺眼", en: "frosted acrylic, soft diffused light" },
  { id: "thick_acrylic",   cat: "acrylic", label: "厚板亚克力(可雕刻)", cn: "20-100mm 厚板亚克力,立体雕刻雕塑感", en: "20-100mm thick acrylic, carvable sculptural" },
  { id: "lightguide_acrylic",cat:"acrylic",label: "导光亚克力", cn: "侧边进光导光亚克力,整面均匀发光超薄", en: "edge-lit light-guide acrylic, even ultra-slim glow" },
  { id: "backlit_acrylic", cat: "acrylic", label: "背发光亚克力", cn: "背发光乳白亚克力,均匀透光数字科技感", en: "edge-lit backlit milky acrylic, high-tech even glow" },
  { id: "pvc_foam",        cat: "acrylic", label: "雪弗板", cn: "雪弗板(PVC 发泡板),轻质易雕刻哑光成型", en: "PVC foam board (Sintra), lightweight carvable matte" },

  // ── 水泥/混凝土 ──
  { id: "raw_concrete",    cat: "cement", label: "清水混凝土", cn: "清水混凝土,素朴冷峻模板孔洞纹理安藤风", en: "fair-faced board-formed concrete, austere raw tie-hole texture" },
  { id: "micro_cement",    cat: "cement", label: "微水泥/艺术砂岩", cn: "微水泥/艺术砂岩,无缝哑光手作肌理侘寂", en: "micro-cement/art sandstone, seamless matte wabi-sabi" },
  { id: "art_coating",     cat: "cement", label: "艺术涂料/肌理漆", cn: "艺术涂料/肌理漆,手工批刮立体肌理", en: "artisan textured paint, hand-troweled dimensional texture" },
  { id: "wood_wool_cement",cat: "cement", label: "木丝水泥板", cn: "木丝水泥板,木纹+水泥自然粗犷工业风", en: "wood-wool cement board, woodgrain-cement rustic industrial" },
  { id: "rammed_earth",    cat: "cement", label: "夯土板", cn: "仿夯土板,环保温暖层叠土色民俗遗址", en: "rammed-earth panel, eco warm layered earthen tone" },
  { id: "translucent_concrete",cat:"cement",label:"透光混凝土", cn: "透光混凝土,光纤透光科技独特", en: "light-transmitting concrete, fiber-optic glow" },
  { id: "grc",             cat: "cement", label: "GRC玻璃纤维水泥", cn: "GRC 玻璃纤维水泥,可塑性强轻量大造型浮雕", en: "GRC glassfibre-reinforced concrete, moldable lightweight relief" },
  { id: "uhpc",            cat: "cement", label: "UHPC超高性能混凝土", cn: "UHPC,超强度薄壁可透光高端建筑", en: "UHPC ultra-high-performance concrete, thin-wall high-strength" },

  // ── 纺织/软质 ──
  { id: "wallpaper",       cat: "textile", label: "壁布/墙纸", cn: "壁布/墙纸,花色丰富施工快经济", en: "wall fabric/wallpaper, varied pattern quick economical" },
  { id: "leather_soft",    cat: "textile", label: "软包(皮革)", cn: "皮革软包,高端触感好吸音", en: "leather upholstered soft-pack, premium tactile acoustic" },
  { id: "fabric_soft",     cat: "textile", label: "软包(布艺)", cn: "布艺软包,温暖吸音花色多", en: "fabric upholstered soft-pack, warm acoustic varied" },
  { id: "art_fabric",      cat: "textile", label: "艺术布(墙纸)", cn: "艺术布/墙纸,纤维织物肌理柔和包覆", en: "art fabric/wallcovering, woven textile soft surface" },
  { id: "linen_cloth",     cat: "textile", label: "麻布/粗布", cn: "麻布/粗布,自然质朴手工感", en: "linen/coarse cloth, natural rustic handcrafted" },
  { id: "felt_board",      cat: "textile", label: "毛毡板", cn: "毛毡板,吸音可插钉色彩丰富互动", en: "felt board, acoustic pin-able colorful interactive" },
  { id: "velvet",          cat: "textile", label: "丝绒/天鹅绒", cn: "丝绒/天鹅绒,奢华光泽吸音", en: "velvet, luxurious sheen sound-absorbing" },

  // ── 复合/新型 ──
  { id: "terracotta_panel",cat: "composite", label: "陶土板", cn: "陶土板,陶土质感透气耐候文化建筑", en: "terracotta panel, earthen breathable weatherproof" },
  { id: "clay_tile",       cat: "composite", label: "青瓦/陶瓦", cn: "青瓦/陶瓦,中式传统肌理院落", en: "grey clay roof tile, traditional Chinese texture" },
  { id: "grg",             cat: "composite", label: "GRG玻璃纤维石膏", cn: "GRG 玻璃纤维石膏,可任意造型无缝轻量穹顶", en: "GRG glassfibre gypsum, freeform seamless lightweight" },
  { id: "light_panel",     cat: "composite", label: "发光板/导光板", cn: "发光板/导光板,整面均匀发光超薄科技", en: "light/light-guide panel, even ultra-thin glow" },
  { id: "enamel_board",    cat: "composite", label: "珐琅板(可书写磁吸)", cn: "珐琅板,可书写磁吸耐用教育互动", en: "enamel board, writable magnetic durable interactive" },
  { id: "print_film",      cat: "composite", label: "投影漆/投影膜", cn: "投影漆/投影膜,可投影互动动态数字标题", en: "projection paint/film, interactive dynamic digital title" },
  { id: "liquid_metal",    cat: "composite", label: "液态金属板", cn: "液态金属漆,可刷涂无缝异形金属效果", en: "liquid-metal coating, seamless freeform metallic effect" },
];

// 派生 MAT_TIERS 查表（保持 prompt/检查处 `MAT_TIERS[id]?.label/.cn/.en` 不变）。
export const MAT_TIERS: Record<string, { label: string; cn: string; en: string }> =
  Object.fromEntries(BASE_MATERIALS.map(m => [m.id, { label: m.label, cn: m.cn, en: m.en }]));

export const MATERIALS_BY_CAT: Record<MaterialCat, BaseMaterial[]> =
  MATERIAL_CATEGORIES.reduce((acc, c) => {
    acc[c.id] = BASE_MATERIALS.filter(m => m.cat === c.id);
    return acc;
  }, {} as Record<MaterialCat, BaseMaterial[]>);

// §10 按展馆类型选材推荐（首选 / 慎用）。
export interface MaterialReco { cn: string; first: string[]; avoid: string[] }
export const MUSEUM_MATERIAL_RECO: MaterialReco[] = [
  { cn: "历史/博物馆", first: ["石材", "实木", "铜板", "清水混凝土"], avoid: ["亚克力", "PVC/雪弗板"] },
  { cn: "科技馆",     first: ["不锈钢", "铝板", "玻璃", "透光材料"], avoid: ["木材(怕潮)", "软包"] },
  { cn: "纪念馆",     first: ["石材", "铜板", "实木", "清水混凝土"], avoid: ["花哨彩色", "廉价感材质"] },
  { cn: "企业展厅",   first: ["不锈钢", "铝板", "烤漆玻璃", "岩板"], avoid: ["KT板", "雪弗板(主材)"] },
  { cn: "规划馆",     first: ["石材", "铝板", "玻璃", "金属网"], avoid: ["廉价板材"] },
  { cn: "儿童馆",     first: ["软包", "防火板", "彩色亚克力", "毛毡"], avoid: ["石材(安全)", "玻璃(安全)"] },
  { cn: "临展/短期",  first: ["铝塑板", "雪弗板", "壁布"], avoid: ["石材", "实木(浪费)"] },
  { cn: "非遗/民俗",  first: ["实木", "青瓦", "竹编", "夯土"], avoid: ["不锈钢", "玻璃(违和)"] },
  { cn: "艺术馆",     first: ["清水混凝土", "实木", "铜板", "艺术玻璃"], avoid: ["铝塑板", "生态板"] },
  { cn: "工业馆",     first: ["耐候钢", "铁板", "水泥板", "穿孔金属"], avoid: ["软包", "壁布(违和)"] },
  { cn: "生态/自然",  first: ["实木", "竹木", "夯土", "麻布"], avoid: ["金属", "玻璃(冷感)"] },
  { cn: "党建/红色",  first: ["石材", "铜板", "实木", "红色烤漆"], avoid: ["冷色金属", "透明材料"] },
];

// §11.1 经典材质组合（点击以主材落档）。
export interface ClassicCombo { cn: string; primary: string; pair: string; effect: string }
export const CLASSIC_COMBOS: ClassicCombo[] = [
  { cn: "石木结合", primary: "marble",        pair: "大理石/岩板 + 实木格栅", effect: "自然温暖+高端稳重" },
  { cn: "金属+木",  primary: "brushed_steel", pair: "拉丝不锈钢 + 木饰面",     effect: "现代+温暖" },
  { cn: "金属+石",  primary: "dark_stone",    pair: "不锈钢/铝板 + 大理石",    effect: "冷峻+厚重" },
  { cn: "玻璃+金属", primary: "wired_glass",   pair: "夹丝玻璃 + 不锈钢边框",   effect: "通透+精致" },
  { cn: "水泥+木",  primary: "raw_concrete",  pair: "清水混凝土 + 实木",       effect: "极简+自然" },
  { cn: "铜+石",    primary: "aged_copper",   pair: "铜板 + 大理石",           effect: "历史+永恒" },
  { cn: "透光组合", primary: "translucent_stone", pair: "透光石/导光板 + 金属边框", effect: "科技感+发光" },
  { cn: "编织+金属", primary: "wood_grille",   pair: "竹编/藤编 + 金属框架",     effect: "传统+现代" },
  { cn: "瓦+木",    primary: "clay_tile",     pair: "青瓦 + 实木格栅",         effect: "中式+院落" },
  { cn: "锈板+玻璃", primary: "corten_steel",  pair: "耐候钢 + 钢化玻璃",       effect: "工业+现代" },
];

import { PLATFORM_OPTIONS } from "./renderPlatforms";
// Client-safe — no server imports
//
// 部分智能风格匹配 · 数据层
// 蓝本：01-展馆策划/aigc_zone_smart_style_matcher.html
// 两级分类：① 部分类型（11 大类）→ ② 主题分类（100+ 子类型），每个子类型自带
// 8 维风格预设（艺术风格 / 文化 / 情绪 / 时代 / 材质 / 色彩 / 叙事 / 场景）与内容关键词；
// 配合内容感知增强库，可生成「通用风格 + 内容专属」两段式中英双语 AIGC 提示词。

export interface StyleOption {
  id: string;
  cn: string;
  en: string;
}

export type StyleAttrKey =
  | "art"
  | "culture"
  | "emotion"
  | "era"
  | "material"
  | "color"
  | "narrative"
  | "scene";

export const ATTR_KEYS: StyleAttrKey[] = [
  "art", "culture", "emotion", "era", "material", "color", "narrative", "scene",
];

export const ATTR_META: Record<StyleAttrKey, { cn: string }> = {
  art: { cn: "艺术风格" },
  culture: { cn: "文化" },
  emotion: { cn: "情绪" },
  era: { cn: "时代" },
  material: { cn: "材质" },
  color: { cn: "色彩" },
  narrative: { cn: "叙事" },
  scene: { cn: "场景" },
};

// ─── 8 维属性库 ─────────────────────────────────────────────────────────────────
export const STYLE_ATTR_LIB: Record<StyleAttrKey, StyleOption[]> = {
  art: [
    { id: "monu", cn: "庄重叙事派，纪念性仪式感，中轴对称大尺度", en: "monumental narrative style, ceremonial axial symmetry, grand scale" },
    { id: "classic", cn: "历史厚重古典派，沉静包浆感，文物为主角", en: "historical classical heaviness, patina-like quietude, artifact-centric" },
    { id: "mini", cn: "现代极简白盒子，纯净中性", en: "modern minimalist white cube, pure neutral" },
    { id: "tech", cn: "科技未来数字派，流线参数化，屏体发光主导", en: "futuristic digital style, streamlined parametric, glowing screen-dominant" },
    { id: "eco", cn: "自然有机生态派，曲面包裹治愈", en: "natural organic biophilic, curving enveloping healing" },
    { id: "imm", cn: "沉浸戏剧场景派，电影化代入", en: "immersive cinematic scene, theatrical envelopment" },
    { id: "ind", cn: "工业粗野派，裸露结构原始", en: "industrial brutalist raw, exposed structure" },
    { id: "oriental", cn: "东方雅致新中式，留白含蓄", en: "oriental refined neo-Chinese, restrained whitespace" },
    { id: "region", cn: "地域民族风情派，在地手工艺", en: "regional ethnic vernacular, local craft" },
    { id: "lux", cn: "商业精品秀场派，精致材质工艺", en: "luxury brand showroom, refined craft" },
    { id: "digit", cn: "数字媒介艺术派，可变界面算法生成", en: "digital media art, mutable interface" },
  ],
  culture: [
    { id: "cn_trad", cn: "中国传统汉文化", en: "traditional Han Chinese culture" },
    { id: "cn_red", cn: "中国近现代红色文化", en: "modern Chinese revolutionary culture" },
    { id: "cn_eth", cn: "中国民族 / 地域文化", en: "Chinese ethnic regional culture" },
    { id: "cn_industrial", cn: "中国近现代工业文化", en: "modern Chinese industrial culture" },
    { id: "west_class", cn: "西方古典文明", en: "Western classical civilization" },
    { id: "west_mod", cn: "西方现当代文化", en: "Western contemporary culture" },
    { id: "asia", cn: "东亚雅文化", en: "East Asian refined culture" },
    { id: "global", cn: "全球化国际风", en: "globalized international style" },
    { id: "futur", cn: "未来虚构 / 赛博", en: "futuristic cyber culture" },
    { id: "folk", cn: "民间生活文化", en: "folk daily life culture" },
  ],
  emotion: [
    { id: "solemn", cn: "庄严肃穆", en: "solemn reverent" },
    { id: "heavy", cn: "厚重深邃", en: "heavy profound" },
    { id: "refined", cn: "清新雅致", en: "fresh elegant refined" },
    { id: "dramatic", cn: "沉浸戏剧", en: "immersive theatrical" },
    { id: "mystic", cn: "神秘奇幻", en: "mysterious fantastical" },
    { id: "warm", cn: "温暖治愈", en: "warm healing intimate" },
    { id: "playful", cn: "活泼欢快", en: "playful cheerful" },
    { id: "cool", cn: "冷峻未来", en: "cool futuristic" },
    { id: "powerful", cn: "力量硬朗", en: "powerful robust" },
    { id: "zen", cn: "静谧禅意", en: "tranquil zen-like" },
    { id: "grateful", cn: "敬仰肃然", en: "reverent grateful" },
  ],
  era: [
    { id: "preh", cn: "史前 / 远古", en: "prehistoric ancient" },
    { id: "ancient", cn: "古代 / 古典", en: "ancient classical period" },
    { id: "modern_early", cn: "近代 / 民国", en: "early modern republican era" },
    { id: "contemp", cn: "当代 / 现代", en: "contemporary present-day" },
    { id: "future", cn: "未来 / 科幻", en: "futuristic sci-fi" },
    { id: "cross", cn: "跨时代综合", en: "cross-temporal synthesis" },
    { id: "eternal", cn: "永恒 / 超时代", en: "timeless transcendent" },
    { id: "virtual", cn: "数字 / 虚拟时代", en: "digital virtual era" },
  ],
  material: [
    { id: "stone", cn: "石材 + 青铜 + 清水混凝土", en: "stone bronze and exposed concrete" },
    { id: "wood_earth", cn: "实木 + 夯土 + 棉麻", en: "solid wood rammed earth linen" },
    { id: "whitebox", cn: "白漆 + 玻璃 + 不锈钢", en: "white paint glass stainless steel" },
    { id: "techmat", cn: "金属 + 发光面 + 亚克力", en: "metal panels luminous surfaces acrylic" },
    { id: "industr", cn: "锈钢 + 清水砼 + 裸露管线", en: "weathering steel exposed concrete raw pipes" },
    { id: "orient", cn: "木格栅 + 宣纸 + 黛瓦", en: "wood lattice rice paper gray tile" },
    { id: "eth", cn: "竹 + 藤 + 扎染 + 夯土", en: "bamboo rattan tie-dye rammed earth" },
    { id: "lux", cn: "抛光金属 + 真皮 + 大理石", en: "polished metal leather marble" },
    { id: "soft", cn: "织物 + 毛毡 + 软包", en: "fabric felt upholstered surfaces" },
    { id: "raw", cn: "火山岩 + 陶 + 原矿石", en: "volcanic rock clay raw minerals" },
    { id: "param", cn: "GRG + 软膜 + 透光板", en: "GRG stretched membrane translucent panels" },
    { id: "media", cn: "屏体 + 哑光黑面", en: "multimedia screens matte black surfaces" },
    { id: "water", cn: "水景 + 镜面玻璃 + 石材", en: "water features mirror glass stone" },
    { id: "metal", cn: "钢板 + 铆钉 + 沥青地坪", en: "steel plates rivets asphalt floor" },
  ],
  color: [
    { id: "cinnabar", cn: "朱砂红 + 墨黑 + 金", en: "cinnabar red ink black gold accents" },
    { id: "earth", cn: "土黄 + 赭石 + 墨色", en: "ochre sienna ink earth tones" },
    { id: "white", cn: "纯白 + 中性灰", en: "pure white neutral gray" },
    { id: "techblue", cn: "深蓝 + 银 + 黑", en: "deep blue silver black cool tech" },
    { id: "forest", cn: "森林绿 + 土褐 + 水蓝", en: "forest green earth brown water blue" },
    { id: "wine", cn: "暗酒红 + 深咖 + 金黄", en: "dark wine red deep coffee golden" },
    { id: "indrust", cn: "工业灰 + 锈红 + 黑", en: "industrial gray rust red black" },
    { id: "inkwash", cn: "黛青 + 宣白 + 墨黑", en: "dark cyan paper white ink black" },
    { id: "candy", cn: "高饱和糖果色", en: "high-saturation candy palette" },
    { id: "brand", cn: "品牌色 + 黑白灰", en: "brand-color led with neutral foundation" },
    { id: "ocean", cn: "海蓝 + 砂金 + 珊瑚白", en: "ocean blue sand gold coral white" },
    { id: "autumn", cn: "秋色金黄 + 暗棕 + 砖红", en: "autumn gold dark brown brick red" },
  ],
  narrative: [
    { id: "linear", cn: "线性时间轴叙事", en: "linear chronological timeline narrative" },
    { id: "thematic", cn: "主题分单元并列", en: "thematic units in parallel" },
    { id: "free", cn: "自由漫游探索", en: "free-roam exploration" },
    { id: "immersive", cn: "沉浸剧场化", en: "immersive theatrical scenes" },
    { id: "contrast", cn: "反差对比叙事", en: "contrast-driven narrative" },
    { id: "ritual", cn: "仪式递进起承转合", en: "ritual progressive four-phase sequence" },
    { id: "multi", cn: "多视角解读", en: "multi-perspective interpretation" },
    { id: "inter", cn: "互动共创参与", en: "interactive co-creative participation" },
    { id: "process", cn: "工艺流程演示", en: "process demonstration narrative" },
    { id: "spatial", cn: "空间还原叙事", en: "spatial recreation narrative" },
  ],
  scene: [
    { id: "prelude", cn: "序厅起势，主题定调", en: "prelude hero hall" },
    { id: "mainflow", cn: "主线高密度展陈", en: "main flow high-density display" },
    { id: "climax", cn: "高潮记忆点，核心装置", en: "climactic memory peak" },
    { id: "breath", cn: "过渡呼吸段，留白节奏", en: "transitional breathing whitespace" },
    { id: "dark", cn: "沉浸暗场，戏剧化包裹", en: "immersive dark room theatrical" },
    { id: "restore", cn: "自然场景复原", en: "natural habitat restoration" },
    { id: "industrial", cn: "工业场景，车间感", en: "industrial workshop scene" },
    { id: "ancient", cn: "古代场景复原", en: "ancient historical recreation" },
    { id: "interactive", cn: "互动体验区", en: "interactive participation zone" },
    { id: "epilogue", cn: "尾厅收束，情感升华", en: "epilogue closing emotional ascension" },
    { id: "sandbox", cn: "大型沙盘 / 模型主导", en: "large sandbox model centerpiece" },
    { id: "artifact", cn: "文物展柜陈列", en: "artifact showcase display" },
    { id: "panorama", cn: "全景影院 / 沉浸天幕", en: "panoramic theater immersive dome" },
  ],
};

// ─── 两级分类库（部分类型 → 主题分类）──────────────────────────────────────────
// subtype.attrs 顺序固定为 [art,culture,emotion,era,material,color,narrative,scene]
// subtype.kw 为「中文关键词|english keywords」，用于内容专属增强
export interface StyleSubtype {
  cn: string;
  en: string;
  attrs: readonly string[];
  kw: string;
}

export interface StyleCategory {
  id: string;
  cn: string;
  en: string;
  subtypes: StyleSubtype[];
}

export const STYLE_CATEGORIES: StyleCategory[] = [
  {
    id: "museum", cn: "博物馆", en: "museum", subtypes: [
      { cn: "城市历史博物馆", en: "city history museum", attrs: ["classic", "cn_trad", "heavy", "cross", "stone", "earth", "linear", "mainflow"], kw: "城市变迁,老照片,城市地图,市井生活|urban transformation, archival photos, city maps, daily life" },
      { cn: "自然博物馆", en: "natural history museum", attrs: ["eco", "global", "warm", "eternal", "wood_earth", "forest", "free", "restore"], kw: "动植物标本,生态系统,生物多样性,化石|natural specimens, ecosystem diorama, biodiversity, fossils" },
      { cn: "地质博物馆", en: "geological museum", attrs: ["classic", "global", "heavy", "preh", "raw", "earth", "thematic", "artifact"], kw: "矿物标本,岩层剖面,地球演化,地质构造|mineral specimens, rock strata cross-section, earth evolution, tectonics" },
      { cn: "遗址博物馆", en: "archaeological site museum", attrs: ["classic", "cn_trad", "heavy", "ancient", "raw", "earth", "spatial", "ancient"], kw: "考古发掘现场,文物原址,出土文物,层位关系|archaeological excavation, in-situ artifacts, stratigraphy" },
      { cn: "考古博物馆", en: "archaeology museum", attrs: ["classic", "cn_trad", "zen", "ancient", "stone", "earth", "thematic", "artifact"], kw: "器物标型,断代序列,陶瓷玉石,墓葬复原|typology, chronological sequence, ceramic and jade, tomb reconstruction" },
      { cn: "长城博物馆", en: "Great Wall museum", attrs: ["monu", "cn_trad", "powerful", "ancient", "stone", "earth", "linear", "ancient"], kw: "长城建筑结构,烽火台,长城沿线生活,边塞军事|Great Wall architecture, beacon towers, frontier military life" },
      { cn: "黄河博物馆", en: "Yellow River museum", attrs: ["classic", "cn_trad", "heavy", "cross", "wood_earth", "earth", "linear", "sandbox"], kw: "黄河流域文明,治水历史,黄河沙盘,中华文明发源|Yellow River civilization, flood control history, river basin sandbox" },
      { cn: "长江博物馆", en: "Yangtze River museum", attrs: ["classic", "cn_trad", "heavy", "cross", "wood_earth", "forest", "linear", "sandbox"], kw: "长江流域生态,长江文化,航运历史,三峡水利|Yangtze ecology, river culture, navigation history, Three Gorges" },
      { cn: "海洋博物馆", en: "ocean museum", attrs: ["eco", "global", "mystic", "eternal", "water", "ocean", "immersive", "restore"], kw: "海洋生物,深海探索,海底地貌,海洋生态|marine life, deep sea exploration, seabed terrain, ocean ecology" },
      { cn: "运河博物馆", en: "canal museum", attrs: ["classic", "cn_trad", "refined", "cross", "wood_earth", "earth", "linear", "spatial"], kw: "运河沿岸文化,漕运历史,船运,运河风物|canal culture, grain transport history, boats, canal townscape" },
      { cn: "古生物博物馆", en: "paleontology museum", attrs: ["classic", "global", "mystic", "preh", "raw", "earth", "thematic", "artifact"], kw: "恐龙骨架,化石标本,远古生物,演化树|dinosaur skeletons, fossils, ancient life, evolution tree" },
      { cn: "民族博物馆", en: "ethnographic museum", attrs: ["region", "cn_eth", "warm", "cross", "eth", "earth", "thematic", "restore"], kw: "民族服饰,民俗生活,民族建筑,手工艺|ethnic costumes, folk life, ethnic architecture, handicrafts" },
      { cn: "综合性博物馆", en: "comprehensive museum", attrs: ["classic", "cn_trad", "heavy", "cross", "stone", "earth", "thematic", "mainflow"], kw: "多门类藏品,文化通史,综合陈列|multi-disciplinary collection, comprehensive cultural history" },
      { cn: "邮政博物馆", en: "postal museum", attrs: ["classic", "cn_industrial", "warm", "modern_early", "wood_earth", "earth", "linear", "artifact"], kw: "邮票,邮筒,信件,邮政车辆,邮路|stamps, mailboxes, letters, postal vehicles, mail routes" },
      { cn: "钱币博物馆", en: "numismatic museum", attrs: ["classic", "global", "zen", "cross", "lux", "wine", "thematic", "artifact"], kw: "古钱币,纸币,铸币工艺,货币演变|ancient coins, banknotes, minting craft, monetary evolution" },
      { cn: "丝绸博物馆", en: "silk museum", attrs: ["oriental", "cn_trad", "refined", "cross", "orient", "wine", "process", "artifact"], kw: "蚕桑文化,丝绸工艺,织造机,丝绸之路|silkworm culture, silk craft, weaving looms, Silk Road" },
      { cn: "陶瓷博物馆", en: "ceramics museum", attrs: ["classic", "cn_trad", "zen", "cross", "wood_earth", "earth", "process", "artifact"], kw: "制瓷工艺,窑炉,釉色演变,名窑名器|ceramic craft, kilns, glaze evolution, famous wares" },
    ],
  },
  {
    id: "science", cn: "科技馆", en: "science museum", subtypes: [
      { cn: "城市科技馆", en: "urban science museum", attrs: ["tech", "global", "playful", "contemp", "techmat", "techblue", "inter", "interactive"], kw: "交互装置,科学原理,体验展项,实验互动|interactive installations, science principles, hands-on exhibits" },
      { cn: "海洋科技馆", en: "marine science museum", attrs: ["tech", "global", "mystic", "contemp", "water", "ocean", "immersive", "restore"], kw: "深海探测,海洋装备,海洋资源开发|deep sea probing, marine equipment, ocean resources" },
      { cn: "天文馆", en: "planetarium", attrs: ["tech", "global", "mystic", "future", "techmat", "techblue", "immersive", "panorama"], kw: "宇宙演化,星空,行星,望远镜,黑洞|cosmic evolution, starry sky, planets, telescopes, black holes" },
      { cn: "地震馆", en: "earthquake museum", attrs: ["tech", "global", "dramatic", "contemp", "techmat", "indrust", "immersive", "dark"], kw: "地震模拟,板块构造,地震波,防震减灾|earthquake simulation, tectonic plates, seismic waves, disaster prevention" },
      { cn: "数字科技馆", en: "digital science museum", attrs: ["digit", "futur", "cool", "virtual", "media", "techblue", "immersive", "dark"], kw: "数字孪生,AI 交互,数据可视化,虚拟世界|digital twin, AI interaction, data visualization, virtual worlds" },
      { cn: "生命科学馆", en: "life science museum", attrs: ["tech", "global", "warm", "contemp", "techmat", "forest", "inter", "interactive"], kw: "细胞结构,DNA,人体解剖,基因工程|cell structure, DNA, anatomy, gene engineering" },
      { cn: "智慧城市馆", en: "smart city museum", attrs: ["tech", "global", "cool", "future", "techmat", "techblue", "multi", "sandbox"], kw: "城市大脑,智慧交通,5G 应用,城市运行数据|city brain, smart transit, 5G applications, urban operation data" },
      { cn: "气象科技馆", en: "meteorology museum", attrs: ["tech", "global", "playful", "contemp", "techmat", "techblue", "inter", "interactive"], kw: "气象观测,云雨形成,极端天气,气候变化|meteorology, cloud formation, extreme weather, climate change" },
      { cn: "数学博物馆", en: "mathematics museum", attrs: ["mini", "global", "refined", "eternal", "whitebox", "white", "thematic", "interactive"], kw: "数学原理,几何,概率,几何装置,数学之美|math principles, geometry, probability, geometric installations" },
    ],
  },
  {
    id: "planning", cn: "规划馆", en: "planning hall", subtypes: [
      { cn: "城市规划馆", en: "urban planning exhibition hall", attrs: ["tech", "cn_trad", "powerful", "contemp", "techmat", "techblue", "multi", "sandbox"], kw: "城市总体规划,功能分区,大型沙盘,未来愿景|urban master plan, functional zoning, large sandbox, future vision" },
      { cn: "城市客厅", en: "city living room", attrs: ["tech", "cn_trad", "warm", "contemp", "techmat", "brand", "multi", "climax"], kw: "城市形象,文化窗口,VIP 接待,城市名片|city image, cultural showcase, VIP reception" },
      { cn: "城市发展馆", en: "city development museum", attrs: ["tech", "cn_trad", "powerful", "cross", "techmat", "techblue", "linear", "sandbox"], kw: "城市发展历程,重大事件,未来规划|city development history, major events, future planning" },
      { cn: "高新区展示中心", en: "high-tech zone showcase", attrs: ["tech", "futur", "cool", "contemp", "techmat", "techblue", "thematic", "climax"], kw: "高新产业,创新成果,招商展示|high-tech industry, innovation outcomes, investment promotion" },
      { cn: "国土规划馆", en: "land use planning hall", attrs: ["tech", "cn_trad", "powerful", "contemp", "techmat", "forest", "multi", "sandbox"], kw: "国土空间,生态保护红线,资源调配|land space, ecological protection lines, resource allocation" },
      { cn: "园区展示馆", en: "industrial park showcase", attrs: ["tech", "futur", "cool", "contemp", "techmat", "techblue", "thematic", "climax"], kw: "园区产业,入驻企业,园区规划|industrial park, resident companies, park planning" },
      { cn: "自贸区展示馆", en: "free trade zone showcase", attrs: ["lux", "global", "powerful", "contemp", "techmat", "brand", "thematic", "climax"], kw: "自贸政策,国际贸易,跨境合作|free trade policies, international trade, cross-border cooperation" },
      { cn: "交通规划馆", en: "transportation planning hall", attrs: ["tech", "cn_industrial", "powerful", "contemp", "techmat", "techblue", "multi", "sandbox"], kw: "综合交通枢纽,轨道线网,航空港口|integrated transit hub, rail network, airports and ports" },
      { cn: "乡村振兴馆", en: "rural revitalization hall", attrs: ["region", "cn_eth", "warm", "contemp", "wood_earth", "autumn", "thematic", "restore"], kw: "美丽乡村,特色农业,乡村文化,村史|beautiful countryside, distinctive agriculture, village culture" },
    ],
  },
  {
    id: "history", cn: "发展历史馆", en: "history hall", subtypes: [
      { cn: "校史馆 (高校)", en: "university history hall", attrs: ["classic", "cn_industrial", "warm", "modern_early", "wood_earth", "autumn", "linear", "mainflow"], kw: "建校史,知名校友,学术成果,校园记忆|founding history, notable alumni, academic achievements, campus memories" },
      { cn: "校史馆 (中小学)", en: "school history hall", attrs: ["classic", "cn_industrial", "playful", "modern_early", "wood_earth", "autumn", "linear", "interactive"], kw: "校园生活,优秀学子,办学特色|school life, outstanding students, distinctive education" },
      { cn: "院史馆 (医院)", en: "hospital history hall", attrs: ["mini", "cn_industrial", "warm", "modern_early", "whitebox", "white", "linear", "mainflow"], kw: "医院发展,名医名科,医疗技术,救死扶伤|hospital development, renowned doctors, medical technology" },
      { cn: "行史馆 (银行)", en: "bank history hall", attrs: ["lux", "cn_industrial", "powerful", "modern_early", "lux", "wine", "linear", "mainflow"], kw: "金融发展,业务里程碑,经营成果|financial development, business milestones, achievements" },
      { cn: "党史馆 (地方)", en: "local CPC history hall", attrs: ["monu", "cn_red", "solemn", "modern_early", "stone", "cinnabar", "ritual", "prelude"], kw: "党的奋斗历程,重大决策,先进典型|Party history, major decisions, role models" },
      { cn: "军史馆 (地方)", en: "local military history hall", attrs: ["monu", "cn_red", "powerful", "modern_early", "metal", "indrust", "linear", "climax"], kw: "部队沿革,战斗英雄,装备发展|military lineage, combat heroes, equipment development" },
      { cn: "厂史馆", en: "factory history hall", attrs: ["ind", "cn_industrial", "powerful", "modern_early", "industr", "indrust", "linear", "industrial"], kw: "工厂发展,产业工人,生产线,老物件|factory development, industrial workers, production lines, vintage items" },
      { cn: "企业发展史馆", en: "corporate history hall", attrs: ["lux", "cn_industrial", "powerful", "contemp", "lux", "brand", "linear", "climax"], kw: "创业故事,产品迭代,行业地位,品牌价值|entrepreneurship, product iterations, industry standing, brand value" },
      { cn: "行业发展史馆", en: "industry history hall", attrs: ["classic", "cn_industrial", "heavy", "cross", "industr", "autumn", "linear", "mainflow"], kw: "行业起源,技术演进,代表企业|industry origins, technical evolution, representative enterprises" },
      { cn: "公安/检察/司法史馆", en: "public security history hall", attrs: ["monu", "cn_red", "solemn", "modern_early", "stone", "cinnabar", "linear", "mainflow"], kw: "法治建设,典型案例,英模事迹|legal construction, landmark cases, exemplary deeds" },
      { cn: "体育发展史馆", en: "sports history hall", attrs: ["classic", "cn_industrial", "powerful", "contemp", "metal", "autumn", "linear", "climax"], kw: "体育发展,奥运历程,体坛健将|sports development, Olympic journey, athletic stars" },
    ],
  },
  {
    id: "memorial", cn: "纪念馆", en: "memorial hall", subtypes: [
      { cn: "名人故居纪念馆", en: "celebrity residence memorial", attrs: ["oriental", "cn_trad", "refined", "modern_early", "orient", "inkwash", "multi", "restore"], kw: "生活原貌,著作文献,生平年表,个人物品|original living scene, writings, biographical timeline, personal items" },
      { cn: "烈士纪念馆", en: "martyrs memorial hall", attrs: ["monu", "cn_red", "grateful", "modern_early", "stone", "cinnabar", "ritual", "prelude"], kw: "英烈事迹,鲜血记忆,纪念碑,牺牲精神|martyrs deeds, memorial monument, sacrifice spirit" },
      { cn: "长征纪念馆", en: "Long March memorial", attrs: ["monu", "cn_red", "powerful", "modern_early", "stone", "autumn", "linear", "spatial"], kw: "长征路线,关键战役,革命精神,雪山草地|Long March route, key battles, revolutionary spirit, snow mountains" },
      { cn: "抗战纪念馆", en: "anti-Japanese war memorial", attrs: ["monu", "cn_red", "solemn", "modern_early", "metal", "indrust", "linear", "dark"], kw: "抗战历史,战役复原,英雄群像|war history, battle reconstructions, hero portraits" },
      { cn: "重大事件纪念馆", en: "major event memorial", attrs: ["monu", "cn_red", "solemn", "modern_early", "stone", "cinnabar", "immersive", "dark"], kw: "重要历史时刻,事件回顾,影响与意义|key historical moments, event review, impact" },
      { cn: "灾难警示馆", en: "disaster memorial museum", attrs: ["imm", "cn_industrial", "dramatic", "contemp", "industr", "indrust", "immersive", "dark"], kw: "灾难场景再现,救援历程,警示反思|disaster scene recreation, rescue process, warning reflection" },
      { cn: "革命历史纪念馆", en: "revolutionary history memorial", attrs: ["monu", "cn_red", "solemn", "modern_early", "stone", "cinnabar", "linear", "mainflow"], kw: "革命斗争,组织发展,重要会议|revolutionary struggle, organizational development, key meetings" },
      { cn: "文化先贤纪念馆", en: "cultural sage memorial", attrs: ["oriental", "cn_trad", "zen", "ancient", "orient", "inkwash", "thematic", "restore"], kw: "文化贡献,著作思想,历史地位|cultural contribution, writings and thought, historical standing" },
      { cn: "科学家纪念馆", en: "scientist memorial", attrs: ["mini", "cn_industrial", "warm", "modern_early", "whitebox", "white", "linear", "mainflow"], kw: "科学贡献,研究历程,科学精神|scientific contribution, research journey, scientific spirit" },
    ],
  },
  {
    id: "steam", cn: "研学科普馆", en: "STEAM education hall", subtypes: [
      { cn: "人工智能科普馆", en: "AI science popularization hall", attrs: ["tech", "futur", "playful", "future", "techmat", "techblue", "inter", "interactive"], kw: "AI 原理,机器学习,智能体演示,人机对话|AI principles, machine learning, agent demos, human-AI dialogue" },
      { cn: "机器人科普馆", en: "robotics popularization hall", attrs: ["tech", "futur", "playful", "future", "metal", "techblue", "inter", "interactive"], kw: "机器人种类,运动原理,工业机械臂,服务机器人|robot types, motion principles, industrial arms, service robots" },
      { cn: "国防科普馆", en: "national defense popularization hall", attrs: ["monu", "cn_red", "powerful", "contemp", "metal", "indrust", "thematic", "climax"], kw: "国防力量,武器装备,军事科技,爱国主义|defense capabilities, weapons, military tech, patriotism" },
      { cn: "航空航天科普馆", en: "aerospace popularization hall", attrs: ["tech", "cn_industrial", "powerful", "future", "metal", "techblue", "thematic", "climax"], kw: "飞机,火箭,卫星,宇航员训练,太空探索|aircraft, rockets, satellites, astronaut training, space exploration" },
      { cn: "安全教育科普馆", en: "safety education hall", attrs: ["imm", "global", "dramatic", "contemp", "techmat", "indrust", "inter", "interactive"], kw: "消防安全,交通安全,地震逃生,应急体验|fire safety, traffic safety, earthquake escape, emergency experience" },
      { cn: "STEAM 综合科普馆", en: "STEAM integrated hall", attrs: ["eco", "global", "playful", "contemp", "soft", "candy", "inter", "interactive"], kw: "STEAM 课程,跨学科,动手实验,创客空间|STEAM curriculum, interdisciplinary, hands-on experiments, maker space" },
      { cn: "食品安全科普馆", en: "food safety hall", attrs: ["eco", "global", "warm", "contemp", "soft", "candy", "inter", "interactive"], kw: "食品溯源,营养健康,食品工艺,食品安全|food traceability, nutrition, food craft, safety" },
      { cn: "禁毒/反诈科普馆", en: "anti-drug anti-fraud hall", attrs: ["imm", "cn_red", "dramatic", "contemp", "industr", "indrust", "immersive", "dark"], kw: "毒品危害,诈骗手段,警示教育,案例再现|drug harm, fraud methods, warning education, case recreation" },
      { cn: "消防科普馆", en: "fire safety hall", attrs: ["imm", "cn_red", "dramatic", "contemp", "metal", "cinnabar", "inter", "interactive"], kw: "消防器材,火灾模拟,逃生训练,消防车|fire equipment, fire simulation, escape training, fire trucks" },
      { cn: "自然教育馆", en: "nature education hall", attrs: ["eco", "global", "warm", "eternal", "wood_earth", "forest", "inter", "restore"], kw: "生态原理,动植物认知,户外体验,生态教育|ecological principles, flora and fauna, outdoor experience" },
      { cn: "廉政教育馆", en: "anti-corruption education hall", attrs: ["monu", "cn_red", "solemn", "contemp", "stone", "cinnabar", "ritual", "mainflow"], kw: "廉政文化,案例警示,廉洁建设|integrity culture, case warnings, anti-corruption construction" },
      { cn: "地震防灾馆", en: "earthquake disaster hall", attrs: ["imm", "global", "dramatic", "contemp", "industr", "indrust", "immersive", "interactive"], kw: "地震体验,防灾减灾,自救互救|earthquake experience, disaster prevention, self-rescue" },
    ],
  },
  {
    id: "industry", cn: "产业行业馆", en: "industry museum", subtypes: [
      { cn: "交通博物馆 (综合)", en: "transportation museum", attrs: ["ind", "cn_industrial", "powerful", "cross", "metal", "indrust", "linear", "industrial"], kw: "交通工具演变,各类车辆,交通规则|transport evolution, vehicles, traffic rules" },
      { cn: "汽车博物馆", en: "automobile museum", attrs: ["lux", "global", "powerful", "cross", "lux", "wine", "thematic", "climax"], kw: "经典车型,汽车工业,赛车文化,新能源车|classic models, auto industry, racing culture, EVs" },
      { cn: "铁路博物馆", en: "railway museum", attrs: ["ind", "cn_industrial", "heavy", "modern_early", "metal", "indrust", "linear", "industrial"], kw: "蒸汽机车,铁路发展,老站台,高铁|steam locomotives, railway development, old stations, high-speed rail" },
      { cn: "航空博物馆", en: "aviation museum", attrs: ["tech", "cn_industrial", "powerful", "contemp", "metal", "techblue", "thematic", "climax"], kw: "飞机机型,飞行原理,机场,飞行员|aircraft types, flight principles, airports, pilots" },
      { cn: "地铁博物馆", en: "subway museum", attrs: ["tech", "cn_industrial", "cool", "contemp", "metal", "techblue", "linear", "spatial"], kw: "地铁建设,隧道工程,车型,城市轨交|subway construction, tunneling, train models, urban rail" },
      { cn: "船舶/航海博物馆", en: "maritime museum", attrs: ["classic", "cn_industrial", "powerful", "cross", "wood_earth", "ocean", "linear", "spatial"], kw: "船舶演化,航海技术,郑和下西洋,造船工艺|ship evolution, navigation, Zheng He voyages, shipbuilding" },
      { cn: "石油博物馆", en: "petroleum museum", attrs: ["ind", "cn_industrial", "powerful", "modern_early", "industr", "indrust", "linear", "industrial"], kw: "石油勘探,炼化工艺,大庆精神,石油工人|oil exploration, refining, Daqing spirit, oil workers" },
      { cn: "煤炭博物馆", en: "coal museum", attrs: ["ind", "cn_industrial", "heavy", "modern_early", "industr", "indrust", "linear", "industrial"], kw: "煤矿,采煤工艺,矿工生活,能源演变|coal mines, mining craft, miners life, energy evolution" },
      { cn: "风能博物馆", en: "wind energy museum", attrs: ["eco", "global", "warm", "contemp", "metal", "techblue", "inter", "restore"], kw: "风力发电,风机原理,清洁能源|wind power, turbine principles, clean energy" },
      { cn: "水能博物馆", en: "hydropower museum", attrs: ["eco", "cn_industrial", "powerful", "contemp", "water", "techblue", "process", "sandbox"], kw: "水电工程,大坝,发电原理,水利建设|hydropower projects, dams, generation principles, water conservancy" },
      { cn: "太阳能博物馆", en: "solar energy museum", attrs: ["eco", "global", "warm", "future", "metal", "candy", "inter", "interactive"], kw: "光伏发电,太阳能应用,新能源技术|photovoltaic, solar applications, new energy tech" },
      { cn: "核电博物馆", en: "nuclear power museum", attrs: ["tech", "cn_industrial", "cool", "contemp", "techmat", "techblue", "thematic", "climax"], kw: "核反应堆,核安全,核电站,核物理|nuclear reactor, safety, power plants, nuclear physics" },
      { cn: "通讯博物馆", en: "telecommunications museum", attrs: ["classic", "cn_industrial", "warm", "modern_early", "industr", "autumn", "linear", "artifact"], kw: "电话机,电报机,5G,通讯历史|telephones, telegraph, 5G, telecom history" },
      { cn: "纺织博物馆", en: "textile museum", attrs: ["classic", "cn_industrial", "warm", "modern_early", "soft", "autumn", "process", "artifact"], kw: "纺织工艺,织机,服饰,丝绸|textile craft, looms, costumes, silk" },
      { cn: "钢铁博物馆", en: "steel museum", attrs: ["ind", "cn_industrial", "heavy", "modern_early", "industr", "indrust", "process", "industrial"], kw: "冶炼,高炉,钢铁工人,工业遗产|smelting, blast furnaces, steel workers, industrial heritage" },
      { cn: "制造业博物馆", en: "manufacturing museum", attrs: ["ind", "cn_industrial", "powerful", "cross", "industr", "indrust", "process", "industrial"], kw: "制造业演变,机器装备,大国重器|manufacturing evolution, machinery, national equipment" },
      { cn: "农业博物馆", en: "agriculture museum", attrs: ["region", "cn_trad", "warm", "cross", "wood_earth", "autumn", "thematic", "restore"], kw: "农耕文化,作物,农具,二十四节气|farming culture, crops, tools, 24 solar terms" },
      { cn: "林业博物馆", en: "forestry museum", attrs: ["eco", "global", "warm", "eternal", "wood_earth", "forest", "thematic", "restore"], kw: "森林生态,林业发展,木材文化,造林|forest ecology, forestry, wood culture, afforestation" },
      { cn: "水利博物馆", en: "water conservancy museum", attrs: ["classic", "cn_industrial", "powerful", "cross", "water", "techblue", "linear", "sandbox"], kw: "水利工程,治水历史,都江堰,水利装备|water projects, flood control history, Dujiangyan, equipment" },
    ],
  },
  {
    id: "culture", cn: "文化主题馆", en: "cultural theme hall", subtypes: [
      { cn: "新闻博物馆", en: "press museum", attrs: ["classic", "cn_industrial", "heavy", "modern_early", "industr", "autumn", "linear", "artifact"], kw: "新闻史,印刷机,老报纸,新闻记者|press history, printing press, old newspapers, journalists" },
      { cn: "中医博物馆", en: "TCM museum", attrs: ["oriental", "cn_trad", "zen", "cross", "orient", "autumn", "process", "artifact"], kw: "中医药,药材,经络穴位,古籍,名医|TCM, herbs, meridians, classics, renowned doctors" },
      { cn: "药科博物馆", en: "pharmacy museum", attrs: ["classic", "cn_trad", "warm", "cross", "wood_earth", "autumn", "process", "artifact"], kw: "药材标本,制药工艺,现代制药|herb specimens, pharma craft, modern pharmacy" },
      { cn: "武术博物馆", en: "martial arts museum", attrs: ["oriental", "cn_trad", "powerful", "cross", "orient", "inkwash", "thematic", "restore"], kw: "武术门派,兵器,武林文化,武术演武|martial arts schools, weapons, culture, performances" },
      { cn: "电影博物馆", en: "film museum", attrs: ["imm", "global", "dramatic", "contemp", "media", "wine", "immersive", "dark"], kw: "电影史,经典片段,放映设备,电影海报|film history, classic clips, projection equipment, posters" },
      { cn: "动漫博物馆", en: "animation museum", attrs: ["imm", "global", "playful", "contemp", "media", "candy", "inter", "interactive"], kw: "动漫角色,IP 衍生,动画制作,二次元|anime characters, IP merchandise, animation production" },
      { cn: "茶文化博物馆", en: "tea culture museum", attrs: ["oriental", "cn_trad", "zen", "cross", "orient", "inkwash", "process", "restore"], kw: "茶叶种类,泡茶工艺,茶具,茶道|tea varieties, brewing craft, teaware, tea ceremony" },
      { cn: "酒文化博物馆", en: "liquor culture museum", attrs: ["oriental", "cn_trad", "warm", "cross", "wood_earth", "wine", "process", "artifact"], kw: "酿造工艺,酒器,酒史,名酒|brewing craft, drinkware, liquor history, famous brands" },
      { cn: "书法博物馆", en: "calligraphy museum", attrs: ["oriental", "cn_trad", "zen", "ancient", "orient", "inkwash", "thematic", "artifact"], kw: "书法名家,书体演变,文房四宝,碑帖|calligraphers, script evolution, scholar tools, rubbings" },
      { cn: "戏曲博物馆", en: "opera museum", attrs: ["oriental", "cn_trad", "dramatic", "cross", "orient", "cinnabar", "immersive", "restore"], kw: "戏曲剧种,戏服,脸谱,戏台,名角|opera genres, costumes, face masks, stage, stars" },
      { cn: "京剧/昆曲博物馆", en: "Beijing opera museum", attrs: ["oriental", "cn_trad", "dramatic", "cross", "orient", "cinnabar", "immersive", "restore"], kw: "京剧脸谱,角色行当,经典剧目,名段|opera masks, role types, classic plays, famous arias" },
      { cn: "文学博物馆", en: "literature museum", attrs: ["oriental", "cn_trad", "refined", "modern_early", "orient", "inkwash", "multi", "artifact"], kw: "文学流派,作家手稿,经典作品,文学思潮|literary schools, manuscripts, classics, movements" },
      { cn: "音乐博物馆", en: "music museum", attrs: ["mini", "global", "refined", "cross", "soft", "wine", "immersive", "interactive"], kw: "乐器,音乐流派,音乐家,声学|instruments, music genres, musicians, acoustics" },
      { cn: "婚俗博物馆", en: "marriage customs museum", attrs: ["region", "cn_trad", "warm", "modern_early", "eth", "cinnabar", "thematic", "restore"], kw: "婚俗,嫁妆,婚服,婚礼场景|marriage customs, dowry, wedding attire, ceremony" },
    ],
  },
  {
    id: "art", cn: "艺术馆", en: "art museum", subtypes: [
      { cn: "美术馆 (国画)", en: "Chinese painting museum", attrs: ["oriental", "cn_trad", "zen", "cross", "orient", "inkwash", "thematic", "breath"], kw: "国画,山水花鸟,水墨,名家|Chinese painting, landscape and birds-and-flowers, ink-wash, masters" },
      { cn: "美术馆 (油画)", en: "oil painting museum", attrs: ["mini", "west_class", "refined", "cross", "whitebox", "wine", "thematic", "breath"], kw: "油画流派,色彩理论,西方艺术|oil painting schools, color theory, Western art" },
      { cn: "当代艺术馆", en: "contemporary art museum", attrs: ["mini", "west_mod", "zen", "contemp", "whitebox", "white", "free", "breath"], kw: "当代艺术,装置艺术,影像,前卫|contemporary art, installation, video, avant-garde" },
      { cn: "珠宝艺术馆", en: "jewelry art museum", attrs: ["lux", "global", "refined", "cross", "lux", "wine", "thematic", "artifact"], kw: "珠宝设计,宝石,贵金属,珠宝工艺|jewelry design, gemstones, precious metals, craftsmanship" },
      { cn: "宗教艺术馆 (佛教)", en: "Buddhist art museum", attrs: ["oriental", "cn_trad", "zen", "ancient", "wood_earth", "autumn", "thematic", "restore"], kw: "佛教造像,壁画,经书,寺庙艺术|Buddhist statues, murals, sutras, temple art" },
      { cn: "雕塑博物馆", en: "sculpture museum", attrs: ["mini", "west_class", "refined", "cross", "stone", "white", "free", "breath"], kw: "雕塑作品,雕塑技法,大师作品|sculpture works, techniques, master pieces" },
      { cn: "摄影博物馆", en: "photography museum", attrs: ["mini", "global", "refined", "contemp", "whitebox", "white", "thematic", "breath"], kw: "摄影史,镜头,经典作品,摄影师|photography history, lenses, classic works, photographers" },
      { cn: "设计博物馆", en: "design museum", attrs: ["mini", "global", "refined", "contemp", "whitebox", "white", "thematic", "breath"], kw: "工业设计,设计理论,设计师,设计运动|industrial design, design theory, designers, movements" },
      { cn: "民间工艺馆", en: "folk craft museum", attrs: ["region", "cn_eth", "warm", "cross", "eth", "autumn", "process", "restore"], kw: "剪纸,刺绣,木雕,泥塑,民间艺术|paper cutting, embroidery, wood carving, folk arts" },
      { cn: "陶艺馆", en: "ceramic art museum", attrs: ["oriental", "cn_trad", "zen", "cross", "wood_earth", "earth", "process", "artifact"], kw: "陶艺创作,釉色,造型,工艺|ceramic creation, glaze, form, craft" },
    ],
  },
  {
    id: "folk", cn: "非遗民俗馆", en: "folk heritage hall", subtypes: [
      { cn: "综合民俗博物馆", en: "comprehensive folk museum", attrs: ["region", "cn_eth", "warm", "cross", "eth", "autumn", "thematic", "restore"], kw: "民俗风情,节日,生活方式,民间信仰|folk customs, festivals, lifestyle, folk beliefs" },
      { cn: "服饰文化馆", en: "costume culture museum", attrs: ["oriental", "cn_trad", "refined", "cross", "orient", "wine", "thematic", "artifact"], kw: "服饰演变,民族服装,刺绣,头饰|costume evolution, ethnic dress, embroidery, headwear" },
      { cn: "饮食文化馆", en: "culinary culture museum", attrs: ["region", "cn_trad", "warm", "cross", "wood_earth", "autumn", "process", "restore"], kw: "饮食文化,菜系,烹饪工艺,食材|culinary culture, cuisines, cooking craft, ingredients" },
      { cn: "民居博物馆", en: "vernacular architecture museum", attrs: ["region", "cn_eth", "warm", "cross", "wood_earth", "earth", "spatial", "restore"], kw: "民居形态,地域建筑,建筑文化|vernacular forms, regional architecture, building culture" },
      { cn: "柴米油盐酱醋茶", en: "daily necessities museum", attrs: ["region", "folk", "warm", "modern_early", "wood_earth", "autumn", "thematic", "restore"], kw: "日常生活,老物件,市井烟火|daily life, vintage items, marketplace atmosphere" },
      { cn: "节庆民俗馆", en: "festival customs museum", attrs: ["region", "cn_eth", "playful", "cross", "eth", "cinnabar", "thematic", "restore"], kw: "传统节日,春节,端午,中秋,民俗活动|traditional festivals, Spring Festival, Dragon Boat, Mid-Autumn" },
      { cn: "地方非遗馆", en: "local intangible heritage hall", attrs: ["region", "cn_eth", "warm", "cross", "eth", "autumn", "process", "restore"], kw: "非遗项目,传承人,工艺流程,文化基因|heritage items, inheritors, craft process, cultural genes" },
      { cn: "婚俗博物馆", en: "wedding customs museum", attrs: ["region", "cn_trad", "warm", "modern_early", "eth", "cinnabar", "thematic", "restore"], kw: "婚俗,嫁妆,婚服,婚礼场景|wedding customs, dowry, wedding attire, ceremony" },
      { cn: "孝道文化馆", en: "filial piety culture hall", attrs: ["oriental", "cn_trad", "warm", "cross", "orient", "autumn", "thematic", "restore"], kw: "孝文化,家训,二十四孝|filial culture, family precepts, 24 stories of filial piety" },
      { cn: "家谱博物馆", en: "genealogy museum", attrs: ["oriental", "cn_trad", "zen", "cross", "orient", "inkwash", "thematic", "artifact"], kw: "家谱,姓氏文化,宗族,家族史|genealogy, surname culture, clan, family history" },
    ],
  },
  {
    id: "corp", cn: "企业品牌馆", en: "corporate brand showroom", subtypes: [
      { cn: "科技企业展厅", en: "tech corporate showroom", attrs: ["lux", "futur", "cool", "contemp", "lux", "brand", "thematic", "climax"], kw: "技术实力,产品矩阵,研发成果,创新|technology, product matrix, R&D, innovation" },
      { cn: "金融企业展厅", en: "finance corporate showroom", attrs: ["lux", "global", "powerful", "contemp", "lux", "wine", "thematic", "climax"], kw: "金融服务,业务版图,客户案例|financial services, business landscape, client cases" },
      { cn: "制造企业展厅", en: "manufacturing showroom", attrs: ["ind", "cn_industrial", "powerful", "contemp", "industr", "indrust", "process", "industrial"], kw: "生产线,核心产品,工艺技术|production lines, core products, process technology" },
      { cn: "品牌体验中心", en: "brand experience center", attrs: ["lux", "global", "refined", "contemp", "lux", "brand", "immersive", "interactive"], kw: "品牌故事,产品体验,沉浸消费|brand story, product experience, immersive consumption" },
      { cn: "产品博物馆", en: "product museum", attrs: ["lux", "global", "refined", "cross", "lux", "brand", "linear", "artifact"], kw: "产品历代,设计演变,经典款式|product generations, design evolution, classics" },
      { cn: "创新中心", en: "innovation center", attrs: ["tech", "futur", "cool", "future", "techmat", "techblue", "inter", "interactive"], kw: "创新成果,实验室,前沿技术|innovation outcomes, labs, frontier tech" },
      { cn: "总部企业展厅", en: "corporate headquarters showroom", attrs: ["lux", "global", "powerful", "contemp", "lux", "brand", "thematic", "climax"], kw: "企业实力,全球布局,战略愿景,VIP 接待|enterprise strength, global presence, strategic vision" },
      { cn: "汽车品牌展厅", en: "automotive brand showroom", attrs: ["lux", "global", "cool", "contemp", "lux", "wine", "thematic", "climax"], kw: "汽车设计,品牌历史,核心车型,试驾体验|car design, brand history, core models, test drive" },
      { cn: "消费品牌展厅", en: "consumer brand showroom", attrs: ["lux", "global", "playful", "contemp", "lux", "candy", "immersive", "interactive"], kw: "消费产品,生活方式,品牌互动|consumer products, lifestyle, brand interaction" },
      { cn: "互联网企业展厅", en: "internet company showroom", attrs: ["tech", "futur", "playful", "contemp", "techmat", "techblue", "inter", "interactive"], kw: "互联网业务,数据可视化,产品矩阵|internet business, data visualization, product matrix" },
    ],
  },
  {
    id: "enter", cn: "娱乐与消费类", en: "entertainment & retail experience", subtypes: [
      { cn: "主题乐园/影城故事馆", en: "theme park / film studio story hall", attrs: ["imm", "global", "dramatic", "cross", "param", "candy", "immersive", "dark"], kw: "IP故事,场景造景,角色形象,主题造型|IP story, themed sets, character figures, themed sculptures" },
      { cn: "沉浸式剧场/密室逃脱", en: "immersive theater / escape room", attrs: ["imm", "futur", "mystic", "cross", "media", "wine", "immersive", "dark"], kw: "实景解谜,机关道具,剧情线索,氛围灯光|live-action puzzles, mechanical props, plot clues, atmospheric lighting" },
      { cn: "快闪与策展式零售", en: "pop-up & curated retail", attrs: ["lux", "global", "playful", "contemp", "lux", "brand", "thematic", "interactive"], kw: "限时快闪,潮流陈列,网红打卡,产品体验|pop-up retail, trendy display, instagrammable, product experience" },
      { cn: "剧本杀/解谜式展览", en: "mystery script / puzzle exhibition", attrs: ["imm", "futur", "mystic", "cross", "media", "wine", "inter", "dark"], kw: "剧本叙事,角色扮演,解谜互动,沉浸推理|script narrative, role-play, puzzle interaction, immersive reasoning" },
      { cn: "VR大空间体验馆", en: "VR large-space experience", attrs: ["digit", "futur", "cool", "virtual", "media", "techblue", "free", "dark"], kw: "VR大空间,自由行走,虚拟场景,多人协同|VR free-roam large space, walkable, virtual scenes, multiplayer" },
      { cn: "Dark Ride黑暗骑乘", en: "dark ride attraction", attrs: ["imm", "global", "dramatic", "cross", "param", "wine", "immersive", "dark"], kw: "轨道骑乘,场景切换,机械动画,IP叙事|dark ride track, scene transitions, animatronics, IP narrative" },
    ],
  },
];

// ─── 内容感知增强库 ────────────────────────────────────────────────────────────
// 检测部分布展内容中的关键词，自动补充对应的英文场景元素描述。
export interface ContentEnhancer {
  keywords: string[];
  add: string;
}

export const CONTENT_ENHANCERS: ContentEnhancer[] = [
  { keywords: ["沙盘", "模型", "规划"], add: "including a large central illuminated sandbox model as centerpiece, with overhead projection mapping" },
  { keywords: ["时间轴", "历史", "演变", "变迁"], add: "with a horizontal timeline display along the main axis, key historical milestone nodes" },
  { keywords: ["文物", "古代", "出土", "器物"], add: "with museum-grade artifact display cases, individually spotlit precious objects" },
  { keywords: ["场景复原", "复原", "再现"], add: "including a life-size historical scene recreation with figurines and period accurate environment" },
  { keywords: ["多媒体", "互动", "屏"], add: "featuring large LED feature wall and interactive multimedia exhibits, dynamic content" },
  { keywords: ["VR", "沉浸", "体验"], add: "with immersive VR/AR experience zone, head-mounted displays for visitors" },
  { keywords: ["儿童", "亲子", "互动游戏"], add: "with kid-friendly interaction stations at 1.1m height, playful tactile experiences" },
  { keywords: ["工艺", "工序", "流程", "制作"], add: "including a craft process demonstration line, step-by-step exhibits" },
  { keywords: ["名人", "人物", "传记"], add: "with biographical portrait wall, personal artifacts and chronological achievements" },
  { keywords: ["英雄", "烈士", "事迹"], add: "with reverential portrait gallery and sacrificial deeds display in solemn lighting" },
  { keywords: ["图文", "版面", "信息"], add: "with editorial-grade graphic panels, layered typographic hierarchy" },
  { keywords: ["标本", "化石", "骨架"], add: "with specimen mounts and skeleton displays in glass enclosures" },
  { keywords: ["老照片", "档案", "历史影像"], add: "featuring archival sepia-toned photographs and historical document panels" },
  { keywords: ["车", "机车", "车辆"], add: "with full-scale vehicle displays as hero exhibits, accessible walk-around viewing" },
  { keywords: ["飞机", "航空", "航天"], add: "featuring suspended aircraft model from ceiling, dramatic underlighting" },
  { keywords: ["船", "航海", "舰艇"], add: "with ship model centerpiece and maritime context backdrop" },
  { keywords: ["机器人", "AI", "人工智能"], add: "with robotic interactive demonstration zone, LED data visualization wall" },
  { keywords: ["生态", "森林", "湿地", "自然"], add: "with immersive natural habitat diorama, life-size flora reproductions, atmospheric soundscape" },
  { keywords: ["海洋", "海底", "水下"], add: "with underwater immersive scene, blue ambient lighting and floating particle effects" },
  { keywords: ["宇宙", "星空", "太空"], add: "featuring planetarium dome projection, deep space starfield ambient" },
  { keywords: ["工业", "车间", "厂房", "生产线"], add: "with industrial workshop atmosphere, exposed machinery and production line layout" },
  { keywords: ["茶", "茶道", "茶艺"], add: "featuring a serene tea ceremony space with traditional teaware display" },
  { keywords: ["酒", "酿造", "酒器"], add: "with brewery atmosphere, fermentation vats and traditional drinkware showcase" },
  { keywords: ["丝绸", "纺织", "织造"], add: "with traditional weaving loom installation and silk fabric displays" },
  { keywords: ["书法", "字画", "水墨"], add: "with calligraphy scroll display in scholarly study atmosphere, ink-wash aesthetic" },
  { keywords: ["戏曲", "戏剧", "脸谱"], add: "with traditional opera stage installation, elaborate costumes and masks display" },
  { keywords: ["党", "革命", "红色"], add: "with revolutionary memorial atmosphere, vermillion accents and golden Party emblem" },
  { keywords: ["军事", "武器", "装备"], add: "featuring military equipment displays, weathered steel and matte camouflage" },
  { keywords: ["校园", "学校", "学生", "教育"], add: "with academic atmosphere, vintage classroom recreation and alumni photo wall" },
  { keywords: ["医院", "医生", "医疗"], add: "with clinical pristine atmosphere, vintage medical equipment and physician portraits" },
  { keywords: ["银行", "金融", "货币"], add: "with classic banking hall atmosphere, vault aesthetic and currency displays" },
];

export interface ToolOption { id: string; cn: string; }
/** 全产品统一为四平台，见 renderPlatforms.ts。 */
export const TOOL_OPTIONS: ToolOption[] =
  PLATFORM_OPTIONS.map((p) => ({ id: p.id, cn: p.label }));

export const NEGATIVE_PROMPT =
  "low quality, blurry, cluttered, distorted perspective, fake materials, oversaturated, generic stock interior, decorative kitsch, watermark, deformed people, floating objects, impossible geometry, fake CGI feeling, AI artifacts";

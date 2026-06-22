import type { MatchGroup, UploadedMaterial } from "./designMatchTypes";
import type { CurationData } from "./curationTypes";

export type { UploadedMaterial } from "./designMatchTypes";

// 05 展示设计 ·「各子分区顶部设计配置」子 Agent 数据库。
// 蓝本：顶/aigc_exhibition_ceiling_system.html（68 种顶部造型）。
// 每子分区单选一种顶部造型 + 自定义需求；`zh` 即蓝本 cn_p（结构+材质+造型+照明+氛围 整段），注入 06【顶部设计】。

export type CeilingCat = "modern" | "traditional" | "neo";

export interface CeilingOption {
  id: string;       // T1..T68
  label: string;    // 中文名称（chip/卡片）
  desc: string;     // 气质 · 适用（chip title / AI 菜单库释义）
  zh: string;       // 中文 prompt（cn_p，注入 06）
  en: string;       // 英文 prompt（en_p）
  cat: CeilingCat;  // 大类
  sub: string;      // 子类
  ql: string;       // 气质
  ap: string;       // 适用
  cost: string;     // 造价 元/㎡
  h: string;        // 适配层高档 low|mid|high|xhigh（| 分隔）
  vt: string;       // 适配馆类型（| 分隔，可空）
}

const O = (
  id: number, cat: CeilingCat, sub: string, label: string, en: string,
  ql: string, ap: string, cost: string, h: string, vt: string, zh: string, enp: string,
): CeilingOption => ({
  id: `T${id}`, label, desc: `${ql} · 适用:${ap}`, zh, en: enp,
  cat, sub, ql, ap, cost, h, vt,
});

export const CEILING_OPTIONS: CeilingOption[] = [
  // ===== 现代当代类 30 =====
  O(1, "modern", "平整型", "标准石膏板吊顶", "standard gypsum board ceiling", "中性/平整/隐形", "背景天花,墙地展品已足够丰富时", "120-250", "low|mid", "corp|science|planning|children", "平整石膏板吊顶,无装饰处理,纯白哑光涂装,均匀照明", "plain gypsum board ceiling, matte white finish, even ambient lighting"),
  O(2, "modern", "平整型", "矿棉板吊顶", "mineral fiber ceiling", "工业/办公感/节制", "研学/办公/儿童活动室", "80-200", "low|mid", "children|corp", "明架矿棉板吊顶,模数化方格,办公空间感", "lay-in mineral fiber acoustic ceiling tiles, modular grid"),
  O(3, "modern", "平整型", "GRG 整体造型平顶", "GRG seamless ceiling", "高级/当代/雕塑感", "艺术馆/品牌馆/奢侈展厅", "500-1800", "mid|high", "contemp_art|corp", "GRG 整体浇筑无缝平顶,如雕塑般连续光滑表面,大尺度无接缝", "GRG glass-fiber reinforced gypsum seamless ceiling, sculptural continuous surface"),
  O(4, "modern", "平整型", "软膜天花(张拉膜)", "stretched fabric ceiling", "科技/商业/未来", "科技馆/规划馆/序厅大场景", "300-700", "mid|high|xhigh", "science|planning|corp", "白色软膜天花,大面积均匀背光发光,科技感未来感", "stretched translucent membrane ceiling with even LED backlight, futuristic glow"),
  O(5, "modern", "几何造型", "跌级吊顶", "multi-level dropped ceiling", "传统典雅/规整/仪式感", "博物馆主厅/政府/企业", "300-600", "mid|high", "memorial_red|corp", "多层跌级吊顶,层次错落,暗藏灯槽勾勒每一级轮廓", "multi-tier stepped ceiling with concealed cove lighting along each level"),
  O(6, "modern", "几何造型", "几何切割天花", "geometric paneled ceiling", "数字/参数化/当代", "科技馆/AI馆/秀场", "600-1500", "mid|high|xhigh", "science|corp", "三角/六边形几何模块拼合的天花,每块嵌点光源,数字感参数化", "tessellated triangular or hexagonal geometric ceiling panels with embedded point lights"),
  O(7, "modern", "几何造型", "折面天花(锯齿状)", "folded plate ceiling", "艺术/戏剧/雕塑感", "沉浸式/艺术馆/文化主题", "700-2000", "high|xhigh", "contemp_art", "连续锯齿折面天花,起伏雕塑形态,戏剧化光影", "continuous folded plate ceiling with dramatic faceted geometry"),
  O(8, "modern", "几何造型", "拱形 / 弧面顶", "arched vaulted ceiling", "庄严/古典/纪念性", "纪念馆/古代文明/序厅", "600-2000", "high|xhigh", "memorial_red|museum_history|religious", "连续筒拱天花,优美弧面,5m 起拱高度,庄严仪式感", "continuous barrel-vaulted ceiling, soaring arched form, ceremonial atmosphere"),
  O(9, "modern", "几何造型", "穹顶 / 半球顶", "dome ceiling", "神圣/永恒/宇宙感", "天文馆/纪念馆/宗教馆", "1500-5000", "xhigh", "aerospace|religious|memorial_red", "完整半球穹顶,可作球幕投影载体,宇宙神圣感", "spherical dome ceiling, capable of full-dome projection, transcendent atmosphere"),
  O(10, "modern", "几何造型", "漏斗形 / 倒锥顶", "inverted funnel ceiling", "聚焦/戏剧/引导", "核心展位上方/镇馆之宝", "800-2500", "high|xhigh", "corp|museum_history", "天花在中央向上聚拢成倒漏斗形,引导视线聚焦下方核心展品", "inverted funnel ceiling converging upward, focal device above hero exhibit"),
  O(11, "modern", "线性灯光", "灯槽暗藏天花", "cove-lit ceiling", "精致/空间感/当代", "几乎所有中高端展厅", "+80-200", "low|mid|high", "", "天花周边内凹槽,暗藏 LED 灯带形成洗墙光,无光源直射", "recessed cove ceiling with concealed LED strip, wall-washing indirect light"),
  O(12, "modern", "线性灯光", "线性发光条网格", "linear LED line ceiling", "未来/参数化/几何美", "科技馆/规划馆/品牌馆", "500-1500", "mid|high", "science|planning|corp", "天花表面连续 LED 灯线勾勒几何网格,造型与照明合一,未来感", "continuous LED light lines forming geometric grid on ceiling, futuristic luminous pattern"),
  O(13, "modern", "线性灯光", "轨道射灯裸顶", "exposed track lighting", "工业/当代/博物馆专业感", "艺术馆/画廊/Loft 改造", "200-500", "low|mid|high", "contemp_art|industrial", "裸露涂黑结构顶,磁吸轨道悬挂可调射灯,博物馆专业灯光系统", "exposed structural ceiling painted matte black with magnetic track-mounted spotlights"),
  O(14, "modern", "线性灯光", "铝/木格栅吊顶", "aluminum/wood grille ceiling", "节奏/呼吸/兼容性强", "东方/工业改造/商业", "300-800", "mid|high", "literary|industrial|corp", "连续铝格栅或木格栅天花,半透,可见上方结构,有节奏感", "continuous aluminum or wood slatted grille ceiling, semi-transparent with rhythm"),
  O(15, "modern", "线性灯光", "密拼木条线性顶", "wood slat linear ceiling", "温润/东方/自然", "文学/茶/非遗/新中式", "500-1200", "mid|high", "literary|tea_wine|folk", "密集排列木条天花,温润木纹,东方雅致氛围", "densely arranged wooden slat ceiling, warm timber texture, oriental refined"),
  O(16, "modern", "数字介质", "全 LED 屏天花", "full LED screen ceiling", "未来/沉浸/震撼", "沉浸数字馆/序厅/秀场", "8000-25000", "high|xhigh", "science|corp", "整个天花为 LED 屏播放动态内容,与四周屏构成沉浸盒子", "full LED screen ceiling displaying dynamic content, immersive media box"),
  O(17, "modern", "数字介质", "投影顶(整顶投影)", "full-ceiling projection", "沉浸/戏剧/艺术", "teamLab 类沉浸馆/艺术馆", "1500-5000", "high|xhigh", "contemp_art|science", "多投影仪融合投射动态影像于白色天花,沉浸式数字艺术", "edge-blended multi-projector dynamic imagery on white ceiling, immersive digital art"),
  O(18, "modern", "数字介质", "互动光感天花", "interactive responsive ceiling", "艺术/互动/当代", "艺术馆/儿童/品牌体验", "2000-8000", "high|xhigh", "contemp_art|children", "感应观众位置的互动天花,光带或屏幕随人移动而变化", "sensor-driven interactive ceiling, light patterns responding to visitor movement"),
  O(19, "modern", "数字介质", "星空顶 / 光纤顶", "starry sky fiber-optic ceiling", "浪漫/神秘/宇宙感", "天文/儿童/休憩过渡", "800-2500", "mid|high", "aerospace|children", "深色天花上嵌入光纤或微型 LED 模拟星空,梦幻宇宙氛围", "dark ceiling embedded with fiber-optic stars, dreamlike cosmic atmosphere"),
  O(20, "modern", "结构装置", "暴露结构涂黑", "exposed structure painted black", "工业/Loft/酷感", "工业改造/艺术馆/创客", "80-200", "low|mid|high|xhigh", "industrial|contemp_art|children", "裸露原始建筑结构,梁柱管线全部涂黑,保留挑高,博物馆专业感", "exposed structural ceiling fully painted matte black, retained full height, gallery aesthetic"),
  O(21, "modern", "结构装置", "桁架装饰顶", "truss decorative ceiling", "工业历史/力量/年代感", "工业遗产/铁路/汽车馆", "300-800", "high|xhigh", "industrial", "裸露或装饰性钢结构桁架,工业建筑改造的标志性顶部", "exposed or decorative steel truss ceiling, industrial heritage signature"),
  O(22, "modern", "结构装置", "编织织物悬挂顶", "woven fabric suspended ceiling", "柔软/有机/艺术", "非遗/民俗/艺术/女性主题", "400-1200", "mid|high", "folk|ethnic_region|contemp_art", "透光织物或纤维网悬挂作为第二层柔软天花,有机起伏", "translucent woven fabric or fiber net suspended as soft secondary ceiling"),
  O(23, "modern", "结构装置", "悬挂展品装置", "suspended exhibit installation", "震撼/纪念性/戏剧", "航空/航天/自然/纪念馆", "按展品计", "xhigh", "aerospace|industrial|memorial_red", "天花本身简单处理,但悬挂大型展品(飞机/火箭/雕塑)作为视觉焦点", "simple ceiling with large suspended exhibit (aircraft, rocket, sculpture) as hero piece"),
  O(24, "modern", "结构装置", "树枝/自然形态装置", "organic branch installation", "有机/生态/童趣", "自然/生态/儿童/植物", "500-3000", "mid|high|xhigh", "children", "人造或半人造有机形态(树枝/根系/海浪)作为天花装置,自然生态", "organic ceiling installation (branches, roots, wave forms), naturalistic biophilic"),
  O(25, "modern", "复合特殊", "镜面顶", "mirrored ceiling", "无限/超现实/奢华", "装置区/品牌秀场/打卡", "600-2500", "mid|high", "contemp_art|corp", "整面玻璃镜或镜面不锈钢天花,空间感倍增,超现实反射", "mirrored glass or polished stainless steel ceiling, doubled spatial perception"),
  O(26, "modern", "复合特殊", "水景顶 / 倒水池", "water feature ceiling", "禅意/流动/东方", "东方文化馆/纪念馆水景", "1500-5000", "high|xhigh", "memorial_red|religious", "玻璃底水池作为天花,光线穿过水面形成动态光斑,禅意流动", "glass-bottomed water pool as ceiling element, dynamic light caustics, zen-like flow"),
  O(27, "modern", "复合特殊", "多层透光膜渐层", "multi-layer translucent gradient", "轻盈/当代/艺术", "艺术馆/品牌/文化", "800-2500", "high", "contemp_art|corp", "多层半透明材料叠加,光线穿过形成柔和渐层,轻盈艺术感", "layered translucent panels creating soft gradient light effect, ethereal luminosity"),
  O(28, "modern", "复合特殊", "仿生穹顶(参数化曲面)", "parametric biomimetic dome", "未来/参数化/科幻", "科技/AI/未来主题", "1500-5000", "high|xhigh", "science|aerospace", "参数化设计的复杂有机曲面(鳞片/鱼骨/神经网络),未来科幻感", "parametric organic curved ceiling (scales, ribs, neural mesh), sci-fi biomimetic"),
  O(29, "modern", "复合特殊", "古典藻井(现代材料仿)", "modern-material caisson", "仿古/装饰/可控成本", "中预算仿古馆/复原展", "500-1500", "high", "museum_history", "用 GRG 或木板仿做传统藻井造型,UV 打印彩绘图案,装饰性强", "modern-material imitation of classical caisson ceiling, UV-printed decorative motif"),
  O(30, "modern", "复合特殊", "仿生山形结构顶", "mountainscape ceiling", "地域/文化/自然", "地域/自然/生态", "600-2500", "high|xhigh", "ethnic_region", "造型构件模拟山顶轮廓或地形剪影,作为地域文化的视觉符号", "sculpted ceiling silhouettes evoking mountain ridges or topographic forms"),

  // ===== 传统古建类 28 =====
  O(31, "traditional", "官式皇家", "方井叠涩藻井", "square-stepped caisson", "神圣/皇家/天圆地方", "皇家文化馆核心位置", "5000-20000", "xhigh", "museum_history|religious", "方井向上逐层叠合内收的传统藻井,顶部圆形或八角形,层层斗拱沥粉贴金,体现天圆地方宇宙观", "traditional Chinese caisson with square base stepping upward to round or octagonal apex, layered dougong brackets with gilded relief"),
  O(32, "traditional", "官式皇家", "斗八藻井", "eight-rafter caisson", "神圣/八方汇聚", "宗教/皇家礼制空间", "8000-25000", "xhigh", "religious|museum_history", "八角形藻井,八根斜枋向中心汇聚,中心置莲花或团龙浮雕,沥粉贴金", "octagonal caisson with eight ribs converging to central lotus or coiled dragon medallion, polychrome with gold leaf"),
  O(33, "traditional", "官式皇家", "盘龙藻井(故宫式)", "coiled dragon caisson", "皇权/最高规格", "皇家文化馆镇馆位", "15000-50000", "xhigh", "museum_history", "藻井中心高浮雕蟠龙吐珠,龙口含轩辕镜,皇权最高规格,沥粉贴金朱漆", "caisson centered with high-relief coiled dragon clutching the Xuanyuan Mirror, supreme imperial grade, gilded vermillion"),
  O(34, "traditional", "官式皇家", "小木作藻井(寺庙式)", "temple wooden caisson", "宗教/精细木作", "寺庙/宗教艺术馆", "8000-30000", "xhigh", "religious", "纯木雕拼接的小木作藻井,层次细密层层斗拱,典型佛教寺庙规制", "finely-carved wooden caisson with intricate layered dougong, Buddhist temple craftsmanship"),
  O(35, "traditional", "官式皇家", "海墁藻井(满铺彩绘)", "overall-painted caisson", "装饰/华丽/连续", "寺庙/园林正殿", "3000-10000", "high|xhigh", "religious|garden", "藻井表面满铺彩绘图案,无明显层叠结构,以连续彩画为视觉主导", "caisson with continuous overall painted ornamentation, decorative emphasis over structural layering"),
  O(36, "traditional", "官式皇家", "平棋天花(宋式)", "Song-style coffered ceiling", "规整/典雅/官式", "宋式仿古/官式礼仪", "1500-5000", "high", "museum_history", "方格网状木骨架天花,每方格内绘有传统纹样图案,典型宋《营造法式》做法", "Song dynasty coffered ceiling with square wooden grid, each panel painted with traditional motif"),
  O(37, "traditional", "官式皇家", "平闇天花(唐宋式)", "small-grid coffered ceiling", "古朴/密致/唐宋韵", "唐风/宋风仿古/佛教殿堂", "2000-6000", "high", "museum_history|religious", "密集小方格天花,格子尺寸较小排列密布,典型唐宋木构殿堂规制", "densely-gridded small-square coffered ceiling, characteristic of Tang-Song timber architecture"),
  O(38, "traditional", "官式皇家", "彻上明造(抬梁式)", "exposed post-and-beam frame", "雄浑/力量/结构美", "寺庙/宗祠/戏台", "3000-15000", "xhigh", "religious|folk", "完全暴露的抬梁式屋架,柱上架梁梁上立柱层层叠加,可配苏式彩画或不施彩", "fully exposed post-and-beam timber frame, layered beam-on-column structure with optional polychrome painting"),
  O(39, "traditional", "官式皇家", "彻上明造(穿斗式)", "exposed column-tie frame", "轻盈/南方/结构感", "南方民居/祠堂/戏台", "2500-12000", "high|xhigh", "folk|opera", "穿斗式木构暴露,柱直接顶檩柱间穿枋连接,南方典型结构", "exposed column-tie wooden framework with through-tying beams, southern Chinese vernacular structure"),
  O(40, "traditional", "官式皇家", "卷棚顶(室内)", "rolled-roof interior", "柔和/园林/雅致", "园林会客厅/新中式茶室", "2000-6000", "mid|high", "garden|tea_wine", "天花做成连续弧形卷棚状,无脊,曲面优美,园林雅致", "continuous arched rolled-roof interior ceiling without ridge, elegant curved form"),
  O(41, "traditional", "官式皇家", "和玺彩画天花", "Hexi-style polychrome ceiling", "最高等级/皇家", "宫殿正殿/皇家展馆", "5000-20000", "high|xhigh", "museum_history", "最高等级和玺彩画,金龙金凤纹样,沥粉贴金工艺,青绿主色配朱红", "highest-grade Hexi polychrome painting with gilded dragons and phoenixes, azurite-green base with vermillion"),
  O(42, "traditional", "官式皇家", "旋子彩画天花", "Xuanzi polychrome ceiling", "中级/规整", "一般官式建筑", "2500-8000", "high", "museum_history", "中等级旋子彩画,以旋花为母题,几何化图案,青绿主色", "mid-grade Xuanzi polychrome with rotating-flower motif, geometric repetition, azurite-green palette"),
  O(43, "traditional", "官式皇家", "苏式彩画天花", "Suzhou-style polychrome ceiling", "文人/自由/雅致", "园林/住宅/雅集空间", "2000-6000", "high", "garden|literary", "最自由的苏式彩画,绘山水花鸟人物故事,文人园林雅趣", "free-form Suzhou-style polychrome with landscape, bird-and-flower, and narrative paintings"),
  O(44, "traditional", "徽州皖南", "徽派月梁彻上明造", "Hui-style crescent-beam frame", "雄健/文人/徽派精雕", "徽州文化馆/宗祠/新中式", "5000-20000", "high|xhigh", "folk|literary", "徽派建筑彻上明造,标志性月梁(微弯如月)与冬瓜梁,雀替与梁柱满布精细木雕", "Hui-style exposed frame with signature crescent (yueliang) and winter-melon beams, intricate wood carving on brackets"),
  O(45, "traditional", "苏州江南", "船篷轩(苏式)", "Suzhou boat-canopy interior", "精巧/雅致/园林韵", "苏式茶馆/园林/文学馆", "5000-25000", "mid|high", "garden|tea_wine|literary", "苏州民居标志性船篷轩,顶部弧形如船篷,精细苏作木工,雅致园林韵味", "signature Suzhou boat-canopy ceiling with curved canopy form, refined Su-style carpentry"),
  O(46, "traditional", "苏州江南", "菱角轩 / 海棠轩", "Suzhou diamond/begonia variant", "精巧/几何/江南", "高端苏式仿古/园林", "6000-25000", "mid|high", "garden|literary", "苏州七大轩中的菱角形或海棠花瓣形天花变体,几何折面或花瓣曲面,精雕苏作", "Suzhou diamond-angle or begonia-petal ceiling variant, geometric facets or petal curves"),
  O(47, "traditional", "北方民居", "椽子木望板顶", "northern rafter-and-board ceiling", "质朴/北方民居/年代感", "四合院主题/京味文化", "800-2500", "mid|high", "folk", "裸露椽子加木望板天花,望板下贴白纸或裱糊作,典型北方民居", "exposed wooden rafters with plank ceiling above, paper-pasted finish typical of northern Chinese vernacular"),
  O(48, "traditional", "福建客家", "土楼密椽木构顶", "Fujian tulou rafter ceiling", "原始/地域/力量", "客家文化/土楼主题", "1500-5000", "high|xhigh", "folk|ethnic_region", "福建土楼内部环形木构,密集裸露椽子辐射排列,极具地域辨识度", "circular Fujian tulou interior with densely-arrayed exposed wooden rafters radiating outward"),
  O(49, "traditional", "岭南广府", "岭南木雕花罩 + 灰塑", "Lingnan carved screen + plaster", "南国/海洋/广府韵", "岭南文化/广府/潮汕", "3000-10000", "mid|high", "folk|ethnic_region", "岭南民居室内木雕花罩天花,配灰塑工艺装饰,镬耳形封火山墙外露", "Lingnan carved wooden screen ceiling with plaster relief decoration, traditional Cantonese vernacular"),
  O(50, "traditional", "川西", "穿斗式 + 编竹夹泥顶", "Sichuan column-tie + bamboo-clay", "轻盈/地域/四川民居", "川西文化/巴蜀民俗", "1500-5000", "mid|high", "folk|ethnic_region", "川西汉族民居穿斗式木构,纤细柱梁配编竹夹泥墙,典型巴蜀地域", "Sichuan column-tie timber frame with bamboo-and-clay infill, characteristic regional vernacular"),
  O(51, "traditional", "江南水乡", "蛎壳半透 + 木望板", "oyster-shell window + plank ceiling", "江南/温润/水乡", "江南文化/运河/水乡", "1500-4500", "mid|high", "folk", "江南水乡民居木望板天花,配蛎壳半透窗形成柔光,温润水乡氛围", "Jiangnan plank ceiling with translucent oyster-shell windows providing diffused water-town light"),
  O(52, "traditional", "黄土陕北", "窑洞拱券砖顶", "cave-dwelling brick vault", "厚重/土地/地域", "黄土文化/陕北/窑洞", "1500-5000", "mid|high", "folk|ethnic_region", "窑洞标志性筒拱砖砌或土筑天花,极厚墙体形成天然恒温空间", "cave-dwelling barrel-vault ceiling in brick or rammed earth, thick walls for natural thermal mass"),
  O(53, "traditional", "蒙古草原", "蒙古包乌尼 + 套瑙", "Mongolian yurt rafter + crown", "游牧/放射/自由", "蒙古文化/草原民俗", "1500-5000", "mid|high", "ethnic_region", "蒙古包圆形帐篷顶,放射状椽子(乌尼)汇聚到顶圈(套瑙)形成天窗", "Mongolian yurt with radial wooden rafters converging at central skylight ring"),
  O(54, "traditional", "藏区", "藏式木梁 + 八宝彩绘", "Tibetan beam + auspicious symbols", "宗教/高原/神圣", "藏文化/宗教/高原民俗", "2500-10000", "high", "religious|ethnic_region", "藏式建筑木梁椽子配阿嘎土天花,梁柱满布八宝吉祥彩绘", "Tibetan timber beams with arga-earth ceiling, beams painted with Eight Auspicious Symbols"),
  O(55, "traditional", "云南傣族", "傣族竹楼竹篾编织顶", "Dai bamboo woven ceiling", "热带/原始/轻盈", "云南/傣族/热带生态", "1000-3500", "mid|high", "ethnic_region", "傣族干栏式建筑竹编结构顶,通风良好,热带原始氛围", "Dai stilt-house woven bamboo ceiling, well-ventilated tropical vernacular"),
  O(56, "traditional", "园林室内", "园林轩榭借景顶", "garden pavilion borrowing-view ceiling", "园林/借景/空灵", "园林文化/苏州园林", "4000-15000", "mid|high", "garden", "园林建筑轩榭船篷轩配合\"借景\",曲面引导视线向外", "Chinese garden pavilion arched ceiling guiding views outward to borrowed scenery"),
  O(57, "traditional", "园林室内", "漏窗 / 花窗天花", "lattice-pattern ceiling", "虚实/东方/园林", "园林/文人/新中式茶馆", "1500-4500", "mid|high", "garden|tea_wine|literary", "传统漏窗或花窗图案放大用于天花,内透自然光或人工光,虚实相生", "enlarged Chinese lattice patterns adapted as ceiling, with light filtering through openwork motifs"),
  O(58, "traditional", "宗教特殊", "伊斯兰钟乳拱顶", "Islamic muqarnas vault", "神圣/几何/伊斯兰", "回族/维吾尔族/伊斯兰文明", "5000-20000", "high|xhigh", "religious|ethnic_region", "伊斯兰建筑钟乳石状装饰拱顶(muqarnas),复杂几何蜂窝结构与拼花", "Islamic muqarnas honeycomb vault with intricate geometric tilework, sacred architecture"),

  // ===== 仿古演绎类 10 =====
  O(59, "neo", "结构仿古", "GRG 仿木结构梁", "GRG faux-timber beams", "仿古轻量/可大跨度", "中型仿古文化馆", "800-2000", "high", "museum_history|literary", "GRG 预制成传统木梁形态,表面做木纹漆,视觉如实木造价为 1/3,可大跨度", "GRG-precast beams imitating traditional timber with wood-grain finish, structural lightweight"),
  O(60, "neo", "结构仿古", "钢架包木皮仿梁", "steel core with wood veneer beams", "仿古实体感强/承重", "大型仿古文化馆/宗祠", "1200-3500", "high|xhigh", "museum_history|religious", "钢结构主梁外包实木皮饰面,承重与美学分离,大跨度仿古效果", "steel structural beams wrapped in solid wood veneer, separating load-bearing from aesthetic"),
  O(61, "neo", "抽象演绎", "现代抽象藻井", "modern abstract caisson", "东方意象/当代/新中式", "新中式文化馆/企业", "1500-5000", "high", "museum_history|corp|literary", "保留传统藻井\"层层向上收顶\"逻辑,造型几何化抽象化,铝板或木饰面,新中式", "modern abstract caisson preserving the upward-tapering logic of tradition in clean geometry"),
  O(62, "neo", "抽象演绎", "光绘藻井(灯光勾勒)", "light-traced caisson", "极简东方/数字", "数字文化/当代东方", "500-1200", "high", "literary|contemp_art", "不做实体藻井,只用线性灯具在天花上勾勒藻井轮廓线条,极简东方意象", "light lines tracing caisson outline on flat ceiling, minimalist eastern essence"),
  O(63, "neo", "抽象演绎", "木条 + 古典纹样投影", "wood slats + projected motifs", "文化/当代/可变", "文学/古代文明数字/非遗", "1200-3500", "high", "literary|folk", "现代木条线性顶配合投影叠加古典回纹云纹图案,虚实结合,内容可换", "wood slat ceiling overlaid with projected classical motifs (key fret, cloud pattern), dynamic content"),
  O(64, "neo", "抽象演绎", "解构式斗拱装置", "deconstructed dougong installation", "文化符号/解构主义", "建筑文化/当代东方/秀场", "2000-8000", "high|xhigh", "contemp_art|museum_history", "传统斗拱被解构、放大、艺术化,悬挂在天花作为装置艺术,文化符号当代演绎", "deconstructed and magnified traditional dougong brackets suspended as ceiling art installation"),
  O(65, "neo", "抽象演绎", "抽象云纹 / 水纹软膜", "abstract cloud/wave membrane", "东方/当代/流动", "新中式茶馆/品牌", "600-1500", "mid|high", "tea_wine|corp", "软膜天花做出抽象云纹水波纹中国传统纹样造型,内打光,东方当代", "stretched membrane ceiling shaped in abstract cloud or wave motifs, backlit, oriental modern"),
  O(66, "neo", "数字融合", "传统藻井 + LED 屏融合", "classical caisson + LED screen", "传统结构+数字内容", "皇家数字馆/文创品牌", "3000-10000", "high|xhigh", "museum_history|corp", "传统造型藻井中心嵌 LED 圆屏,播放动态龙凤星空纹样,传统与数字融合", "classical caisson with central circular LED screen displaying dragons, phoenixes, stars"),
  O(67, "neo", "数字融合", "UV 打印仿古彩画", "UV-printed faux polychrome", "仿古装饰/可控成本", "中预算仿古馆/文化", "500-1500", "mid|high", "museum_history", "UV 打印加哑光膜在石膏板上模拟和玺旋子苏式彩画,比手工便宜 80%", "UV-printed faux classical polychrome painting on gypsum ceiling, cost-efficient imitation"),
  O(68, "neo", "抽象演绎", "木格栅 + 半透灯片诗页", "wood lattice + lit poetry panels", "文人/诗意/东方", "文学/书法/茶/新中式", "800-2500", "mid|high", "literary|tea_wine", "密集木格栅内嵌半透灯片,灯片可印古诗书法纹样,形成光的诗页", "wooden lattice ceiling with embedded translucent panels printed with classical poetry or calligraphy"),
];

export const CEILING_CATEGORIES: { id: "all" | CeilingCat; label: string }[] = [
  { id: "all", label: "全部" },
  { id: "modern", label: "现代当代" },
  { id: "traditional", label: "传统古建" },
  { id: "neo", label: "仿古演绎" },
];

// 单选组（顶部造型），供面板与通用 AI 智能匹配复用。
export const CEILING_GROUPS: MatchGroup[] = [
  { field: "ceil", title: "顶部造型", max: 1, options: CEILING_OPTIONS },
];

const BY_ID: Record<string, CeilingOption> = Object.fromEntries(CEILING_OPTIONS.map((o) => [o.id, o]));
export function findCeilingOption(id: string): CeilingOption | undefined {
  return BY_ID[id];
}

// ─── Types ──────────────────────────────────────────────────────────────────
// 顶部设计「只划分到单元」：每个单元一套顶部造型，单元下各子分区共享，
// 保持空间顶面整体连贯（06 拼接时各子分区延续所属单元的顶部设计）。

export interface CeilingState {
  ceil: string[]; // 单选（数组以兼容通用匹配结构）
  custom?: string;
}

// 单元节点即顶部设计本身（不再下钻子分区）。
export type UnitCeilingNode = CeilingState;

export interface AreaCeilingNode {
  units: Record<string, UnitCeilingNode>;
}

export interface CeilingDesignConfig {
  areas: Record<string, AreaCeilingNode>;
  materials?: UploadedMaterial[];
}

const EMPTY_UNIT: CeilingState = { ceil: [] };

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function buildDefaultCeilingDesignConfig(curationData: CurationData | null | undefined): CeilingDesignConfig {
  const areas = curationData?.areas ?? [];
  const result: Record<string, AreaCeilingNode> = {};
  for (const area of areas) {
    const units: Record<string, UnitCeilingNode> = {};
    for (const unit of area.units ?? []) {
      units[unit.id] = { ...EMPTY_UNIT };
    }
    result[area.id] = { units };
  }
  return { areas: result };
}

// 注入 06【顶部设计】：取所选造型的中文 prompt（结构+材质+造型+照明+氛围）+ 自定义。
export function formatCeilingForPrompt(state: CeilingState): string {
  const parts: string[] = [];
  const opt = state.ceil?.[0] ? findCeilingOption(state.ceil[0]) : undefined;
  if (opt) parts.push(`${opt.label}：${opt.zh}`);
  if (state.custom?.trim()) parts.push(`自定义: ${state.custom.trim()}`);
  return parts.join(" | ");
}

// 层高 cm → 蓝本档位 low(<3m)/mid(3-4.5m)/high(4.5-6m)/xhigh(>6m)。
export function ceilingHeightTier(cm: number): "low" | "mid" | "high" | "xhigh" {
  if (cm < 300) return "low";
  if (cm < 450) return "mid";
  if (cm <= 600) return "high";
  return "xhigh";
}

// 确定性「层高适配」建议：返回适配该层高档的造型 id 集合（用于面板角标）。
export function recommendCeilingIds(ceilingHcm: number): Set<string> {
  const tier = ceilingHeightTier(ceilingHcm);
  return new Set(CEILING_OPTIONS.filter((o) => o.h.split("|").includes(tier)).map((o) => o.id));
}

export function countCeilingSelections(config: CeilingDesignConfig): number {
  let count = 0;
  for (const area of Object.values(config.areas)) {
    for (const unit of Object.values(area.units)) {
      count += unit.ceil?.length ?? 0;
    }
  }
  return count;
}

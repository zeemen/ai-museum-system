import { NextRequest, NextResponse } from "next/server";
import { db, Project } from "@/lib/db";
import { errorMessage } from "@/lib/errors";

// Pre-defined expert mock data area structures for auto-generating zones
const DEFAULT_AREAS: { [key: string]: Array<{ title: string; theme: string; content: string }> } = {
  m1: [
    { title: "序厅：湾区呼吸", theme: "城市是一个生命体", content: "通过巨大的浮雕艺术格栅配合呼吸灯光与舒缓音效，将观众引入湾区地貌的宏观演进中。" },
    { title: "第一单元：现实与阵痛", theme: "拥挤、碳排与通勤焦虑", content: "暗场空间，高密度错落投影箱体表现通勤、能耗、噪音等现实痛点，触发反思情绪。" },
    { title: "第二单元：数字新脑", theme: "算法与人工智能的城市重构", content: "亮场科技感，弧形数据环幕配合触控沙盘，观众可互动调配湾区的绿电比例与自动驾驶路线。" },
    { title: "第三单元：蔚蓝湾区", theme: "零碳未来剧场", content: "全馆的高潮，全沉浸三折幕巨幕剧场，演示2050年湾区绿意森林与深海共生的震撼景象。" },
    { title: "尾厅：你眼中的明日", theme: "我们的未来问答", content: "白色温润留白空间，设AI意图生成墙，观众输入对未来的一个愿望，大屏幕上实时生成其定制城市人格。" }
  ],
  m2: [
    { title: "序厅：泥土的誓言", theme: "大地的泥土是器物的开始", content: "暗场微光，粗糙夯土质感墙面，配合泥土泥沙塑形投影，地面散发泥土自然清香。" },
    { title: "第一单元：烈火淬炼", theme: "1300度的窑火之变", content: "暗红色熔岩光效，仿真砖墙窑炉通道，投影模拟窑炉火焰升腾，热风感微环境系统。" },
    { title: "第二单元：匠人之手", theme: "指尖的拉坯艺术", content: "半敞开暖色原木质感，设置多组全息双手拉坯装置，观众可将手放上模拟拉坯塑形。" },
    { title: "第三单元：青花升华", theme: "极品青花瓷器阵列", content: "明亮极简东方留白，巨大悬浮的半透明青花瓷盘矩阵，灯光缓慢起伏，高雅静谧。" },
    { title: "尾厅：破裂与永恒", theme: "碎瓷片拼贴时间墙", content: "温暖光线，上万块古瓷片拼贴的历史背景墙，观众可拾取一块感应瓷片，在大屏读出其年代故事。" }
  ],
  m3: [
    { title: "序厅：光之源起", theme: "人类对能量的无尽追逐", content: "漆黑空间只有一束天窗光，烘托原始火种的微光与静谧。" },
    { title: "第一单元：燃烧的引擎", theme: "蒸汽机与碳基工业革命", content: "密闭网格钢架与齿轮，机械震动感配合蒸汽轰鸣，展现煤炭和石油重塑文明。" },
    { title: "第二单元：生态代价", theme: "融化的冰川与沉重的大气", content: "蓝色光斑渐变红灰，天花板冰川造型缓缓融化，视觉警醒低碳的必要性。" },
    { title: "第三单元：零碳未来", theme: "风光储一体化多维沙盘", content: "高亮白场，流线型曲面墙，观众可通过手势操作调配新能源的风能与光伏发电系统。" },
    { title: "尾厅：绿色呼吸", theme: "记录我的低碳旅程", content: "绿植垂吊墙配合漫反射暖白光，印刻观众的绿色宣言。" }
  ]
};

export async function GET(req: NextRequest) {
  try {
    const list = db.getProjects();
    return NextResponse.json(list);
  } catch (err: unknown) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}

interface CreateProjectBody {
  name?: string;
  scale?: string;
  restrictions?: string;
  exhibitionArea?: string;
  tempArea?: string;
  functionalArea?: string;
  budget?: string;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as CreateProjectBody;
    const { name, scale, restrictions, exhibitionArea, tempArea, functionalArea, budget } = body;

    if (!name) {
      return NextResponse.json({ error: "Name is required." }, { status: 400 });
    }

    // Generic placeholder areas — will be replaced when curation agent runs
    const areas: Project["areas"] = [
      { id: "area_1", title: "序厅", theme: "空间序言与世界观定位", content: "待策划大纲生成后填充。" },
      { id: "area_2", title: "第一展区", theme: "展示大纲 1", content: "待策划大纲生成后填充。" },
      { id: "area_3", title: "第二展区", theme: "展示大纲 2", content: "待策划大纲生成后填充。" },
      { id: "area_4", title: "尾厅", theme: "总结回甘与情感升华", content: "待策划大纲生成后填充。" },
    ];

    const newProject: Project = {
      id: `proj_${Date.now()}`,
      name,
      type: "",
      theme: "",
      scale: scale || "",
      style: "",
      areaCount: areas.length,
      areas,
      restrictions: restrictions || "",
      status: "parsing",
      createdAt: new Date().toISOString(),
      sourceDocTypes: [],
      exhibitionArea: exhibitionArea || "",
      tempArea: tempArea || "",
      functionalArea: functionalArea || "",
      budget: budget || "",
    };

    // Save project
    db.saveProject(newProject);

    // Auto initialize dummy parsing tasks
    db.saveTask({
      id: `task_${newProject.id}_parsing`,
      projectId: newProject.id,
      stage: "parsing",
      status: "done",
      logs: ["文件资产检索成功", "招标文件核心解析成功", "建议展示区域数量：5", "提取核心设计约束：绿色低碳"],
      updatedAt: new Date().toISOString()
    });

    return NextResponse.json(newProject);
  } catch (err: unknown) {
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 });
  }
}

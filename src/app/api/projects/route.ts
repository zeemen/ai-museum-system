import { NextRequest, NextResponse } from "next/server";
import { db, Project } from "@/lib/db";
import { getSession } from "@/lib/session";
import { canAccessProject } from "@/lib/authz";
import { errorMessage } from "@/lib/errors";

export async function GET() {
  try {
    const session = await getSession();
    if (!session.userId) {
      return NextResponse.json({ error: "未登录" }, { status: 401 });
    }
    // 与 authorizeProject 共用同一个判定，避免列表能看见、详情打不开（或反之）。
    const list = db.getProjects().filter((p) => canAccessProject(p, session));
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
    const session = await getSession();
    if (!session.userId) {
      return NextResponse.json({ error: "未登录" }, { status: 401 });
    }

    const body = (await req.json()) as CreateProjectBody;
    const { name, scale, restrictions, exhibitionArea, tempArea, functionalArea, budget } = body;

    if (!name) {
      return NextResponse.json({ error: "Name is required." }, { status: 400 });
    }

    // Generic placeholder areas — will be replaced when curation agent runs
    const areas: Project["areas"] = [
      { id: "area_1", title: "序厅", theme: "空间序言与世界观定位", content: "待策划大纲生成后填充。" },
      { id: "area_2", title: "第一部分", theme: "展示大纲 1", content: "待策划大纲生成后填充。" },
      { id: "area_3", title: "第二部分", theme: "展示大纲 2", content: "待策划大纲生成后填充。" },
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
      createdBy: session.userId,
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

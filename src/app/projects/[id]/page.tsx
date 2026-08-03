"use client";

import React, { useState, useEffect, use } from "react";
import Link from "next/link";
import {
  ArrowLeft, Loader2, FileText, CheckCircle2,
  Lock, Download, Star,
  ListOrdered, LayoutGrid, Sparkles, FileSpreadsheet, AlertCircle,
  Settings2, ChevronDown, Palette, Type, DoorOpen
} from "lucide-react";
import CurationConfigPanel, { CurationConfig } from "@/components/CurationConfigPanel";
import ProjectInfoPanel from "@/components/ProjectInfoPanel";
import ProjectFilesPanel, { UploadedFile } from "@/components/ProjectFilesPanel";
import RunParamsPanel, { RunModels, runModelsConfigured } from "@/components/RunParamsPanel";
import CurationOutlineEditor, { CurationOutlineData } from "@/components/CurationOutlineEditor";
import SpaceDesignPanel from "@/components/SpaceDesignPanel";
import SpaceEnvironmentPanel from "@/components/SpaceEnvironmentPanel";
import DisplayStylePanel from "@/components/DisplayStylePanel";
import TitleDesignPanel from "@/components/TitleDesignPanel";
import PromptIntegrationPanel from "@/components/PromptIntegrationPanel";
import type { TitleDesignConfig, TitleView } from "@/lib/titleBoardOptions";
import { buildDefaultTitleDesignConfig } from "@/lib/titleBoardOptions";
import PrefaceDesignPanel from "@/components/PrefaceDesignPanel";
import type { PrefaceDesignConfig } from "@/lib/prefaceDesignOptions";
import { buildDefaultPrefaceDesignConfig } from "@/lib/prefaceDesignOptions";
import { DisciplineId, DISPLAY_DISCIPLINES } from "@/lib/spaceDisciplines";
import type { SpSynthResult } from "@/lib/promptSubPartitionRunner";
import UserHeader from "@/components/UserHeader";
import AgentMonitorPanel from "@/components/AgentMonitorPanel";
import type { CameraAngleId, ResolutionId, SpaceOut } from "@/lib/promptAssembler";
import { effectiveSubPartitions } from "@/lib/effectiveSubPartitions";
import type { AreaSizeConfig } from "@/lib/areaSizeTypes";
import { buildDefaultAreaSizeConfig } from "@/lib/areaSizeTypes";
import type { SpaceConditionConfig } from "@/lib/spaceConditionOptions";
import { buildDefaultSpaceConditionConfig } from "@/lib/spaceConditionOptions";
import type { ArchConditionConfig } from "@/lib/archConditionOptions";
import { buildDefaultArchConditionConfig } from "@/lib/archConditionOptions";
import type { ExhibitionStyleConfig } from "@/lib/exhibitionStyleOptions";
import { buildDefaultExhibitionStyleConfig, guessCategoryId, guessSubtypeCn } from "@/lib/exhibitionStyleOptions";
import type { ExhibitItemConfig } from "@/lib/exhibitItemOptions";
import { buildDefaultExhibitItemConfig } from "@/lib/exhibitItemOptions";
import type { WallDesignConfig } from "@/lib/wallDesignOptions";
import { buildDefaultWallDesignConfig } from "@/lib/wallDesignOptions";
import type { GraphicDesignConfig } from "@/lib/graphicDesignOptions";
import { buildDefaultGraphicDesignConfig } from "@/lib/graphicDesignOptions";
import type { CeilingDesignConfig } from "@/lib/ceilingDesignOptions";
import { buildDefaultCeilingDesignConfig } from "@/lib/ceilingDesignOptions";
import type { LightingDesignConfig } from "@/lib/lightingDesignOptions";
import { buildDefaultLightingDesignConfig } from "@/lib/lightingDesignOptions";
import type { MultimediaDesignConfig } from "@/lib/multimediaDesignOptions";
import { buildDefaultMultimediaDesignConfig } from "@/lib/multimediaDesignOptions";
import type { CurationData, CurationArea } from "@/lib/curationTypes";
import type { Project, AgentTask, AgentOutput, FileAsset } from "@/lib/db";
import { errorMessage } from "@/lib/errors";

/**
 * Curation output as read from the DB. Either the structured {@link CurationData}
 * (current schema) or a legacy outline shape with `curation_outline` /
 * `content_outline`. All fields optional so both branches narrow safely.
 */
interface CurationOut extends CurationData {
  curation_outline?: { location?: string; philosophy?: string };
  content_outline?: Array<{
    area_id: string;
    area_title: string;
    area_theme: string;
    area_content: string;
    units?: Array<{ title: string; sub_partitions?: string[] }>;
  }>;
}

/** Untrusted SSE event payload parsed from a streaming response. */
interface StreamEvent {
  type?: string;
  text?: string;
  msg?: string;
  config?: unknown;
  areas?: unknown;
  spOutput?: unknown;
  disciplineId?: string;
  key?: string;
  cn?: string;
  en?: string;
  rationale?: string;
  usedLLM?: boolean;
}

/** Untrusted JSON envelope returned by `GET /api/projects/[id]`. */
interface ProjectApiResponse {
  project: Project;
  files?: FileAsset[];
  tasks?: AgentTask[];
  outputs: AgentOutput[];
}

/**
 * A stored output row as surfaced in the version-history panel. Extends
 * {@link AgentOutput} with the optional version-metadata fields the UI reads.
 */
type VersionEntry = AgentOutput & {
  version?: number;
  comment?: string;
  createdAt?: string;
};

/** Attach the per-user 文字/视觉 model selections to a request body (provider+model;
 *  the API key is resolved server-side per provider). */
function attachUserModels(body: Record<string, unknown>, rm: RunModels | null): void {
  if (!rm) return;
  if (rm.text.provider && rm.text.modelName) body.textModel = rm.text;
  if (rm.visual.provider && rm.visual.modelName) body.visualModel = rm.visual;
}

export default function ProjectDashboard({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);

  // States
  const [projectData, setProjectData] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeStage, setActiveStage] = useState<string>("curation"); // 'curation' | 'space_environment' | 'display_design' | 'prompt_integration' | 'export'
  const [runningStage, setRunningStage] = useState<string | null>(null);
  
  // Output editor states
  const [curationOut, setCurationOut] = useState<CurationOut | null>(null);
  const [spaceOut, setSpaceOut] = useState<Record<string, unknown> | null>(null);
  const [areaConfig, setAreaConfig] = useState<AreaSizeConfig | null>(null);
  const [savingAreaConfig, setSavingAreaConfig] = useState(false);
  const [spaceCondition, setSpaceCondition] = useState<SpaceConditionConfig | null>(null);
  const [savingSpaceCondition, setSavingSpaceCondition] = useState(false);
  const [archCondition, setArchCondition] = useState<ArchConditionConfig | null>(null);
  const [savingArchCondition, setSavingArchCondition] = useState(false);
  const [exhibitionStyle, setExhibitionStyle] = useState<ExhibitionStyleConfig | null>(null);
  const [savingExhibitionStyle, setSavingExhibitionStyle] = useState(false);
  const [titleDesignConfig, setTitleDesignConfig] = useState<TitleDesignConfig | null>(null);
  const [savingTitleDesign, setSavingTitleDesign] = useState(false);
  const [titleOptimizingKey, setTitleOptimizingKey] = useState<string | null>(null);
  const [titleOptimizeStreaming, setTitleOptimizeStreaming] = useState("");
  const [titleOptimizeResult, setTitleOptimizeResult] = useState<Record<string, { cn: string; en: string }>>({});
  const [titleAdvising, setTitleAdvising] = useState(false);
  const [titleAdviseRationale, setTitleAdviseRationale] = useState("");
  // 04 序厅设计
  const [prefaceDesignConfig, setPrefaceDesignConfig] = useState<PrefaceDesignConfig | null>(null);
  const [savingPrefaceDesign, setSavingPrefaceDesign] = useState(false);
  const [prefaceAdvising, setPrefaceAdvising] = useState(false);
  const [prefaceAdviseRationale, setPrefaceAdviseRationale] = useState("");
  const [prefaceOptimizing, setPrefaceOptimizing] = useState(false);
  const [prefaceOptimizeStreaming, setPrefaceOptimizeStreaming] = useState("");
  const [prefaceOptimizeResult, setPrefaceOptimizeResult] = useState<{ cn: string; en: string } | null>(null);
  const [synthOut, setSynthOut] = useState<Record<string, SpSynthResult>>({});
  const [synthRunningKey, setSynthRunningKey] = useState<string | null>(null);
  const [synthStreaming, setSynthStreaming] = useState<string>("");
  const [tasks, setTasks] = useState<AgentTask[]>([]);
  const [logs, setLogs] = useState<string[]>([]);

  // Version comparison
  const [showCompare, setShowCompare] = useState(false);
  const [versions, setVersions] = useState<VersionEntry[]>([]);

  // Feedback states
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [issues, setIssues] = useState<string[]>([]);

  // File Assets state
  const [fileList, setFileList] = useState<UploadedFile[]>([]);
  const [uploading, setUploading] = useState(false);

  // Run params (model override from panel)
  const [runParams, setRunParams] = useState<RunModels | null>(null);
  const [savingCuration, setSavingCuration] = useState(false);
  const [, setLastRunStage] = useState<string | null>(null);
  const [streamingText, setStreamingText] = useState<string>("");
  const [runningDiscipline, setRunningDiscipline] = useState<string | null>(null);
  const [globalStyleDesc, setGlobalStyleDesc] = useState<string>("");
  const [savingGlobalStyleDesc, setSavingGlobalStyleDesc] = useState(false);
  const [savingDisciplineOutput, setSavingDisciplineOutput] = useState(false);
  const [exhibitItemConfig, setExhibitItemConfig] = useState<ExhibitItemConfig | null>(null);
  const [savingExhibitItemConfig, setSavingExhibitItemConfig] = useState(false);
  const [matchingDiscipline, setMatchingDiscipline] = useState<string | null>(null);
  const [wallDesignConfig, setWallDesignConfig] = useState<WallDesignConfig | null>(null);
  const [savingWallDesignConfig, setSavingWallDesignConfig] = useState(false);
  const [graphicDesignConfig, setGraphicDesignConfig] = useState<GraphicDesignConfig | null>(null);
  const [savingGraphicDesignConfig, setSavingGraphicDesignConfig] = useState(false);
  const [ceilingDesignConfig, setCeilingDesignConfig] = useState<CeilingDesignConfig | null>(null);
  const [savingCeilingDesignConfig, setSavingCeilingDesignConfig] = useState(false);
  const [lightingDesignConfig, setLightingDesignConfig] = useState<LightingDesignConfig | null>(null);
  const [savingLightingDesignConfig, setSavingLightingDesignConfig] = useState(false);
  const [multimediaDesignConfig, setMultimediaDesignConfig] = useState<MultimediaDesignConfig | null>(null);
  const [savingMultimediaDesignConfig, setSavingMultimediaDesignConfig] = useState(false);

  const isInitialLoad = React.useRef(true);
  const prevCurationUpdatedAtRef = React.useRef<string | null>(null);
  const [curationUpdatedAt, setCurationUpdatedAt] = useState<string | null>(null);

  const fetchProjectData = async () => {
    try {
      const res = await fetch(`/api/projects/${id}`);
      if (!res.ok) throw new Error("Failed to load project details");
      const data = (await res.json()) as ProjectApiResponse;

      setProjectData(data.project);
      setTasks(data.tasks || []);
      const rawFiles: FileAsset[] = data.files || [];
      setFileList(rawFiles.map((f) => ({
        id: f.id,
        name: f.name,
        docTypeLabel: f.docTypeLabel,
        size: f.size,
        url: f.url,
        status: f.status,
        createdAt: f.createdAt,
      })));

      // Load Stage outputs
      const outputs = data.outputs ?? [];
      const byStage = (stage: string): AgentOutput | undefined =>
        outputs.find((o) => o.stage === stage);
      const cur = byStage("curation");
      const sp = byStage("space_design");
      const pr = byStage("prompt_integration");
      const spCfg           = byStage("space_config");
      const spCond          = byStage("space_condition");
      const archCond        = byStage("arch_condition");
      const exhibitItemOut  = byStage("exhibit_item_config");
      const wallDesignOut      = byStage("wall_design_config");
      const graphicDesignOut   = byStage("graphic_design_config");
      const ceilingDesignOut   = byStage("ceiling_design_config");
      const lightingDesignOut    = byStage("lighting_design_config");
      const multimediaDesignOut  = byStage("multimedia_design_config");
      const globalStyleOut       = byStage("global_style_desc");
      const exhibStyleOut        = byStage("exhibition_style");
      const titleDesignOut       = byStage("title_design_config");
      const prefaceDesignOut     = byStage("preface_design_config");

      const curContent = cur ? (cur.content as CurationOut) : null;
      setCurationOut(curContent);
      if (cur) setShowConfigPanel(false);

      // Detect if curation was just regenerated (not first load, and timestamp changed)
      const curUpdatedAt = cur?.updatedAt ?? null;
      const curationJustRegenerated = prevCurationUpdatedAtRef.current !== null && curUpdatedAt !== prevCurationUpdatedAtRef.current;
      prevCurationUpdatedAtRef.current = curUpdatedAt;
      if (curUpdatedAt) setCurationUpdatedAt(curUpdatedAt);

      // Saved curation config (设置) — persisted independently of the generated outline
      const cfgOut = byStage("curation_config");
      const cfgContent = cfgOut?.content as CurationConfig | undefined;

      // Derive structural config from saved output — always update on regeneration.
      // Prefer the generated outline's structure; fall back to the saved config when
      // no outline exists yet. Saved venue/subtype selections are preserved in both cases.
      if (curContent?.areas && Array.isArray(curContent.areas) && (!curationConfig || curationJustRegenerated)) {
        const areas = curContent.areas;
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
      } else if (cfgOut?.content && !curationConfig) {
        setCurationConfig(cfgOut.content as CurationConfig);
      }

      // When curation is regenerated, discard stale space output
      setSpaceOut(curationJustRegenerated ? {} : (sp ? (sp.content as Record<string, unknown>) : {}));
      setSynthOut(curationJustRegenerated ? {} : ((pr?.content as { subPartitions?: Record<string, SpSynthResult> } | undefined)?.subPartitions ?? {}));

      // Area size config: load from DB or build default from curation + project area
      // Skip saved DB record when curation was just regenerated (IDs may have changed)
      if (spCfg?.content && !curationJustRegenerated) {
        setAreaConfig(spCfg.content as AreaSizeConfig);
      } else if (curContent) {
        const totalStr = data.project.exhibitionArea ?? "0";
        const total = parseInt(String(totalStr).replace(/\D/g, "")) || 0;
        setAreaConfig(buildDefaultAreaSizeConfig(curContent, total));
      }

      // Space condition config: load from DB or build default
      if (spCond?.content && !curationJustRegenerated) {
        setSpaceCondition(spCond.content as SpaceConditionConfig);
      } else if (curContent) {
        setSpaceCondition(buildDefaultSpaceConditionConfig(curContent));
      }

      // Arch condition config: load from DB or build default
      if (archCond?.content && !curationJustRegenerated) {
        setArchCondition(archCond.content as ArchConditionConfig);
      } else if (curContent) {
        setArchCondition(buildDefaultArchConditionConfig(curContent));
      }

      // Global「整体风格细节描述」(Stage 03): dedicated output, with migration
      // fallback to the legacy curation-level styleDesc for existing projects.
      setGlobalStyleDesc((globalStyleOut?.content as { text?: string } | undefined)?.text ?? curContent?.styleDesc ?? "");

      // Exhibition style smart-match config (Stage 03): load from DB or build default.
      // Seed museum/theme guesses from project type/theme + selected hall types + outline.
      if (exhibStyleOut?.content && !curationJustRegenerated) {
        setExhibitionStyle(exhibStyleOut.content as ExhibitionStyleConfig);
      } else if (curContent) {
        const guessText = [
          data.project?.type, curContent?.name, curContent?.theme, data.project?.theme,
          [...(cfgContent?.selectedVenues ?? []), ...(cfgContent?.selectedSubtypes ?? [])].join(" "),
        ].filter(Boolean).join(" ");
        const categoryGuess = guessCategoryId(guessText);
        const subtypeGuess = guessSubtypeCn(categoryGuess, guessText);
        setExhibitionStyle(buildDefaultExhibitionStyleConfig(curContent, categoryGuess, subtypeGuess));
      }

      // Title board design config (Stage 04): load from DB if it matches the
      // current per-level schema (sys.level with §2 depth field), else rebuild
      // defaults from curation (migrates pre-depth configs to the master table).
      if ((titleDesignOut?.content as TitleDesignConfig | undefined)?.sys?.level?.part?.depth != null && !curationJustRegenerated) {
        setTitleDesignConfig(titleDesignOut.content as TitleDesignConfig);
      } else if (curContent) {
        setTitleDesignConfig(buildDefaultTitleDesignConfig(curContent));
      }

      // Preface (序厅) design config (Stage 04): load from DB or build default.
      const prefaceMuseumText = `${data.project?.type ?? ""} ${curContent?.name ?? ""} ${curContent?.theme ?? ""} ${data.project?.theme ?? ""}`;
      if ((prefaceDesignOut?.content as PrefaceDesignConfig | undefined)?.type && !curationJustRegenerated) {
        setPrefaceDesignConfig(prefaceDesignOut.content as PrefaceDesignConfig);
      } else if (curContent) {
        setPrefaceDesignConfig(buildDefaultPrefaceDesignConfig(curContent, prefaceMuseumText));
      }

      // Exhibit item config: load from DB or build default
      if (exhibitItemOut?.content && !curationJustRegenerated) {
        setExhibitItemConfig(exhibitItemOut.content as ExhibitItemConfig);
      } else if (curContent) {
        setExhibitItemConfig(buildDefaultExhibitItemConfig(curContent));
      }

      // Wall design config: load from DB or build default
      if (wallDesignOut?.content && !curationJustRegenerated) {
        setWallDesignConfig(wallDesignOut.content as WallDesignConfig);
      } else if (curContent) {
        setWallDesignConfig(buildDefaultWallDesignConfig(curContent));
      }

      // Graphic design config: load from DB or build default
      if (graphicDesignOut?.content && !curationJustRegenerated) {
        setGraphicDesignConfig(graphicDesignOut.content as GraphicDesignConfig);
      } else if (curContent) {
        setGraphicDesignConfig(buildDefaultGraphicDesignConfig(curContent));
      }

      // Ceiling design config: load from DB or build default
      if (ceilingDesignOut?.content && !curationJustRegenerated) {
        setCeilingDesignConfig(ceilingDesignOut.content as CeilingDesignConfig);
      } else if (curContent) {
        setCeilingDesignConfig(buildDefaultCeilingDesignConfig(curContent));
      }

      // Lighting design config: load from DB or build default
      if (lightingDesignOut?.content && !curationJustRegenerated) {
        setLightingDesignConfig(lightingDesignOut.content as LightingDesignConfig);
      } else if (curContent) {
        setLightingDesignConfig(buildDefaultLightingDesignConfig(curContent));
      }

      // Multimedia design config: load from DB or build default
      if (multimediaDesignOut?.content && !curationJustRegenerated) {
        setMultimediaDesignConfig(multimediaDesignOut.content as MultimediaDesignConfig);
      } else if (curContent) {
        setMultimediaDesignConfig(buildDefaultMultimediaDesignConfig(curContent));
      }

      // Auto-jump to appropriate stage on initial page load only
      if (isInitialLoad.current) {
        isInitialLoad.current = false;
        if (data.project.status === "completed") {
          setActiveStage("export");
        } else if (data.project.status === "prompting") {
          setActiveStage("prompt_integration");
        } else if (data.project.status === "designing") {
          setActiveStage("space_environment");
        }
      }

    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjectData();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refetch only when project id changes
  }, [id]);

  // Curation stage config state
  /** 正在补写的那一处的标签；非空表示补写进行中，用于点亮大模型监视窗口。 */
  const [fillingGapLabel, setFillingGapLabel] = useState("");
  const [curationConfig, setCurationConfig] = useState<CurationConfig | null>(null);
  const [savingCurationConfig, setSavingCurationConfig] = useState(false);
  const [showConfigPanel, setShowConfigPanel] = useState(true);


  /**
   * 补写大纲里某一段空缺的正文。
   *
   * 放在页面而不是编辑器里：模型的选择在 runParams 中，编辑器不该知道这些。
   * 只返回文本，写回哪个字段由编辑器决定——这样服务端不必碰未保存的编辑状态。
   */
  const handleFillGap = async (
    level: "area" | "unit" | "sp" | "newUnit",
    context: Record<string, unknown>
  ): Promise<{ text: string; title?: string }> => {
    const label =
      level === "sp" ? `补写组「${context.spTitle ?? ""}」`
      : level === "unit" ? `补写单元「${context.unitTitle ?? ""}」`
      : level === "newUnit" ? `为部分「${context.areaTitle ?? ""}」提议展示单元`
      : `补写部分「${context.areaTitle ?? ""}」`;

    const body: Record<string, unknown> = { level, context };
    attachUserModels(body, runParams);

    setFillingGapLabel(label);
    setStreamingText("");
    setLogs([`${label} 的布展大纲正文…`]);

    try {
      const res = await fetch(`/api/projects/${id}/fill-gap`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}：${(await res.text()).slice(0, 300)}`);

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let result = "";
      let resultTitle: string | undefined;
      let failure = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const payload = line.slice(6).trim();
          if (!payload) continue;
          let event: { type?: string; text?: string; msg?: string; title?: string };
          try { event = JSON.parse(payload); } catch { continue; }

          if (event.type === "log") setLogs((p) => [...p, event.text ?? ""]);
          else if (event.type === "chunk") setStreamingText((p) => p + (event.text ?? ""));
          else if (event.type === "done") { result = event.text ?? ""; resultTitle = event.title; }
          else if (event.type === "error") failure = event.msg ?? "补写失败";
        }
      }

      if (failure) throw new Error(failure);
      if (!result.trim()) {
        // 流正常结束却没拿到 done —— 多半是连接中途断了。说清楚，不要含糊成「空内容」。
        throw new Error("补写流已结束但没有收到结果，可能是连接中断，请重试。");
      }
      return { text: result, title: resultTitle };
    } finally {
      setFillingGapLabel("");
    }
  };

  const handleRunAgent = async (stage: string, config?: CurationConfig) => {
    setRunningStage(stage);
    setLastRunStage(stage);
    setStreamingText("");
    setLogs([`启动 ${stage === "curation" ? "策划" : stage === "display_design" ? "展示设计" : "Prompt集成"} Agent...`, "正在检索知识库方法论...", "组装上下文数据..."]);

    try {
      const body: Record<string, unknown> = { stage };
      if (stage === "curation" && config) {
        body.hallTypes = config.selectedVenues;
        body.hallSubtypes = config.selectedSubtypes;
        body.hallThemes = config.selectedThemes;
        body.areaCount = config.areaCount;
        body.unitCounts = config.unitCounts;
        body.subPartitionCounts = config.subPartitionCounts;
        body.autoStructure = config.autoStructure ?? false;
        if (config.useExisting && config.existingOutline?.trim()) {
          body.existingOutline = config.existingOutline;
          body.reviseWeight = config.reviseWeight ?? 30;
        }
      }
      attachUserModels(body, runParams);

      const res = await fetch(`/api/projects/${id}/run-agent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        throw new Error(await res.text());
      }

      // Parse SSE stream
      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let stopReading = false;

      while (!stopReading) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const data = line.slice(6).trim();
          if (!data) continue;

          let event: StreamEvent;
          try { event = JSON.parse(data); } catch { continue; }

          if (event.type === "log") {
            setLogs((prev) => [...prev, event.text]);
          } else if (event.type === "chunk") {
            setStreamingText((prev) => prev + event.text);
          } else if (event.type === "done") {
            setLogs((prev) => [...prev, "完成！"]);
          } else if (event.type === "error") {
            setLogs((prev) => [...prev, `任务运行失败: ${event.msg}`]);
            stopReading = true;
            break;
          }
        }
      }

      setShowConfigPanel(false);
      await fetchProjectData();
    } catch (err: unknown) {
      setLogs((prev) => [...prev, `任务运行失败: ${errorMessage(err)}`]);
    } finally {
      setRunningStage(null);
    }
  };

  const runDisciplineSSE = async (disciplineId: DisciplineId, override?: RunModels) => {
    setRunningDiscipline(disciplineId);
    setStreamingText("");
    setLastRunStage(disciplineId === "master_design" ? "space_environment" : "display_design");
    setLogs(prev => [...prev, `[${disciplineId}] 子Agent 启动...`]);

    try {
      const body: Record<string, unknown> = { disciplineId };
      if (areaConfig) body.areaConfig = areaConfig;
      if (spaceCondition) body.spaceCondition = spaceCondition;
      if (archCondition) body.archCondition = archCondition;
      if (globalStyleDesc.trim()) body.styleDescText = globalStyleDesc.trim();
      if (exhibitItemConfig) body.exhibitConfig = exhibitItemConfig;
      if (wallDesignConfig) body.wallConfig = wallDesignConfig;
      if (graphicDesignConfig) body.graphicConfig = graphicDesignConfig;
      if (lightingDesignConfig) body.lightingConfig = lightingDesignConfig;
      if (multimediaDesignConfig) body.multimediaConfig = multimediaDesignConfig;
      attachUserModels(body, override ?? null);
      const res = await fetch(`/api/projects/${id}/run-space-subagent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(await res.text());

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "", stop = false;

      while (!stop) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          let event: StreamEvent;
          try { event = JSON.parse(line.slice(6)); } catch { continue; }
          if (event.type === "log")   setLogs(p => [...p, event.text]);
          else if (event.type === "chunk") setStreamingText(p => p + event.text);
          else if (event.type === "done") {
            setSpaceOut((p) => ({ ...p, [event.disciplineId as string]: event.areas }));
            setLogs(p => [...p, `[${disciplineId}] 完成！`]);
          } else if (event.type === "error") {
            setLogs(p => [...p, `[${disciplineId}] 失败: ${event.msg}`]);
            stop = true; break;
          }
        }
      }
    } catch (err: unknown) {
      setLogs(p => [...p, `[${disciplineId}] 错误: ${errorMessage(err)}`]);
    } finally {
      setRunningDiscipline(null);
    }
  };

  const handleRunDiscipline = (disciplineId: DisciplineId, override?: RunModels) => {
    runDisciplineSSE(disciplineId, override);
  };

  const handleRunAllDisciplines = async (override?: RunModels) => {
    for (const d of DISPLAY_DISCIPLINES) {
      await runDisciplineSSE(d.id, override);
    }
  };

  // ── Stage 05: per-subpartition LLM 合成 (SSE) ──
  const runSpSynthSSE = async (areaId: string, unitId: string, spId: string, cameraAngle: CameraAngleId, resolution: ResolutionId, aspectRatio: string) => {
    const key = `${areaId}/${unitId}/${spId}`;
    setSynthRunningKey(key);
    setSynthStreaming("");
    setLogs(prev => [...prev, `[${key}] Prompt 合成启动...`]);
    // 供「全项目 AI 合成」汇总：批量跑几十个组时，失败不能只躺在日志里滚过去。
    let succeeded = false;
    let failure: string | undefined;
    try {
      const body: Record<string, unknown> = { areaId, unitId, spId, cameraAngle, resolution, aspectRatio };
      attachUserModels(body, runParams);
      const res = await fetch(`/api/projects/${id}/run-prompt-sp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok || !res.body) throw new Error(await res.text());

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let stop = false;
      while (!stop) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          let event: StreamEvent;
          try { event = JSON.parse(line.slice(6)); } catch { continue; }
          if (event.type === "log") setLogs(p => [...p, event.text]);
          else if (event.type === "chunk") setSynthStreaming(p => p + event.text);
          else if (event.type === "done") {
            setSynthOut(p => ({ ...p, [event.key as string]: event.spOutput as SpSynthResult }));
            setLogs(p => [...p, `[${key}] 合成完成`]);
            succeeded = true;
          } else if (event.type === "error") {
            setLogs(p => [...p, `[${key}] 失败: ${event.msg}`]);
            failure = String(event.msg);
            stop = true; break;
          }
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setLogs(p => [...p, `[${key}] 错误: ${msg}`]);
      failure = msg;
    } finally {
      setSynthRunningKey(null);
      setSynthStreaming("");
    }

    return { key, ok: succeeded, error: failure };
  };

  const handleSynthAll = async (cameraAngle: CameraAngleId, resolution: ResolutionId, aspectRatio: string) => {
    const areas: CurationArea[] = curationOut?.areas ?? [];
    const targets = areas.flatMap(a =>
      (a.units ?? []).flatMap(u =>
        effectiveSubPartitions(u).map(sp => ({ areaId: a.id, unitId: u.id, spId: sp.id }))
      )
    );

    if (targets.length === 0) return;
    setLogs(p => [...p, `全项目 AI 合成开始，共 ${targets.length} 个组`]);

    // 保持逐组串行：单组内部已经四个平台并行发出，再把 4×N 个请求同时压给模型商只会撞限流。
    // 组内并行拿墙钟时间，组间串行守住并发。
    const failures: { key: string; error?: string }[] = [];
    for (const [i, t] of targets.entries()) {
      setLogs(p => [...p, `── [${i + 1}/${targets.length}] ${t.areaId}/${t.unitId}/${t.spId}`]);
      const outcome = await runSpSynthSSE(t.areaId, t.unitId, t.spId, cameraAngle, resolution, aspectRatio);
      if (!outcome.ok) failures.push({ key: outcome.key, error: outcome.error });
    }

    if (failures.length === 0) {
      setLogs(p => [...p, `✅ 全项目合成完成：${targets.length} 个组全部成功`]);
      return;
    }

    const detail = failures.map(f => `· ${f.key}${f.error ? `：${f.error}` : ""}`).join("\n");
    setLogs(p => [
      ...p,
      `⚠️ 全项目合成结束：${targets.length - failures.length}/${targets.length} 成功，${failures.length} 个组失败`,
      detail,
    ]);
    alert(`全项目 AI 合成结束\n成功 ${targets.length - failures.length} / ${targets.length} 组，失败 ${failures.length} 组：\n\n${detail}`);
  };

  const handleSaveFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch(`/api/projects/${id}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stage: activeStage,
          score: rating,
          comment,
          isApproved: true,
          issues
        })
      });
      if (res.ok) {
        alert("审核意见提交成功，该阶段数据已锁定！");
        setComment("");
        setIssues([]);
        fetchProjectData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleFileUpload = async (file: File, docTypeLabel: string) => {
    const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
    if (file.size > MAX_UPLOAD_BYTES) {
      alert(`文件过大（最大 10MB，当前 ${(file.size / 1024 / 1024).toFixed(1)}MB）。请压缩后重试。`);
      return;
    }
    setUploading(true);
    try {
      // 可解析的文档（txt/md/json/docx/pdf）先抽取文本，供策展 AI 直接读取内容
      let parsedText: string | undefined;
      if (/\.(txt|md|markdown|json|csv|text|docx|pdf)$/i.test(file.name)) {
        try {
          const fd = new FormData();
          fd.append("file", file);
          const pr = await fetch("/api/parse-document", { method: "POST", body: fd });
          const pdata = await pr.json();
          if (pr.ok && pdata?.text) parsedText = String(pdata.text);
        } catch { /* 解析失败不阻断上传，仅保留文件元数据 */ }
      }
      const res = await fetch(`/api/projects/${id}/files`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: file.name,
          size: Math.round(file.size / 1024),
          docTypeLabel,
          type: "file",
          parsedText,
        }),
      });
      if (res.ok) {
        const f = await res.json();
        setFileList((prev) => [
          { id: f.id, name: f.name, docTypeLabel: f.docTypeLabel, size: f.size, status: f.status, createdAt: f.createdAt },
          ...prev,
        ]);
      }
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteFile = async (fileId: string) => {
    await fetch(`/api/projects/${id}/files?fileId=${fileId}`, { method: "DELETE" });
    setFileList((prev) => prev.filter((f) => f.id !== fileId));
  };

  const handleAddUrl = async (url: string, docTypeLabel: string) => {
    const res = await fetch(`/api/projects/${id}/files`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: url, url, docTypeLabel, type: "url" }),
    });
    if (res.ok) {
      const f = await res.json();
      setFileList((prev) => [
        { id: f.id, name: f.name, docTypeLabel: f.docTypeLabel, url: f.url, size: 0, status: f.status, createdAt: f.createdAt },
        ...prev,
      ]);
    }
  };

  const handleSaveAreaConfig = async (config: AreaSizeConfig) => {
    setSavingAreaConfig(true);
    try {
      const res = await fetch(`/api/projects/${id}/outputs`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: "space_config", content: config }),
      });
      if (!res.ok) throw new Error(await res.text());
      setAreaConfig(config);
    } finally {
      setSavingAreaConfig(false);
    }
  };

  const handleSaveSpaceCondition = async (config: SpaceConditionConfig) => {
    setSavingSpaceCondition(true);
    try {
      const res = await fetch(`/api/projects/${id}/outputs`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: "space_condition", content: config }),
      });
      if (!res.ok) throw new Error(await res.text());
      setSpaceCondition(config);
    } finally {
      setSavingSpaceCondition(false);
    }
  };

  const handleSaveExhibitionStyle = async (config: ExhibitionStyleConfig) => {
    setSavingExhibitionStyle(true);
    try {
      const res = await fetch(`/api/projects/${id}/outputs`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: "exhibition_style", content: config }),
      });
      if (!res.ok) throw new Error(await res.text());
      setExhibitionStyle(config);
    } finally {
      setSavingExhibitionStyle(false);
    }
  };

  const handleSaveTitleDesign = async (config: TitleDesignConfig) => {
    setSavingTitleDesign(true);
    try {
      const res = await fetch(`/api/projects/${id}/outputs`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: "title_design_config", content: config }),
      });
      if (!res.ok) throw new Error(await res.text());
      setTitleDesignConfig(config);
    } finally {
      setSavingTitleDesign(false);
    }
  };

  // Stage 04 序厅设计 · 保存
  const handleSavePrefaceDesign = async (config: PrefaceDesignConfig) => {
    setSavingPrefaceDesign(true);
    try {
      const res = await fetch(`/api/projects/${id}/outputs`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: "preface_design_config", content: config }),
      });
      if (!res.ok) throw new Error(await res.text());
      setPrefaceDesignConfig(config);
    } finally {
      setSavingPrefaceDesign(false);
    }
  };

  // Stage 04 序厅设计 · AI 智能建议 (SSE → 应用并持久化整套配置)
  const runPrefaceAdviseSSE = async () => {
    setPrefaceAdvising(true);
    setPrefaceAdviseRationale("");
    setLogs(prev => [...prev, `[序厅] AI 智能建议启动...`]);
    try {
      const body: Record<string, unknown> = {};
      attachUserModels(body, runParams);
      const res = await fetch(`/api/projects/${id}/advise-preface`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok || !res.body) throw new Error(await res.text());
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let stop = false;
      while (!stop) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          let event: StreamEvent;
          try { event = JSON.parse(line.slice(6)); } catch { continue; }
          if (event.type === "log") setLogs(p => [...p, event.text]);
          else if (event.type === "done") {
            setPrefaceAdviseRationale(event.rationale || "");
            await handleSavePrefaceDesign(event.config as PrefaceDesignConfig);
            setLogs(p => [...p, `[序厅] 智能建议已应用${event.usedLLM ? "" : "（规则默认）"}`]);
          } else if (event.type === "error") {
            setLogs(p => [...p, `[序厅] 建议失败: ${event.msg}`]);
            stop = true; break;
          }
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setLogs(p => [...p, `[序厅] 错误: ${msg}`]);
    } finally {
      setPrefaceAdvising(false);
    }
  };

  // Stage 04 序厅设计 · AI 出图描述优化 (SSE → 写回 config.prompt 并持久化)
  const runPrefaceOptimizeSSE = async () => {
    if (!prefaceDesignConfig) return;
    setPrefaceOptimizing(true);
    setPrefaceOptimizeStreaming("");
    setPrefaceOptimizeResult(null);
    setLogs(prev => [...prev, `[序厅] AI 出图描述优化启动...`]);
    try {
      const body: Record<string, unknown> = { config: prefaceDesignConfig };
      attachUserModels(body, runParams);
      const res = await fetch(`/api/projects/${id}/run-preface`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok || !res.body) throw new Error(await res.text());
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let stop = false;
      while (!stop) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          let event: StreamEvent;
          try { event = JSON.parse(line.slice(6)); } catch { continue; }
          if (event.type === "log") setLogs(p => [...p, event.text]);
          else if (event.type === "chunk") setPrefaceOptimizeStreaming(p => p + event.text);
          else if (event.type === "done") {
            const result = { cn: event.cn, en: event.en };
            setPrefaceOptimizeResult(result);
            await handleSavePrefaceDesign({ ...prefaceDesignConfig, prompt: result });
            setLogs(p => [...p, `[序厅] 出图描述优化完成`]);
          } else if (event.type === "error") {
            setLogs(p => [...p, `[序厅] 优化失败: ${event.msg}`]);
            stop = true; break;
          }
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setLogs(p => [...p, `[序厅] 错误: ${msg}`]);
    } finally {
      setPrefaceOptimizing(false);
      setPrefaceOptimizeStreaming("");
    }
  };

  // Stage 04 标题板 · AI 优化 (SSE, ephemeral)
  const runTitleOptimizeSSE = async (boardKey: string, view: TitleView) => {
    const key = `${boardKey}|${view}`;
    setTitleOptimizingKey(key);
    setTitleOptimizeStreaming("");
    setLogs(prev => [...prev, `[标题板] AI 优化启动 (${view})...`]);
    try {
      const body: Record<string, unknown> = { boardKey, view };
      attachUserModels(body, runParams);
      const res = await fetch(`/api/projects/${id}/run-title-board`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok || !res.body) throw new Error(await res.text());
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let stop = false;
      while (!stop) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          let event: StreamEvent;
          try { event = JSON.parse(line.slice(6)); } catch { continue; }
          if (event.type === "log") setLogs(p => [...p, event.text]);
          else if (event.type === "chunk") setTitleOptimizeStreaming(p => p + event.text);
          else if (event.type === "done") {
            setTitleOptimizeResult(p => ({ ...p, [event.key as string]: { cn: event.cn, en: event.en } }));
            setLogs(p => [...p, `[标题板] 优化完成`]);
          } else if (event.type === "error") {
            setLogs(p => [...p, `[标题板] 失败: ${event.msg}`]);
            stop = true; break;
          }
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setLogs(p => [...p, `[标题板] 错误: ${msg}`]);
    } finally {
      setTitleOptimizingKey(null);
      setTitleOptimizeStreaming("");
    }
  };

  // Stage 04 标题板 · AI 智能建议设计参数 (SSE → 应用并持久化整套配置)
  const runTitleAdviseSSE = async () => {
    setTitleAdvising(true);
    setTitleAdviseRationale("");
    setLogs(prev => [...prev, `[标题板] AI 智能建议启动...`]);
    try {
      const body: Record<string, unknown> = {};
      attachUserModels(body, runParams);
      const res = await fetch(`/api/projects/${id}/advise-title-board`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok || !res.body) throw new Error(await res.text());
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let stop = false;
      while (!stop) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          let event: StreamEvent;
          try { event = JSON.parse(line.slice(6)); } catch { continue; }
          if (event.type === "log") setLogs(p => [...p, event.text]);
          else if (event.type === "done") {
            setTitleAdviseRationale(event.rationale || "");
            await handleSaveTitleDesign(event.config as TitleDesignConfig);
            setLogs(p => [...p, `[标题板] 智能建议已应用${event.usedLLM ? "" : "（规则默认）"}`]);
          } else if (event.type === "error") {
            setLogs(p => [...p, `[标题板] 建议失败: ${event.msg}`]);
            stop = true; break;
          }
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setLogs(p => [...p, `[标题板] 错误: ${msg}`]);
    } finally {
      setTitleAdvising(false);
    }
  };

  const handleSaveDisciplineOutput = async (disciplineId: string, areas: Record<string, unknown>) => {
    setSavingDisciplineOutput(true);
    try {
      const updated = { ...spaceOut, [disciplineId]: areas };
      const res = await fetch(`/api/projects/${id}/outputs`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: "space_design", content: updated }),
      });
      if (!res.ok) throw new Error(await res.text());
      setSpaceOut(updated);
    } finally {
      setSavingDisciplineOutput(false);
    }
  };

  const handleSaveGlobalStyleDesc = async (text: string) => {
    setSavingGlobalStyleDesc(true);
    try {
      const res = await fetch(`/api/projects/${id}/outputs`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: "global_style_desc", content: { text } }),
      });
      if (!res.ok) throw new Error(await res.text());
      setGlobalStyleDesc(text);
    } finally {
      setSavingGlobalStyleDesc(false);
    }
  };

  const handleSaveArchCondition = async (config: ArchConditionConfig) => {
    setSavingArchCondition(true);
    try {
      const res = await fetch(`/api/projects/${id}/outputs`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: "arch_condition", content: config }),
      });
      if (!res.ok) throw new Error(await res.text());
      setArchCondition(config);
    } finally {
      setSavingArchCondition(false);
    }
  };

  const handleSaveExhibitItemConfig = async (config: ExhibitItemConfig) => {
    setSavingExhibitItemConfig(true);
    try {
      const res = await fetch(`/api/projects/${id}/outputs`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: "exhibit_item_config", content: config }),
      });
      if (!res.ok) throw new Error(await res.text());
      setExhibitItemConfig(config);
    } finally {
      setSavingExhibitItemConfig(false);
    }
  };

  // AI 智能匹配（04 展示设计各子 Agent 通用）：综合前序输出 + 上传资料，
  // 自动填充各组配置参数供用户复核 / 微调。
  const runAutoMatch = async <T,>(
    disciplineId: string,
    materials: unknown[],
    applyConfig: (config: T) => void
  ) => {
    if (!runModelsConfigured(runParams)) {
      setLogs(p => [...p, `[${disciplineId}·AI匹配] 未配置模型 API Key，无法匹配`]);
      return;
    }
    setMatchingDiscipline(disciplineId);
    setLogs(p => [...p, `[${disciplineId}·AI匹配] 启动...`]);
    try {
      const body: Record<string, unknown> = { disciplineId, materials };
      attachUserModels(body, runParams);
      if (areaConfig) body.areaConfig = areaConfig;
      if (spaceCondition) body.spaceCondition = spaceCondition;
      if (archCondition) body.archCondition = archCondition;
      if (globalStyleDesc.trim()) body.styleDescText = globalStyleDesc.trim();

      const res = await fetch(`/api/projects/${id}/match-subagent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(await res.text());

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "", stop = false;
      while (!stop) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          let event: StreamEvent;
          try { event = JSON.parse(line.slice(6)); } catch { continue; }
          if (event.type === "log") setLogs(p => [...p, event.text]);
          else if (event.type === "done") {
            applyConfig(event.config as T);
            setLogs(p => [...p, `[${disciplineId}·AI匹配] 已生成配置，请复核后保存。`]);
          } else if (event.type === "error") {
            setLogs(p => [...p, `[${disciplineId}·AI匹配] 失败: ${event.msg}`]);
            stop = true; break;
          }
        }
      }
    } catch (err: unknown) {
      setLogs(p => [...p, `[${disciplineId}·AI匹配] 错误: ${errorMessage(err)}`]);
    } finally {
      setMatchingDiscipline(null);
    }
  };

  const handleAutoMatchExhibit = () =>
    runAutoMatch("exhibit_design", exhibitItemConfig?.materials ?? [], setExhibitItemConfig);
  const handleAutoMatchWall = () =>
    runAutoMatch("wall_design", wallDesignConfig?.materials ?? [], setWallDesignConfig);
  const handleAutoMatchGraphic = () =>
    runAutoMatch("graphic_design", graphicDesignConfig?.materials ?? [], setGraphicDesignConfig);
  const handleAutoMatchLighting = () =>
    runAutoMatch("lighting_design", lightingDesignConfig?.materials ?? [], setLightingDesignConfig);
  const handleAutoMatchMultimedia = () =>
    runAutoMatch("digital_design", multimediaDesignConfig?.materials ?? [], setMultimediaDesignConfig);
  const handleAutoMatchCeiling = () =>
    runAutoMatch("ceiling_design", ceilingDesignConfig?.materials ?? [], setCeilingDesignConfig);

  const handleSaveCeilingDesignConfig = async (config: CeilingDesignConfig) => {
    setSavingCeilingDesignConfig(true);
    try {
      const res = await fetch(`/api/projects/${id}/outputs`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: "ceiling_design_config", content: config }),
      });
      if (!res.ok) throw new Error(await res.text());
      setCeilingDesignConfig(config);
    } finally {
      setSavingCeilingDesignConfig(false);
    }
  };

  const handleSaveWallDesignConfig = async (config: WallDesignConfig) => {
    setSavingWallDesignConfig(true);
    try {
      const res = await fetch(`/api/projects/${id}/outputs`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: "wall_design_config", content: config }),
      });
      if (!res.ok) throw new Error(await res.text());
      setWallDesignConfig(config);
    } finally {
      setSavingWallDesignConfig(false);
    }
  };

  const handleSaveGraphicDesignConfig = async (config: GraphicDesignConfig) => {
    setSavingGraphicDesignConfig(true);
    try {
      const res = await fetch(`/api/projects/${id}/outputs`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: "graphic_design_config", content: config }),
      });
      if (!res.ok) throw new Error(await res.text());
      setGraphicDesignConfig(config);
    } finally {
      setSavingGraphicDesignConfig(false);
    }
  };

  const handleSaveMultimediaDesignConfig = async (config: MultimediaDesignConfig) => {
    setSavingMultimediaDesignConfig(true);
    try {
      const res = await fetch(`/api/projects/${id}/outputs`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: "multimedia_design_config", content: config }),
      });
      if (!res.ok) throw new Error(await res.text());
      setMultimediaDesignConfig(config);
    } finally {
      setSavingMultimediaDesignConfig(false);
    }
  };

  const handleSaveLightingDesignConfig = async (config: LightingDesignConfig) => {
    setSavingLightingDesignConfig(true);
    try {
      const res = await fetch(`/api/projects/${id}/outputs`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: "lighting_design_config", content: config }),
      });
      if (!res.ok) throw new Error(await res.text());
      setLightingDesignConfig(config);
    } finally {
      setSavingLightingDesignConfig(false);
    }
  };

  const handleSaveCurationEdit = async (data: CurationOutlineData) => {
    setSavingCuration(true);
    try {
      const res = await fetch(`/api/projects/${id}/outputs`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: "curation", content: data }),
      });
      if (!res.ok) throw new Error(await res.text());
      setCurationOut(data);
    } finally {
      setSavingCuration(false);
    }
  };

  // Persist「拟划分部分数量」等策划结构设置，独立于已生成大纲，下次进入自动恢复。
  const handleSaveCurationConfig = async (config: CurationConfig) => {
    setSavingCurationConfig(true);
    try {
      const res = await fetch(`/api/projects/${id}/outputs`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: "curation_config", content: config }),
      });
      if (!res.ok) throw new Error(await res.text());
      setCurationConfig(config);
    } finally {
      setSavingCurationConfig(false);
    }
  };

  // Map UI stage IDs to the backend stage names persisted in tasks/outputs.
  // UI added "space_environment" (no backend task) and renamed "space_design" → "display_design".
  const backendStageFor = (uiStage: string): string =>
    uiStage === "display_design" ? "space_design" : uiStage;

  const fetchVersions = async () => {
    try {
      const res = await fetch(`/api/projects/${id}`);
      const data = await res.json() as { outputs: AgentOutput[] };
      const backendStage = backendStageFor(activeStage);
      setVersions(data.outputs.filter((o) => o.stage === backendStage) || []);
      setShowCompare(true);
    } catch (e) {
      console.error(e);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center min-h-screen gap-4">
        <Loader2 className="h-8 w-8 text-primary animate-spin" />
        <p className="text-base text-gray-400">读取项目流程数据中...</p>
      </div>
    );
  }

  if (!projectData) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center min-h-screen text-center gap-4">
        <AlertCircle className="h-10 w-10 text-red-500" />
        <h3 className="text-xl font-bold text-white">项目未找到</h3>
        <Link href="/" className="px-4 py-2 text-base bg-primary text-white rounded-lg">
          返回工作台
        </Link>
      </div>
    );
  }

  // Active stage details helper
  const getStageStatus = (stage: string) => {
    const task = tasks.find(t => t.stage === backendStageFor(stage));
    if (task) {
      if (task.status === "done") return <span className="text-emerald-400 text-sm font-semibold flex items-center gap-1"><CheckCircle2 className="h-3 w-3" />已完成</span>;
      if (task.status === "error") return <span className="text-red-400 text-sm font-semibold flex items-center gap-1"><AlertCircle className="h-3 w-3" />运行失败</span>;
      if (task.status === "running") return <span className="text-primary text-sm font-semibold flex items-center gap-1 animate-pulse"><Loader2 className="h-3 w-3 animate-spin" />运行中</span>;
    }
    return <span className="text-gray-500 text-sm">待运行</span>;
  };

  return (
    <div className="flex-1 flex flex-col min-h-screen">
      {/* Navigation Header */}
      <header className="border-x-0 border-t-0 border-b border-primary/40 rounded-none px-6 py-2 flex items-center justify-between gap-4 sticky top-0 z-40 bg-[#111a2e]/95 backdrop-blur-xl shadow-md shadow-black/40">
        <div className="flex items-center gap-3">
          <Link href="/" className="p-1.5 text-gray-400 hover:text-white hover:bg-white/5 rounded-lg transition-all">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="h-px w-5 bg-white/10"></div>
          <div className="flex items-center gap-3">
            <span className="px-2 py-0.5 text-[10px] rounded bg-primary/20 text-primary border border-primary/25 font-semibold uppercase">{projectData.type}</span>
            <h2 className="text-base font-bold text-white leading-tight">{projectData.name}</h2>
            <span className="text-xs text-gray-500 truncate max-w-md hidden md:inline">· {projectData.theme}</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-400">项目状态:</span>
            {getStageStatus(activeStage)}
          </div>
          <UserHeader />
        </div>
      </header>

      {/* Outer Layout Split */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-5 gap-3 max-w-[1680px] w-full mx-auto px-4 py-8">

        {/* Left column: parameters & file assets */}
        <aside className="lg:col-span-1 flex flex-col gap-4">
          {/* Run Params Panel */}
          <RunParamsPanel onChange={setRunParams} />

          {/* Agent Monitor Panel */}
          <AgentMonitorPanel
            logs={logs}
            streamingText={
              runningDiscipline ? streamingText :
              runningStage ? streamingText :
              fillingGapLabel ? streamingText :
              synthRunningKey ? synthStreaming : ""
            }
            isRunning={!!runningStage || !!runningDiscipline || !!synthRunningKey || !!fillingGapLabel}
            runningLabel={
              runningStage ? `策划 Agent · ${runningStage}` :
              runningDiscipline ? `子 Agent · ${runningDiscipline}` :
              fillingGapLabel ? `缺口补写 · ${fillingGapLabel}` :
              synthRunningKey ? `Prompt 合成 · ${synthRunningKey}` :
              undefined
            }
            onClearLogs={() => setLogs([])}
          />

          {/* Project Info Panel */}
          <ProjectInfoPanel
            project={projectData}
            onSave={async (updates) => {
              const res = await fetch(`/api/projects/${id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(updates),
              });
              if (!res.ok) throw new Error(await res.text());
              await fetchProjectData();
            }}
          />

          {/* Files Center */}
          <ProjectFilesPanel
            sourceDocTypes={projectData.sourceDocTypes ?? []}
            fileList={fileList}
            uploading={uploading}
            onUpload={handleFileUpload}
            onAddUrl={handleAddUrl}
            onDelete={handleDeleteFile}
          />
        </aside>

        {/* Right column: stages view */}
        <section className="lg:col-span-4 flex flex-col gap-6">

          {/* Stage flow pipeline selector */}
          <div className="glass-panel p-1.5 flex items-center justify-between gap-0.5 overflow-x-auto">
            {[
              { id: "curation", label: "01 策展大纲", icon: ListOrdered },
              { id: "space_environment", label: "02 展示空间", icon: LayoutGrid },
              { id: "display_style", label: "03 展示风格", icon: Palette },
              { id: "preface_design", label: "04 序厅设计", icon: DoorOpen },
              { id: "title_design", label: "05 标题板设计", icon: Type },
              { id: "display_design", label: "06 展示设计", icon: Sparkles },
              { id: "prompt_integration", label: "07 Prompt集成", icon: FileSpreadsheet },
              { id: "export", label: "08 方案导出", icon: Download },
            ].map((stg) => {
              const Icon = stg.icon;
              const isActive = activeStage === stg.id;
              return (
                <button
                  key={stg.id}
                  onClick={() => setActiveStage(stg.id)}
                  className={`flex items-center gap-1.5 px-2 py-2 rounded-lg text-[13px] font-semibold transition-all flex-1 justify-center whitespace-nowrap ${
                    isActive 
                      ? "bg-primary text-white shadow-lg shadow-primary/20" 
                      : "text-gray-400 hover:text-white hover:bg-white/5"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 flex-shrink-0" />
                  {stg.label}
                </button>
              );
            })}
          </div>

          {/* Dynamic Panel content details */}
          <div className="glass-panel p-6 flex flex-col gap-6">
            
            {/* STAGE 1: CURATION VIEW */}
            {activeStage === "curation" && (
              <div className="flex flex-col gap-6">
                {/* ── Header ── */}
                <div className="flex items-center justify-between border-b border-white/5 pb-3">
                  <div>
                    <h3 className="text-lg font-bold text-white flex items-center gap-1.5">
                      策划方案生成器
                    </h3>
                    <p className="text-sm text-gray-500 mt-1">负责故事线推导、部分/单元/组三级展示内容架构</p>
                  </div>
                  {curationOut && (
                    <button
                      onClick={() => setShowConfigPanel(p => !p)}
                      disabled={!!runningStage}
                      className={`px-3.5 py-1.5 text-sm font-semibold flex items-center gap-1.5 rounded-lg border transition-all ${
                        showConfigPanel
                          ? "text-primary border-primary/30 bg-primary/10 hover:bg-primary/15"
                          : "text-gray-300 hover:text-white glass-panel hover:bg-white/5 border-gray-800"
                      }`}
                    >
                      {showConfigPanel
                        ? <><ChevronDown className="h-3.5 w-3.5" />收起参数配置</>
                        : <><Settings2 className="h-3.5 w-3.5" />调整参数重新生成</>
                      }
                    </button>
                  )}
                </div>

                {/* ── Config section: always visible when no output; collapsible when output exists ── */}
                {(showConfigPanel || !curationOut) && (
                  <div className="rounded-xl bg-white/2 border border-white/5 overflow-hidden">
                    <div className="flex items-center gap-2 px-5 py-3.5 border-b border-white/5">
                      <Settings2 className="h-4 w-4 text-primary flex-shrink-0" />
                      <span className="text-base font-bold text-white flex-1">策划参数配置</span>
                      <span className="text-sm text-gray-500">
                        {curationOut ? "调整部分/单元/组数量后重新生成" : "设定展馆类型、部分/单元/组数量后生成大纲"}
                      </span>
                    </div>

                    {!runModelsConfigured(runParams) && (
                      <div className="flex items-start gap-2.5 mx-5 mt-4 px-4 py-3 rounded-lg bg-amber-500/10 border border-amber-500/25 text-sm text-amber-300">
                        <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                        <span>左侧&quot;运行参数设置&quot;未填写 API Key，<strong>无法生成</strong>——运行会直接报错。请先配置供应商和 Key。</span>
                      </div>
                    )}

                    <div className="p-5">
                      <CurationConfigPanel
                        defaultAreaCount={projectData.areaCount ?? 3}
                        initialConfig={curationConfig ?? undefined}
                        isGenerating={runningStage === "curation"}
                        onGenerate={(config) => {
                          setCurationConfig(config);
                          handleRunAgent("curation", config);
                        }}
                        onSaveConfig={handleSaveCurationConfig}
                        savingConfig={savingCurationConfig}
                      />
                    </div>
                  </div>
                )}

                {/* ── Results: always shown when output exists ── */}
                {curationOut && (
                  curationOut.name && Array.isArray(curationOut.areas)
                    ? (
                      <div className="flex flex-col gap-3">
                        {/* 三份文档下载：策展大纲 / 内容大纲 / 布展大纲 */}
                        <div className="glass-panel p-3 flex flex-wrap items-center gap-2">
                          <span className="text-[12px] text-gray-400 font-semibold mr-1">下载大纲文档：</span>
                          {[
                            { doc: "curation", label: "策展大纲" },
                            { doc: "content", label: "内容大纲" },
                            { doc: "layout", label: "布展大纲" },
                          ].map((d) => (
                            <a
                              key={d.doc}
                              href={`/api/projects/${id}/export-curation?doc=${d.doc}`}
                              className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-semibold rounded-lg bg-white/5 border border-white/10 text-gray-200 hover:bg-white/10 hover:text-white transition-all"
                            >
                              <Download className="h-3.5 w-3.5" />
                              {d.label}
                              <span className="text-[10px] text-gray-500">.docx</span>
                            </a>
                          ))}
                        </div>
                        <CurationOutlineEditor
                          key={curationUpdatedAt ?? "v0"}
                          initialData={curationOut as CurationOutlineData}
                          onSave={handleSaveCurationEdit}
                          saving={savingCuration}
                          onFillGap={handleFillGap}
                        />
                      </div>
                    ) : (
                      <div className="flex flex-col gap-5">
                        {curationOut.curation_outline && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="p-4 rounded-lg bg-white/2 border border-white/5">
                              <span className="text-[11px] text-gray-500 block uppercase font-bold tracking-wider">展馆定位</span>
                              <p className="text-sm text-gray-200 mt-1.5 leading-relaxed">{curationOut.curation_outline.location}</p>
                            </div>
                            <div className="p-4 rounded-lg bg-white/2 border border-white/5">
                              <span className="text-[11px] text-gray-500 block uppercase font-bold tracking-wider">故事叙事理念</span>
                              <p className="text-sm text-gray-200 mt-1.5 leading-relaxed">{curationOut.curation_outline.philosophy}</p>
                            </div>
                          </div>
                        )}
                        {curationOut.content_outline && (
                          <div className="flex flex-col gap-3">
                            <h4 className="text-sm font-bold text-white uppercase tracking-wider">展示大纲及分区列表</h4>
                            <div className="flex flex-col gap-3.5">
                              {curationOut.content_outline.map((area, idx: number) => (
                                <div key={area.area_id} className="p-4 rounded-lg bg-white/2 border border-white/5 flex flex-col gap-3">
                                  <div className="flex items-center justify-between">
                                    <span className="text-sm font-bold text-primary">部分 {idx + 1}: {area.area_title}</span>
                                    <span className="text-[11px] text-gray-500">主旨: {area.area_theme}</span>
                                  </div>
                                  <p className="text-sm text-gray-300 bg-black/20 p-2.5 rounded border border-white/5 leading-relaxed">{area.area_content}</p>
                                  {area.units && (
                                    <div className="pl-4 border-l-2 border-primary/20 flex flex-col gap-2 mt-1">
                                      {area.units.map((unit, uIdx: number) => (
                                        <div key={uIdx} className="text-sm">
                                          <span className="font-semibold text-gray-300">{unit.title}</span>
                                          <span className="text-[11px] text-gray-500 ml-2">组: {unit.sub_partitions?.join(", ")}</span>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )
                )}
              </div>
            )}

            {/* STAGE 2: SPACE ENVIRONMENT VIEW (area allocation / arch conditions / exhibition forms) */}
            {activeStage === "space_environment" && (
              <div className="flex flex-col gap-4">
                <SpaceEnvironmentPanel
                  curationData={curationOut}
                  fileList={fileList}
                  uploadingFiles={uploading}
                  onArchUpload={handleFileUpload}
                  onArchDelete={handleDeleteFile}
                  areaConfig={areaConfig}
                  savingAreaConfig={savingAreaConfig}
                  onAreaConfigChange={setAreaConfig}
                  onAreaConfigSave={handleSaveAreaConfig}
                  archCondition={archCondition}
                  savingArchCondition={savingArchCondition}
                  onArchConditionChange={setArchCondition}
                  onArchConditionSave={handleSaveArchCondition}
                  spaceCondition={spaceCondition}
                  savingSpaceCondition={savingSpaceCondition}
                  onSpaceConditionChange={setSpaceCondition}
                  onSpaceConditionSave={handleSaveSpaceCondition}
                  spaceOut={spaceOut ?? {}}
                  defaultRunParams={runParams}
                  runningDiscipline={runningDiscipline}
                  streamingText={runningDiscipline ? streamingText : ""}
                  onRunDiscipline={handleRunDiscipline}
                  onSaveDisciplineOutput={handleSaveDisciplineOutput}
                  savingDisciplineOutput={savingDisciplineOutput}
                />
              </div>
            )}

            {/* STAGE 3: DISPLAY STYLE VIEW (per-zone styles + overall style detail) */}
            {activeStage === "display_style" && (
              <div className="flex flex-col gap-4">
                <DisplayStylePanel
                  curationData={curationOut as unknown as CurationOutlineData | null}
                  exhibitionStyle={exhibitionStyle}
                  savingExhibitionStyle={savingExhibitionStyle}
                  onExhibitionStyleChange={setExhibitionStyle}
                  onExhibitionStyleSave={handleSaveExhibitionStyle}
                  onAreaStyleSave={handleSaveCurationEdit}
                  savingAreaStyle={savingCuration}
                  globalStyleDesc={globalStyleDesc}
                  savingGlobalStyleDesc={savingGlobalStyleDesc}
                  onGlobalStyleDescChange={setGlobalStyleDesc}
                  onGlobalStyleDescSave={handleSaveGlobalStyleDesc}
                />
              </div>
            )}

            {/* STAGE 4: PREFACE HALL DESIGN (序厅设计) */}
            {activeStage === "preface_design" && (
              <div className="flex flex-col gap-4">
                <PrefaceDesignPanel
                  curationData={curationOut}
                  archCondition={archCondition}
                  styleText={typeof globalStyleDesc === "string" ? globalStyleDesc : ""}
                  museumType={`${projectData?.type ?? ""} ${curationOut?.name ?? ""} ${curationOut?.theme ?? ""} ${projectData?.theme ?? ""}`}
                  config={prefaceDesignConfig}
                  saving={savingPrefaceDesign}
                  onChange={setPrefaceDesignConfig}
                  onSave={handleSavePrefaceDesign}
                  onAdvise={runPrefaceAdviseSSE}
                  advising={prefaceAdvising}
                  adviseRationale={prefaceAdviseRationale}
                  canOptimize={runModelsConfigured(runParams)}
                  optimizing={prefaceOptimizing}
                  optimizeStreaming={prefaceOptimizeStreaming}
                  optimizeResult={prefaceOptimizeResult}
                  onOptimize={runPrefaceOptimizeSSE}
                />
              </div>
            )}

            {/* STAGE 5: TITLE BOARD DESIGN (主题板系列化设计) */}
            {activeStage === "title_design" && (
              <div className="flex flex-col gap-4">
                <TitleDesignPanel
                  curationData={curationOut}
                  config={titleDesignConfig}
                  saving={savingTitleDesign}
                  onChange={setTitleDesignConfig}
                  onSave={handleSaveTitleDesign}
                  canOptimize={runModelsConfigured(runParams)}
                  optimizingKey={titleOptimizingKey}
                  optimizeStreaming={titleOptimizeStreaming}
                  optimizeResult={titleOptimizeResult}
                  onOptimize={runTitleOptimizeSSE}
                  onAdvise={runTitleAdviseSSE}
                  advising={titleAdvising}
                  adviseRationale={titleAdviseRationale}
                />
              </div>
            )}

            {/* STAGE 5: DISPLAY DESIGN VIEW (6 sub-agent disciplines) */}
            {activeStage === "display_design" && (
              <div className="flex flex-col gap-4">
                <SpaceDesignPanel
                  projectId={id}
                  curationData={curationOut}
                  spaceOut={spaceOut}
                  defaultRunParams={runParams}
                  runningDiscipline={runningDiscipline}
                  streamingText={runningDiscipline ? streamingText : ""}
                  exhibitItemConfig={exhibitItemConfig}
                  savingExhibitItemConfig={savingExhibitItemConfig}
                  onExhibitItemChange={setExhibitItemConfig}
                  onExhibitItemSave={handleSaveExhibitItemConfig}
                  onExhibitItemAutoMatch={handleAutoMatchExhibit}
                  onWallDesignAutoMatch={handleAutoMatchWall}
                  onLightingDesignAutoMatch={handleAutoMatchLighting}
                  onMultimediaDesignAutoMatch={handleAutoMatchMultimedia}
                  matchingDiscipline={matchingDiscipline}
                  wallDesignConfig={wallDesignConfig}
                  savingWallDesignConfig={savingWallDesignConfig}
                  onWallDesignChange={setWallDesignConfig}
                  onWallDesignSave={handleSaveWallDesignConfig}
                  graphicDesignConfig={graphicDesignConfig}
                  savingGraphicDesignConfig={savingGraphicDesignConfig}
                  onGraphicDesignChange={setGraphicDesignConfig}
                  onGraphicDesignSave={handleSaveGraphicDesignConfig}
                  onGraphicDesignAutoMatch={handleAutoMatchGraphic}
                  lightingDesignConfig={lightingDesignConfig}
                  savingLightingDesignConfig={savingLightingDesignConfig}
                  onLightingDesignChange={setLightingDesignConfig}
                  onLightingDesignSave={handleSaveLightingDesignConfig}
                  multimediaDesignConfig={multimediaDesignConfig}
                  savingMultimediaDesignConfig={savingMultimediaDesignConfig}
                  onMultimediaDesignChange={setMultimediaDesignConfig}
                  onMultimediaDesignSave={handleSaveMultimediaDesignConfig}
                  archCondition={archCondition}
                  exhibitionStyle={exhibitionStyle}
                  ceilingDesignConfig={ceilingDesignConfig}
                  savingCeilingDesignConfig={savingCeilingDesignConfig}
                  onCeilingDesignChange={setCeilingDesignConfig}
                  onCeilingDesignSave={handleSaveCeilingDesignConfig}
                  onCeilingDesignAutoMatch={handleAutoMatchCeiling}
                  onRunDiscipline={handleRunDiscipline}
                  onRunAll={handleRunAllDisciplines}
                />
              </div>
            )}

            {/* STAGE 5: PROMPTS MATRIX */}
            {activeStage === "prompt_integration" && (
              <PromptIntegrationPanel
                projectId={id}
                curationData={curationOut}
                spaceOut={(spaceOut ?? {}) as SpaceOut}
                archCondition={archCondition}
                areaConfig={areaConfig}
                museumType={projectData?.type ?? "博物馆展厅"}
                exhibitionStyle={exhibitionStyle}
                prefaceDesign={prefaceDesignConfig}
                titleDesign={titleDesignConfig}
                exhibitConfig={exhibitItemConfig}
                wallConfig={wallDesignConfig}
                graphicConfig={graphicDesignConfig}
                ceilingConfig={ceilingDesignConfig}
                lightingConfig={lightingDesignConfig}
                multimediaConfig={multimediaDesignConfig}
                canSynth={runModelsConfigured(runParams)}
                synthOut={synthOut}
                synthRunningKey={synthRunningKey}
                synthStreaming={synthStreaming}
                onSynthSp={runSpSynthSSE}
                onSynthAll={handleSynthAll}
              />
            )}

            {/* STAGE 6: EXPORT REPORT VIEW */}
            {activeStage === "export" && (
              <div className="flex flex-col gap-6">
                <div className="border-b border-white/5 pb-3">
                  <h3 className="text-lg font-bold text-white flex items-center gap-1.5">
                    整合方案一键导出
                  </h3>
                  <p className="text-sm text-gray-500 mt-1">下载 Word 格式策展大纲与 Excel 格式组空间设计 Prompt 矩阵</p>
                </div>

                {Object.keys(synthOut).length === 0 && (
                  <div className="p-4 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20 text-sm flex items-center gap-2">
                    <AlertCircle className="h-4 w-4" />
                    提示：07 Prompt 集成尚未合成，您依然可以导出，但 Excel 中四平台提示词列将为空白。
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-6">
                  {/* Word document docx export */}
                  <div className="p-6 rounded-xl bg-white/2 border border-white/5 flex flex-col gap-4 items-center text-center">
                    <div className="h-16 w-16 rounded-full bg-blue-500/10 text-blue-400 flex items-center justify-center mb-1">
                      <FileText className="h-8 w-8" />
                    </div>
                    <div>
                      <h4 className="text-base font-bold text-white">展馆概念策划方案报告 (.docx)</h4>
                      <p className="text-sm text-gray-500 mt-1 max-w-xs">包含策展定位、内容大纲、布展清单、以及 6 个子 Agent 输出的建筑动线和灯光等空间说明。</p>
                    </div>
                    <a
                      href={`/api/projects/${id}/export?format=word`}
                      download
                      className="px-6 py-2.5 text-sm font-semibold text-white bg-primary rounded-lg shadow-lg hover:bg-primary/95 flex items-center gap-1.5 mt-2 transition-all"
                    >
                      <Download className="h-4 w-4" />
                      导出 Word 报告文档
                    </a>
                  </div>

                  {/* Excel spreadsheets xlsx export */}
                  <div className="p-6 rounded-xl bg-white/2 border border-white/5 flex flex-col gap-4 items-center text-center">
                    <div className="h-16 w-16 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center mb-1">
                      <FileSpreadsheet className="h-8 w-8" />
                    </div>
                    <div>
                      <h4 className="text-base font-bold text-white">效果图 7 Part Prompt 表格 (.xlsx)</h4>
                      <p className="text-sm text-gray-500 mt-1 max-w-xs">将各个分部分、单元的 7 维度特征集成表打包，并内置适配 Midjourney、SD 等引擎的生图渲染词。</p>
                    </div>
                    <a
                      href={`/api/projects/${id}/export?format=excel`}
                      download
                      className="px-6 py-2.5 text-sm font-semibold text-white bg-accent rounded-lg shadow-lg hover:bg-accent/95 flex items-center gap-1.5 mt-2 transition-all"
                    >
                      <Download className="h-4 w-4" />
                      导出 Excel 组 Prompt 矩阵
                    </a>
                  </div>
                </div>
              </div>
            )}

            {/* Stage review audit form panel */}
            {activeStage !== "export" && (
              <div className="mt-8 border-t border-white/5 pt-6 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-base font-bold text-white flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    人机协同：人工审核与版本管理
                  </h4>
                  <button
                    onClick={fetchVersions}
                    className="text-sm text-primary hover:text-white transition-colors"
                  >
                    查看历史生成版本对比
                  </button>
                </div>

                <form onSubmit={handleSaveFeedback} className="grid grid-cols-1 md:grid-cols-3 gap-5 items-end bg-white/2 p-4 rounded-xl border border-white/5">
                  <div className="flex flex-col gap-1.5 md:col-span-1">
                    <label className="text-sm text-gray-400">方案质量评分</label>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(star)}
                          className="p-0.5 text-amber-400"
                        >
                          <Star className={`h-5 w-5 ${rating >= star ? "fill-amber-400" : ""}`} />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5 md:col-span-2">
                    <label className="text-sm text-gray-400">修改批注或反馈建议</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="在此处填写对当前阶段 AI 方案的优化建议，锁定后即可向下游流转"
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        className="flex-1 px-3 py-2 text-sm rounded bg-background border border-gray-800 text-white focus:outline-none focus:border-primary/50"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 text-sm font-semibold text-white bg-primary rounded shadow-md hover:bg-primary/95 transition-all flex items-center gap-1.5"
                      >
                        <Lock className="h-3.5 w-3.5" />
                        审核锁定通过
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            )}

            {/* Version compare panel popup modal */}
            {showCompare && (
              <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                <div className="glass-panel w-full max-w-3xl flex flex-col max-h-[85vh] bg-slate-900 border-gray-800 shadow-2xl">
                  <div className="p-5 border-b border-white/5 flex items-center justify-between">
                    <h3 className="text-base font-bold text-white">版本变更记录与内容回滚</h3>
                    <button
                      onClick={() => setShowCompare(false)}
                      className="text-gray-400 hover:text-white px-2 py-1 rounded text-sm hover:bg-white/5"
                    >
                      关闭
                    </button>
                  </div>
                  <div className="p-5 overflow-y-auto flex-1 flex flex-col gap-4">
                    {versions.length === 0 ? (
                      <p className="text-sm text-gray-500 text-center py-12">暂无版本历史记录，多次生成与人工修改将自动保存版本。</p>
                    ) : (
                      versions.map((ver) => (
                        <div key={ver.id} className="p-4 rounded bg-white/2 border border-white/5 flex flex-col gap-2">
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-semibold text-primary">版本 v{ver.version}</span>
                            <span className="text-[11px] text-gray-500">{new Date(ver.createdAt).toLocaleString()}</span>
                          </div>
                          <p className="text-sm text-gray-300 italic">备注: {ver.comment}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

          </div>
        </section>
      </div>
    </div>
  );
}

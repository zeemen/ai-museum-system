import fs from "fs";
import path from "path";
import { deleteProjectImages } from "./fileStore";

export type UserRole = 'admin' | 'user';

export interface User {
  id: string;
  username: string;
  passwordHash: string;
  role: UserRole;
  displayName: string;
  preferredProvider?: string;
  preferredModel?: string;
  createdAt: string;
}

/**
 * 一次成功登录的审计记录。
 *
 * 只记成功的登录：失败登录虽然对撞库检测更有价值，但这个项目的库是单个 JSON 文件，
 * 每写一条就要整体重写一遍。记失败等于把「写 22MB 文件」这个动作暴露给匿名请求，
 * 是一条白送的 DoS 路径。要做失败审计得先把日志挪出主库。
 */
export interface LoginLog {
  id: string;
  userId: string;
  username: string;
  /** 归一化后的客户端 IP。注意：来自 x-forwarded-for 最左段，客户端可伪造。 */
  ip: string;
  /** 原始转发链，仅在有代理跳数时留存——用于辨别 ip 字段是否被伪造。 */
  forwardedFor?: string;
  userAgent?: string;
  at: string;
}

export interface ApiKeyStore {
  openai?: string;
  gemini?: string;
  deepseek?: string;
  kimi?: string;
  qwen?: string;
  // API base URL overrides per provider
  openai_base?: string;
  gemini_base?: string;
  deepseek_base?: string;
  kimi_base?: string;
  qwen_base?: string;
  // Default model name per provider
  openai_model?: string;
  gemini_model?: string;
  deepseek_model?: string;
  kimi_model?: string;
  qwen_model?: string;
  // Global model selection by purpose. "text" = text-only calls,
  // "visual" = calls whose uploaded materials contain images (multimodal).
  text_model_provider?: string;
  text_model_name?: string;
  visual_model_provider?: string;
  visual_model_name?: string;
}

// Resolved global model selection for a given purpose.
export interface ModelSelection {
  provider: string;
  model: string;
  apiKey: string;
  apiBase: string;
}

// Define the root paths
const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

// Define Data interfaces
export interface Project {
  id: string;
  name: string;
  type: string; // e.g., 'city' (城市馆), 'culture' (非遗), 'energy' (新能源), 'medical' (生命), 'tea' (茶), 'mars' (火星)
  theme: string;
  scale: string; // e.g., 2000 m²
  style: string; // e.g., 现代科技, 东方意境, etc.
  areaCount: number;
  areas: Array<{
    id: string;
    title: string;
    theme: string;
    content: string;
  }>;
  restrictions: string;
  status: string; // 'parsing' | 'curating' | 'designing' | 'prompting' | 'exporting' | 'completed'
  createdAt: string;
  /**
   * 创建者 user id。决定谁能读写该项目（admin 不受限）。
   * 可选仅为兼容归属机制上线前的存量数据——initDb 会把它们回填给管理员。
   */
  createdBy?: string;
  // Extended project profile fields (optional for backward compatibility)
  client?: string;            // 委托方/甲方单位
  location?: string;          // 项目地址
  budget?: string;            // 项目预算（万元）
  deadline?: string;          // 计划交付时间
  targetAudience?: string;    // 目标受众群体
  purpose?: string;           // 建设目的与背景
  sourceDocTypes?: string[];  // 已备文件类型
  exhibitionArea?: string;    // 布展区面积（m²）
  tempArea?: string;          // 临展区面积（m²）
  functionalArea?: string;    // 功能区面积（m²）
}

export interface FileAsset {
  id: string;
  projectId: string;
  name: string;
  path: string;
  type: string;       // 'file' | 'url'
  size: number;
  docTypeLabel?: string;  // e.g. "[业主提供] 建筑图纸"
  url?: string;           // for URL entries
  parsedText?: string;
  /** 图片类文件的磁盘相对路径（相对 data/），见 lib/fileStore。不进 db.json 正文。 */
  imagePath?: string;
  /** 图片 MIME，调用视觉模型时要带上。 */
  mimeType?: string;
  /**
   * 原件已存盘、但当前没有模型能识读（.dwg/.dxf/.svg）。
   * 留着是为了将来切换到能理解这些格式的模型时直接可用。
   */
  archiveOnly?: boolean;
  tags?: string[];
  status: 'pending' | 'success' | 'error';
  createdAt: string;
}

export interface AgentTask {
  id: string;
  projectId: string;
  stage: string; // 'parsing' | 'curation' | 'space_design' | 'prompt_integration' | 'report_export'
  status: 'idle' | 'running' | 'done' | 'error';
  logs: string[];
  error?: string;
  duration?: number;
  updatedAt: string;
}

export interface AgentOutput {
  id: string;
  projectId: string;
  stage: string; // 'curation' | 'space_design' | 'prompt_integration'
  type: string; // 'outline' | 'spatial' | 'prompts'
  content: unknown; // Schema-specific persisted payload; narrow at point of use
  isLocked: boolean;
  updatedAt: string;
}

export interface ModelConfig {
  id: string;
  stage: string; // 'parse' | 'curation' | 'master_design' | 'exhibit_design' | 'wall_design' | 'graphic_design' | 'digital_design' | 'lighting_design' | 'prompt' | 'report'
  provider: string; // 'openai' | 'gemini' | 'claude' | 'kimi' | 'deepseek' | 'local'
  model: string;
  temperature: number;
  topP: number;
  maxTokens: number;
  systemPrompt: string;
  knowledgeScope: string[];
  checkRules: string[];
  retryCount: number;
  costLimit: number;
}

export interface OptionMenu {
  id: string;
  type: string; // 'museum_type' | 'space_style' | 'multimedia' | 'material' | 'lighting'
  label: string;
  description: string;
  applicableTo?: string[];
  sortOrder: number;
}

export interface ReviewFeedback {
  id: string;
  projectId: string;
  stage: string;
  score: number;
  issues: string[];
  comment: string;
  isApproved: boolean;
  createdAt: string;
}

export interface ExportArtifact {
  id: string;
  projectId: string;
  type: string; // 'word' | 'excel' | 'pdf' | 'markdown'
  template: string;
  path: string;
  status: 'pending' | 'success' | 'error';
  createdAt: string;
}

export interface OutputVersion {
  id: string;
  projectId: string;
  stage: string;
  version: number;
  content: unknown;
  modifiedBy: string;
  comment: string;
  createdAt: string;
}

export interface DatabaseSchema {
  projects: Project[];
  files: FileAsset[];
  tasks: AgentTask[];
  outputs: AgentOutput[];
  model_configs: ModelConfig[];
  option_menus: OptionMenu[];
  review_feedbacks: ReviewFeedback[];
  export_artifacts: ExportArtifact[];
  output_versions: OutputVersion[];
  api_keys: ApiKeyStore;
  users: User[];
  login_logs: LoginLog[];
}

// Initial default menus and configs to populate db
const DEFAULT_OPTION_MENUS: OptionMenu[] = [
  { id: "m1", type: "museum_type", label: "城市馆《未来湾区》", description: "面向城市规划与前沿科技展示，探索人与城市未来共生", sortOrder: 1 },
  { id: "m2", type: "museum_type", label: "非遗馆《火与土之间》", description: "以陶瓷文明为线索，表现传统器物与文明的温度", sortOrder: 2 },
  { id: "m3", type: "museum_type", label: "新能源馆《光之革命》", description: "探讨能源进化历程与零碳未来的愿景", sortOrder: 3 },
  { id: "m4", type: "museum_type", label: "医学生命馆《人体宇宙》", description: "微观化细胞、免疫系统探秘与宏观生命共鸣", sortOrder: 4 },
  { id: "m5", type: "museum_type", label: "茶文化馆《一叶见山河》", description: "将东方茶道融入空间美学与心境哲学", sortOrder: 5 },
  { id: "m6", type: "museum_type", label: "火星移民馆《第二家园》", description: "航天探索、太空生存与地球反思主题", sortOrder: 6 },
  
  { id: "s1", type: "space_style", label: "科技未来 · 数字沉浸", description: "冷色调、发光材质、屏幕消隐、暗场戏剧光", sortOrder: 1 },
  { id: "s2", type: "space_style", label: "历史厚重 · 古典文博", description: "大地色系、温润原木、重点聚焦式文物用光", sortOrder: 2 },
  { id: "s3", type: "space_style", label: "现代简约 · 留白画盒", description: "极简纯白、柔和漫反射、中性留白，突出作品本身", sortOrder: 3 },
  { id: "s4", type: "space_style", label: "清新雅致 · 东方意境", description: "新中式格栅、山水借景、虚实明暗对比、烟雨淡雅", sortOrder: 4 },
  
  { id: "t1", type: "multimedia", label: "沉浸式环幕投影", description: "用于大场景渲染，增强空间感", sortOrder: 1 },
  { id: "t2", type: "multimedia", label: "互动滑轨屏", description: "用于展示时间轴、产品结构等长图文", sortOrder: 2 },
  { id: "t3", type: "multimedia", label: "数字互动沙盘", description: "物理模型结合声光电投影，展示宏观地理与规划", sortOrder: 3 },
  { id: "t4", type: "multimedia", label: "CAVE沉浸式空间", description: "五面投影盒体，身临其境的完全立体包围体验", sortOrder: 4 },
  { id: "t5", type: "multimedia", label: "全息风扇/成像柜", description: "空气中悬浮呈现文物或科技产品的3D结构", sortOrder: 5 }
];

const DEFAULT_MODEL_CONFIGS: ModelConfig[] = [
  {
    id: "cfg_parse",
    stage: "parse",
    provider: "local",
    model: "Mock-Analyzer-v1.0",
    temperature: 0.1,
    topP: 0.9,
    maxTokens: 2000,
    systemPrompt: "解析招标文件与项目需求，提取项目类型、面积、空间条件及设计约束。",
    knowledgeScope: ["rules"],
    checkRules: ["no_empty_params"],
    retryCount: 2,
    costLimit: 1.0
  },
  {
    id: "cfg_curation",
    stage: "curation",
    provider: "local",
    model: "Mock-Curator-v1.0",
    temperature: 0.7,
    topP: 0.95,
    maxTokens: 4000,
    systemPrompt: "负责根据项目参数进行创意推导，生成策展大纲、展示内容大纲、布展大纲和Prompt Part 1。",
    knowledgeScope: ["methodology", "templates"],
    checkRules: ["4_level_heirarchy"],
    retryCount: 2,
    costLimit: 5.0
  },
  {
    id: "cfg_master_design",
    stage: "master_design",
    provider: "local",
    model: "Mock-SpatialMaster-v1.0",
    temperature: 0.4,
    topP: 0.9,
    maxTokens: 3000,
    systemPrompt: "空间总体设计：定义空间定位、艺术调性、参观流线结构，生成Part 2建筑空间描述。",
    knowledgeScope: ["spatial-master-manual"],
    checkRules: ["dimensions_provided"],
    retryCount: 2,
    costLimit: 2.0
  },
  {
    id: "cfg_exhibit_design",
    stage: "exhibit_design",
    provider: "local",
    model: "Mock-ExhibitDesigner-v1.0",
    temperature: 0.6,
    topP: 0.9,
    maxTokens: 3000,
    systemPrompt: "展品展项设计：设计互动装置、实体装置、展柜和展品陈列，生成Part 3描述。",
    knowledgeScope: ["exhibit-mount-manual"],
    checkRules: ["exhibit_list_complete"],
    retryCount: 2,
    costLimit: 2.0
  },
  {
    id: "cfg_wall_design",
    stage: "wall_design",
    provider: "local",
    model: "Mock-WallDesigner-v1.0",
    temperature: 0.4,
    topP: 0.9,
    maxTokens: 3000,
    systemPrompt: "展立面设计：确定展墙造型、材质、分割手法，生成Part 4描述。",
    knowledgeScope: ["exhibition-manual"],
    checkRules: ["materials_specified"],
    retryCount: 2,
    costLimit: 2.0
  },
  {
    id: "cfg_digital_design",
    stage: "digital_design",
    provider: "local",
    model: "Mock-DigitalDesigner-v1.0",
    temperature: 0.5,
    topP: 0.9,
    maxTokens: 3000,
    systemPrompt: "多媒体互动：设计数字化展项、声光电联动、软硬件方案，生成Part 6描述。",
    knowledgeScope: ["digital-exhibit-manual"],
    checkRules: ["tech_specs_valid"],
    retryCount: 2,
    costLimit: 2.0
  },
  {
    id: "cfg_lighting_design",
    stage: "lighting_design",
    provider: "local",
    model: "Mock-LightingDesigner-v1.0",
    temperature: 0.3,
    topP: 0.9,
    maxTokens: 3000,
    systemPrompt: "灯光照明：设计基础照明、洗墙照明、展品重点照明、色温，生成Part 7描述。",
    knowledgeScope: ["lighting-design-manual"],
    checkRules: ["lux_levels_defined"],
    retryCount: 2,
    costLimit: 2.0
  }
];

const INITIAL_DB: DatabaseSchema = {
  projects: [],
  files: [],
  tasks: [],
  outputs: [],
  model_configs: DEFAULT_MODEL_CONFIGS,
  option_menus: DEFAULT_OPTION_MENUS,
  review_feedbacks: [],
  export_artifacts: [],
  output_versions: [],
  api_keys: {},
  users: [],
  login_logs: [],
};

/**
 * 模式升级（补缺失的顶层键、回填 createdBy）是一次性工作，每进程跑一次即可。
 *
 * 此前 initDb 没有这个标记，而它被每个 readDb / writeDb 调用——于是每一次数据库
 * 访问都要把 20MB+ 的 db.json 完整读出来再解析一遍，只为检查几个键在不在。
 * 一个项目详情接口会访问 6 次数据库，实测 515ms 里约 520ms 的理论开销全在这儿，
 * 只读缓存被它整个抵消掉。
 */
let schemaChecked = false;

// Initialize database
export function initDb() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!fs.existsSync(DB_FILE)) {
    writeJsonAtomic(DB_FILE, INITIAL_DB);
    schemaChecked = true;
  } else if (schemaChecked) {
    // 本进程已经检查过，不必为每次读写重新解析整个文件。
    return;
  } else {
    // Check if some fields are missing (schema upgrade)
    try {
      const current: Record<string, unknown> = JSON.parse(fs.readFileSync(DB_FILE, "utf-8"));
      let updated = false;

      for (const key of Object.keys(INITIAL_DB)) {
        if (!(key in current)) {
          current[key] = INITIAL_DB[key as keyof DatabaseSchema];
          updated = true;
        }
      }
      
      // 一次性回填：归属机制上线前建的项目没有 createdBy。统一归给管理员账号，
      // 使其在新的按人访问规则下仍然可达（且对普通用户不可见）。
      const rawProjects = current.projects as Array<{ createdBy?: string }> | undefined;
      const rawUsers = current.users as Array<{ id?: string; role?: string }> | undefined;
      const adminId = rawUsers?.find((u) => u?.role === "admin")?.id;
      if (Array.isArray(rawProjects) && adminId) {
        for (const project of rawProjects) {
          if (project && !project.createdBy) {
            project.createdBy = adminId;
            updated = true;
          }
        }
      }

      if (updated) {
        writeJsonAtomic(DB_FILE, current);
      }
      schemaChecked = true;
    } catch (err) {
      // 绝不用空库覆盖。此前这里在解析失败时直接写回 INITIAL_DB：一次被中断的
      // 写入留下半截 JSON，下次启动就会把全部项目数据清零，且不可恢复。
      // 现在原样保留文件并抛错——启动失败是可修的，静默清库不是。
      throw new Error(
        `data/db.json 解析失败，已保留原文件未做任何改写，请人工检查后再启动。` +
          `原始错误：${err instanceof Error ? err.message : String(err)}`
      );
    }
  }
}

/** 每个 (项目, 阶段) 组保留的版本数上限。 */
/** 登录日志保留条数上限（全局，超出后淘汰最旧的）。 */
const LOGIN_LOG_LIMIT = 500;

const OUTPUT_VERSION_LIMIT = 30;

/**
 * 上限生效时刻。早于此刻的版本永不自动淘汰。
 *
 * 「版本变更记录与内容回滚」是真实在用的功能，加上限是为了阻止版本表无限膨胀
 * （它此前占了 db.json 体积的 86%），不是为了回头删用户已有的回滚点。所以淘汰
 * 只发生在这个时刻之后新产生的版本里：存量历史原样保留，新增部分按组封顶。
 */
const OUTPUT_VERSION_CUTOFF = "2026-09-19T00:00:00.000Z";

/**
 * 把某个 (项目, 阶段) 组中「上限生效后新增的版本」裁到上限以内，保留最新的若干个。
 * 返回新数组，不修改入参。
 */
function pruneOutputVersions(
  all: OutputVersion[],
  projectId: string,
  stage: string
): OutputVersion[] {
  const prunable = all
    .filter(
      (v) =>
        v.projectId === projectId &&
        v.stage === stage &&
        v.createdAt >= OUTPUT_VERSION_CUTOFF
    )
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const excess = prunable.length - OUTPUT_VERSION_LIMIT;
  if (excess <= 0) return all;

  const doomed = new Set(prunable.slice(0, excess).map((v) => v.id));
  return all.filter((v) => !doomed.has(v.id));
}

/**
 * 已解析的库缓存，只服务只读路径。
 *
 * 一次 readDb 要读 + 解析 20MB+（实测约 90ms），而打开一个项目详情页会连着调用
 * getProject / Files / Tasks / Outputs / Feedbacks / Exports 再加一次鉴权查询——
 * 同一个文件被反复解析 7 次。缓存把这 7 次降到 1 次。
 *
 * 两道保险控制新鲜度：写入方在 writeJsonAtomic 里主动失效；另外比对 mtime + size，
 * 兜住本进程之外对文件的改动（手工编辑、恢复备份）。
 */
let dbCache: { mtimeMs: number; size: number; db: DatabaseSchema } | null = null;

function readDbCached(): DatabaseSchema {
  initDb();
  const stat = fs.statSync(DB_FILE);
  if (dbCache && dbCache.mtimeMs === stat.mtimeMs && dbCache.size === stat.size) {
    return dbCache.db;
  }
  const parsed = JSON.parse(fs.readFileSync(DB_FILE, "utf-8")) as DatabaseSchema;
  dbCache = { mtimeMs: stat.mtimeMs, size: stat.size, db: parsed };
  return parsed;
}

/**
 * getter 的返回值一律深拷贝后再交出去。
 *
 * 缓存对象的引用绝不能外流：调用方确实会就地修改拿到的对象（例如
 * promptSubPartitionRunner 里的 `project.status = nextStatus`），直接返回引用会把
 * 一份尚未落盘的修改留在缓存里，被后续请求当成真实数据读到。
 * 实测拷贝代价远低于重新解析：单个项目 0.01ms、最大的一组版本 10ms，对比 90ms。
 */
function clone<T>(value: T): T {
  return structuredClone(value);
}

// Low-level helper to read database
export function readDb(): DatabaseSchema {
  initDb();
  // 不再在失败时兜底返回 INITIAL_DB：调用方普遍是「读出来 → 改一改 → 写回去」，
  // 一旦读失败却拿到一个空库，紧接着的写入就会把整个库真的清空。让错误抛出去，
  // 路由的 try/catch 会转成 500——报错是可恢复的，静默丢数据不是。
  const content = fs.readFileSync(DB_FILE, "utf-8");
  return JSON.parse(content) as DatabaseSchema;
}

/**
 * 先写临时文件再 rename。同一分区上 rename 是原子的：中途崩溃/断电/磁盘写满
 * 只会留下一个 .tmp，db.json 要么是完整的旧内容、要么是完整的新内容。
 * 直接覆盖写一个 20MB+ 的文件则可能留下被截断的 JSON。
 */
function writeJsonAtomic(file: string, data: unknown) {
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf-8");
  fs.renameSync(tmp, file);
  // 本进程自己的写入立即失效缓存，不依赖 mtime 精度：同一毫秒内的两次写入若
  // 体积恰好相同，仅靠 mtime + size 判断会读到过期内容。
  dbCache = null;
}

// Low-level helper to write database
export function writeDb(db: DatabaseSchema) {
  initDb();
  writeJsonAtomic(DB_FILE, db);
}

// Providers whose secrets/connection settings can be supplied via environment.
const API_PROVIDERS = ["openai", "gemini", "deepseek", "kimi", "qwen"] as const;
type ApiProvider = (typeof API_PROVIDERS)[number];

// Per-provider source for a resolved API key, used by the admin UI.
export type ApiKeySource = "env" | "db" | "none";
export type ApiKeyStatus = Record<ApiProvider, { source: ApiKeySource; configured: boolean }>;

function envValue(name: string): string | undefined {
  const v = process.env[name];
  return v && v.trim() !== "" ? v.trim() : undefined;
}

// Build a partial ApiKeyStore from environment variables.
// Convention: <PROVIDER>_API_KEY and <PROVIDER>_API_BASE (e.g. QWEN_API_KEY).
// Only defined, non-empty values are included so env strictly overlays db.
function envApiKeys(): Partial<ApiKeyStore> {
  const overlay: Partial<ApiKeyStore> = {};
  for (const p of API_PROVIDERS) {
    const key = envValue(`${p.toUpperCase()}_API_KEY`);
    if (key) overlay[p] = key;
    const base = envValue(`${p.toUpperCase()}_API_BASE`);
    if (base) overlay[`${p}_base` as keyof ApiKeyStore] = base;
  }
  return overlay;
}

// High-level DAO methods
export const db = {
  // Projects
  getProjects(): Project[] {
    return clone(readDbCached().projects);
  },
  
  getProject(id: string): Project | undefined {
    return clone(readDbCached().projects.find(p => p.id === id));
  },
  
  saveProject(project: Project): Project {
    const currentDb = readDb();
    const index = currentDb.projects.findIndex(p => p.id === project.id);
    if (index >= 0) {
      currentDb.projects[index] = project;
    } else {
      currentDb.projects.push(project);
    }
    writeDb(currentDb);
    return project;
  },
  
  deleteProject(id: string): boolean {
    const currentDb = readDb();
    const len = currentDb.projects.length;
    currentDb.projects = currentDb.projects.filter(p => p.id !== id);
    // Delete files, tasks, outputs associated
    currentDb.files = currentDb.files.filter(f => f.projectId !== id);
    currentDb.tasks = currentDb.tasks.filter(t => t.projectId !== id);
    currentDb.outputs = currentDb.outputs.filter(o => o.projectId !== id);
    currentDb.output_versions = currentDb.output_versions.filter(v => v.projectId !== id);
    currentDb.review_feedbacks = currentDb.review_feedbacks.filter(f => f.projectId !== id);
    currentDb.export_artifacts = currentDb.export_artifacts.filter(a => a.projectId !== id);
    writeDb(currentDb);
    // 图片存在卷上而不在 db 里，必须单独清，否则会永远留在磁盘上。
    deleteProjectImages(id);
    return currentDb.projects.length < len;
  },

  // Files
  getProjectFiles(projectId: string): FileAsset[] {
    return clone(readDbCached().files.filter(f => f.projectId === projectId));
  },

  saveFile(file: FileAsset): FileAsset {
    const currentDb = readDb();
    const index = currentDb.files.findIndex(f => f.id === file.id);
    if (index >= 0) {
      currentDb.files[index] = file;
    } else {
      currentDb.files.push(file);
    }
    writeDb(currentDb);
    return file;
  },

  deleteFile(id: string): boolean {
    const currentDb = readDb();
    const len = currentDb.files.length;
    currentDb.files = currentDb.files.filter(f => f.id !== id);
    writeDb(currentDb);
    return currentDb.files.length < len;
  },

  // Tasks
  getProjectTasks(projectId: string): AgentTask[] {
    return clone(readDbCached().tasks.filter(t => t.projectId === projectId));
  },

  getTask(projectId: string, stage: string): AgentTask | undefined {
    return clone(readDbCached().tasks.find(t => t.projectId === projectId && t.stage === stage));
  },

  saveTask(task: AgentTask): AgentTask {
    const currentDb = readDb();
    const index = currentDb.tasks.findIndex(t => t.projectId === task.projectId && t.stage === task.stage);
    if (index >= 0) {
      currentDb.tasks[index] = task;
    } else {
      currentDb.tasks.push(task);
    }
    writeDb(currentDb);
    return task;
  },

  // Outputs
  getProjectOutputs(projectId: string): AgentOutput[] {
    return clone(readDbCached().outputs.filter(o => o.projectId === projectId));
  },

  getOutput(projectId: string, stage: string): AgentOutput | undefined {
    return clone(readDbCached().outputs.find(o => o.projectId === projectId && o.stage === stage));
  },

  saveOutput(output: AgentOutput): AgentOutput {
    const currentDb = readDb();
    const index = currentDb.outputs.findIndex(o => o.projectId === output.projectId && o.stage === output.stage);
    
    // Save version history before updating
    if (index >= 0) {
      const previousOutput = currentDb.outputs[index];
      // Simple check to make sure content actually changed
      if (JSON.stringify(previousOutput.content) !== JSON.stringify(output.content)) {
        const versions = currentDb.output_versions.filter(v => v.projectId === output.projectId && v.stage === output.stage);
        // 用最大版本号 +1，而不是 length + 1。一旦有版本被淘汰，length 会回退，
        // 按长度编号就会生成重复的 id 和 version。
        const nextVerNum = versions.reduce((max, v) => Math.max(max, v.version), 0) + 1;
        currentDb.output_versions.push({
          id: `v_${output.projectId}_${output.stage}_${nextVerNum}`,
          projectId: output.projectId,
          stage: output.stage,
          version: nextVerNum,
          content: previousOutput.content,
          modifiedBy: "System/User",
          comment: nextVerNum === 1 ? "Initial model output" : `Revision version ${nextVerNum}`,
          createdAt: new Date().toISOString()
        });
        currentDb.output_versions = pruneOutputVersions(
          currentDb.output_versions, output.projectId, output.stage
        );
      }
      currentDb.outputs[index] = output;
    } else {
      currentDb.outputs.push(output);
    }
    writeDb(currentDb);
    return output;
  },

  // Configs
  getModelConfigs(): ModelConfig[] {
    return clone(readDbCached().model_configs);
  },

  saveModelConfig(config: ModelConfig): ModelConfig {
    const currentDb = readDb();
    const index = currentDb.model_configs.findIndex(c => c.stage === config.stage);
    if (index >= 0) {
      currentDb.model_configs[index] = config;
    } else {
      currentDb.model_configs.push(config);
    }
    writeDb(currentDb);
    return config;
  },

  // Option Menus
  getOptionMenus(): OptionMenu[] {
    return clone(readDbCached().option_menus);
  },

  saveOptionMenu(menu: OptionMenu): OptionMenu {
    const currentDb = readDb();
    const index = currentDb.option_menus.findIndex(m => m.id === menu.id);
    if (index >= 0) {
      currentDb.option_menus[index] = menu;
    } else {
      currentDb.option_menus.push(menu);
    }
    writeDb(currentDb);
    return menu;
  },

  deleteOptionMenu(id: string): boolean {
    const currentDb = readDb();
    const len = currentDb.option_menus.length;
    currentDb.option_menus = currentDb.option_menus.filter(m => m.id !== id);
    writeDb(currentDb);
    return currentDb.option_menus.length < len;
  },

  // Versions
  getOutputVersions(projectId: string, stage: string): OutputVersion[] {
    return clone(readDbCached().output_versions.filter(v => v.projectId === projectId && v.stage === stage));
  },

  // Feedbacks
  getFeedbacks(projectId: string): ReviewFeedback[] {
    return clone(readDbCached().review_feedbacks.filter(f => f.projectId === projectId));
  },

  saveFeedback(feedback: ReviewFeedback): ReviewFeedback {
    const currentDb = readDb();
    currentDb.review_feedbacks.push(feedback);
    writeDb(currentDb);
    return feedback;
  },

  // Export artifacts
  getExportArtifacts(projectId: string): ExportArtifact[] {
    return clone(readDbCached().export_artifacts.filter(a => a.projectId === projectId));
  },

  saveExportArtifact(artifact: ExportArtifact): ExportArtifact {
    const currentDb = readDb();
    const index = currentDb.export_artifacts.findIndex(a => a.id === artifact.id);
    if (index >= 0) {
      currentDb.export_artifacts[index] = artifact;
    } else {
      currentDb.export_artifacts.push(artifact);
    }
    writeDb(currentDb);
    return artifact;
  },

  // API Keys
  // Resolved keys for runtime use. Environment variables take precedence over
  // values stored in db.json, so secrets can be supplied via env in production.
  getApiKeys(): ApiKeyStore {
    return { ...readDbCached().api_keys, ...envApiKeys() };
  },

  // Resolve the global text/visual model selection into provider + model +
  // credentials. Returns null if that purpose has not been fully configured.
  getModelSelection(kind: "text" | "visual"): ModelSelection | null {
    const keys = this.getApiKeys();
    const provider = (kind === "text" ? keys.text_model_provider : keys.visual_model_provider) ?? "";
    const model = (kind === "text" ? keys.text_model_name : keys.visual_model_name) ?? "";
    if (!provider || !model) return null;
    const apiKey = (keys[provider as keyof ApiKeyStore] as string | undefined) ?? "";
    const apiBase = (keys[`${provider}_base` as keyof ApiKeyStore] as string | undefined) ?? "";
    if (!apiKey) return null;
    return { provider, model, apiKey, apiBase };
  },

  // Per-provider key source for the admin UI (never exposes the secret value).
  getApiKeyStatus(): ApiKeyStatus {
    const stored = readDbCached().api_keys;
    const env = envApiKeys();
    const status = {} as ApiKeyStatus;
    for (const p of API_PROVIDERS) {
      if (env[p]) status[p] = { source: "env", configured: true };
      else if (stored[p] && stored[p] !== "") status[p] = { source: "db", configured: true };
      else status[p] = { source: "none", configured: false };
    }
    return status;
  },

  saveApiKeys(keys: Partial<ApiKeyStore>) {
    const currentDb = readDb();
    currentDb.api_keys = { ...currentDb.api_keys, ...keys };
    writeDb(currentDb);
    return currentDb.api_keys;
  },

  // Users
  getUsers(): User[] {
    return clone(readDbCached().users ?? []);
  },

  getUser(id: string): User | undefined {
    return this.getUsers().find((u) => u.id === id);
  },

  getUserByUsername(username: string): User | undefined {
    return this.getUsers().find((u) => u.username === username);
  },

  saveUser(user: User): User {
    const currentDb = readDb();
    if (!currentDb.users) currentDb.users = [];
    const index = currentDb.users.findIndex((u) => u.id === user.id);
    if (index >= 0) {
      currentDb.users[index] = user;
    } else {
      currentDb.users.push(user);
    }
    writeDb(currentDb);
    return user;
  },

  // Login audit
  /**
   * 追加一条登录记录并按上限裁剪。
   *
   * 上限是必须的：库是单个 JSON 文件，登录日志无界增长会直接拖慢每一次读写——
   * output_versions 已经踩过一次这个坑（项目详情 990ms）。
   */
  recordLogin(entry: LoginLog): LoginLog {
    const currentDb = readDb();
    if (!currentDb.login_logs) currentDb.login_logs = [];
    currentDb.login_logs.push(entry);
    const excess = currentDb.login_logs.length - LOGIN_LOG_LIMIT;
    if (excess > 0) currentDb.login_logs.splice(0, excess);
    writeDb(currentDb);
    return entry;
  },

  /** 登录日志，最新的在前。 */
  getLoginLogs(limit = LOGIN_LOG_LIMIT): LoginLog[] {
    const all = clone(readDbCached().login_logs ?? []) as LoginLog[];
    return all.reverse().slice(0, limit);
  },

  /** 某个用户的最近一次登录；未登录过时为 undefined。 */
  getLastLogin(userId: string): LoginLog | undefined {
    const all = readDbCached().login_logs ?? [];
    for (let i = all.length - 1; i >= 0; i--) {
      if (all[i].userId === userId) return clone(all[i]) as LoginLog;
    }
    return undefined;
  },

  deleteUser(id: string): boolean {
    const currentDb = readDb();
    if (!currentDb.users) return false;
    const index = currentDb.users.findIndex((u) => u.id === id);
    if (index < 0) return false;
    currentDb.users.splice(index, 1);
    writeDb(currentDb);
    return true;
  },
};

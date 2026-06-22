"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Settings2, Eye, EyeOff, ChevronDown, ChevronUp, Save, Trash2, Type, Image as ImageIcon } from "lucide-react";

/** One model config (a single provider/model/key/base). */
export interface RunModelConfig {
  provider: string;
  modelName: string;
  apiKey: string;
  apiBase: string;
}

/** The per-user run-params output: a 文字模型 and a 视觉模型, set independently. */
export interface RunModels {
  text: RunModelConfig;
  visual: RunModelConfig;
}

/** @deprecated single-model shape — kept for per-discipline overrides. */
export type RunParams = RunModelConfig;

/** True when either the 文字 or 视觉 model has an API key configured. */
export function runModelsHaveKey(rm: RunModels | null): boolean {
  return !!(rm && (rm.text.apiKey || rm.visual.apiKey));
}

interface RunParamsPanelProps {
  onChange: (models: RunModels) => void;
}

const MODEL_PRESETS: Record<string, string[]> = {
  gemini: ["gemini-2.0-flash", "gemini-1.5-flash", "gemini-1.5-pro", "gemini-2.0-flash-exp"],
  openai: ["gpt-4o", "gpt-4o-mini", "o1-mini", "o3-mini"],
  deepseek: ["deepseek-chat", "deepseek-reasoner"],
  kimi: ["moonshot-v1-8k", "moonshot-v1-32k", "moonshot-v1-128k"],
  qwen: ["qwen-max", "qwen-plus", "qwen-turbo"],
};

const PROVIDER_LABELS: Record<string, string> = {
  gemini: "Google Gemini",
  openai: "OpenAI",
  deepseek: "DeepSeek",
  kimi: "月之暗面 Kimi",
  qwen: "阿里通义千问",
};

const DEFAULT_MODEL: Record<string, string> = {
  gemini: "gemini-2.0-flash",
  openai: "gpt-4o",
  deepseek: "deepseek-chat",
  kimi: "moonshot-v1-32k",
  qwen: "qwen-max",
};

interface ProviderConfig {
  apiKey: string;
  modelName: string;
  apiBase: string;
}

/** Editing state for one category (文字 or 视觉). */
interface CatState {
  provider: string;
  configs: Record<string, ProviderConfig>;
  custom: boolean;
}

function defaultCat(): CatState {
  return { provider: "gemini", configs: {}, custom: false };
}

function getProviderConfig(configs: Record<string, ProviderConfig>, provider: string): ProviderConfig {
  return configs[provider] ?? { apiKey: "", modelName: DEFAULT_MODEL[provider] ?? "", apiBase: "" };
}

/** Immutably set one field on the active provider's config. */
function withField(cat: CatState, field: keyof ProviderConfig, value: string): CatState {
  const cfg = getProviderConfig(cat.configs, cat.provider);
  return { ...cat, configs: { ...cat.configs, [cat.provider]: { ...cfg, [field]: value } } };
}

/** Project a category's active config into the run-model output shape. */
function emit(cat: CatState): RunModelConfig {
  return { provider: cat.provider, ...getProviderConfig(cat.configs, cat.provider) };
}

/** Rebuild a category state from a saved single-model config. */
function catFromConfig(c: RunModelConfig): CatState {
  const presets = MODEL_PRESETS[c.provider] ?? [];
  return {
    provider: c.provider,
    configs: { [c.provider]: { apiKey: c.apiKey, modelName: c.modelName, apiBase: c.apiBase } },
    custom: !!c.modelName && !presets.includes(c.modelName),
  };
}

// ── persistence ──
const STORAGE_KEY = "museum_run_params_v2";
const PLANS_KEY = "museum_run_param_plans_v2";

interface StoredState {
  text: CatState;
  visual: CatState;
}

interface SavedPlan {
  name: string;
  models: RunModels;
}

function loadStored(): StoredState {
  if (typeof window === "undefined") return { text: defaultCat(), visual: defaultCat() };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredState>;
      return { text: parsed.text ?? defaultCat(), visual: parsed.visual ?? defaultCat() };
    }
  } catch {}
  return { text: defaultCat(), visual: defaultCat() };
}

function loadPlans(): SavedPlan[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(PLANS_KEY);
    if (raw) return JSON.parse(raw) as SavedPlan[];
  } catch {}
  return [];
}
function savePlans(plans: SavedPlan[]) {
  try { localStorage.setItem(PLANS_KEY, JSON.stringify(plans)); } catch {}
}

// ── one category editor (controlled) ──
interface CategoryEditorProps {
  title: string;
  hint: string;
  icon: React.ReactNode;
  cat: CatState;
  onChange: (next: CatState) => void;
}

function CategoryEditor({ title, hint, icon, cat, onChange }: CategoryEditorProps) {
  const [showKey, setShowKey] = useState(false);
  const cfg = getProviderConfig(cat.configs, cat.provider);
  const presets = MODEL_PRESETS[cat.provider] ?? [];
  const showAsCustom = cat.custom || (!!cfg.modelName && !presets.includes(cfg.modelName));

  const handleProviderChange = (p: string) => {
    setShowKey(false);
    const newCfg = getProviderConfig(cat.configs, p);
    const pPresets = MODEL_PRESETS[p] ?? [];
    const custom = !!newCfg.modelName && !pPresets.includes(newCfg.modelName);
    onChange({ ...cat, provider: p, custom });
  };

  const handleModelSelectChange = (value: string) => {
    if (value === "__custom__") {
      onChange({ ...withField(cat, "modelName", ""), custom: true });
    } else {
      onChange({ ...withField(cat, "modelName", value), custom: false });
    }
  };

  return (
    <div className="rounded-lg border border-white/5 bg-white/[0.02] p-3 flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <span className="text-primary">{icon}</span>
        <span className="text-sm font-semibold text-white">{title}</span>
        <span className="text-[11px] text-gray-600">{hint}</span>
      </div>

      <div>
        <label className="text-sm text-gray-500 block mb-1">模型供应商</label>
        <select
          value={cat.provider}
          onChange={(e) => handleProviderChange(e.target.value)}
          className="w-full px-2.5 py-1.5 text-sm rounded bg-background border border-gray-700 text-white focus:outline-none focus:border-primary/50"
        >
          {Object.entries(PROVIDER_LABELS).map(([key, label]) => (
            <option key={key} value={key}>{label}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="text-sm text-gray-500 block mb-1">模型名称</label>
        <select
          value={showAsCustom ? "__custom__" : (cfg.modelName || presets[0])}
          onChange={(e) => handleModelSelectChange(e.target.value)}
          className="w-full px-2.5 py-1.5 text-sm rounded bg-background border border-gray-700 text-white focus:outline-none focus:border-primary/50"
        >
          {presets.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
          <option value="__custom__">自定义...</option>
        </select>
        {showAsCustom && (
          <input
            type="text"
            value={cfg.modelName}
            onChange={(e) => onChange(withField(cat, "modelName", e.target.value))}
            placeholder="输入自定义模型名称"
            className="mt-1.5 w-full px-2.5 py-1.5 text-sm rounded bg-background border border-gray-700 text-white focus:outline-none focus:border-primary/50 placeholder-gray-600"
          />
        )}
      </div>

      <div>
        <label className="text-sm text-gray-500 block mb-1">API Key</label>
        <div className="relative">
          <input
            type={showKey ? "text" : "password"}
            value={cfg.apiKey}
            onChange={(e) => onChange(withField(cat, "apiKey", e.target.value))}
            placeholder="sk-..."
            className="w-full px-2.5 py-1.5 pr-9 text-sm rounded bg-background border border-gray-700 text-white focus:outline-none focus:border-primary/50 placeholder-gray-600"
          />
          <button
            type="button"
            onClick={() => setShowKey((v) => !v)}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 transition-colors"
          >
            {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      <div>
        <label className="text-sm text-gray-500 block mb-1">
          API Base URL
          <span className="text-gray-600 font-normal ml-1">（可选）</span>
        </label>
        <input
          type="text"
          value={cfg.apiBase}
          onChange={(e) => onChange(withField(cat, "apiBase", e.target.value))}
          placeholder="默认使用官方接口"
          className="w-full px-2.5 py-1.5 text-sm rounded bg-background border border-gray-700 text-white focus:outline-none focus:border-primary/50 placeholder-gray-600"
        />
      </div>

      <p className={`text-[11px] flex items-center gap-1.5 ${cfg.apiKey ? "text-emerald-400" : "text-gray-600"}`}>
        <span className={`h-1.5 w-1.5 rounded-full inline-block flex-shrink-0 ${cfg.apiKey ? "bg-emerald-400" : "bg-gray-600"}`} />
        {cfg.apiKey
          ? `已配置 ${PROVIDER_LABELS[cat.provider]} · ${cfg.modelName || presets[0]}`
          : "未配置 API Key，将回退到全局模型/本地模板"}
      </p>
    </div>
  );
}

export default function RunParamsPanel({ onChange }: RunParamsPanelProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [text, setText] = useState<CatState>(defaultCat);
  const [visual, setVisual] = useState<CatState>(defaultCat);
  const [plans, setPlans] = useState<SavedPlan[]>([]);
  const [planName, setPlanName] = useState("");
  const [selectedPlan, setSelectedPlan] = useState("");

  const emitModels = useCallback(
    (t: CatState, v: CatState) => onChange({ text: emit(t), visual: emit(v) }),
    [onChange]
  );

  const persist = useCallback((t: CatState, v: CatState) => {
    const stored: StoredState = { text: t, visual: v };
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(stored)); } catch {}
    emitModels(t, v);
  }, [emitModels]);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- SSR-safe init from localStorage on mount */
    const stored = loadStored();
    setText(stored.text);
    setVisual(stored.visual);
    setPlans(loadPlans());
    emitModels(stored.text, stored.visual);
    /* eslint-enable react-hooks/set-state-in-effect */
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateText = (next: CatState) => { setText(next); persist(next, visual); };
  const updateVisual = (next: CatState) => { setVisual(next); persist(text, next); };

  // 运行方案：保存当前两类模型为命名方案 / 载入 / 删除
  const saveCurrentPlan = () => {
    const name = planName.trim();
    if (!name) return;
    const models: RunModels = { text: emit(text), visual: emit(visual) };
    const next = [...plans.filter((p) => p.name !== name), { name, models }];
    setPlans(next); savePlans(next); setSelectedPlan(name); setPlanName("");
  };
  const applyPlan = (name: string) => {
    setSelectedPlan(name);
    const plan = plans.find((p) => p.name === name);
    if (!plan) return;
    const t = catFromConfig(plan.models.text);
    const v = catFromConfig(plan.models.visual);
    setText(t); setVisual(v); persist(t, v);
  };
  const deletePlan = () => {
    if (!selectedPlan) return;
    const next = plans.filter((p) => p.name !== selectedPlan);
    setPlans(next); savePlans(next); setSelectedPlan("");
  };

  const textKey = getProviderConfig(text.configs, text.provider).apiKey;
  const visualKey = getProviderConfig(visual.configs, visual.provider).apiKey;

  return (
    <div className="glass-panel p-5 flex flex-col gap-4">
      <button
        type="button"
        onClick={() => setCollapsed((v) => !v)}
        className="flex items-center justify-between border-b border-white/5 pb-2 group w-full text-left"
      >
        <h3 className="text-base font-bold text-white flex items-center gap-2">
          <Settings2 className="h-4 w-4 text-primary" />
          运行参数设置
        </h3>
        {collapsed
          ? <ChevronDown className="h-4 w-4 text-gray-500 group-hover:text-gray-300 transition-colors flex-shrink-0" />
          : <ChevronUp className="h-4 w-4 text-gray-500 group-hover:text-gray-300 transition-colors flex-shrink-0" />
        }
      </button>

      {!collapsed && (
        <div className="flex flex-col gap-3">
          <CategoryEditor
            title="文字模型"
            hint="处理文本生成"
            icon={<Type className="h-4 w-4" />}
            cat={text}
            onChange={updateText}
          />
          <CategoryEditor
            title="视觉模型"
            hint="处理图片/图纸（建议多模态）"
            icon={<ImageIcon className="h-4 w-4" />}
            cat={visual}
            onChange={updateVisual}
          />

          {/* 运行方案：保存当前两类模型为命名方案，下次直接选用 */}
          <div className="border-t border-white/5 pt-3 flex flex-col gap-2">
            <label className="text-sm text-gray-500 flex items-center gap-1.5">
              <Save className="h-3.5 w-3.5" />运行方案（保存文字+视觉，下次直接选用）
            </label>
            {plans.length > 0 && (
              <div className="flex items-center gap-1.5 min-w-0">
                <select
                  value={selectedPlan}
                  onChange={(e) => applyPlan(e.target.value)}
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-sm rounded bg-background border border-gray-700 text-white focus:outline-none focus:border-primary/50 truncate"
                >
                  <option value="">— 选择已存方案 —</option>
                  {plans.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name}（文字 {p.models.text.modelName || "—"} · 视觉 {p.models.visual.modelName || "—"}）
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={deletePlan}
                  disabled={!selectedPlan}
                  title="删除所选方案"
                  className="p-1.5 rounded border border-gray-700 text-gray-400 hover:text-rose-400 hover:border-rose-400/50 disabled:opacity-40 transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            <div className="flex items-center gap-1.5 min-w-0">
              <input
                type="text"
                value={planName}
                onChange={(e) => setPlanName(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") saveCurrentPlan(); }}
                placeholder="为当前参数命名，如「我的 Gemini 组合」"
                className="flex-1 min-w-0 px-2.5 py-1.5 text-sm rounded bg-background border border-gray-700 text-white focus:outline-none focus:border-primary/50 placeholder-gray-600"
              />
              <button
                type="button"
                onClick={saveCurrentPlan}
                disabled={!planName.trim()}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-primary disabled:bg-primary/40 rounded hover:bg-primary/90 transition-all flex-shrink-0"
              >
                <Save className="h-3.5 w-3.5" />保存
              </button>
            </div>
          </div>
        </div>
      )}

      {!collapsed && !textKey && !visualKey && (
        <p className="text-[11px] flex items-center gap-1.5 text-gray-600">
          <span className="h-1.5 w-1.5 rounded-full inline-block flex-shrink-0 bg-gray-600" />
          未配置任何 API Key，将使用全局模型或本地模板运行
        </p>
      )}
    </div>
  );
}

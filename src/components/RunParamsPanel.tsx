"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Settings2, Eye, EyeOff, ChevronDown, ChevronUp, Save, Trash2 } from "lucide-react";

export interface RunParams {
  provider: string;
  modelName: string;
  apiKey: string;
  apiBase: string;
}

interface RunParamsPanelProps {
  onChange: (params: RunParams) => void;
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

const STORAGE_KEY = "museum_run_params";

interface ProviderConfig {
  apiKey: string;
  modelName: string;
  apiBase: string;
}

interface StoredState {
  provider: string;
  configs: Record<string, ProviderConfig>;
}

function loadStored(): StoredState {
  if (typeof window === "undefined") return { provider: "gemini", configs: {} };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as StoredState;
  } catch {}
  return { provider: "gemini", configs: {} };
}

function getProviderConfig(configs: Record<string, ProviderConfig>, provider: string): ProviderConfig {
  return configs[provider] ?? { apiKey: "", modelName: DEFAULT_MODEL[provider] ?? "", apiBase: "" };
}

// 命名运行方案（可保存多套，下次直接选用）
const PLANS_KEY = "museum_run_param_plans";
interface SavedPlan { name: string; params: RunParams }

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

export default function RunParamsPanel({ onChange }: RunParamsPanelProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [provider, setProvider] = useState("gemini");
  const [configs, setConfigs] = useState<Record<string, ProviderConfig>>({});
  const [showKey, setShowKey] = useState(false);
  const [isCustomModel, setIsCustomModel] = useState(false);
  const [customModelInput, setCustomModelInput] = useState("");
  const [plans, setPlans] = useState<SavedPlan[]>([]);
  const [planName, setPlanName] = useState("");
  const [selectedPlan, setSelectedPlan] = useState("");

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- SSR-safe init from localStorage on mount */
    const stored = loadStored();
    setProvider(stored.provider);
    setConfigs(stored.configs);
    setPlans(loadPlans());
    const cfg = getProviderConfig(stored.configs, stored.provider);
    const presets = MODEL_PRESETS[stored.provider] ?? [];
    if (cfg.modelName && !presets.includes(cfg.modelName)) {
      setIsCustomModel(true);
      setCustomModelInput(cfg.modelName);
    }
    onChange({ provider: stored.provider, ...cfg });
    /* eslint-enable react-hooks/set-state-in-effect */
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const persist = useCallback(
    (newProvider: string, newConfigs: Record<string, ProviderConfig>) => {
      const stored: StoredState = { provider: newProvider, configs: newConfigs };
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(stored)); } catch {}
      const cfg = getProviderConfig(newConfigs, newProvider);
      onChange({ provider: newProvider, ...cfg });
    },
    [onChange]
  );

  const cfg = getProviderConfig(configs, provider);
  const presets = MODEL_PRESETS[provider] ?? [];

  const handleProviderChange = (p: string) => {
    setProvider(p);
    setShowKey(false);
    const newCfg = getProviderConfig(configs, p);
    const pPresets = MODEL_PRESETS[p] ?? [];
    const custom = !!newCfg.modelName && !pPresets.includes(newCfg.modelName);
    setIsCustomModel(custom);
    setCustomModelInput(custom ? newCfg.modelName : "");
    persist(p, configs);
  };

  const updateConfig = (field: keyof ProviderConfig, value: string) => {
    const updated = { ...configs, [provider]: { ...cfg, [field]: value } };
    setConfigs(updated);
    persist(provider, updated);
  };

  // 保存当前参数为命名方案 / 载入 / 删除
  const saveCurrentPlan = () => {
    const name = planName.trim();
    if (!name) return;
    const params: RunParams = { provider, ...cfg };
    const next = [...plans.filter(p => p.name !== name), { name, params }];
    setPlans(next); savePlans(next); setSelectedPlan(name); setPlanName("");
  };
  const applyPlan = (name: string) => {
    setSelectedPlan(name);
    const plan = plans.find(p => p.name === name);
    if (!plan) return;
    const { provider: pv, modelName, apiKey, apiBase } = plan.params;
    const updated = { ...configs, [pv]: { apiKey, modelName, apiBase } };
    setConfigs(updated);
    setProvider(pv);
    setShowKey(false);
    const pPresets = MODEL_PRESETS[pv] ?? [];
    const custom = !!modelName && !pPresets.includes(modelName);
    setIsCustomModel(custom);
    setCustomModelInput(custom ? modelName : "");
    persist(pv, updated);
  };
  const deletePlan = () => {
    if (!selectedPlan) return;
    const next = plans.filter(p => p.name !== selectedPlan);
    setPlans(next); savePlans(next); setSelectedPlan("");
  };

  const handleModelSelectChange = (value: string) => {
    if (value === "__custom__") {
      setIsCustomModel(true);
      setCustomModelInput("");
      updateConfig("modelName", "");
    } else {
      setIsCustomModel(false);
      setCustomModelInput("");
      updateConfig("modelName", value);
    }
  };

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

      {!collapsed && <div className="flex flex-col gap-3">
        <div>
          <label className="text-sm text-gray-500 block mb-1">模型供应商</label>
          <select
            value={provider}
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
            value={isCustomModel ? "__custom__" : (cfg.modelName || presets[0])}
            onChange={(e) => handleModelSelectChange(e.target.value)}
            className="w-full px-2.5 py-1.5 text-sm rounded bg-background border border-gray-700 text-white focus:outline-none focus:border-primary/50"
          >
            {presets.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
            <option value="__custom__">自定义...</option>
          </select>
          {isCustomModel && (
            <input
              type="text"
              value={customModelInput}
              onChange={(e) => {
                setCustomModelInput(e.target.value);
                updateConfig("modelName", e.target.value);
              }}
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
              onChange={(e) => updateConfig("apiKey", e.target.value)}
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
            onChange={(e) => updateConfig("apiBase", e.target.value)}
            placeholder="默认使用官方接口"
            className="w-full px-2.5 py-1.5 text-sm rounded bg-background border border-gray-700 text-white focus:outline-none focus:border-primary/50 placeholder-gray-600"
          />
        </div>

        {/* 运行方案：保存当前参数为命名方案，下次直接选用 */}
        <div className="border-t border-white/5 pt-3 flex flex-col gap-2">
          <label className="text-sm text-gray-500 flex items-center gap-1.5">
            <Save className="h-3.5 w-3.5" />运行方案（保存后下次直接选用）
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
                    {p.name}（{PROVIDER_LABELS[p.params.provider] ?? p.params.provider} · {p.params.modelName}）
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
              placeholder="为当前参数命名，如「我的 Gemini」"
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
      </div>}

      {!collapsed && (
        <p className={`text-[11px] flex items-center gap-1.5 ${cfg.apiKey ? "text-emerald-400" : "text-gray-600"}`}>
          <span className={`h-1.5 w-1.5 rounded-full inline-block flex-shrink-0 ${cfg.apiKey ? "bg-emerald-400" : "bg-gray-600"}`} />
          {cfg.apiKey
            ? `已配置 ${PROVIDER_LABELS[provider]} · ${cfg.modelName || presets[0]}`
            : "未配置 API Key，将使用本地模板运行"}
        </p>
      )}
    </div>
  );
}

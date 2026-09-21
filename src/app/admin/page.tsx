"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Save, Key, Sliders, ListPlus, BookOpen, Trash2, Plus, Settings2, Loader2, Eye, EyeOff, Users, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ModelConfig, OptionMenu } from "@/lib/db";
import { PROVIDER_LABELS } from "@/lib/modelCatalog";
import { useModelPresets } from "@/lib/useModelPresets";

const MODEL_PURPOSE_ROWS = [
  // presets 不在这里写死：文字模型用实时清单，视觉模型仍用内置清单
  // （/models 接口不告知模型是否支持图片输入）。
  { kind: "text", label: "文字模型", pp: "text_model_provider", mp: "text_model_name" },
  { kind: "visual", label: "视觉模型", pp: "visual_model_provider", mp: "visual_model_name" },
] as const;


export default function AdminDashboard() {
  // 实时模型清单。拉不到时返回的就是内置清单，下拉永远不会是空的。
  const { presets: livePresets, visionPresets, liveProviders } = useModelPresets();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("keys"); // 'keys' | 'stages' | 'menus'

  // Settings state
  const [keys, setKeys] = useState<Record<string, string>>({});
  const [keyStatus, setKeyStatus] = useState<Record<string, { source: "env" | "db" | "none"; configured: boolean }>>({});
  const [configs, setConfigs] = useState<ModelConfig[]>([]);
  const [menus, setMenus] = useState<OptionMenu[]>([]);
  const [showKeys, setShowKeys] = useState<Record<string, boolean>>({});

  // Tracks which providers are in "custom model" input mode
  const [customProviders, setCustomProviders] = useState<Record<string, boolean>>({});

  // Menu adding form state
  const [newMenuType, setNewMenuType] = useState("museum_type");
  const [newMenuLabel, setNewMenuLabel] = useState("");
  const [newMenuDesc, setNewMenuDesc] = useState("");

  const fetchData = async () => {
    try {
      const configRes = await fetch("/api/admin/config");
      const configData = await configRes.json();
      setKeys(configData.keys || {});
      setKeyStatus(configData.keyStatus || {});
      setConfigs(configData.configs || []);

      const menuRes = await fetch("/api/admin/menus");
      const menuData = await menuRes.json();
      setMenus(menuData || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data fetch on mount
    fetchData();
  }, []);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keys, configs })
      });
      if (res.ok) {
        alert("系统配置及 API 密钥保存成功！");
        fetchData();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleConfigChange = (index: number, field: string, value: unknown) => {
    const updated = [...configs];
    (updated[index] as unknown as Record<string, unknown>)[field] = value;
    setConfigs(updated);
  };

  const handleAddMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMenuLabel) return;

    try {
      const res = await fetch("/api/admin/menus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: newMenuType,
          label: newMenuLabel,
          description: newMenuDesc,
          sortOrder: menus.filter(m => m.type === newMenuType).length + 1
        })
      });

      if (res.ok) {
        setNewMenuLabel("");
        setNewMenuDesc("");
        fetchData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteMenu = async (id: string) => {
    if (!confirm("确定要删除该菜单项吗？")) return;
    try {
      const res = await fetch(`/api/admin/menus?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        fetchData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center min-h-screen gap-4">
        <Loader2 className="h-8 w-8 text-primary animate-spin" />
        <p className="text-base text-gray-400">读取后台配置选项中...</p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-screen">
      {/* Header */}
      <header className="glass-panel border-x-0 border-t-0 rounded-none px-6 py-4 flex items-center justify-between sticky top-0 z-40 bg-background/85">
        <div className="flex items-center gap-4">
          <Link href="/" className="p-2 text-gray-400 hover:text-white hover:bg-white/5 rounded-lg transition-all">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="h-px w-6 bg-white/10"></div>
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-1.5">
              <Settings2 className="h-4 w-4 text-primary" />
              后台配置中心
            </h2>
            <p className="text-[11px] text-gray-500 font-mono tracking-wider uppercase">System Config & AI Governance Panel</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/admin/users"
            className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-white px-3 py-1.5 rounded-lg hover:bg-white/5 transition-colors"
          >
            <Users className="h-4 w-4" />
            用户管理
          </Link>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-white px-3 py-1.5 rounded-lg hover:bg-white/5 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            退出
          </button>
        </div>
      </header>

      {/* Outer split */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-4 gap-8">
        
        {/* Navigation Sidebar tabs */}
        <aside className="lg:col-span-1 flex flex-col gap-2">
          {[
            { id: "keys", label: "API 供应商密钥", icon: Key },
            { id: "stages", label: "阶段模型设置", icon: Sliders },
            { id: "menus", label: "字典菜单管理", icon: ListPlus },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2.5 px-4 py-3 rounded-lg text-sm font-semibold text-left transition-all ${
                  isActive
                    ? "bg-primary text-white shadow-lg shadow-primary/20"
                    : "text-gray-400 hover:text-white hover:bg-white/5"
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}

          <div className="mt-6 border-t border-white/5 pt-6 text-sm text-gray-500 flex flex-col gap-3">
            <h4 className="font-bold text-gray-400 flex items-center gap-1.5"><BookOpen className="h-3.5 w-3.5" />本地 RAG 关联库</h4>
            <p className="leading-relaxed">系统已经挂接根目录下 01-07 七个文件夹的方法论文档。每次运行时会自动提取匹配条目作为大模型生成上下文。</p>
          </div>
        </aside>

        {/* Content Details forms */}
        <main className="lg:col-span-3 flex flex-col gap-6">
          <div className="glass-panel p-6">
            
            {/* KEY SETTINGS */}
            {activeTab === "keys" && (
              <form onSubmit={handleSaveSettings} className="flex flex-col gap-6">
                <div className="border-b border-white/5 pb-3">
                  <h3 className="text-base font-bold text-white">大模型供应商配置</h3>
                  <p className="text-sm text-gray-500 mt-1">设置各供应商的 API 密钥、接口地址和默认模型。未配置 API 密钥时生成会直接报错，不再降级到本地模板。</p>
                </div>

                {/* 全局模型用途：文字模型 / 视觉模型 */}
                <div className="rounded-xl border border-white/10 bg-white/2 p-4 flex flex-col gap-3">
                  <div>
                    <h4 className="text-sm font-bold text-white">全局模型用途</h4>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      「文字模型」用于纯文本调用；「视觉模型」用于上传资料含图片 / 图纸的调用（须选多模态模型）。运行时凭证取所选供应商的 API Key。
                    </p>
                  </div>
                  {MODEL_PURPOSE_ROWS.map((row) => {
                    const prov = keys[row.pp] ?? "";
                    return (
                      <div key={row.kind} className="grid grid-cols-[64px_1fr_1.4fr] items-center gap-2">
                        <span className="text-xs font-semibold text-gray-300">{row.label}</span>
                        <select
                          value={prov}
                          onChange={(e) => setKeys({ ...keys, [row.pp]: e.target.value, [row.mp]: "" })}
                          className="px-2 py-1.5 text-sm rounded-lg bg-background border border-gray-800 text-white focus:outline-none focus:border-primary/50"
                        >
                          <option value="">选择供应商</option>
                          {(["gemini", "openai", "deepseek", "kimi", "qwen"] as const).map((p) => (
                            <option key={p} value={p}>{PROVIDER_LABELS[p]}</option>
                          ))}
                        </select>
                        <input
                          list={`${row.kind}-model-presets`}
                          value={keys[row.mp] ?? ""}
                          onChange={(e) => setKeys({ ...keys, [row.mp]: e.target.value })}
                          placeholder={prov ? "选择或输入模型名称" : "请先选择供应商"}
                          disabled={!prov}
                          className="px-2 py-1.5 text-sm rounded-lg bg-background border border-gray-800 text-white focus:outline-none focus:border-primary/50 disabled:opacity-40"
                        />
                        <datalist id={`${row.kind}-model-presets`}>
                          {((row.kind === "visual" ? visionPresets : livePresets)[prov] ?? []).map((m) => (
                            <option key={m} value={m} />
                          ))}
                        </datalist>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-col gap-5">
                  {(["gemini", "openai", "deepseek", "kimi", "qwen"] as const).map((provider) => {
                    const presets = livePresets[provider] ?? [];
                    const currentModel = keys[`${provider}_model`] ?? "";
                    const isCustomModel =
                      !!customProviders[provider] ||
                      (currentModel !== "" && !presets.includes(currentModel));
                    const keyVisible = !!showKeys[provider];
                    const status = keyStatus[provider];

                    return (
                      <div key={provider} className="p-4 rounded-xl bg-white/2 border border-white/5 flex flex-col gap-3">
                        <span className="text-sm font-bold text-primary flex items-center gap-2">
                          {PROVIDER_LABELS[provider]}
                          {/* 清单来源：实时拉取的才是权威的，内置清单可能已经过期 */}
                          <span
                            className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${
                              liveProviders.includes(provider)
                                ? "bg-sky-500/15 text-sky-400 border-sky-500/20"
                                : "bg-white/5 text-gray-500 border-white/10"
                            }`}
                            title={
                              liveProviders.includes(provider)
                                ? "模型清单实时取自该供应商接口"
                                : "未能实时拉取（未配密钥或接口不可达），使用内置清单，可能已过期"
                            }
                          >
                            {liveProviders.includes(provider) ? "实时清单" : "内置清单"}
                          </span>
                          {status?.source === "env" && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">
                              环境变量
                            </span>
                          )}
                          {status?.source === "db" && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-400 border border-sky-500/20">
                              数据库已配置
                            </span>
                          )}
                          {status?.source === "none" && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white/5 text-gray-500 border border-white/10">
                              未配置
                            </span>
                          )}
                        </span>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          {/* API Key */}
                          <div className="flex flex-col gap-1 md:col-span-1">
                            <label className="text-[11px] text-gray-500 font-semibold">API 密钥</label>
                            <div className="relative">
                              <input
                                type={keyVisible ? "text" : "password"}
                                placeholder={
                                  status?.configured
                                    ? "已配置（已隐藏）— 输入可覆盖"
                                    : provider === "gemini"
                                    ? "AIzaSy..."
                                    : "sk-..."
                                }
                                value={keys[provider] ?? ""}
                                onChange={(e) => setKeys({ ...keys, [provider]: e.target.value })}
                                className="w-full px-3 py-1.5 pr-8 text-sm rounded-lg bg-background border border-gray-800 text-white focus:outline-none focus:border-primary/50"
                              />
                              <button
                                type="button"
                                onClick={() => setShowKeys((prev) => ({ ...prev, [provider]: !prev[provider] }))}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
                              >
                                {keyVisible ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                              </button>
                            </div>
                            {status?.source === "env" && (
                              <span className="text-[10px] text-emerald-400/80">
                                运行时使用环境变量，此处填写不会生效
                              </span>
                            )}
                          </div>

                          {/* API Base URL */}
                          <div className="flex flex-col gap-1 md:col-span-1">
                            <label className="text-[11px] text-gray-500 font-semibold">API 接口地址（可选）</label>
                            <input
                              type="text"
                              placeholder="自定义 Base URL，留空使用默认"
                              value={keys[`${provider}_base`] ?? ""}
                              onChange={(e) => setKeys({ ...keys, [`${provider}_base`]: e.target.value })}
                              className="px-3 py-1.5 text-sm rounded-lg bg-background border border-gray-800 text-white focus:outline-none focus:border-primary/50"
                            />
                          </div>

                          {/* Model Name */}
                          <div className="flex flex-col gap-1 md:col-span-1">
                            <label className="text-[11px] text-gray-500 font-semibold">默认模型</label>
                            <select
                              value={isCustomModel ? "__custom__" : currentModel}
                              onChange={(e) => {
                                const val = e.target.value;
                                if (val === "__custom__") {
                                  setCustomProviders((prev) => ({ ...prev, [provider]: true }));
                                  setKeys({ ...keys, [`${provider}_model`]: "" });
                                } else {
                                  setCustomProviders((prev) => ({ ...prev, [provider]: false }));
                                  setKeys({ ...keys, [`${provider}_model`]: val });
                                }
                              }}
                              className="px-2.5 py-1.5 text-sm rounded-lg bg-background border border-gray-800 text-white"
                            >
                              <option value="">（使用阶段配置）</option>
                              {presets.map((m) => (
                                <option key={m} value={m}>{m}</option>
                              ))}
                              <option value="__custom__">自定义模型名...</option>
                            </select>
                            {isCustomModel && (
                              <input
                                type="text"
                                placeholder="输入自定义模型名称"
                                value={currentModel}
                                onChange={(e) => setKeys({ ...keys, [`${provider}_model`]: e.target.value })}
                                className="mt-1 px-3 py-1.5 text-sm rounded-lg bg-background border border-gray-800 text-white focus:outline-none focus:border-primary/50"
                              />
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-end gap-3 border-t border-white/5 pt-4">
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-primary rounded-lg shadow-lg hover:bg-primary/95 flex items-center gap-1.5"
                  >
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    保存供应商配置
                  </button>
                </div>
              </form>
            )}

            {/* STAGE SETTINGS */}
            {activeTab === "stages" && (
              <form onSubmit={handleSaveSettings} className="flex flex-col gap-6">
                <div className="border-b border-white/5 pb-3">
                  <h3 className="text-base font-bold text-white font-mono">阶段级 Agent 大模型配置</h3>
                  <p className="text-sm text-gray-500 mt-1">微调各个 Curation 与 Space 6 个子智能体的系统 Prompts 与生成参数</p>
                </div>

                <div className="flex flex-col gap-6 max-h-[55vh] overflow-y-auto pr-1">
                  {configs.map((config, index) => (
                    <div key={config.id} className="p-4 rounded-xl bg-white/2 border border-white/5 flex flex-col gap-4">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-primary capitalize font-mono">Agent: {config.stage}</span>
                        <div className="flex items-center gap-3">
                          <select
                            value={config.provider}
                            onChange={(e) => handleConfigChange(index, "provider", e.target.value)}
                            className="px-2.5 py-1 text-sm rounded bg-background border border-gray-800 text-white"
                          >
                                                        <option value="gemini">Gemini</option>
                            <option value="openai">OpenAI</option>
                            <option value="deepseek">DeepSeek</option>
                            <option value="kimi">Kimi</option>
                            <option value="qwen">Qwen (通义千问)</option>
                          </select>
                          <input
                            type="text"
                            placeholder="模型名称，如 gpt-5.6"
                            value={config.model}
                            onChange={(e) => handleConfigChange(index, "model", e.target.value)}
                            className="px-2.5 py-1 text-sm rounded bg-background border border-gray-800 text-white w-28"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-3 text-sm">
                        <div className="flex flex-col gap-1">
                          <label className="text-gray-500">生成温度 (Temp)</label>
                          <input
                            type="number"
                            step={0.1}
                            min={0}
                            max={1.2}
                            value={config.temperature}
                            onChange={(e) => handleConfigChange(index, "temperature", parseFloat(e.target.value))}
                            className="px-2 py-1 rounded bg-background border border-gray-800 text-white"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="text-gray-500">核心概率 (Top-P)</label>
                          <input
                            type="number"
                            step={0.05}
                            min={0}
                            max={1}
                            value={config.topP}
                            onChange={(e) => handleConfigChange(index, "topP", parseFloat(e.target.value))}
                            className="px-2 py-1 rounded bg-background border border-gray-800 text-white"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="text-gray-500">代币上限 (MaxTokens)</label>
                          <input
                            type="number"
                            value={config.maxTokens}
                            onChange={(e) => handleConfigChange(index, "maxTokens", parseInt(e.target.value))}
                            className="px-2 py-1 rounded bg-background border border-gray-800 text-white"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col gap-1">
                        <label className="text-[11px] text-gray-500">核心任务 System Prompt 模版</label>
                        <textarea
                          rows={3}
                          value={config.systemPrompt}
                          onChange={(e) => handleConfigChange(index, "systemPrompt", e.target.value)}
                          className="px-3 py-1.5 text-sm rounded bg-background border border-gray-800 text-white resize-none font-mono"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-end gap-3 border-t border-white/5 pt-4">
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-primary rounded-lg shadow-lg hover:bg-primary/95 flex items-center gap-1.5"
                  >
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    保存大模型配置
                  </button>
                </div>
              </form>
            )}

            {/* DICTIONARY MENUS */}
            {activeTab === "menus" && (
              <div className="flex flex-col gap-6">
                <div className="border-b border-white/5 pb-3">
                  <h3 className="text-base font-bold text-white">菜单与参数选项数据库</h3>
                  <p className="text-sm text-gray-500 mt-1">管理新建项目时的下拉菜单参数，丰富展馆类别与空间设计样板。</p>
                </div>

                {/* Add Form */}
                <form onSubmit={handleAddMenu} className="grid grid-cols-4 gap-4 items-end bg-white/2 p-4 rounded-xl border border-white/5">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] text-gray-500">分类</label>
                    <select
                      value={newMenuType}
                      onChange={(e) => setNewMenuType(e.target.value)}
                      className="px-2.5 py-1.5 text-sm rounded bg-background border border-gray-800 text-white"
                    >
                      <option value="museum_type">展馆类型</option>
                      <option value="space_style">空间风格</option>
                      <option value="multimedia">多媒体形式</option>
                    </select>
                  </div>
                  <div className="flex flex-col gap-1.5 col-span-2">
                    <label className="text-[11px] text-gray-500">选项名称 / 标签</label>
                    <input
                      type="text"
                      placeholder="如：非遗展示馆"
                      value={newMenuLabel}
                      onChange={(e) => setNewMenuLabel(e.target.value)}
                      className="px-3 py-1.5 text-sm rounded bg-background border border-gray-800 text-white focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-semibold text-white bg-primary rounded shadow-md hover:bg-primary/95 flex items-center justify-center gap-1"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    添加条目
                  </button>
                </form>

                {/* Grid Lists */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-h-[40vh] overflow-y-auto pr-1 mt-2">
                  {["museum_type", "space_style", "multimedia"].map((type) => (
                    <div key={type} className="flex flex-col gap-2">
                      <span className="text-[11px] font-bold text-gray-400 capitalize tracking-wide pb-1 border-b border-white/5">
                        {type === "museum_type" ? "展馆类型列表" : type === "space_style" ? "设计风格列表" : "多媒体形式列表"}
                      </span>
                      <div className="flex flex-col gap-2">
                        {menus.filter(m => m.type === type).map((menu) => (
                          <div key={menu.id} className="flex items-center justify-between p-2 rounded bg-white/2 border border-white/2 text-sm">
                            <span className="text-gray-300 font-medium">{menu.label}</span>
                            <button
                              onClick={() => handleDeleteMenu(menu.id)}
                              className="text-gray-500 hover:text-red-400 p-1"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>
        </main>
      </div>
    </div>
  );
}

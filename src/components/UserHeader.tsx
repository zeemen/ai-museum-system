"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { LogOut, User, ChevronDown, Settings, Cpu } from "lucide-react";
import { DEEPSEEK_MODELS } from "@/lib/modelLimits";

const MODEL_OPTIONS: Record<string, { label: string; models: string[] }> = {
  gemini: {
    label: "Gemini",
    models: ["gemini-2.0-flash", "gemini-1.5-pro", "gemini-1.5-flash"],
  },
  openai: {
    label: "OpenAI",
    models: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo"],
  },
  deepseek: {
    label: "DeepSeek",
    // 旧的 deepseek-chat / deepseek-reasoner 已于 2026-07-24 停服。
    models: [...DEEPSEEK_MODELS],
  },
  kimi: {
    label: "Kimi",
    models: ["moonshot-v1-8k", "moonshot-v1-32k", "moonshot-v1-128k"],
  },
  qwen: {
    label: "通义千问",
    models: ["qwen-turbo", "qwen-plus", "qwen-max"],
  },
};

interface CurrentUser {
  userId: string;
  username: string;
  role: "admin" | "user";
  displayName: string;
  preferredProvider?: string;
  preferredModel?: string;
}

export default function UserHeader() {
  const router = useRouter();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [open, setOpen] = useState(false);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const dropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => {
        if (data.userId) setUser(data);
      })
      .catch(() => {});
  }, []);

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (dropRef.current && !dropRef.current.contains(e.target as Node)) {
        setOpen(false);
        setModelMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  async function savePreference(provider: string, model: string) {
    setSaving(true);
    await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ preferredProvider: provider, preferredModel: model }),
    });
    setUser((u) => u ? { ...u, preferredProvider: provider, preferredModel: model } : u);
    setSaving(false);
    setModelMenuOpen(false);
  }

  if (!user) return null;

  const currentProvider = user.preferredProvider ?? "";
  const currentModel = user.preferredModel ?? "";

  return (
    <div ref={dropRef} className="relative flex items-center gap-2">
      {/* Model preference badge */}
      <button
        onClick={() => { setModelMenuOpen((v) => !v); setOpen(false); }}
        className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white border border-white/10 hover:border-white/20 rounded-lg px-2.5 py-1.5 transition-colors"
      >
        <Cpu className="h-3.5 w-3.5" />
        {currentProvider
          ? `${MODEL_OPTIONS[currentProvider]?.label ?? currentProvider} / ${currentModel || "默认"}`
          : "选择模型"}
        <ChevronDown className="h-3 w-3" />
      </button>

      {/* User dropdown trigger */}
      <button
        onClick={() => { setOpen((v) => !v); setModelMenuOpen(false); }}
        className="flex items-center gap-1.5 text-sm text-gray-300 hover:text-white"
      >
        <div className="w-7 h-7 rounded-full bg-indigo-600/30 flex items-center justify-center">
          <User className="h-3.5 w-3.5 text-indigo-400" />
        </div>
        <span className="text-xs font-medium">{user.displayName}</span>
        <ChevronDown className="h-3 w-3 text-gray-500" />
      </button>

      {/* Model selector dropdown */}
      {modelMenuOpen && (
        <div className="absolute right-40 top-full mt-1.5 w-64 bg-gray-900 border border-white/10 rounded-xl shadow-xl z-50 overflow-hidden">
          <div className="px-3 py-2 border-b border-white/5">
            <p className="text-xs font-semibold text-gray-300">选择大模型偏好</p>
            <p className="text-xs text-gray-500 mt-0.5">API密钥由管理员统一配置</p>
          </div>
          {Object.entries(MODEL_OPTIONS).map(([provider, info]) => (
            <div key={provider}>
              <p className="px-3 py-1.5 text-xs font-medium text-gray-400 bg-white/2">{info.label}</p>
              {info.models.map((model) => (
                <button
                  key={model}
                  onClick={() => savePreference(provider, model)}
                  disabled={saving}
                  className={`w-full text-left px-4 py-1.5 text-xs transition-colors hover:bg-white/5 ${
                    currentProvider === provider && currentModel === model
                      ? "text-indigo-400 bg-indigo-500/10"
                      : "text-gray-300"
                  }`}
                >
                  {model}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}

      {/* User dropdown */}
      {open && (
        <div className="absolute right-0 top-full mt-1.5 w-48 bg-gray-900 border border-white/10 rounded-xl shadow-xl z-50 overflow-hidden">
          <div className="px-3 py-2.5 border-b border-white/5">
            <p className="text-sm font-medium text-white">{user.displayName}</p>
            <p className="text-xs text-gray-500">@{user.username}</p>
            <span className={`inline-block mt-1 text-xs px-1.5 py-0.5 rounded ${
              user.role === "admin"
                ? "bg-indigo-500/20 text-indigo-400"
                : "bg-white/5 text-gray-400"
            }`}>
              {user.role === "admin" ? "管理员" : "普通用户"}
            </span>
          </div>
          {user.role === "admin" && (
            <button
              onClick={() => { setOpen(false); router.push("/admin"); }}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-300 hover:bg-white/5 hover:text-white transition-colors"
            >
              <Settings className="h-3.5 w-3.5" />
              系统配置
            </button>
          )}
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-400 hover:bg-red-500/10 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            退出登录
          </button>
        </div>
      )}
    </div>
  );
}

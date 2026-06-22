"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FolderOpen, Plus, Settings, Layers, Trash2, Loader2, Building2, Sparkles, Coins } from "lucide-react";
import UserHeader from "@/components/UserHeader";
import type { Project } from "@/lib/db";

export default function Workbench() {
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const fetchWorkbenchData = async () => {
    try {
      const projRes = await fetch("/api/projects");
      const projData = await projRes.json();
      setProjects(projData);
    } catch (err) {
      console.error("Failed to load workbench data", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data fetch on mount
    fetchWorkbenchData();
  }, []);

  // Create a blank project and jump straight into Step 1; basic info is filled
  // afterwards in the project page's left「项目基本情况」panel.
  const handleCreateProject = async () => {
    if (submitting) return;
    setSubmitting(true);

    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "未命名项目" }),
      });
      if (res.ok) {
        const proj = await res.json();
        router.push(`/projects/${proj.id}`);
        return; // navigating away; keep submitting state until unmount
      }
      setSubmitting(false);
    } catch (err) {
      console.error(err);
      setSubmitting(false);
    }
  };

  const handleDeleteProject = async (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm("确定要删除该项目及其所有生成数据吗？")) return;
    
    try {
      const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
      if (res.ok) {
        fetchWorkbenchData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Extract status badge style
  const getStatusBadge = (status: string) => {
    switch (status) {
      case "parsing":
        return <span className="px-2.5 py-1 text-sm rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">资料解析中</span>;
      case "curating":
        return <span className="px-2.5 py-1 text-sm rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">策划生成中</span>;
      case "designing":
        return <span className="px-2.5 py-1 text-sm rounded-full bg-purple-500/10 text-purple-400 border border-purple-500/20">空间设计中</span>;
      case "prompting":
        return <span className="px-2.5 py-1 text-sm rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">Prompt集成中</span>;
      case "completed":
        return <span className="px-2.5 py-1 text-sm rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">已完成</span>;
      default:
        return <span className="px-2.5 py-1 text-sm rounded-full bg-gray-500/10 text-gray-400 border border-gray-500/20">{status}</span>;
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-screen">
      {/* Navigation Header */}
      <header className="glass-panel border-x-0 border-t-0 rounded-none px-6 py-4 flex items-center justify-between sticky top-0 z-40 bg-background/85">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-primary to-accent flex items-center justify-center shadow-lg shadow-primary/20">
            <Layers className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">
              AI 展馆策划设计系统
            </h1>
            <p className="text-[11px] text-gray-500 tracking-wider uppercase font-mono">Museum Curation & Design Orchestrator</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/admin"
            className="flex items-center gap-1.5 px-4 py-2 text-base rounded-lg glass-panel hover:bg-white/5 transition-all text-gray-300 border-gray-800"
          >
            <Settings className="h-4 w-4" />
            后台配置中心
          </Link>
          <button
            onClick={handleCreateProject}
            disabled={submitting}
            className="flex items-center gap-1.5 px-4 py-2 text-base font-semibold text-white bg-primary rounded-lg shadow-lg shadow-primary/20 hover:bg-primary/95 disabled:bg-primary/50 transition-all"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            新建项目
          </button>
          <UserHeader />
        </div>
      </header>

      {/* Main Grid View */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 flex flex-col gap-8">
        
        {/* Stats Row */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="glass-panel p-6 flex items-center gap-5 relative overflow-hidden">
            <div className="absolute right-0 top-0 h-24 w-24 bg-primary/5 rounded-full blur-2xl"></div>
            <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
              <FolderOpen className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm text-gray-400 font-medium">进行中项目总数</p>
              <h2 className="text-4xl font-extrabold mt-1 text-white">{projects.length}</h2>
            </div>
          </div>

          <div className="glass-panel p-6 flex items-center gap-5 relative overflow-hidden">
            <div className="absolute right-0 top-0 h-24 w-24 bg-accent/5 rounded-full blur-2xl"></div>
            <div className="h-12 w-12 rounded-lg bg-accent/10 flex items-center justify-center text-accent">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm text-gray-400 font-medium">生成产出率</p>
              <h2 className="text-4xl font-extrabold mt-1 text-white">
                {projects.filter(p => p.status === "completed").length} <span className="text-base font-normal text-gray-500">/ {projects.length} 已归档</span>
              </h2>
            </div>
          </div>

          <div className="glass-panel p-6 flex items-center gap-5 relative overflow-hidden">
            <div className="absolute right-0 top-0 h-24 w-24 bg-red-500/5 rounded-full blur-2xl"></div>
            <div className="h-12 w-12 rounded-lg bg-red-500/10 flex items-center justify-center text-red-400">
              <Coins className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm text-gray-400 font-medium">本月消耗代币评估</p>
              <h2 className="text-4xl font-extrabold mt-1 text-white">¥ 28.50</h2>
            </div>
          </div>
        </section>

        {/* Project Section */}
        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-bold text-white flex items-center gap-2">
              <Building2 className="h-5 w-5 text-primary" />
              当前活跃项目
            </h3>
            <span className="text-sm text-gray-500 font-mono">共 {projects.length} 项</span>
          </div>

          {loading ? (
            <div className="glass-panel p-16 flex flex-col items-center justify-center gap-3">
              <Loader2 className="h-8 w-8 text-primary animate-spin" />
              <p className="text-base text-gray-400">数据加载中...</p>
            </div>
          ) : projects.length === 0 ? (
            <div className="glass-panel p-16 flex flex-col items-center justify-center text-center gap-4 border-dashed border-gray-800">
              <div className="h-16 w-16 rounded-full bg-white/5 flex items-center justify-center text-gray-500 mb-2">
                <FolderOpen className="h-8 w-8" />
              </div>
              <h4 className="text-lg font-semibold text-gray-300">没有找到任何项目</h4>
              <p className="text-base text-gray-500 max-w-sm">开始新建您的第一个展馆策划项目，AI 将引导您一步步完成大纲及提示词的生成。</p>
              <button
                onClick={handleCreateProject}
                disabled={submitting}
                className="flex items-center gap-1.5 px-4 py-2 text-base font-semibold text-white bg-primary rounded-lg shadow-md hover:bg-primary/95 disabled:bg-primary/50 transition-all mt-2"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                新建展馆项目
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {projects.map((proj) => (
                <Link
                  key={proj.id}
                  href={`/projects/${proj.id}`}
                  className="glass-panel p-6 flex flex-col gap-4 hover:border-primary/25 hover:bg-white/5 transition-all duration-300 relative group"
                >
                  <div className="flex items-start justify-between gap-4">
                    <h4 className="font-bold text-white group-hover:text-primary transition-colors text-lg line-clamp-2">
                      {proj.name}
                    </h4>
                    {getStatusBadge(proj.status)}
                  </div>

                  <div className="h-[1px] bg-white/5"></div>

                  <div className="grid grid-cols-2 gap-y-2 text-sm text-gray-400">
                    <div>
                      <span className="text-[11px] text-gray-500 block">建筑面积</span>
                      <span className="font-medium text-gray-300">{proj.scale ? `${proj.scale} m²` : "—"}</span>
                    </div>
                    <div>
                      <span className="text-[11px] text-gray-500 block">项目预算</span>
                      <span className="font-medium text-gray-300">{proj.budget ? `${proj.budget} 万` : "—"}</span>
                    </div>
                    <div>
                      <span className="text-[11px] text-gray-500 block">委托方</span>
                      <span className="font-medium text-gray-300 line-clamp-1">{proj.client || "—"}</span>
                    </div>
                    <div>
                      <span className="text-[11px] text-gray-500 block">布展区面积</span>
                      <span className="font-medium text-gray-300">{proj.exhibitionArea ? `${proj.exhibitionArea} m²` : "—"}</span>
                    </div>
                  </div>

                  <div className="h-[1px] bg-white/5"></div>

                  <div className="flex items-center justify-between text-sm text-gray-500">
                    <span>创建于 {new Date(proj.createdAt).toLocaleDateString()}</span>
                    <button
                      onClick={(e) => handleDeleteProject(proj.id, e)}
                      className="p-1 text-gray-500 hover:text-red-400 hover:bg-red-500/10 rounded transition-all"
                      title="删除项目"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

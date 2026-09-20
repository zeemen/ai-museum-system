"use client";

import React, { useState, useEffect, FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, Trash2, Pencil, Users, ShieldCheck, User, Loader2, X, Check, History } from "lucide-react";

interface UserRecord {
  id: string;
  username: string;
  role: "admin" | "user";
  displayName: string;
  preferredProvider?: string;
  preferredModel?: string;
  createdAt: string;
  lastLoginAt?: string;
  lastLoginIp?: string;
}

interface LoginLogRecord {
  id: string;
  userId: string;
  username: string;
  ip: string;
  forwardedFor?: string;
  userAgent?: string;
  at: string;
}

function formatTime(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("zh-CN", { hour12: false });
}

interface CreateForm {
  username: string;
  password: string;
  displayName: string;
  role: "admin" | "user";
}

const EMPTY_FORM: CreateForm = { username: "", password: "", displayName: "", role: "user" };

export default function UserManagementPage() {
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState<CreateForm>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  // 展开中的登录记录：userId -> 该用户的最近登录。null 表示正在加载。
  const [loginLogs, setLoginLogs] = useState<Record<string, LoginLogRecord[] | null>>({});

  async function toggleLoginLogs(userId: string) {
    if (userId in loginLogs) {
      // 已展开 → 收起。整份替换而非删 key，保持不可变更新。
      setLoginLogs(Object.fromEntries(Object.entries(loginLogs).filter(([k]) => k !== userId)));
      return;
    }
    setLoginLogs({ ...loginLogs, [userId]: null });
    try {
      const res = await fetch(`/api/admin/login-logs?userId=${encodeURIComponent(userId)}&limit=20`);
      const data = await res.json();
      setLoginLogs((prev) => ({ ...prev, [userId]: Array.isArray(data) ? data : [] }));
    } catch {
      setLoginLogs((prev) => ({ ...prev, [userId]: [] }));
    }
  }

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<{ displayName: string; role: "admin" | "user"; password: string }>({
    displayName: "",
    role: "user",
    password: "",
  });

  async function fetchUsers() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/users");
      const data = await res.json();
      setUsers(Array.isArray(data) ? data : []);
    } catch {
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }

  // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data fetch on mount
  useEffect(() => { fetchUsers(); }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "创建失败"); return; }
      setForm(EMPTY_FORM);
      setShowCreate(false);
      fetchUsers();
    } catch {
      setError("网络错误");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string, username: string) {
    if (!confirm(`确定要删除用户「${username}」吗？`)) return;
    await fetch(`/api/admin/users/${id}`, { method: "DELETE" });
    fetchUsers();
  }

  function startEdit(user: UserRecord) {
    setEditingId(user.id);
    setEditForm({ displayName: user.displayName, role: user.role, password: "" });
  }

  async function handleEdit(id: string) {
    const payload: Record<string, string> = {
      displayName: editForm.displayName,
      role: editForm.role,
    };
    if (editForm.password) payload.password = editForm.password;

    await fetch(`/api/admin/users/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    setEditingId(null);
    fetchUsers();
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <div className="max-w-4xl mx-auto p-6 flex flex-col gap-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="p-2 rounded-lg hover:bg-white/5 text-gray-400 hover:text-white transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-indigo-400" />
              <h1 className="text-lg font-bold">用户管理</h1>
            </div>
          </div>
          <button
            onClick={() => { setShowCreate(true); setError(""); }}
            className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold px-3 py-1.5 rounded-lg transition-colors"
          >
            <Plus className="h-4 w-4" />
            新建用户
          </button>
        </div>

        {/* Create form */}
        {showCreate && (
          <div className="bg-gray-900 border border-white/10 rounded-2xl p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">新建用户</h2>
              <button onClick={() => setShowCreate(false)} className="text-gray-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-xs text-gray-400">用户名</label>
                <input
                  required
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-gray-400">显示名称</label>
                <input
                  value={form.displayName}
                  onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                  placeholder="默认同用户名"
                  className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-gray-400">密码</label>
                <input
                  required
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-gray-400">角色</label>
                <select
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value as "admin" | "user" })}
                  className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                >
                  <option value="user">普通用户</option>
                  <option value="admin">管理员</option>
                </select>
              </div>
              {error && (
                <p className="col-span-2 text-sm text-red-400">{error}</p>
              )}
              <div className="col-span-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="text-sm text-gray-400 hover:text-white px-3 py-1.5"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-sm font-semibold text-white px-4 py-1.5 rounded-lg"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  创建
                </button>
              </div>
            </form>
          </div>
        )}

        {/* User list */}
        <div className="bg-gray-900 border border-white/10 rounded-2xl overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-5 w-5 animate-spin text-gray-400" />
            </div>
          ) : users.length === 0 ? (
            <p className="text-center text-gray-500 py-12 text-sm">暂无用户</p>
          ) : (
            <div className="divide-y divide-white/5">
              {users.map((user) => (
                <div key={user.id}>
                <div className="px-5 py-4 flex items-center gap-4">
                  <div className="w-8 h-8 rounded-full bg-indigo-600/20 flex items-center justify-center flex-shrink-0">
                    {user.role === "admin" ? (
                      <ShieldCheck className="h-4 w-4 text-indigo-400" />
                    ) : (
                      <User className="h-4 w-4 text-gray-400" />
                    )}
                  </div>

                  {editingId === user.id ? (
                    <div className="flex-1 grid grid-cols-3 gap-2 items-center">
                      <input
                        value={editForm.displayName}
                        onChange={(e) => setEditForm({ ...editForm, displayName: e.target.value })}
                        placeholder="显示名称"
                        className="bg-white/5 border border-white/10 rounded px-2 py-1 text-sm text-white focus:outline-none"
                      />
                      <input
                        type="password"
                        value={editForm.password}
                        onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                        placeholder="新密码（留空不改）"
                        className="bg-white/5 border border-white/10 rounded px-2 py-1 text-sm text-white focus:outline-none"
                      />
                      <select
                        value={editForm.role}
                        onChange={(e) => setEditForm({ ...editForm, role: e.target.value as "admin" | "user" })}
                        className="bg-white/5 border border-white/10 rounded px-2 py-1 text-sm text-white focus:outline-none"
                      >
                        <option value="user">普通用户</option>
                        <option value="admin">管理员</option>
                      </select>
                    </div>
                  ) : (
                    <div className="flex-1 flex items-center gap-3">
                      <div>
                        <p className="text-sm font-medium">{user.displayName}</p>
                        <p className="text-xs text-gray-500">
                          @{user.username}
                          {user.lastLoginIp && (
                            <span className="ml-2 text-gray-600">
                              最近登录 {formatTime(user.lastLoginAt)} · {user.lastLoginIp}
                            </span>
                          )}
                          {!user.lastLoginIp && (
                            <span className="ml-2 text-gray-600">尚无登录记录</span>
                          )}
                        </p>
                      </div>
                      <span className={`text-xs px-2 py-0.5 rounded-full border ${
                        user.role === "admin"
                          ? "border-indigo-500/30 bg-indigo-500/10 text-indigo-400"
                          : "border-white/10 bg-white/5 text-gray-400"
                      }`}>
                        {user.role === "admin" ? "管理员" : "普通用户"}
                      </span>
                      {user.preferredProvider && (
                        <span className="text-xs text-gray-500">
                          偏好: {user.preferredProvider} / {user.preferredModel || "默认"}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="flex items-center gap-1 flex-shrink-0">
                    {editingId === user.id ? (
                      <>
                        <button
                          onClick={() => handleEdit(user.id)}
                          className="p-1.5 rounded text-green-400 hover:bg-green-500/10"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setEditingId(null)}
                          className="p-1.5 rounded text-gray-400 hover:bg-white/5"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => toggleLoginLogs(user.id)}
                          title="登录记录"
                          className={`p-1.5 rounded hover:bg-white/5 ${
                            user.id in loginLogs ? "text-indigo-400" : "text-gray-400 hover:text-white"
                          }`}
                        >
                          <History className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => startEdit(user)}
                          className="p-1.5 rounded text-gray-400 hover:text-white hover:bg-white/5"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(user.id, user.username)}
                          className="p-1.5 rounded text-gray-400 hover:text-red-400 hover:bg-red-500/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {user.id in loginLogs && (
                  <div className="px-5 pb-4 -mt-1">
                    <div className="bg-black/30 border border-white/5 rounded-lg px-4 py-3">
                      {loginLogs[user.id] === null ? (
                        <Loader2 className="h-4 w-4 animate-spin text-gray-500" />
                      ) : loginLogs[user.id]!.length === 0 ? (
                        <p className="text-xs text-gray-500">暂无登录记录</p>
                      ) : (
                        <ul className="space-y-1.5">
                          {loginLogs[user.id]!.map((log) => (
                            <li key={log.id} className="text-xs text-gray-400 flex flex-wrap gap-x-3">
                              <span className="text-gray-500 tabular-nums">{formatTime(log.at)}</span>
                              <span className="text-gray-200 font-mono">{log.ip}</span>
                              {log.forwardedFor && (
                                // 有代理跳数时把原始链路摆出来：ip 字段取的是最左段，
                                // 而最左段是客户端可以自己写的，只有对照链路才能判断真伪。
                                <span className="text-amber-500/70 font-mono" title="原始 X-Forwarded-For 链路">
                                  链路 {log.forwardedFor}
                                </span>
                              )}
                              {log.userAgent && (
                                <span className="text-gray-600 truncate max-w-md" title={log.userAgent}>
                                  {log.userAgent}
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

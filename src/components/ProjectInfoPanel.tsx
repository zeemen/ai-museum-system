"use client";

import React, { useState } from "react";
import { Pencil, Save, X, ChevronDown, ChevronUp } from "lucide-react";
import { Project } from "@/lib/db";

interface ProjectInfoPanelProps {
  project: Project;
  onSave: (updates: Partial<Project>) => Promise<void>;
}

type EditableFields = Pick<
  Project,
  | "name"
  | "scale"
  | "exhibitionArea"
  | "tempArea"
  | "functionalArea"
>;

const FIELD_DEFS: Array<{
  key: keyof EditableFields;
  label: string;
  multiline?: boolean;
  half?: boolean;   // 半宽：两两并列
  placeholder: string;
}> = [
  { key: "name",            label: "项目名称",     placeholder: "例：粤港澳大湾区科技馆" },
  { key: "scale",           label: "建筑面积（m²）", half: true, placeholder: "例：2000" },
  { key: "exhibitionArea",  label: "布展区面积（m²）", half: true, placeholder: "例：1200" },
  { key: "tempArea",        label: "临展区面积（m²）", half: true, placeholder: "例：400" },
  { key: "functionalArea",  label: "功能区面积（m²）", half: true, placeholder: "例：400" },
];

function toEditState(project: Project): EditableFields {
  return {
    name:           project.name           ?? "",
    scale:          project.scale          ?? "",
    exhibitionArea: project.exhibitionArea ?? "",
    tempArea:       project.tempArea       ?? "",
    functionalArea: project.functionalArea ?? "",
  };
}

export default function ProjectInfoPanel({ project, onSave }: ProjectInfoPanelProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<EditableFields>(() => toEditState(project));

  const handleEdit = () => {
    setDraft(toEditState(project));
    setEditing(true);
  };

  const handleCancel = () => {
    setDraft(toEditState(project));
    setEditing(false);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(draft);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const setField = (key: keyof EditableFields, value: string) =>
    setDraft((prev) => ({ ...prev, [key]: value }));

  return (
    <div className="glass-panel p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between border-b border-white/5 pb-2">
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="flex items-center gap-1.5 group flex-1 text-left min-w-0"
        >
          {collapsed
            ? <ChevronDown className="h-3.5 w-3.5 text-gray-500 group-hover:text-gray-300 transition-colors flex-shrink-0" />
            : <ChevronUp className="h-3.5 w-3.5 text-gray-500 group-hover:text-gray-300 transition-colors flex-shrink-0" />
          }
          <h3 className="text-base font-bold text-white">项目基本情况</h3>
        </button>
        {editing ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCancel}
              disabled={saving}
              className="flex items-center gap-1 px-2 py-1 text-[11px] text-gray-400 hover:text-white rounded hover:bg-white/5 transition-all"
            >
              <X className="h-3 w-3" />
              取消
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-primary/80 hover:bg-primary rounded transition-all"
            >
              <Save className="h-3 w-3" />
              {saving ? "保存中..." : "保存"}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleEdit}
            className="flex items-center gap-1 px-2 py-1 text-[11px] text-gray-400 hover:text-white rounded hover:bg-white/5 transition-all"
          >
            <Pencil className="h-3 w-3" />
            编辑
          </button>
        )}
      </div>

      {!collapsed && <div className="grid grid-cols-2 gap-3 text-sm">
        {FIELD_DEFS.map(({ key, label, multiline, half, placeholder }) => {
          const value = project[key] ?? "";
          const draftValue = draft[key] ?? "";

          return (
            <div key={key} className={half ? "" : "col-span-2"}>
              <span className="text-gray-500 block mb-0.5">{label}</span>
              {editing ? (
                multiline ? (
                  <textarea
                    rows={2}
                    value={draftValue}
                    onChange={(e) => setField(key, e.target.value)}
                    placeholder={placeholder}
                    className="w-full px-2.5 py-1.5 text-sm rounded bg-background border border-gray-700 text-white focus:outline-none focus:border-primary/50 resize-none leading-relaxed"
                  />
                ) : (
                  <input
                    type="text"
                    value={draftValue}
                    onChange={(e) => setField(key, e.target.value)}
                    placeholder={placeholder}
                    className="w-full px-2.5 py-1.5 text-sm rounded bg-background border border-gray-700 text-white focus:outline-none focus:border-primary/50"
                  />
                )
              ) : (
                <span className={`font-medium leading-relaxed block ${value ? "text-gray-200" : "text-gray-600 italic"}`}>
                  {value || placeholder}
                </span>
              )}
            </div>
          );
        })}
      </div>}
    </div>
  );
}

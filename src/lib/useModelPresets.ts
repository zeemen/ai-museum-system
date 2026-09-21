"use client";

/**
 * 模型下拉的数据源：优先用供应商接口返回的实时清单，拿不到就用内置清单。
 *
 * 三处界面（设置页、运行参数、顶栏）共用这一个 hook——它们各写一份清单
 * 正是上一个问题的成因，动态拉取如果再各写一遍，只是把漂移换了个地方。
 *
 * 首屏直接给内置清单，不等网络：下拉框可以立刻打开，拉到实时清单后再替换。
 * 这样即使接口慢或挂了，用户也从来不会看到一个空下拉。
 */
import { useEffect, useState } from "react";
import { MODEL_PRESETS, VISION_MODEL_PRESETS } from "./modelCatalog";

export interface ModelPresets {
  /** 文字模型清单，按供应商。 */
  presets: Record<string, string[]>;
  /** 视觉模型清单。动态接口不告知是否支持图片输入，故始终取内置清单。 */
  visionPresets: Record<string, string[]>;
  /** 哪些供应商用上了实时清单。用于界面标注来源。 */
  liveProviders: string[];
  loading: boolean;
}

interface ApiProvider {
  provider: string;
  models: string[];
  source: "live" | "static";
}

export function useModelPresets(): ModelPresets {
  const [presets, setPresets] = useState<Record<string, string[]>>(MODEL_PRESETS);
  const [liveProviders, setLiveProviders] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch("/api/models");
        if (!res.ok) return;                      // 静默回落，内置清单已在 state 里
        const data = (await res.json()) as { providers?: ApiProvider[] };
        if (cancelled || !Array.isArray(data.providers)) return;

        const next: Record<string, string[]> = { ...MODEL_PRESETS };
        const live: string[] = [];
        for (const p of data.providers) {
          if (!Array.isArray(p.models) || p.models.length === 0) continue;
          next[p.provider] = p.models;
          if (p.source === "live") live.push(p.provider);
        }
        setPresets(next);
        setLiveProviders(live);
      } catch {
        // 网络异常同样静默回落——下拉框永远不该因为拉取失败而变空
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, []);

  return { presets, visionPresets: VISION_MODEL_PRESETS, liveProviders, loading };
}

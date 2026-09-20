// 客户端：把某个阶段的配置写回 /api/projects/:id/outputs。
//
// 项目详情页里有十几个「保存 XX 配置」的处理函数，除了 stage 名、状态 setter 和
// 保存标志之外完全一样。这里收口成一个工厂，避免同一段请求逻辑抄十几遍。

/** 保存一个阶段的配置；失败时抛出服务端返回的文本。 */
export async function saveStageConfig(
  projectId: string,
  stage: string,
  content: unknown,
): Promise<void> {
  const res = await fetch(`/api/projects/${projectId}/outputs`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ stage, content }),
  });
  if (!res.ok) throw new Error(await res.text());
}

/**
 * 生成一个「保存并写回本地状态」的处理函数。
 *
 * 语义与原先手写的版本完全一致：先置保存标志，成功后写回状态，无论成败都在
 * finally 里复位标志（即失败时不写回状态，异常继续向上抛）。
 */
export function createStageConfigSaver<T>(
  projectId: string,
  stage: string,
  applyValue: (value: T) => void,
  setSaving: (saving: boolean) => void,
): (value: T) => Promise<void> {
  return async (value: T) => {
    setSaving(true);
    try {
      await saveStageConfig(projectId, stage, value);
      applyValue(value);
    } finally {
      setSaving(false);
    }
  };
}

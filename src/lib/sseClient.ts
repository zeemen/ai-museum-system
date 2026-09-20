// 客户端：读取 SSE 响应流。
//
// 详情页里有 5 处消费 SSE 的地方，传输层（reader / decoder / 缓冲切行 / 解析
// data: 前缀）逐字相同，只有事件处理分支不同。这里把传输层收口，调用方只写
// 自己关心的那部分。

/** 事件回调返回 "stop" 表示不再继续读流，与原先手写的 `stop = true; break;` 等价。 */
export type SseEventHandler<E> = (event: E) => void | "stop" | Promise<void | "stop">;

/**
 * 逐条消费 SSE 事件，直到流结束或回调要求停止。
 *
 * 与被它替换掉的手写循环保持一致的行为：
 * - 响应不 ok 或没有 body 时，抛出响应文本；
 * - 非 `data: ` 开头的行忽略；JSON 解析失败的行跳过，不中断整个流；
 * - 回调返回 "stop" 时立即停止，当前批次剩余的行不再处理。
 */
export async function consumeSSE<E>(res: Response, onEvent: SseEventHandler<E>): Promise<void> {
  if (!res.ok || !res.body) throw new Error(await res.text());

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      let event: E;
      try {
        event = JSON.parse(line.slice(6)) as E;
      } catch {
        continue;
      }
      if ((await onEvent(event)) === "stop") return;
    }
  }
}

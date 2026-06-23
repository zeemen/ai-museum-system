// Shared error helpers.

/** Safely extract a human-readable message from an unknown caught value.
 *  Includes the underlying `cause` when present — undici 的 fetch "terminated"
 *  常把真正原因放在 cause 里（如 UND_ERR_HEADERS_TIMEOUT / ECONNRESET）。 */
export function errorMessage(err: unknown): string {
  if (err instanceof Error) {
    let msg = err.message || err.name || "Error";
    const cause = (err as { cause?: unknown }).cause;
    if (cause instanceof Error) {
      const code = (cause as { code?: string }).code;
      msg += `（${code ? `${code}: ` : ""}${cause.message}）`;
    } else if (typeof cause === "string" && cause) {
      msg += `（${cause}）`;
    }
    return msg;
  }
  if (typeof err === "string") return err;
  return "未知错误";
}

// Shared error helpers.

/** Safely extract a human-readable message from an unknown caught value. */
export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  return "未知错误";
}

/**
 * Minimal JSON-RPC message helpers shared by the MCP subscription gate and the
 * usage/cap gate, so both classify messages and read tool names identically.
 * Kept as pure functions (no Hono / SDK imports) so they unit-test in isolation.
 */

/** Enough of a JSON-RPC message to detect `tools/call`, read its id and params. */
export type JsonRpcMessage = { id?: unknown; method?: unknown; params?: unknown };

/** True when the message is an MCP `tools/call` request. */
export function isToolCallMsg(m: unknown): m is JsonRpcMessage {
  return (
    !!m &&
    typeof m === "object" &&
    (m as { method?: unknown }).method === "tools/call"
  );
}

/** Tool name from a `tools/call` message (`params.name`), or "unknown". */
export function toolNameOf(m: JsonRpcMessage): string {
  const params = m.params;
  const name =
    params && typeof params === "object"
      ? (params as { name?: unknown }).name
      : undefined;
  return typeof name === "string" && name ? name : "unknown";
}

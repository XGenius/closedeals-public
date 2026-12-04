/**
 * snake_case <-> camelCase key mappers.
 * Mirrors server/db/mapper.ts so worker/storage files share the same API.
 */
export function toSnake<T = any>(
  obj: Record<string, unknown> | undefined | null,
): T {
  if (obj === null || obj === undefined) return obj as T;
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    const snakeKey = k.replace(/[A-Z]/g, (m) => "_" + m.toLowerCase());
    result[snakeKey] = v;
  }
  return result as T;
}

export function toCamel<T = any>(
  obj: Record<string, unknown> | undefined | null,
): T {
  if (obj === null || obj === undefined) return obj as T;
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    const camelKey = k.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
    result[camelKey] = v;
  }
  return result as T;
}

export function toCamelArray<T = any>(arr: Record<string, unknown>[]): T[] {
  return arr.map((r) => toCamel<T>(r));
}

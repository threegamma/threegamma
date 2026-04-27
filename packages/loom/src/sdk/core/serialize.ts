/**
 * Serialization utilities for game state.
 * Handles conversion between JavaScript types (Map, Set, Date) and JSON-compatible formats.
 */

/**
 * Serialize a value for JSON storage.
 * - Map → {$type: 'Map', entries: [[k,v], ...]}
 * - Set → {$type: 'Set', values: [...]}
 * - Date → {$type: 'Date', iso: '...'}
 */
export function serializeValue(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value !== "object") return value;

  if (value instanceof Map) {
    return {
      $type: "Map",
      entries: Array.from(value.entries()).map(([k, v]) => [k, serializeValue(v)]),
    };
  }

  if (value instanceof Set) {
    return {
      $type: "Set",
      values: Array.from(value).map((v) => serializeValue(v)),
    };
  }

  if (value instanceof Date) {
    return {
      $type: "Date",
      iso: value.toISOString(),
    };
  }

  if (Array.isArray(value)) {
    return value.map((v) => serializeValue(v));
  }

  const result: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value)) {
    result[key] = serializeValue(val);
  }
  return result;
}

/**
 * Deserialize a value from JSON storage.
 * - {$type: 'Map', entries: [...]} → Map
 * - {$type: 'Set', values: [...]} → Set
 * - {$type: 'Date', iso: '...'} → Date
 */
export function deserializeValue(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value !== "object") return value;

  if (Array.isArray(value)) {
    return value.map((v) => deserializeValue(v));
  }

  const obj = value as Record<string, unknown>;

  if (obj.$type === "Map" && Array.isArray(obj.entries)) {
    return new Map(
      (obj.entries as Array<[unknown, unknown]>).map(([k, v]) => [k, deserializeValue(v)]),
    );
  }

  if (obj.$type === "Set" && Array.isArray(obj.values)) {
    return new Set((obj.values as unknown[]).map((v) => deserializeValue(v)));
  }

  if (obj.$type === "Date" && typeof obj.iso === "string") {
    return new Date(obj.iso);
  }

  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    result[k] = deserializeValue(v);
  }
  return result;
}

/**
 * Deserialize game state from JSON.
 * Converts all nested structures, restoring Map, Set, and Date instances.
 */
export function deserializeState(state: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(state)) {
    result[key] = deserializeValue(value);
  }

  return result;
}

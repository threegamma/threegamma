import { camelCase, isArray, isObject, mapKeys, snakeCase } from "lodash-es";

/**
 * Convert camelCase object to snake_case recursively
 * Used for wire formats that expect snake_case keys
 */
export function toSnakeCase(obj: unknown): unknown {
  if (isArray(obj)) {
    return obj.map(toSnakeCase);
  } else if (isObject(obj) && obj !== null) {
    return mapKeys(
      Object.fromEntries(
        Object.entries(obj as Record<string, unknown>).map(([key, value]) => [
          key,
          toSnakeCase(value),
        ]),
      ),
      (_, key) => snakeCase(key),
    );
  }
  return obj;
}

/**
 * Convert snake_case object to camelCase recursively
 */
export function toCamelCase(obj: unknown): unknown {
  if (isArray(obj)) {
    return obj.map(toCamelCase);
  } else if (isObject(obj) && obj !== null) {
    return mapKeys(
      Object.fromEntries(
        Object.entries(obj as Record<string, unknown>).map(([key, value]) => [
          key,
          toCamelCase(value),
        ]),
      ),
      (_, key) => camelCase(key),
    );
  }
  return obj;
}

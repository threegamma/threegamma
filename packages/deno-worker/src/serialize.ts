/**
 * Re-export serialization utilities from the shared loom-runtime package.
 * This maintains backward compatibility for existing imports within deno-worker.
 */
export {
  deserializeState,
  deserializeValue,
  serializeValue,
} from "@fifth-door/loom-runtime";

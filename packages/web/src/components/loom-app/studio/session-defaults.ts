import {
  DEFAULT_LOOM_AGENT_EFFORT,
  DEFAULT_LOOM_AGENT_MODEL_KEY,
  LOOM_AGENT_EFFORT_LEVELS,
  LOOM_AGENT_MODEL_KEYS,
} from "@fifth-door/loom";
import { z } from "zod";

const STORAGE_KEY = "loom:new-session-defaults:v1";

const sessionDefaultsSchema = z.object({
  modelKey: z.enum(LOOM_AGENT_MODEL_KEYS),
  effort: z.enum(LOOM_AGENT_EFFORT_LEVELS),
  disableThinking: z.boolean(),
  agentType: z.string().optional(),
});

export type SessionDefaults = z.infer<typeof sessionDefaultsSchema>;

export const FALLBACKS: SessionDefaults = {
  modelKey: DEFAULT_LOOM_AGENT_MODEL_KEY,
  effort: DEFAULT_LOOM_AGENT_EFFORT,
  disableThinking: false,
};

export function readSessionDefaults(): SessionDefaults {
  if (typeof window === "undefined") return FALLBACKS;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return FALLBACKS;
    const persisted = sessionDefaultsSchema.parse(JSON.parse(raw));
    return { ...FALLBACKS, ...stripUndefined(persisted) };
  } catch {
    return FALLBACKS;
  }
}

export function writeSessionDefaults(defaults: SessionDefaults): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(defaults));
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as Partial<T>;
}

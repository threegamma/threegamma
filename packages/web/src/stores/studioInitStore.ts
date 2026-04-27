import { create } from "zustand";

export type StudioInitContext =
  | { type: "create"; prompt: string }
  | { type: "remix"; gameId: number; prompt: string; theme?: string; ruleChanges?: string };

const STORAGE_KEY = "studioInit";
const TTL_MS = 24 * 60 * 60 * 1000;

interface StorageEnvelope {
  data: StudioInitContext;
  expiresAt: number;
}

function persistToStorage(ctx: StudioInitContext): void {
  try {
    const envelope: StorageEnvelope = { data: ctx, expiresAt: Date.now() + TTL_MS };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
  } catch {
    // localStorage unavailable
  }
}

function isValidContext(parsed: unknown): parsed is StudioInitContext {
  if (!parsed || typeof parsed !== "object") return false;
  const obj = parsed as Record<string, unknown>;
  if (obj.type === "create" && typeof obj.prompt === "string") return true;
  if (obj.type === "remix" && typeof obj.gameId === "number" && typeof obj.prompt === "string") {
    if (obj.theme !== undefined && typeof obj.theme !== "string") return false;
    if (obj.ruleChanges !== undefined && typeof obj.ruleChanges !== "string") return false;
    return true;
  }
  return false;
}

function readFromStorage(): StudioInitContext | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const envelope = JSON.parse(raw) as StorageEnvelope;
    if (envelope.expiresAt < Date.now()) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    if (isValidContext(envelope.data)) return envelope.data;
    return null;
  } catch {
    return null;
  }
}

function clearFromStorage(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // localStorage unavailable
  }
}

export function hasPendingStudioInit(): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const envelope = JSON.parse(raw) as StorageEnvelope;
    return (
      envelope.expiresAt >= Date.now() &&
      envelope.data.type === "create" &&
      typeof envelope.data.prompt === "string"
    );
  } catch {
    return false;
  }
}

interface StudioInitStore {
  pending: StudioInitContext | null;
  set: (ctx: StudioInitContext) => void;
  persist: (ctx: StudioInitContext) => void;
  consume: () => StudioInitContext | null;
  clearPersisted: () => void;
}

export const useStudioInitStore = create<StudioInitStore>((set, get) => ({
  pending: null,
  set: (ctx) => set({ pending: ctx }),
  persist: (ctx) => persistToStorage(ctx),
  consume: () => {
    const current = get().pending;
    if (current) {
      set({ pending: null });
      return current;
    }
    return readFromStorage();
  },
  clearPersisted: () => clearFromStorage(),
}));

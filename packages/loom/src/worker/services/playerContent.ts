import type { WorkerRequest } from "../DenoPoolManager";
import type { MethodRegistry } from "./types";

type PlayerContentSvc = WorkerRequest["actualServices"]["playerContent"];

export const playerContentMethods: MethodRegistry<PlayerContentSvc> = {
  get: (args, svc, ctx) => {
    const playerId = ctx?.playerId ?? "unknown";
    return svc.get(playerId, args[0] as string, args[1] as string | undefined);
  },
  set: async (args, svc, ctx) => {
    const playerId = ctx?.playerId ?? "unknown";
    await svc.set(playerId, args[0] as string, args[1]);
    return undefined;
  },
  setKeyed: async (args, svc, ctx) => {
    const playerId = ctx?.playerId ?? "unknown";
    await svc.setKeyed(playerId, args[0] as string, args[1] as string, args[2]);
    return undefined;
  },
  list: (args, svc, ctx) => {
    const playerId = ctx?.playerId ?? "unknown";
    return svc.list(playerId, args[0] as string);
  },
  delete: (args, svc, ctx) => {
    const playerId = ctx?.playerId ?? "unknown";
    return svc.delete(playerId, args[0] as string, args[1] as string | undefined);
  },
};

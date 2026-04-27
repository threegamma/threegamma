import type { EffectService } from "../../sdk/core/services/EffectService";
import type { MethodRegistry } from "./types";

export const effectsMethods: MethodRegistry<EffectService> = {
  execute: (args, svc) =>
    svc.execute(
      args[0] as string,
      args[1] as Parameters<EffectService["execute"]>[1],
      args[2] as Record<string, unknown>,
    ),
  list: (_args, svc) => svc.list(),
  get: (args, svc) => svc.get(args[0] as string),
};

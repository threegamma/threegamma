import type { WorkerRequest } from "../DenoPoolManager";
import type { MethodRegistry } from "./types";

type ContentSvc = WorkerRequest["actualServices"]["content"];

export const contentMethods: MethodRegistry<ContentSvc> = {
  get: (args, svc) => svc.get(args[0] as string, args[1] as string | undefined),
  require: (args, svc) => svc.require(args[0] as string, args[1] as string | undefined),
  set: async (args, svc) => {
    await svc.set(args[0] as string, args[1]);
    return undefined;
  },
  setKeyed: async (args, svc) => {
    await svc.setKeyed(args[0] as string, args[1] as string, args[2]);
    return undefined;
  },
  list: (args, svc) => svc.list(args[0] as string),
  delete: (args, svc) => svc.delete(args[0] as string, args[1] as string | undefined),
};

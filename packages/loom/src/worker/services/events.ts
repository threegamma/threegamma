import type { GameEvent } from "@fifth-door/loom-events";
import type { WorkerRequest } from "../DenoPoolManager";
import type { MethodRegistry } from "./types";

type EventsSvc = WorkerRequest["actualServices"]["events"];

export const eventsMethods: MethodRegistry<EventsSvc> = {
  emit: (args, svc) => {
    svc.emit(args[0] as GameEvent);
    return undefined;
  },
};

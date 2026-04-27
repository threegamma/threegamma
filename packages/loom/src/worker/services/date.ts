import type { DateService } from "../../sdk/core/services/DateService";
import type { MethodRegistry } from "./types";

export const dateMethods: MethodRegistry<DateService> = {
  today: (_args, svc) => svc.today(),
  now: (_args, svc) => svc.now(),
};

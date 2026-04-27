import type { User } from "../auth";

export type RequestContext = {
  user?: User;
  requestId: string;
  clientIp: string;
};

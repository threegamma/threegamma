import { ORPCError } from "@orpc/server";

export function throwUserFacingError(message: string): never {
  throw new ORPCError("BAD_REQUEST", {
    message,
    data: { isUserFacing: true },
  });
}

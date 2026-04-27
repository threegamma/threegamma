import type { WorkerRequest } from "../DenoPoolManager";
import type { MethodRegistry } from "./types";

type VotingSvc = WorkerRequest["actualServices"]["voting"];

export const votingMethods: MethodRegistry<VotingSvc> = {
  vote: async (args, svc, ctx) => {
    const playerId = ctx?.playerId ?? "unknown";
    await svc.vote(playerId, args[0] as string, args[1] as string);
    return undefined;
  },
  getVote: (args, svc, ctx) => {
    const playerId = ctx?.playerId ?? "unknown";
    return svc.getVote(playerId, args[0] as string);
  },
  tally: (args, svc) =>
    svc.tally(args[0] as string, args[1] as { matchOnly?: boolean } | undefined),
};

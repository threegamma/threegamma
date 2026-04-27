import type { RandomService, WeightedItem } from "../../sdk/core/services/RandomService";
import type { MethodRegistry } from "./types";

export const randomMethods: MethodRegistry<RandomService> = {
  randomInt: (args, svc) => svc.randomInt(args[0] as number, args[1] as number),
  randomChoice: (args, svc) => svc.randomChoice(args[0] as unknown[]),
  weightedChoice: (args, svc) => svc.weightedChoice(args[0] as WeightedItem<unknown>[]),
  coinFlip: (_args, svc) => svc.coinFlip(),
  shuffle: (args, svc) => svc.shuffle(args[0] as unknown[]),
  shuffleIndices: async (args) => {
    const length = args[0] as number;
    const indices = Array.from({ length }, (_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    return indices;
  },
};

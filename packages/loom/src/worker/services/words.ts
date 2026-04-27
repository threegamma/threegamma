import type { WordService } from "../../sdk/core/services/WordService";
import type { MethodRegistry } from "./types";

export const wordsMethods: MethodRegistry<WordService> = {
  isValidWord: (args, svc) => svc.isValidWord(args[0] as string),
  getRandomWord: (args, svc) =>
    svc.getRandomWord(args[0] as Parameters<WordService["getRandomWord"]>[0]),
  getRandomWords: (args, svc) =>
    svc.getRandomWords(args[0] as number, args[1] as Parameters<WordService["getRandomWords"]>[1]),
  getWordsByPattern: (args, svc) =>
    svc.getWordsByPattern(args[0] as string, args[1] as number | undefined),
  getAnagrams: (args, svc) =>
    svc.getAnagrams(args[0] as string, args[1] as Parameters<WordService["getAnagrams"]>[1]),
  getWordFrequency: (args, svc) => svc.getWordFrequency(args[0] as string),
};

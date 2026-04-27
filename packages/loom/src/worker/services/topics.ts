import type { TopicService } from "../../sdk/core/services/TopicService";
import type { MethodRegistry } from "./types";

export const topicsMethods: MethodRegistry<TopicService> = {
  getRandomTopics: (args, svc) =>
    svc.getRandomTopics(
      args[0] as number,
      args[1] as Parameters<TopicService["getRandomTopics"]>[1],
    ),
  getTopicsByCategory: (args, svc) =>
    svc.getTopicsByCategory(
      args[0] as Parameters<TopicService["getTopicsByCategory"]>[0],
      args[1] as number | undefined,
    ),
  getCategories: (_args, svc) => svc.getCategories(),
};

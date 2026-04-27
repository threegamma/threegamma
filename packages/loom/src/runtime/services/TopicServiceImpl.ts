/**
 * Topic service implementations.
 */

import type { RandomService } from "../../sdk/core/services/RandomService";
import type {
  ScriptableTopicService,
  Topic,
  TopicCategory,
  TopicOptions,
  TopicService,
} from "../../sdk/core/services/TopicService";
import { ALL_CATEGORIES, TOPIC_LIST } from "../data/topics";

/**
 * Create a topic service with the given topic list and random service.
 * All methods are async to match SDK interface.
 */
export function createTopicService(
  random: RandomService,
  topicList: Topic[] = TOPIC_LIST,
): TopicService {
  function filterTopics(options?: TopicOptions): Topic[] {
    let candidates = topicList;

    if (options?.categories && options.categories.length > 0) {
      candidates = candidates.filter((t) => options.categories!.includes(t.category));
    }
    if (options?.excludeCategories && options.excludeCategories.length > 0) {
      candidates = candidates.filter((t) => !options.excludeCategories!.includes(t.category));
    }

    return candidates;
  }

  return {
    async getRandomTopics(count: number, options?: TopicOptions): Promise<Topic[]> {
      const candidates = filterTopics(options);

      if (options?.diverse) {
        const byCategory = new Map<TopicCategory, Topic[]>();
        for (const topic of candidates) {
          const list = byCategory.get(topic.category) ?? [];
          list.push(topic);
          byCategory.set(topic.category, list);
        }

        const categories = await random.shuffle([...byCategory.keys()]);
        const result: Topic[] = [];

        let categoryIdx = 0;
        while (result.length < count && categories.length > 0) {
          const category = categories[categoryIdx % categories.length];
          const categoryTopics = byCategory.get(category)!;

          if (categoryTopics.length > 0) {
            const topic = await random.randomChoice(categoryTopics);
            result.push(topic);
            const idx = categoryTopics.indexOf(topic);
            categoryTopics.splice(idx, 1);
          } else {
            categories.splice(categoryIdx % categories.length, 1);
            continue;
          }

          categoryIdx++;
        }

        return result;
      }

      const shuffled = await random.shuffle([...candidates]);
      return shuffled.slice(0, count);
    },

    async getTopicsByCategory(category: TopicCategory, count?: number): Promise<Topic[]> {
      const matches = topicList.filter((t) => t.category === category);
      if (count !== undefined) {
        return matches.slice(0, count);
      }
      return matches;
    },

    async getCategories(): Promise<TopicCategory[]> {
      return ALL_CATEGORIES;
    },
  };
}

/**
 * Create a scriptable topic service for testing.
 */
export function createScriptableTopicService(
  random: RandomService,
  topicList: Topic[] = TOPIC_LIST,
): ScriptableTopicService {
  const queues = {
    topics: [] as Topic[][],
  };

  const fallback = createTopicService(random, topicList);

  return {
    async getRandomTopics(count: number, options?: TopicOptions): Promise<Topic[]> {
      if (queues.topics.length > 0) {
        return queues.topics.shift()!;
      }
      return fallback.getRandomTopics(count, options);
    },

    async getTopicsByCategory(category: TopicCategory, count?: number): Promise<Topic[]> {
      return fallback.getTopicsByCategory(category, count);
    },

    async getCategories(): Promise<TopicCategory[]> {
      return fallback.getCategories();
    },

    queueTopics(topics: Topic[]): void {
      queues.topics.push(topics);
    },

    clearQueue(): void {
      queues.topics.length = 0;
    },
  };
}

/**
 * No-op topic service for tests that don't care about topics.
 */
export const noopTopics: TopicService = {
  async getRandomTopics(count: number, _options?: TopicOptions): Promise<Topic[]> {
    return Array(count)
      .fill(null)
      .map((_, i) => ({
        id: `topic-${i}`,
        label: `Test Topic ${i + 1}`,
        category: "everyday" as TopicCategory,
      }));
  },
  async getTopicsByCategory(_category: TopicCategory, _count?: number): Promise<Topic[]> {
    return [{ id: "test", label: "Test Topic", category: "everyday-life" }];
  },
  async getCategories(): Promise<TopicCategory[]> {
    return ALL_CATEGORIES;
  },
};

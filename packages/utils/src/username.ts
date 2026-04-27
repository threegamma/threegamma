// Username generation for Fifth Door
// Format: "adjective-noun-NN" (max 32 chars total)
import { ADJECTIVES, BOT_NOUNS, NOUNS } from "./username-words";

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 32;

/**
 * Generates a random username in the format: adjective-noun-number
 * Examples: sunny-cat-42, cheerful-breeze-7, happy-dog-23
 */
export function generateRandomUsername(): string {
  const adjective = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const number = Math.floor(Math.random() * 99) + 1;

  return `${adjective}-${noun}-${number}`;
}

/**
 * Generates a random bot username in the format: adjective-botnoun-number
 * Uses NPC-themed nouns to indicate bot status
 * Examples: sunny-automaton-42, cheerful-construct-7
 */
export function generateBotUsername(): string {
  const adjective = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = BOT_NOUNS[Math.floor(Math.random() * BOT_NOUNS.length)];
  const number = Math.floor(Math.random() * 99) + 1;

  return `${adjective}-${noun}-${number}`;
}

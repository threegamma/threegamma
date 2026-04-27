import { customAlphabet } from "nanoid";

export const CONVERSATION_PUBLIC_ID_ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyz";
export const CONVERSATION_PUBLIC_ID_LENGTH = 10;

export const createConversationPublicId = customAlphabet(
  CONVERSATION_PUBLIC_ID_ALPHABET,
  CONVERSATION_PUBLIC_ID_LENGTH,
);

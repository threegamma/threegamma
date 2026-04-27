// Client-owned display strings for machine error codes.
// The server sends the key; the interceptor (or local handler) resolves it here.
export const CLIENT_ERROR_MESSAGES: Record<string, string> = {
  // Friends
  SELF_NOT_ALLOWED: "You can't add yourself as a friend",
  ALREADY_FRIENDS: "You're already friends with this person",
  REQUEST_ALREADY_PENDING: "You've already sent them a request",
  REQUEST_NOT_PENDING: "This request is no longer pending",
  USER_NOT_FOUND: "No user found with that code",
  // Games
  GAME_NOT_FOUND: "Game not found",
  GAME_MUST_BE_UNPUBLISHED:
    "Unpublish the game before deleting to prevent disrupting active matches.",
  GAME_NOT_PUBLISHED: "This game hasn't been published yet",
  // Account
  USERNAME_TAKEN: "This username is already taken. Please choose another one.",
  LEGAL_ACCEPTANCE_REQUIRED: "Please accept the latest Terms of Service and Privacy Policy.",
  // Avatar
  AVATAR_MODERATION_BLOCKED:
    "The AI safety system rejected this avatar request. Please try regenerating.",
};

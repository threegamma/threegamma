import type { LobbyPlayerRepository } from "@fifth-door/db/repositories";
import { logger } from "@fifth-door/logger";
import type { BotTrigger } from "../services/BotTrigger";

export async function triggerBotTurnIfNeeded({
  lobbyId,
  lobbyPlayerRepository,
  matchId,
  botTrigger,
}: {
  lobbyId: number;
  lobbyPlayerRepository: LobbyPlayerRepository;
  matchId: number;
  botTrigger: BotTrigger;
}): Promise<void> {
  // Always trigger bot turn if there are any bots in the game.
  // The Inngest function will check which bots have available actions.
  // This handles games where multiple players act simultaneously (e.g., party games)
  // and don't have a simple currentPlayer field.
  const botSlots = await lobbyPlayerRepository.getBotSlots(lobbyId);

  if (botSlots.length > 0) {
    await botTrigger.triggerBotTurn(matchId);
    logger.info(`Bot turn triggered for match ${matchId} (${botSlots.length} bots in game)`);
  }
}

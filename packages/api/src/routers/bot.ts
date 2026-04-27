import {
  BOT_SET_STATUS_INPUT,
  BOT_SET_STATUS_OUTPUT,
  BOT_SLOTS_INPUT,
  BOT_SLOTS_OUTPUT,
  BOT_TRIGGER_INPUT,
  BOT_TRIGGER_OUTPUT,
} from "@fifth-door/schemas";
import { baseRouter } from "../context";
import { triggerBotTurnIfNeeded } from "../lib/botHelpers";

export const botRouter = baseRouter.router({
  setStatus: baseRouter
    .input(BOT_SET_STATUS_INPUT)
    .output(BOT_SET_STATUS_OUTPUT)
    .handler(async ({ input, context }) => {
      const match = await context.cradle.matchRepository.findByIdWithLobby(input.matchId);
      if (!match?.lobby) {
        return { success: false };
      }

      const playerType = input.isBot ? "bot" : "human";
      const success = await context.cradle.lobbyPlayerRepository.setPlayerType(
        match.lobby.id,
        input.playerId,
        playerType,
      );

      if (success && input.isBot) {
        await triggerBotTurnIfNeeded({
          lobbyId: match.lobby.id,
          lobbyPlayerRepository: context.cradle.lobbyPlayerRepository,
          matchId: input.matchId,
          botTrigger: context.cradle.botTrigger,
        });
      }

      return { success };
    }),

  getBotSlots: baseRouter
    .input(BOT_SLOTS_INPUT)
    .output(BOT_SLOTS_OUTPUT)
    .handler(async ({ input, context }) => {
      const match = await context.cradle.matchRepository.findByIdWithLobby(input.matchId);
      if (!match?.lobby) {
        return { botSlots: [] };
      }

      const botSlots = await context.cradle.lobbyPlayerRepository.getBotSlots(match.lobby.id);
      return { botSlots };
    }),

  triggerTurn: baseRouter
    .input(BOT_TRIGGER_INPUT)
    .output(BOT_TRIGGER_OUTPUT)
    .handler(async ({ input, context }) => {
      await context.cradle.botTrigger.triggerBotTurn(input.matchId);
      return { triggered: true };
    }),
});

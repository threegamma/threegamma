import { inngest } from "@fifth-door/background-jobs";
import { logger } from "@fifth-door/logger";

export class BotTrigger {
  async triggerBotTurn(matchId: number): Promise<void> {
    await inngest.send({
      name: "bot.turn",
      data: { matchId },
    });
    logger.info(`Bot turn triggered for match ${matchId}`);
  }
}

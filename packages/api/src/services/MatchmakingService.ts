import type { GameTagRepository, MatchRepository } from "@fifth-door/db/repositories";
import type { PlayStyle } from "@fifth-door/schemas";

interface EligibilityResult {
  allowed: boolean;
  reason?: string;
  matchStatus?: string;
}

export class MatchmakingService {
  constructor(
    private matchRepository: MatchRepository,
    private gameTagRepository: GameTagRepository,
  ) {}

  async canStartMatch(
    userId: string,
    gameId: number,
    playStyle: PlayStyle,
    parameters: Record<string, unknown>,
  ): Promise<EligibilityResult> {
    switch (playStyle) {
      case "daily":
        {
          const tags = await this.gameTagRepository.getTagsForGame(gameId);
          const hasDailyTag = tags.some((tag) => tag.toLowerCase() === "daily");
          if (!hasDailyTag) {
            return { allowed: true };
          }
        }
        return this.checkDailyGameEligibility(userId, gameId, parameters);
      case "standard":
        return { allowed: true };
      default:
        return { allowed: true };
    }
  }

  private async checkDailyGameEligibility(
    userId: string,
    gameId: number,
    parameters: Record<string, unknown>,
  ): Promise<EligibilityResult> {
    const targetDate = parameters.targetDate as string | undefined;

    if (!targetDate) {
      return {
        allowed: false,
        reason: "Daily games require targetDate parameter",
      };
    }

    if (typeof targetDate !== "string") {
      return {
        allowed: false,
        reason: "targetDate must be a string",
      };
    }

    // Validate YYYY-MM-DD format
    if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
      return {
        allowed: false,
        reason: "targetDate must be in YYYY-MM-DD format",
      };
    }

    const matchStatus = await this.matchRepository.getMatchStatusForUserWithParameters(
      userId,
      gameId,
      { targetDate },
    );

    if (matchStatus) {
      return {
        allowed: false,
        reason: `You've already played the game for ${targetDate}`,
        matchStatus,
      };
    }

    return { allowed: true };
  }
}

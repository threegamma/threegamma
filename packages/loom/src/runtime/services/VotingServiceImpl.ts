import type { VotingRepository } from "@fifth-door/db/repositories";
import type { VotingService } from "../../sdk/core/services/VotingService";

/**
 * Options for creating a VotingServiceImpl.
 */
export interface VotingServiceOptions {
  repository: VotingRepository;
  gameId: number;
  playerId: string;
  matchId?: number;
}

/**
 * Voting service implementation that wraps VotingRepository.
 * Provides game-scoped voting with automatic player scoping.
 */
export class VotingServiceImpl implements VotingService {
  private repository: VotingRepository;
  private gameId: number;
  private playerId: string;
  private matchId?: number;

  constructor(options: VotingServiceOptions) {
    this.repository = options.repository;
    this.gameId = options.gameId;
    this.playerId = options.playerId;
    this.matchId = options.matchId;
  }

  async vote(key: string, optionId: string): Promise<void> {
    await this.repository.vote({
      gameId: this.gameId,
      key,
      playerId: this.playerId,
      optionId,
      matchId: this.matchId,
    });
  }

  async getVote(key: string): Promise<string | null> {
    const vote = await this.repository.getVote(this.gameId, key, this.playerId);
    return vote?.optionId ?? null;
  }

  async tally(key: string, options?: { matchOnly?: boolean }): Promise<Record<string, number>> {
    return this.repository.tally(this.gameId, key, options?.matchOnly ? this.matchId : undefined);
  }
}

/**
 * No-op voting service for games that don't use voting.
 */
export const noopVoting: VotingService = {
  async vote(_key: string, _optionId: string): Promise<void> {},

  async getVote(_key: string): Promise<string | null> {
    return null;
  },

  async tally(_key: string, _options?: { matchOnly?: boolean }): Promise<Record<string, number>> {
    return {};
  },
};

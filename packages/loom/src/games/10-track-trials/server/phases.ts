import type { AvailableAction, PhaseResult } from "../../../sdk";
import { createGameFactories } from "../../../sdk";
import type { JudgeSongResult, ModerateLyricsResult } from "../index";
import type {
  AlbumLeaderboard,
  AlbumProgress,
  SeasonContent,
  SongwriterIdolAction,
  SongwriterIdolState,
  Track,
  TrackLeaderboard,
} from "../state";

const { phase, action, helper } = createGameFactories<SongwriterIdolState, SongwriterIdolAction>();

/** Calculate cumulative score from all submitted tracks */
function getCumulativeScore(tracks: Track[]): number {
  return tracks.reduce((sum, track) => sum + (track.score?.total ?? 0), 0);
}

/**
 * Compute current unlock state from season start + today's date.
 *
 * Intentionally pure so both `clientState` (sync) and phase handlers (async via
 * `services.date`) can derive the same result. Never store the output as the
 * authoritative value — resumed matches can live for days and any stored copy
 * will go stale. Always recompute from `seasonStartDate` + "today".
 */
export function calculateUnlockedRound(
  startDate: string,
  today: string,
  totalRounds: number,
): { unlockedRound: number; seasonDay: number } {
  if (!startDate || !today || totalRounds <= 0) {
    return { unlockedRound: 1, seasonDay: 1 };
  }
  const diffDays = Math.floor(
    (new Date(today).getTime() - new Date(startDate).getTime()) / (1000 * 60 * 60 * 24),
  );
  const seasonDay = Math.max(1, diffDays + 1);
  const unlockedRound = Math.max(1, Math.min(seasonDay, totalRounds));
  return { unlockedRound, seasonDay };
}

/** Load round theme into state for writing */
function loadRoundTheme(state: SongwriterIdolState, round: number): void {
  const theme = state.roundThemes.find((t) => t.round === round);
  if (theme) {
    state.currentTheme = theme.theme;
    state.currentPrompt = theme.prompt;
    state.activeWritingRound = round;
  }
}

/**
 * Refresh all season-derived state from content service.
 *
 * Matches for this game live across many real-world days (one per season).
 * Every time the player returns to the tracklist we re-pull the season config,
 * recompute the unlocked round against today's date, and refresh leaderboards —
 * otherwise resumed matches would be frozen at the values computed when the
 * match was first created.
 *
 * Does not touch player-owned state (tracks, albumName): those are authoritative
 * in the live match state and mutated via actions, not reloaded here.
 */
export const refreshSeasonState = helper(async (services, state): Promise<void> => {
  const seasonContent = await services.content.get<SeasonContent>("season", state.seasonId);
  if (seasonContent) {
    state.seasonNumber = seasonContent.seasonNumber;
    state.seasonName = seasonContent.seasonName;
    state.seasonStartDate = seasonContent.startDate;
    state.roundThemes = seasonContent.rounds.sort((a, b) => a.round - b.round);
    state.totalRounds = seasonContent.rounds.length;
  }

  const today = await services.date.today();
  state.todayDate = today;
  const { unlockedRound, seasonDay } = calculateUnlockedRound(
    state.seasonStartDate,
    today,
    state.totalRounds,
  );
  state.currentUnlockedRound = unlockedRound;
  state.seasonDay = seasonDay;

  for (let round = 1; round <= state.totalRounds; round++) {
    const leaderboardKey = `${state.seasonId}-round${round}`;
    const trackLb = await services.content.get<TrackLeaderboard>(
      "trackLeaderboard",
      leaderboardKey,
    );
    state.trackLeaderboards.set(round, trackLb ?? { entries: [] });
  }

  const albumLb = await services.content.get<AlbumLeaderboard>("albumLeaderboard", state.seasonId);
  state.albumLeaderboard = albumLb ?? { entries: [] };
});

export const phases = {
  init: phase({
    async getActions(): Promise<AvailableAction<SongwriterIdolAction>[]> {
      return [];
    },

    async onEnter(services, state): Promise<PhaseResult<SongwriterIdolState>> {
      const activeSeasonPointer = await services.content.get<{ seasonId: string }>("activeSeason");
      state.seasonId = activeSeasonPointer?.seasonId ?? "season_1";

      // Load player's existing progress for this season (match-lifetime state,
      // so only loaded here on match creation — not refreshed on phase re-entry).
      const albumProgress = await services.playerContent.get<AlbumProgress>(
        "album",
        state.seasonId,
      );
      if (albumProgress && albumProgress.seasonId === state.seasonId) {
        state.tracks = albumProgress.tracks;
        state.albumName = albumProgress.albumName;
      } else {
        state.tracks = [];
        state.albumName = null;
      }

      await refreshSeasonState(services, state);

      return { state, reset: "tracklist" };
    },
  }),

  tracklist: phase({
    async getActions(services, state, _playerId): Promise<AvailableAction<SongwriterIdolAction>[]> {
      const actions: AvailableAction<SongwriterIdolAction>[] = [];

      // Compute unlock fresh from today's date — never gate on stored
      // state.currentUnlockedRound, which is stale on resumed matches.
      const today = await services.date.today();
      const { unlockedRound } = calculateUnlockedRound(
        state.seasonStartDate,
        today,
        state.totalRounds,
      );

      const completedRounds = state.tracks.map((t) => t.round);

      for (let round = 1; round <= unlockedRound && round <= state.totalRounds; round++) {
        if (!completedRounds.includes(round)) {
          const theme = state.roundThemes.find((t) => t.round === round);
          actions.push(
            action({
              name: "select_round",
              label: `Write Track ${round}: ${theme?.theme ?? ""}`,
              data: round,
            }),
          );
        }
      }

      // If all tracks complete, offer album naming or renaming
      if (state.tracks.length >= state.totalRounds) {
        if (state.albumName === null) {
          // First time naming
          actions.push(
            action({
              name: "name_album",
              label: "Name your album",
              input: { albumName: { type: "text" } },
            }),
          );
        } else {
          // Already named - allow renaming
          actions.push(
            action({
              name: "rename_album",
              label: "Rename your album",
              input: { albumName: { type: "text" } },
            }),
          );
          // Allow finishing
          actions.push(
            action({
              name: "finish_album",
              label: "Finalize album",
            }),
          );
        }
      }

      return actions;
    },

    async onAction(services, state, _playerId, action): Promise<PhaseResult<SongwriterIdolState>> {
      if (action.name === "select_round") {
        const round = action.data;
        if (typeof round !== "number") return { state };

        const completedRounds = state.tracks.map((t) => t.round);
        if (completedRounds.includes(round)) {
          await services.events.toast({
            message: "You've already written this track!",
            type: "error",
          });
          return { state };
        }

        if (round > state.currentUnlockedRound) {
          await services.events.toast({
            message: "This round hasn't unlocked yet!",
            type: "error",
          });
          return { state };
        }

        loadRoundTheme(state, round);
        return { state, reset: "writing" };
      }

      if (action.name === "name_album" || action.name === "rename_album") {
        const albumName = typeof action.data === "string" ? action.data.trim() : "";
        const isRename = action.name === "rename_album";

        if (!albumName) {
          await services.events.toast({
            message: "Please enter a name for your album.",
            type: "error",
          });
          return { state };
        }

        // Moderate album name
        const modResult = (await services.llm.call("moderateLyrics", {
          verse1: albumName,
          preChorus: "",
          chorus: "",
        })) as ModerateLyricsResult;

        if (!modResult.isAppropriate) {
          await services.events.toast({
            message: "Album name contains inappropriate content. Please try another.",
            type: "error",
          });
          return { state };
        }

        state.albumName = albumName;

        // Save album progress to player content (not finalized yet)
        await services.playerContent.setKeyed("album", state.seasonId, {
          seasonId: state.seasonId,
          seasonNumber: state.seasonNumber,
          tracks: state.tracks,
          albumName: state.albumName,
          completedAt: null, // Not finalized until finish_album
        });

        await services.events.playSound("chime");
        await services.events.toast({
          message: isRename
            ? `Album renamed to '${albumName}'!`
            : `Album named '${albumName}'! Tap "Finish Album" when ready.`,
          type: "success",
        });

        return { state };
      }

      if (action.name === "finish_album") {
        if (!state.albumName) {
          await services.events.toast({
            message: "Please name your album first.",
            type: "error",
          });
          return { state };
        }

        const cumulativeScore = getCumulativeScore(state.tracks);

        // Save final album to player content
        await services.playerContent.setKeyed("album", state.seasonId, {
          seasonId: state.seasonId,
          seasonNumber: state.seasonNumber,
          tracks: state.tracks,
          albumName: state.albumName,
          completedAt: await services.date.now(),
        });

        // Update album leaderboard
        const currentPlayerId = state.players[0]?.id ?? 0;
        const username = state.players[0]?.username ?? "Anonymous";

        // Remove existing entry for this player if any
        const filteredAlbumEntries = state.albumLeaderboard.entries.filter(
          (e) => e.playerId !== currentPlayerId,
        );

        // Add new entry
        filteredAlbumEntries.push({
          playerId: currentPlayerId,
          username,
          albumName: state.albumName,
          totalScore: cumulativeScore,
        });

        // Sort by score descending and keep top 50
        filteredAlbumEntries.sort((a, b) => b.totalScore - a.totalScore);
        const topAlbumEntries = filteredAlbumEntries.slice(0, 50);

        // Save updated album leaderboard
        state.albumLeaderboard = { entries: topAlbumEntries };
        await services.content.setKeyed("albumLeaderboard", state.seasonId, {
          entries: topAlbumEntries,
        });

        await services.events.playSound("win-fanfare");
        await services.events.toast({
          message: `The album '${state.albumName}' is complete!`,
          type: "success",
        });

        await services.events.log(
          `Album "${state.albumName}" completed with score ${cumulativeScore}`,
        );

        return {
          state,
          complete: true,
          results: [{ playerId: currentPlayerId, outcome: "win", score: cumulativeScore }],
        };
      }

      return { state };
    },
  }),

  writing: phase({
    async getActions(
      _services,
      _state,
      _playerId,
    ): Promise<AvailableAction<SongwriterIdolAction>[]> {
      const actions: AvailableAction<SongwriterIdolAction>[] = [];

      // Allow going back to tracklist
      actions.push(
        action({
          name: "back_to_tracklist",
          label: "Back to Album",
        }),
      );

      // Allow submitting song
      actions.push(
        action({
          name: "submit_song",
          label: "Submit your song",
          input: {
            title: { type: "text" },
            verse1: { type: "text" },
            preChorus: { type: "text" },
            chorus: { type: "text" },
          },
        }),
      );

      return actions;
    },

    async onAction(services, state, _playerId, action): Promise<PhaseResult<SongwriterIdolState>> {
      if (action.name === "back_to_tracklist") {
        state.activeWritingRound = null;
        state.currentTheme = "";
        state.currentPrompt = "";
        state.latestScore = null;
        return { state, reset: "tracklist" };
      }

      if (action.name === "submit_song") {
        if (!action.data) return { state };
        const { title, verse1, preChorus, chorus } = action.data;

        // Validate that title and all sections have content
        if (!title?.trim()) {
          await services.events.toast({
            message: "Give your song a title before submitting.",
            type: "error",
          });
          return { state };
        }

        if (!verse1?.trim() || !preChorus?.trim() || !chorus?.trim()) {
          await services.events.toast({
            message: "Every song needs all three sections.",
            type: "error",
          });
          return { state };
        }

        // Content moderation
        const modResult = (await services.llm.call("moderateLyrics", {
          verse1,
          preChorus,
          chorus,
        })) as ModerateLyricsResult;

        if (!modResult.isAppropriate) {
          await services.events.toast({
            message: modResult.reason || "Lyrics contain inappropriate content. Please revise.",
            type: "error",
          });
          await services.events.playSound("buzz");
          return { state };
        }

        // Get AI judgment
        const judgeResult = (await services.llm.call("judgeSong", {
          theme: state.currentTheme,
          verse1,
          preChorus,
          chorus,
        })) as JudgeSongResult;

        // Calculate total and round to one decimal
        const total =
          Math.round(
            (judgeResult.clarity +
              judgeResult.creativity +
              judgeResult.emotionVibe +
              judgeResult.structure) *
              10,
          ) / 10;

        const score = {
          clarity: judgeResult.clarity,
          creativity: judgeResult.creativity,
          emotionVibe: judgeResult.emotionVibe,
          structure: judgeResult.structure,
          total,
          commentary: judgeResult.commentary,
        };

        // Create track
        const track: Track = {
          round: state.activeWritingRound!,
          title: title.trim(),
          theme: state.currentTheme,
          prompt: state.currentPrompt,
          verse1,
          preChorus,
          chorus,
          score,
          submittedAt: await services.date.now(),
        };

        state.tracks.push(track);
        state.tracks.sort((a, b) => a.round - b.round);
        state.latestScore = score;

        // Save progress to player content (keyed by season)
        await services.playerContent.setKeyed("album", state.seasonId, {
          seasonId: state.seasonId,
          seasonNumber: state.seasonNumber,
          tracks: state.tracks,
          albumName: state.albumName,
          completedAt: null,
        });

        // Update track leaderboard
        const playerId = state.players[0]?.id ?? 0;
        const username = state.players[0]?.username ?? "Anonymous";
        const leaderboardKey = `${state.seasonId}-round${state.activeWritingRound}`;
        const currentLb = state.trackLeaderboards.get(state.activeWritingRound!) ?? { entries: [] };

        // Remove existing entry for this player if any
        const filteredEntries = currentLb.entries.filter((e) => e.playerId !== playerId);

        // Add new entry
        filteredEntries.push({
          playerId,
          username,
          songTitle: track.title,
          score: total,
        });

        // Sort by score descending and keep top 20
        filteredEntries.sort((a, b) => b.score - a.score);
        const topEntries = filteredEntries.slice(0, 20);

        // Save updated leaderboard
        state.trackLeaderboards.set(state.activeWritingRound!, { entries: topEntries });
        await services.content.setKeyed("trackLeaderboard", leaderboardKey, {
          entries: topEntries,
        });

        // Play appropriate sound based on score
        if (total >= 9.5) {
          await services.events.playSound("win-fanfare");
        } else if (total >= 8) {
          await services.events.playSound("level-up");
        } else {
          await services.events.playSound("chime");
        }

        // Toast with score
        const firstSentence = `${judgeResult.commentary.split(".")[0]}.`;
        await services.events.toast({
          message: `${total}/10 — ${firstSentence}`,
          type: total >= 6 ? "success" : "info",
        });

        // Log to match history
        await services.events.log(
          `Round ${state.activeWritingRound}: ${state.currentTheme} — ${total}/10`,
        );

        // Check if all tracks complete
        if (state.tracks.length >= state.totalRounds) {
          await services.events.playSound("coin-collect");
          await services.events.toast({
            message: "All tracks written! Time to name your album.",
            type: "success",
          });
        }

        // Return to tracklist
        state.activeWritingRound = null;
        state.currentTheme = "";
        state.currentPrompt = "";

        return { state, reset: "tracklist" };
      }

      return { state };
    },
  }),
};

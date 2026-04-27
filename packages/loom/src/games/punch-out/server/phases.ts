import type { AvailableAction } from "../../../sdk";
import { createGameFactories, getElapsedSeconds } from "../../../sdk";
import type { BoxerAction, BoxerState } from "../state";

const { phase, action, helper } = createGameFactories<BoxerState, BoxerAction>();

/** Boxer appears faster as time goes on */
function getBoxerDuration(elapsedSeconds: number): number {
  if (elapsedSeconds >= 20) return 450; // Very fast
  if (elapsedSeconds >= 15) return 550;
  if (elapsedSeconds >= 10) return 700;
  if (elapsedSeconds >= 5) return 850;
  return 1000; // Starts faster
}

/** Points based on how fast you hit (reaction time in ms) */
function getReactionPoints(reactionMs: number): number {
  if (reactionMs < 200) return 50; // Lightning fast
  if (reactionMs < 350) return 30; // Very fast
  if (reactionMs < 500) return 20; // Fast
  if (reactionMs < 750) return 10; // Good
  return 5; // Slow but hit
}

/** Streak bonus multiplier */
function getStreakMultiplier(streak: number): number {
  if (streak >= 10) return 3;
  if (streak >= 5) return 2;
  if (streak >= 3) return 1.5;
  return 1;
}

const spawnBoxer = helper(async (services, state, now: number, elapsedSecs: number) => {
  // Random position, but keep away from edges (10-90% range)
  const x = 10 + (await services.random.randomInt(0, 80));
  const y = 10 + (await services.random.randomInt(0, 70));
  const durationMs = getBoxerDuration(elapsedSecs);

  const id = state.nextBoxerId++;
  state.boxer = {
    id,
    x,
    y,
    appearedAt: now + 200, // Small delay before appearing
    durationMs,
  };
});

export const phases = {
  playing: phase({
    async getActions(_services, state, _playerId): Promise<AvailableAction<BoxerAction>[]> {
      const actions: AvailableAction<BoxerAction>[] = [
        action({ name: "endGame", label: "End game" }),
        action({ name: "miss_punch", label: "Miss" }),
      ];

      if (state.boxer) {
        actions.push(
          action({ name: "punch", label: "Punch!", data: { boxerId: state.boxer.id } }),
          action({
            name: "boxer_escaped",
            label: "Boxer escaped",
            data: { boxerId: state.boxer.id },
          }),
        );
      }

      return actions;
    },

    async onAction(services, state, playerId, action) {
      const now = await services.date.now();

      if (action.name === "punch") {
        const { boxerId } = action.data;

        // Check if this boxer is still active
        if (!state.boxer || state.boxer.id !== boxerId) {
          return { state };
        }

        const reactionMs = now - state.boxer.appearedAt;

        // Check if they hit in time (with tight grace period)
        if (reactionMs > state.boxer.durationMs + 150) {
          // Too late - counts as a miss
          state.misses++;
          state.streak = 0;
          state.boxer = null;
          await services.events.animate("score", "shake");

          const elapsedSecs = state.gameStartedAt ? getElapsedSeconds(state.gameStartedAt, now) : 0;
          await spawnBoxer(services, state, now, elapsedSecs);
          return { state };
        }

        // Successful hit!
        state.hits++;
        state.streak++;
        if (state.streak > state.bestStreak) {
          state.bestStreak = state.streak;
        }

        const basePoints = getReactionPoints(reactionMs);
        const multiplier = getStreakMultiplier(state.streak);
        const points = Math.round(basePoints * multiplier);
        state.score += points;

        // Feedback based on performance
        if (reactionMs < 200) {
          await services.events.toast({
            message: `LIGHTNING! +${points}`,
            type: "success",
            duration: 600,
          });
        } else if (reactionMs < 350) {
          await services.events.toast({
            message: `FAST! +${points}`,
            type: "success",
            duration: 600,
          });
        } else if (multiplier >= 2) {
          await services.events.toast({
            message: `${multiplier}x COMBO! +${points}`,
            type: "success",
            duration: 600,
          });
        }

        await services.events.playSound("coin-collect");

        state.boxer = null;

        // Check if game is over
        if (state.gameStartedAt !== null) {
          const elapsedSecs = getElapsedSeconds(state.gameStartedAt, now);
          if (elapsedSecs >= state.timerDurationSeconds) {
            await services.events.playSound("win-fanfare");
            return {
              state,
              complete: true,
              results: [{ playerId, outcome: "complete", score: state.score }],
            };
          }
        }

        // Spawn next boxer
        const elapsedSecs = state.gameStartedAt ? getElapsedSeconds(state.gameStartedAt, now) : 0;
        await spawnBoxer(services, state, now, elapsedSecs);
        return { state };
      }

      if (action.name === "boxer_escaped") {
        const { boxerId } = action.data;

        const elapsedSecs = state.gameStartedAt ? getElapsedSeconds(state.gameStartedAt, now) : 0;

        // If no boxer exists, spawn one and return
        if (!state.boxer) {
          await spawnBoxer(services, state, now, elapsedSecs);
          return { state };
        }

        // If this is a stale escape for a different boxer, ignore
        if (state.boxer.id !== boxerId) {
          return { state };
        }

        // Boxer got away
        state.misses++;
        state.streak = 0;
        state.boxer = null;

        await services.events.animate("score", "shake");

        // Spawn next boxer
        await spawnBoxer(services, state, now, elapsedSecs);
        return { state };
      }

      if (action.name === "miss_punch") {
        // Player clicked but missed the boxer
        state.misses++;
        state.streak = 0;
        await services.events.animate("score", "shake");

        // Safety: ensure there's always a boxer active
        if (!state.boxer) {
          const elapsedSecs = state.gameStartedAt ? getElapsedSeconds(state.gameStartedAt, now) : 0;
          await spawnBoxer(services, state, now, elapsedSecs);
        }

        return { state };
      }

      if (action.name === "endGame") {
        if (state.gameStartedAt !== null) {
          const elapsed = getElapsedSeconds(state.gameStartedAt, now);
          if (elapsed >= state.timerDurationSeconds - 2) {
            await services.events.playSound("win-fanfare");
            return {
              state,
              complete: true,
              results: [{ playerId, outcome: "complete", score: state.score }],
            };
          }
        }
        return { state };
      }

      return { state };
    },
  }),
};

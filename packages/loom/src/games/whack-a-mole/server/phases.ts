import type { AvailableAction } from "../../../sdk";
import { createGameFactories, getElapsedSeconds } from "../../../sdk";
import type { WhackAMoleAction, WhackAMoleState } from "../state";

const { phase, action, helper } = createGameFactories<WhackAMoleState, WhackAMoleAction>();

const HOLE_COUNT = 9;

function getMoleDuration(elapsedSeconds: number): number {
  if (elapsedSeconds >= 20) return 600;
  if (elapsedSeconds >= 10) return 900;
  return 1300;
}

function getMaxMoles(elapsedSeconds: number): number {
  if (elapsedSeconds >= 35) return 5;
  if (elapsedSeconds >= 24) return 3;
  if (elapsedSeconds >= 12) return 2;
  return 1;
}

function getPoints(streak: number): number {
  if (streak >= 5) return 3;
  if (streak >= 3) return 2;
  return 1;
}

const spawnToTarget = helper(async (services, state, now: number, elapsedSecs: number) => {
  const target = getMaxMoles(elapsedSecs);
  const needed = target - state.moles.length;
  if (needed <= 0) return;

  const occupied = new Set(state.moles.map((m) => m.hole));
  const durationMs = getMoleDuration(elapsedSecs);

  for (let i = 0; i < needed; i++) {
    if (occupied.size >= HOLE_COUNT) break;

    let hole = await services.random.randomInt(0, HOLE_COUNT - 1);
    while (occupied.has(hole)) {
      hole = (hole + 1) % HOLE_COUNT;
    }
    occupied.add(hole);

    const id = state.nextMoleId++;
    state.moles.push({
      id,
      hole,
      appearedAt: now + 300 + i * 200,
      durationMs,
    });
  }
});

export const phases = {
  playing: phase({
    async getActions(_services, state, _playerId): Promise<AvailableAction<WhackAMoleAction>[]> {
      const actions: AvailableAction<WhackAMoleAction>[] = [
        action({ name: "endGame", label: "End game" }),
      ];
      for (const mole of state.moles) {
        actions.push(
          action({ name: "whack", label: "Whack!", data: { hole: mole.hole, moleId: mole.id } }),
          action({ name: "mole_missed", label: "Mole escaped", data: { moleId: mole.id } }),
        );
      }
      return actions;
    },

    async onAction(services, state, playerId, action) {
      if (action.name === "whack") {
        const { hole, moleId } = action.data;
        const moleIdx = state.moles.findIndex((m) => m.id === moleId);
        if (moleIdx === -1) return { state };

        const mole = state.moles[moleIdx];
        if (mole.hole !== hole) return { state };

        const now = await services.date.now();
        const elapsed = now - mole.appearedAt;

        if (elapsed > mole.durationMs + 350) {
          state.misses++;
          state.streak = 0;
          state.moles.splice(moleIdx, 1);
          const elapsedSecs = state.gameStartedAt ? getElapsedSeconds(state.gameStartedAt, now) : 0;
          await spawnToTarget(services, state, now, elapsedSecs);
          return { state };
        }

        state.streak++;
        state.whacks++;
        const points = getPoints(state.streak);
        state.score += points;

        if (points >= 3) {
          await services.events.toast({ message: "TRIPLE! +3", type: "success", duration: 800 });
        } else if (points === 2) {
          await services.events.toast({ message: "Streak! +2", type: "success", duration: 800 });
        }
        await services.events.playSound("coin-collect");

        state.moles.splice(moleIdx, 1);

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

        const elapsedSecs = state.gameStartedAt ? getElapsedSeconds(state.gameStartedAt, now) : 0;
        await spawnToTarget(services, state, now, elapsedSecs);
        return { state };
      }

      if (action.name === "mole_missed") {
        const { moleId } = action.data;
        const moleIdx = state.moles.findIndex((m) => m.id === moleId);
        if (moleIdx === -1) return { state };

        const now = await services.date.now();
        state.misses++;
        state.streak = 0;
        await services.events.animate("score", "shake");

        state.moles.splice(moleIdx, 1);

        const elapsedSecs = state.gameStartedAt ? getElapsedSeconds(state.gameStartedAt, now) : 0;
        await spawnToTarget(services, state, now, elapsedSecs);
        return { state };
      }

      if (action.name === "endGame") {
        const now = await services.date.now();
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

import type { Game } from "../../sdk";
import { createGrid, createUnitsForPlayer } from "./server/helpers";
import { phases } from "./server/phases";
import type { TacticsArenaAction, TacticsClientState } from "./state";
import { TacticsArenaState } from "./state";

export type { TacticsArenaState, TacticsClientState } from "./state";

export const tacticsArenaReactGame: Game<
  TacticsArenaState,
  TacticsArenaAction,
  TacticsClientState
> = {
  manifest: {
    name: "Tactics Arena",
    minPlayers: 2,
    maxPlayers: 2,
    leaderboardMode: "competitive",
    playStyle: "standard",
    description: {
      overview:
        "A turn-based tactics game where two players battle with small armies on an 8x8 grid.",
      goal: "Eliminate all enemy units to win the battle.",
      gameplay: [
        "Each player commands 3 units: Mech, Archer, and Armor.",
        "Place your units in your starting zone during setup.",
        "On your turn, move and attack with each unit once.",
        "Mechs push enemies back when they hit. Archers have long range. Armors are tough.",
        "Watch out for terrain - rocks and water block movement!",
      ],
      end: "Victory when all enemy units are eliminated.",
    },
  },

  runtime: {
    phases,
    initialPhase: "setup",

    setup: async (services, players) => {
      const state = new TacticsArenaState();
      state.players = players;

      state.grid = await createGrid(state.gridSize, services.random);

      for (const player of players) {
        const units = createUnitsForPlayer(player.id);
        state.units.push(...units);
      }

      return state;
    },

    clientState: (state, viewerId, _isComplete, phase) => {
      const playerIndex = state.players.findIndex((p) => p.id === viewerId);
      const selectedUnitId = state.selectedUnitIds.get(viewerId) ?? null;
      const unplacedUnits = state.units.filter((u) => u.ownerId === viewerId && u.cellId === null);

      const clientState: TacticsClientState = {
        phase,
        grid: state.grid,
        gridSize: state.gridSize,
        units: state.units,
        currentPlayerId: state.currentPlayerId,
        selectedUnitId,
        mode: state.mode,
        turn: state.turn,
        gameOver: state.gameOver,
        winnerId: state.winnerId,
        setupComplete: state.setupComplete,
        players: state.players,
        unplacedUnits,
        playerIndex: playerIndex >= 0 ? playerIndex : 0,
      };

      return clientState;
    },
  },
};

export default tacticsArenaReactGame;

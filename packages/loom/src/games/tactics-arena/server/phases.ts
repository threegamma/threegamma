import type { GameAction, PhaseResult } from "../../../sdk";
import { createGameFactories } from "../../../sdk";
import { UNIT_TEMPLATES } from "../data";
import type { BattleCell, TacticsArenaAction, TacticsArenaState } from "../state";
import { getUnit, getUnitAtCell, hasPlayerLost } from "../state";
import {
  executeAttack,
  getSetupCells,
  getValidAttacks,
  getValidMoves,
  moveUnit,
  placeUnit,
  resetUnitsForTurn,
} from "./helpers";

const { phase, action } = createGameFactories<TacticsArenaState, TacticsArenaAction>();

export const phases = {
  setup: phase({
    async getActions(_services, state, playerId) {
      if (state.setupComplete.includes(playerId)) return [];
      const actions = [];

      const unplaced = state.units.filter((u) => u.ownerId === playerId && u.cellId === null);
      const setupCells = getSetupCells(state, playerId);

      for (const unit of unplaced) {
        const template = UNIT_TEMPLATES[unit.type];
        actions.push(
          action({
            name: "pick_unit",
            label: `Select ${template.name}`,
            data: unit.id,
          }),
        );

        for (const cell of setupCells) {
          actions.push(
            action({
              name: "place_unit",
              label: `Place ${template.name} at (${cell.row},${cell.col})`,
              data: { targetId: cell.id, pieceId: unit.id },
            }),
          );
        }
      }

      if (unplaced.length === 0) {
        actions.push(action({ name: "confirm_setup", label: "Ready to Battle!" }));
      }

      return actions;
    },

    async onAction(services, state, playerId, action): Promise<PhaseResult<TacticsArenaState>> {
      if (action.name === "place_unit") {
        const { targetId, pieceId } = action.data;
        const unitId = pieceId ?? state.selectedUnitIds.get(playerId);
        if (!unitId) {
          throw new Error("No unit selected");
        }

        const unit = getUnit(state, unitId);
        if (!unit || unit.ownerId !== playerId || unit.cellId !== null) {
          throw new Error("Cannot place that unit");
        }

        const validCells = getSetupCells(state, playerId);
        if (!validCells.find((c: BattleCell) => c.id === targetId)) {
          throw new Error("Invalid placement cell");
        }

        const success = placeUnit(state, unit.id, targetId);
        if (!success) {
          throw new Error("Failed to place unit");
        }

        const template = UNIT_TEMPLATES[unit.type];
        await services.events.log(`P${playerId} placed ${template.name} at ${targetId}`, [
          playerId,
        ]);
        await services.events.animate(targetId, "pulse");
        await services.events.playSound("tile-place");

        if (!pieceId) state.selectedUnitIds.delete(playerId);
        return { state };
      }

      if (action.name === "pick_unit") {
        const unitId = action.data;
        const unit = getUnit(state, unitId);
        if (!unit || unit.ownerId !== playerId || unit.cellId !== null) {
          throw new Error("Cannot select that unit");
        }

        const template = UNIT_TEMPLATES[unit.type];
        if (state.selectedUnitIds.get(playerId) === unitId) {
          state.selectedUnitIds.delete(playerId);
          await services.events.log(`P${playerId} deselected ${template.name}`, [playerId]);
        } else {
          state.selectedUnitIds.set(playerId, unitId);
          await services.events.log(
            `P${playerId} selected ${template.name} — tap a cell to place it`,
            [playerId],
          );
        }
        return { state };
      }

      if (action.name === "confirm_setup") {
        if (!state.setupComplete.includes(playerId)) {
          state.setupComplete.push(playerId);
        }

        if (state.setupComplete.length >= 2) {
          state.currentPlayerId = state.players[0].id;
          resetUnitsForTurn(state);

          return { state, reset: "battle" };
        }

        await services.events.toast({
          message: "Waiting for opponent...",
          type: "info",
          targetPlayerIds: [playerId],
        });
        return { state };
      }

      throw new Error(`Unknown event: ${(action as GameAction).name}`);
    },
  }),

  battle: phase({
    async getActions(_services, state, playerId) {
      if (state.gameOver || state.currentPlayerId !== playerId) return [];
      const actions = [];
      const selectedUnitId = state.selectedUnitIds.get(playerId);

      const playerUnits = state.units.filter(
        (u) => u.ownerId === playerId && u.cellId !== null && (u.movePoints > 0 || !u.attacked),
      );
      for (const unit of playerUnits) {
        const template = UNIT_TEMPLATES[unit.type];
        actions.push(
          action({
            name: "select_unit",
            label: `Select ${template.name}`,
            data: { targetId: unit.id },
          }),
        );
      }

      if (selectedUnitId) {
        for (const cell of getValidMoves(state, selectedUnitId)) {
          actions.push(
            action({
              name: "move_unit",
              label: `Move to (${cell.row},${cell.col})`,
              data: { targetId: cell.id },
            }),
          );
        }
        for (const cell of getValidAttacks(state, selectedUnitId)) {
          const defender = getUnitAtCell(state, cell.id);
          const defTemplate = defender ? UNIT_TEMPLATES[defender.type] : null;
          actions.push(
            action({
              name: "attack_unit",
              label: `Attack ${defTemplate?.name ?? "enemy"} at (${cell.row},${cell.col})`,
              data: { targetId: cell.id },
            }),
          );
        }
      }

      actions.push(action({ name: "end_turn", label: "End Turn" }));
      return actions;
    },

    async onAction(services, state, playerId, action): Promise<PhaseResult<TacticsArenaState>> {
      if (action.name === "select_unit") {
        if (state.currentPlayerId !== playerId) {
          throw new Error("Not your turn");
        }

        const { targetId } = action.data;
        let unit = getUnit(state, targetId);
        if (!unit) {
          unit = getUnitAtCell(state, targetId);
        }

        if (!unit || unit.ownerId !== playerId) {
          throw new Error("Cannot select that unit");
        }

        const template = UNIT_TEMPLATES[unit.type];
        if (state.selectedUnitIds.get(playerId) === unit.id) {
          state.selectedUnitIds.delete(playerId);
          state.mode = "select";
          await services.events.log(`P${playerId} deselected ${template.name}`);
        } else {
          state.selectedUnitIds.set(playerId, unit.id);
          if (unit.movePoints > 0 || !unit.attacked) {
            state.mode = "action";
            await services.events.log(
              `P${playerId} selected ${template.name} (hp:${unit.hp} mv:${unit.movePoints} atk:${unit.attacked ? "used" : "ready"}) at ${unit.cellId}`,
            );
          } else {
            state.mode = "select";
            await services.events.log(`P${playerId} selected ${template.name} — no actions left`);
          }
        }

        return { state };
      }

      if (action.name === "move_unit") {
        if (state.currentPlayerId !== playerId) {
          throw new Error("Not your turn");
        }

        const { targetId } = action.data;
        const moveSelectedId = state.selectedUnitIds.get(playerId);
        if (!moveSelectedId) throw new Error("No unit selected");

        const unit = getUnit(state, moveSelectedId);
        if (!unit || unit.ownerId !== playerId) {
          throw new Error("Cannot move that unit");
        }

        const validMoves = getValidMoves(state, moveSelectedId);
        if (!validMoves.find((c: BattleCell) => c.id === targetId)) {
          throw new Error("Invalid move");
        }

        const success = moveUnit(state, moveSelectedId, targetId);
        if (!success) {
          throw new Error("Move failed");
        }

        const moveTemplate = UNIT_TEMPLATES[unit.type];
        await services.events.log(`P${playerId} moved ${moveTemplate.name} to ${targetId}`);
        await services.events.animate(targetId, "pulse");
        await services.events.playSound("piece-move");

        const remainingMoves = getValidMoves(state, moveSelectedId);
        const canStillAct = remainingMoves.length > 0 || !unit.attacked;

        if (!canStillAct) {
          state.selectedUnitIds.delete(playerId);
          state.mode = "select";
        }

        return { state };
      }

      if (action.name === "attack_unit") {
        if (state.currentPlayerId !== playerId) {
          throw new Error("Not your turn");
        }

        const { targetId } = action.data;
        const attackSelectedId = state.selectedUnitIds.get(playerId);
        if (!attackSelectedId) throw new Error("No unit selected");

        const unit = getUnit(state, attackSelectedId);
        if (!unit || unit.ownerId !== playerId) {
          throw new Error("Cannot attack with that unit");
        }

        const validAttacks = getValidAttacks(state, attackSelectedId);
        if (!validAttacks.find((c: BattleCell) => c.id === targetId)) {
          throw new Error("Invalid attack target");
        }

        const attacker = getUnit(state, attackSelectedId)!;
        const defender = getUnitAtCell(state, targetId);
        const atkTemplate = UNIT_TEMPLATES[attacker.type];
        const defTemplate = defender ? UNIT_TEMPLATES[defender.type] : null;

        executeAttack(state, attackSelectedId, targetId);

        const defAfter = getUnitAtCell(state, targetId) ?? getUnit(state, defender?.id ?? "");
        const defHp = defAfter?.hp ?? 0;
        const killed = defender && defHp <= 0;
        await services.events.log(
          `P${playerId} ${atkTemplate.name} attacked ${defTemplate?.name ?? "?"} at ${targetId}${killed ? " — killed!" : ` — ${defHp}hp left`}`,
        );

        await services.events.animate(targetId, "shake");

        const opponent = state.players.find((p) => p.id !== playerId);
        if (opponent && hasPlayerLost(state, opponent.id)) {
          state.gameOver = true;
          state.winnerId = playerId;

          await services.events.toast({ message: "Victory!", type: "success" });
          await services.events.playSound("win-fanfare");

          return { state, reset: "results" };
        }

        const remainingMoves = getValidMoves(state, attackSelectedId);
        if (remainingMoves.length > 0) {
          // Can still move - stay in action mode
        } else {
          state.selectedUnitIds.delete(playerId);
          state.mode = "select";
        }

        return { state };
      }

      if (action.name === "end_turn") {
        if (state.currentPlayerId !== playerId) {
          throw new Error("Not your turn");
        }

        const otherPlayer = state.players.find((p) => p.id !== playerId);
        if (otherPlayer) {
          state.currentPlayerId = otherPlayer.id;
          state.turn += 1;
          state.selectedUnitIds.delete(playerId);
          state.mode = "select";
          resetUnitsForTurn(state);

          await services.events.toast({
            message: `${otherPlayer.username}'s turn`,
            type: "info",
          });
        }

        return { state };
      }

      throw new Error(`Unknown event: ${(action as GameAction).name}`);
    },
  }),

  results: phase({
    async getActions() {
      return [action({ name: "game_over", label: "Finish" })];
    },

    async onAction(_services, state, _playerId, action): Promise<PhaseResult<TacticsArenaState>> {
      if (action.name === "game_over") {
        return {
          state,
          complete: true,
          results: state.players.map((p) => ({
            playerId: p.id,
            outcome: p.id === state.winnerId ? ("win" as const) : ("loss" as const),
            score: p.id === state.winnerId ? 100 : 0,
          })),
        };
      }

      return { state };
    },
  }),
};

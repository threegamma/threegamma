import { GameState, type Player } from "../../sdk";

/**
 * Action types for type-safe client-server communication.
 */

// Setup phase actions
export type PickUnitAction = { name: "pick_unit"; data: string };
export type PlaceUnitAction = { name: "place_unit"; data: { targetId: string; pieceId: string } };
export type ConfirmSetupAction = { name: "confirm_setup" };
export type SetupAction = PickUnitAction | PlaceUnitAction | ConfirmSetupAction;

// Battle phase actions
export type SelectUnitAction = { name: "select_unit"; data: { targetId: string } };
export type MoveUnitAction = { name: "move_unit"; data: { targetId: string } };
export type AttackUnitAction = { name: "attack_unit"; data: { targetId: string } };
export type EndTurnAction = { name: "end_turn" };
export type BattleAction = SelectUnitAction | MoveUnitAction | AttackUnitAction | EndTurnAction;

// Results phase actions
export type GameOverAction = { name: "game_over" };
export type ResultsAction = GameOverAction;

export type TacticsArenaAction = SetupAction | BattleAction | ResultsAction;

/**
 * Unit types with different combat roles.
 */
export type UnitType = "mech" | "archer" | "armor";

/**
 * Terrain types affecting movement and combat.
 */
export type TerrainType = "plain" | "blocked" | "water";

/**
 * A unit piece on the battlefield.
 */
export interface Unit {
  id: string;
  type: UnitType;
  ownerId: number;
  hp: number;
  maxHp: number;
  attack: number;
  range: number;
  movePoints: number;
  maxMovePoints: number;
  /** Whether this unit has attacked this turn (one attack per turn) */
  attacked: boolean;
  /** Cell this unit occupies, or null if unplaced/dead */
  cellId: string | null;
}

/**
 * A cell on the battlefield grid.
 */
export interface BattleCell {
  id: string;
  row: number;
  col: number;
  terrain: TerrainType;
  unitId: string | null;
  /** Server-set visual hint: valid move target, valid attack target, or selected unit's cell */
  highlight: "none" | "move" | "attack" | "selected";
}

/**
 * Game state for the tactics game.
 */
export class TacticsArenaState extends GameState {
  players: Player[] = [];
  grid: BattleCell[] = [];
  gridSize = 8;
  units: Unit[] = [];
  currentPlayerId = 0;
  /** Per-player selected unit for the current turn */
  selectedUnitIds: Map<number, string> = new Map();
  /** 'select' = choosing a unit, 'action' = moving/attacking with the selected unit */
  mode: "select" | "action" = "select";
  turn = 1;
  gameOver = false;
  winnerId: number | null = null;
  /** Player IDs who have confirmed their unit placement */
  setupComplete: number[] = [];
}

export function getCell(state: TacticsArenaState, cellId: string): BattleCell | undefined {
  return state.grid.find((c) => c.id === cellId);
}

export function getCellAt(
  state: TacticsArenaState,
  row: number,
  col: number,
): BattleCell | undefined {
  return state.grid.find((c) => c.row === row && c.col === col);
}

export function getUnit(state: TacticsArenaState, unitId: string): Unit | undefined {
  return state.units.find((u) => u.id === unitId);
}

export function getUnitAtCell(state: TacticsArenaState, cellId: string): Unit | undefined {
  const cell = getCell(state, cellId);
  if (!cell?.unitId) return undefined;
  return getUnit(state, cell.unitId);
}

export function getPlayerUnits(state: TacticsArenaState, playerId: number): Unit[] {
  return state.units.filter((u) => u.ownerId === playerId);
}

export function getAliveUnits(state: TacticsArenaState, playerId: number): Unit[] {
  return state.units.filter((u) => u.ownerId === playerId && u.hp > 0 && u.cellId !== null);
}

export function getUnplacedUnits(state: TacticsArenaState, playerId: number): Unit[] {
  return state.units.filter((u) => u.ownerId === playerId && u.cellId === null);
}

export function hasPlayerLost(state: TacticsArenaState, playerId: number): boolean {
  return getAliveUnits(state, playerId).length === 0;
}

export function getAdjacentCells(state: TacticsArenaState, cellId: string): BattleCell[] {
  const cell = getCell(state, cellId);
  if (!cell) return [];

  const adjacent: BattleCell[] = [];
  const directions = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  for (const [dr, dc] of directions) {
    const neighbor = getCellAt(state, cell.row + dr, cell.col + dc);
    if (neighbor) adjacent.push(neighbor);
  }

  return adjacent;
}

export function getCellsInRange(
  state: TacticsArenaState,
  cellId: string,
  range: number,
): BattleCell[] {
  const cell = getCell(state, cellId);
  if (!cell) return [];

  const cells: BattleCell[] = [];
  for (const c of state.grid) {
    const distance = Math.abs(c.row - cell.row) + Math.abs(c.col - cell.col);
    if (distance > 0 && distance <= range) cells.push(c);
  }
  return cells;
}

/**
 * Client-visible state shape sent to the React component.
 */
export interface TacticsClientState {
  phase: string;
  grid: BattleCell[];
  gridSize: number;
  units: Unit[];
  currentPlayerId: number;
  selectedUnitId: string | null;
  mode: "select" | "action";
  turn: number;
  gameOver: boolean;
  winnerId: number | null;
  setupComplete: number[];
  players: Player[];
  unplacedUnits: Unit[];
  playerIndex: number;
}

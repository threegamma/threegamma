import type { IconKey, RandomService } from "../../../sdk";
import { STARTING_ARMY, TERRAIN_TEMPLATES, UNIT_TEMPLATES } from "../data";
import {
  type BattleCell,
  getAdjacentCells,
  getCell,
  getCellAt,
  getCellsInRange,
  getUnit,
  getUnitAtCell,
  type TacticsArenaState,
  type Unit,
} from "../state";

let idCounter = 0;

export function generateId(prefix: string): string {
  return `${prefix}-${++idCounter}`;
}

export async function createGrid(gridSize: number, random: RandomService): Promise<BattleCell[]> {
  const cells: BattleCell[] = [];
  const blockedCount = await random.randomInt(4, 8);

  for (let row = 0; row < gridSize; row++) {
    for (let col = 0; col < gridSize; col++) {
      cells.push({
        id: generateId("cell"),
        row,
        col,
        terrain: "plain",
        unitId: null,
        highlight: "none",
      });
    }
  }

  const eligibleForBlock = cells.filter((c) => {
    const isSpawnZone = c.row <= 1 || c.row >= gridSize - 2;
    return !isSpawnZone;
  });

  const shuffled = await random.shuffle(eligibleForBlock);
  for (let i = 0; i < Math.min(blockedCount, shuffled.length); i++) {
    shuffled[i].terrain = (await random.coinFlip()) ? "blocked" : "water";
  }

  return cells;
}

export function createUnitsForPlayer(playerId: number): Unit[] {
  return STARTING_ARMY.map((type) => {
    const template = UNIT_TEMPLATES[type];
    return {
      id: generateId("unit"),
      type,
      ownerId: playerId,
      hp: template.hp,
      maxHp: template.hp,
      attack: template.attack,
      range: template.range,
      movePoints: template.moveRange,
      maxMovePoints: template.moveRange,
      attacked: false,
      cellId: null,
    };
  });
}

/** Returns empty plain cells in the player's spawn rows (bottom 2 rows for player 0, top 2 for player 1). */
export function getSetupCells(state: TacticsArenaState, playerId: number): BattleCell[] {
  return state.grid.filter((c) => {
    const playerIndex = state.players.findIndex((p) => p.id === playerId);
    const validRow = playerIndex === 0 ? c.row >= state.gridSize - 2 : c.row <= 1;
    return validRow && c.terrain === "plain" && c.unitId === null;
  });
}

export function placeUnit(state: TacticsArenaState, unitId: string, cellId: string): boolean {
  const unit = getUnit(state, unitId);
  const cell = getCell(state, cellId);

  if (!unit || !cell) return false;
  if (cell.unitId !== null) return false;
  if (cell.terrain !== "plain") return false;

  unit.cellId = cellId;
  cell.unitId = unitId;

  return true;
}

export function getValidMoves(state: TacticsArenaState, unitId: string): BattleCell[] {
  const unit = getUnit(state, unitId);
  if (!unit || !unit.cellId || unit.movePoints <= 0) return [];

  const startCell = getCell(state, unit.cellId);
  if (!startCell) return [];

  const validCells: BattleCell[] = [];
  const visited = new Set<string>();
  const queue: Array<{ cell: BattleCell; distance: number }> = [{ cell: startCell, distance: 0 }];
  visited.add(startCell.id);

  while (queue.length > 0) {
    const { cell, distance } = queue.shift()!;

    if (distance > 0 && cell.unitId === null && cell.terrain === "plain") {
      validCells.push(cell);
    }

    if (distance < unit.movePoints) {
      const neighbors = getAdjacentCells(state, cell.id);
      for (const neighbor of neighbors) {
        if (!visited.has(neighbor.id) && neighbor.terrain === "plain") {
          visited.add(neighbor.id);
          queue.push({ cell: neighbor, distance: distance + 1 });
        }
      }
    }
  }

  return validCells;
}

export function getValidAttacks(state: TacticsArenaState, unitId: string): BattleCell[] {
  const unit = getUnit(state, unitId);
  if (!unit || !unit.cellId || unit.attacked) return [];

  const template = UNIT_TEMPLATES[unit.type];
  const cellsInRange = getCellsInRange(state, unit.cellId, template.range);

  return cellsInRange.filter((c) => {
    const targetUnit = getUnitAtCell(state, c.id);
    return targetUnit && targetUnit.ownerId !== unit.ownerId && targetUnit.hp > 0;
  });
}

/** BFS shortest path distance through plain terrain. Returns Infinity if unreachable. */
export function getMovementCost(
  state: TacticsArenaState,
  fromCellId: string,
  toCellId: string,
): number {
  const fromCell = getCell(state, fromCellId);
  const toCell = getCell(state, toCellId);
  if (!fromCell || !toCell) return Infinity;

  const visited = new Map<string, number>();
  const queue: Array<{ cell: BattleCell; distance: number }> = [{ cell: fromCell, distance: 0 }];
  visited.set(fromCell.id, 0);

  while (queue.length > 0) {
    const { cell, distance } = queue.shift()!;

    if (cell.id === toCellId) return distance;

    const neighbors = getAdjacentCells(state, cell.id);
    for (const neighbor of neighbors) {
      if (!visited.has(neighbor.id) && neighbor.terrain === "plain") {
        visited.set(neighbor.id, distance + 1);
        queue.push({ cell: neighbor, distance: distance + 1 });
      }
    }
  }

  return Infinity;
}

export function moveUnit(state: TacticsArenaState, unitId: string, targetCellId: string): boolean {
  const unit = getUnit(state, unitId);
  if (!unit || !unit.cellId) return false;

  const oldCell = getCell(state, unit.cellId);
  const newCell = getCell(state, targetCellId);

  if (!oldCell || !newCell) return false;
  if (newCell.unitId !== null) return false;
  if (newCell.terrain !== "plain") return false;

  const cost = getMovementCost(state, unit.cellId, targetCellId);
  if (cost > unit.movePoints) return false;

  oldCell.unitId = null;
  newCell.unitId = unitId;
  unit.cellId = targetCellId;
  unit.movePoints -= cost;

  return true;
}

type Direction = "up" | "down" | "left" | "right";

function getDirection(from: BattleCell, to: BattleCell): Direction | null {
  const dr = to.row - from.row;
  const dc = to.col - from.col;

  if (dr < 0) return "up";
  if (dr > 0) return "down";
  if (dc < 0) return "left";
  if (dc > 0) return "right";
  return null;
}

function getCellInDirection(
  state: TacticsArenaState,
  cell: BattleCell,
  direction: Direction,
): BattleCell | undefined {
  const offsets: Record<Direction, [number, number]> = {
    up: [-1, 0],
    down: [1, 0],
    left: [0, -1],
    right: [0, 1],
  };

  const [dr, dc] = offsets[direction];
  return getCellAt(state, cell.row + dr, cell.col + dc);
}

/** Result of an attack: base damage, kill status, mech knockback, and collision damage. */
export interface AttackResult {
  damage: number;
  targetKilled: boolean;
  pushed: boolean;
  pushDamage: number;
}

/** Apply attack with armor reduction. Mechs also knock the target back one cell, dealing collision damage if blocked. */
export function executeAttack(
  state: TacticsArenaState,
  attackerId: string,
  targetCellId: string,
): AttackResult {
  const attacker = getUnit(state, attackerId);
  const targetCell = getCell(state, targetCellId);

  if (!attacker || !targetCell) {
    return { damage: 0, targetKilled: false, pushed: false, pushDamage: 0 };
  }

  const target = getUnitAtCell(state, targetCellId);
  if (!target) {
    return { damage: 0, targetKilled: false, pushed: false, pushDamage: 0 };
  }

  const attackerCell = getCell(state, attacker.cellId!);
  if (!attackerCell) {
    return { damage: 0, targetKilled: false, pushed: false, pushDamage: 0 };
  }

  let damage = attacker.attack;
  if (target.type === "armor") {
    damage = Math.max(1, damage - 1);
  }
  target.hp -= damage;
  attacker.attacked = true;

  let pushed = false;
  let pushDamage = 0;

  if (attacker.type === "mech" && attacker.range === 1) {
    const direction = getDirection(attackerCell, targetCell);
    if (direction) {
      const pushTarget = getCellInDirection(state, targetCell, direction);
      if (pushTarget && pushTarget.terrain === "plain" && pushTarget.unitId === null) {
        targetCell.unitId = null;
        pushTarget.unitId = target.id;
        target.cellId = pushTarget.id;
        pushed = true;
      } else if (pushTarget && (pushTarget.terrain !== "plain" || pushTarget.unitId !== null)) {
        pushDamage = 1;
        target.hp -= pushDamage;
        pushed = true;
      }
    }
  }

  const targetKilled = target.hp <= 0;

  if (targetKilled && target.cellId) {
    const deadCell = getCell(state, target.cellId);
    if (deadCell) deadCell.unitId = null;
    target.cellId = null;
  }

  return { damage, targetKilled, pushed, pushDamage };
}

export function resetUnitsForTurn(state: TacticsArenaState): void {
  for (const unit of state.units) {
    if (unit.hp > 0 && unit.cellId !== null) {
      unit.movePoints = unit.maxMovePoints;
      unit.attacked = false;
    }
  }
}

export function clearHighlights(state: TacticsArenaState): void {
  for (const cell of state.grid) {
    cell.highlight = "none";
  }
}

export function getCellDisplayInfo(
  state: TacticsArenaState,
  cellId: string,
): {
  icon?: IconKey;
  char?: string;
  label: string;
  terrain: string;
} {
  const cell = getCell(state, cellId);
  if (!cell) return { label: "Unknown", terrain: "plain" };

  const unit = getUnitAtCell(state, cellId);
  if (unit) {
    const template = UNIT_TEMPLATES[unit.type];
    return {
      icon: template.icon,
      label: `${template.name} (${unit.hp}/${unit.maxHp})`,
      terrain: cell.terrain,
    };
  }

  const terrainTemplate = TERRAIN_TEMPLATES[cell.terrain];
  return {
    icon: terrainTemplate.icon,
    char: terrainTemplate.char,
    label: terrainTemplate.name,
    terrain: cell.terrain,
  };
}

export function getUnitIcon(unit: Unit): IconKey {
  return UNIT_TEMPLATES[unit.type].icon;
}

export function getTerrainDisplay(terrain: string): { icon?: IconKey; char?: string } {
  const template = TERRAIN_TEMPLATES[terrain as keyof typeof TERRAIN_TEMPLATES];
  if (!template) return {};
  return { icon: template.icon, char: template.char };
}

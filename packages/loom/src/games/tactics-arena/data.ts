import type { IconKey } from "../../sdk";
import type { TerrainType, UnitType } from "./state";

/**
 * Unit template defining stats for each unit type.
 */
export interface UnitTemplate {
  type: UnitType;
  name: string;
  icon: IconKey;
  hp: number;
  attack: number;
  range: number;
  moveRange: number;
  description: string;
  /** Special ability description */
  ability?: string;
}

/**
 * Unit templates for each type.
 */
export const UNIT_TEMPLATES: Record<UnitType, UnitTemplate> = {
  mech: {
    type: "mech",
    name: "Mech",
    icon: "robot",
    hp: 8,
    attack: 2,
    range: 1,
    moveRange: 3,
    description: "Melee fighter that pushes enemies back",
    ability: "Push: Knocks target back 1 cell on hit",
  },
  archer: {
    type: "archer",
    name: "Archer",
    icon: "bowArrow",
    hp: 5,
    attack: 2,
    range: 3,
    moveRange: 2,
    description: "Ranged attacker with low health",
    ability: "Long Range: Can attack from 2-3 cells away",
  },
  armor: {
    type: "armor",
    name: "Armor",
    icon: "shield",
    hp: 12,
    attack: 2,
    range: 1,
    moveRange: 2,
    description: "Heavy unit with high health",
    ability: "Armor: Takes 1 less damage from attacks",
  },
};

/**
 * Terrain template for visual display.
 */
export interface TerrainTemplate {
  type: TerrainType;
  name: string;
  icon?: IconKey;
  char?: string;
  passable: boolean;
  description: string;
}

/**
 * Terrain types.
 */
export const TERRAIN_TEMPLATES: Record<TerrainType, TerrainTemplate> = {
  plain: {
    type: "plain",
    name: "Plain",
    passable: true,
    description: "Open terrain",
  },
  blocked: {
    type: "blocked",
    name: "Mountain",
    icon: "mountains",
    passable: false,
    description: "Impassable terrain",
  },
  water: {
    type: "water",
    name: "Water",
    icon: "waves",
    passable: false,
    description: "Impassable water",
  },
};

/**
 * Starting army composition per player.
 */
export const STARTING_ARMY: UnitType[] = ["mech", "archer", "armor"];

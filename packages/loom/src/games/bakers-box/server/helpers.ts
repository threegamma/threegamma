import type { Coord } from "../state";

/**
 * Get all cell coordinates within a rectangular box defined by two grid corners.
 */
export function getBoxCells(startX: number, startY: number, endX: number, endY: number): Coord[] {
  const minX = Math.min(startX, endX);
  const maxX = Math.max(startX, endX);
  const minY = Math.min(startY, endY);
  const maxY = Math.max(startY, endY);

  const cells: Coord[] = [];
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      cells.push({ x, y });
    }
  }

  return cells;
}

/**
 * Calculate the sum of numbers in the given cells.
 * Skips null cells (already shipped).
 */
export function calculateBoxSum(cells: Coord[], grid: (number | null)[][]): number {
  let sum = 0;
  for (const { x, y } of cells) {
    const value = grid[y][x];
    if (value !== null) {
      sum += value;
    }
  }
  return sum;
}

import type { Piece } from "../state";

export function areCorrectlyJoined(
  pieces: Piece[],
  gridSize: number,
  gridIndexA: number,
  gridIndexB: number,
  direction: "right" | "down",
): boolean {
  const a = pieces.find((p) => p.currentIndex === gridIndexA);
  const b = pieces.find((p) => p.currentIndex === gridIndexB);
  if (!a || !b) return false;

  const aRow = Math.floor(a.originalIndex / gridSize);
  const aCol = a.originalIndex % gridSize;
  const bRow = Math.floor(b.originalIndex / gridSize);
  const bCol = b.originalIndex % gridSize;

  if (direction === "right") {
    return aRow === bRow && aCol + 1 === bCol;
  }
  return aCol === bCol && aRow + 1 === bRow;
}

export function computeJoinedEdges(
  pieces: Piece[],
  gridSize: number,
): Array<{ from: number; to: number; direction: "right" | "down" }> {
  const edges: Array<{ from: number; to: number; direction: "right" | "down" }> = [];
  const total = gridSize * gridSize;

  for (let i = 0; i < total; i++) {
    const row = Math.floor(i / gridSize);
    const col = i % gridSize;

    if (col < gridSize - 1 && areCorrectlyJoined(pieces, gridSize, i, i + 1, "right")) {
      edges.push({ from: i, to: i + 1, direction: "right" });
    }
    if (row < gridSize - 1 && areCorrectlyJoined(pieces, gridSize, i, i + gridSize, "down")) {
      edges.push({ from: i, to: i + gridSize, direction: "down" });
    }
  }

  return edges;
}

export function isPuzzleSolved(pieces: Piece[]): boolean {
  return pieces.every((p) => p.currentIndex === p.originalIndex);
}

export function createShuffledPieces(gridSize: number): Piece[] {
  const total = gridSize * gridSize;
  const indices = Array.from({ length: total }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return indices.map((currentIndex, originalIndex) => ({
    id: `piece-${originalIndex}`,
    originalIndex,
    currentIndex,
  }));
}

/**
 * BFS to find all grid indices connected to `startIndex` via joined edges.
 */
export function getConnectedGroup(pieces: Piece[], gridSize: number, startIndex: number): number[] {
  const visited = new Set<number>();
  const queue = [startIndex];
  visited.add(startIndex);

  while (queue.length > 0) {
    const idx = queue.shift()!;
    const row = Math.floor(idx / gridSize);
    const col = idx % gridSize;

    const neighbors: Array<{ neighbor: number; direction: "right" | "down" }> = [];
    if (col < gridSize - 1) neighbors.push({ neighbor: idx + 1, direction: "right" });
    if (col > 0) neighbors.push({ neighbor: idx - 1, direction: "right" });
    if (row < gridSize - 1) neighbors.push({ neighbor: idx + gridSize, direction: "down" });
    if (row > 0) neighbors.push({ neighbor: idx - gridSize, direction: "down" });

    for (const { neighbor, direction } of neighbors) {
      if (visited.has(neighbor)) continue;
      const from = direction === "right" ? Math.min(idx, neighbor) : Math.min(idx, neighbor);
      const to = direction === "right" ? Math.max(idx, neighbor) : Math.max(idx, neighbor);
      const dir = to - from === 1 ? "right" : "down";
      if (areCorrectlyJoined(pieces, gridSize, from, to, dir as "right" | "down")) {
        visited.add(neighbor);
        queue.push(neighbor);
      }
    }
  }

  return Array.from(visited);
}

/**
 * Compute all connected groups (for client state).
 * Returns arrays of grid indices, one per connected component of size > 1.
 */
export function computeConnectedGroups(pieces: Piece[], gridSize: number): number[][] {
  const visited = new Set<number>();
  const groups: number[][] = [];

  for (const piece of pieces) {
    if (visited.has(piece.currentIndex)) continue;
    const group = getConnectedGroup(pieces, gridSize, piece.currentIndex);
    group.forEach((idx) => visited.add(idx));
    if (group.length > 1) {
      groups.push(group);
    }
  }

  return groups;
}

/**
 * Perform a group swap: move the connected group containing `fromIndex`
 * so that `fromIndex` lands on `toIndex`. Displaced pieces fill the vacated positions.
 * Returns false if the move is invalid (group would go out of bounds).
 */
export function performGroupSwap(
  pieces: Piece[],
  gridSize: number,
  fromIndex: number,
  toIndex: number,
): boolean {
  const group = getConnectedGroup(pieces, gridSize, fromIndex);

  const fromRow = Math.floor(fromIndex / gridSize);
  const fromCol = fromIndex % gridSize;
  const toRow = Math.floor(toIndex / gridSize);
  const toCol = toIndex % gridSize;
  const dRow = toRow - fromRow;
  const dCol = toCol - fromCol;

  const sourceSet = new Set(group);
  const destPositions: number[] = [];

  for (const srcIdx of group) {
    const r = Math.floor(srcIdx / gridSize) + dRow;
    const c = (srcIdx % gridSize) + dCol;
    if (r < 0 || r >= gridSize || c < 0 || c >= gridSize) return false;
    destPositions.push(r * gridSize + c);
  }

  const destSet = new Set(destPositions);

  // Positions vacated by the group that aren't also destinations
  const vacated = group.filter((idx) => !destSet.has(idx));
  // Pieces displaced from destination positions that aren't part of the group
  const displaced = destPositions.filter((idx) => !sourceSet.has(idx));

  // Build mapping: displaced position -> vacated position
  const displacedToVacated = new Map<number, number>();
  for (let i = 0; i < displaced.length; i++) {
    displacedToVacated.set(displaced[i], vacated[i]);
  }

  // Move group pieces to destinations
  for (let i = 0; i < group.length; i++) {
    const piece = pieces.find((p) => p.currentIndex === group[i])!;
    piece.currentIndex = -(destPositions[i] + 1); // temporary negative to avoid collisions
  }

  // Move displaced pieces to vacated positions
  for (const [dispIdx, vacIdx] of displacedToVacated) {
    const piece = pieces.find((p) => p.currentIndex === dispIdx)!;
    piece.currentIndex = vacIdx;
  }

  // Resolve temporary negatives
  for (const piece of pieces) {
    if (piece.currentIndex < 0) {
      piece.currentIndex = -(piece.currentIndex + 1);
    }
  }

  return true;
}

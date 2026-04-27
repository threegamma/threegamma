import { BOARD_SIZE, CELL_COUNT } from "../state";

const DIRECTIONS = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

function toRowCol(index: number): [number, number] {
  return [Math.floor(index / BOARD_SIZE), index % BOARD_SIZE];
}

function toIndex(row: number, col: number): number {
  return row * BOARD_SIZE + col;
}

function inBounds(row: number, col: number): boolean {
  return row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE;
}

/**
 * Returns the indices of opponent pieces that would be flipped
 * by placing a piece at `cellIndex` for `playerIndex`.
 */
export function getFlippedPieces(
  board: Array<number | null>,
  cellIndex: number,
  playerIndex: number,
): number[] {
  if (board[cellIndex] !== null) return [];

  const [row, col] = toRowCol(cellIndex);
  const opponent = 1 - playerIndex;
  const allFlipped: number[] = [];

  for (const [dr, dc] of DIRECTIONS) {
    const lineFlipped: number[] = [];
    let r = row + dr;
    let c = col + dc;

    while (inBounds(r, c) && board[toIndex(r, c)] === opponent) {
      lineFlipped.push(toIndex(r, c));
      r += dr;
      c += dc;
    }

    if (lineFlipped.length > 0 && inBounds(r, c) && board[toIndex(r, c)] === playerIndex) {
      allFlipped.push(...lineFlipped);
    }
  }

  return allFlipped;
}

/** Return all board indices where the player can legally place a piece. */
export function getValidMoves(board: Array<number | null>, playerIndex: number): number[] {
  const moves: number[] = [];
  for (let i = 0; i < CELL_COUNT; i++) {
    if (board[i] === null && getFlippedPieces(board, i, playerIndex).length > 0) {
      moves.push(i);
    }
  }
  return moves;
}

/** Place a piece and flip all captured opponent pieces. Returns the flipped indices. */
export function placePiece(
  board: Array<number | null>,
  cellIndex: number,
  playerIndex: number,
): number[] {
  const flipped = getFlippedPieces(board, cellIndex, playerIndex);
  board[cellIndex] = playerIndex;
  for (const i of flipped) {
    board[i] = playerIndex;
  }
  return flipped;
}

/** Count pieces for each player: [dark, light]. */
export function countPieces(board: Array<number | null>): [number, number] {
  let dark = 0;
  let light = 0;
  for (const cell of board) {
    if (cell === 0) dark++;
    else if (cell === 1) light++;
  }
  return [dark, light];
}

/** Place the 4 starting pieces in the center. */
export function setupInitialBoard(board: Array<number | null>): void {
  const mid = BOARD_SIZE / 2;
  board[toIndex(mid - 1, mid - 1)] = 1;
  board[toIndex(mid - 1, mid)] = 0;
  board[toIndex(mid, mid - 1)] = 0;
  board[toIndex(mid, mid)] = 1;
}

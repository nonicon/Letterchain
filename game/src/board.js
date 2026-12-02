// The 6x6 letter grid: tiles, neighbours, popping a path and raining fresh
// letters down to fill the gaps. The board knows nothing about scoring or
// rounds; it only holds letters.
import { drawLetter, letterValue } from './letters.js';

export const BOARD_SIZE = 6;
export const GOLD_CHANCE = 0.08;

/** One tile: its letter, its point value and whether it is a gold (double) tile. */
export function makeTile(letter, random) {
  return { letter, value: letterValue(letter), gold: random() < GOLD_CHANCE };
}

/** A fresh board, full of tiles drawn from the bag. */
export function createBoard(bagState, random) {
  const cells = [];
  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      cells.push(makeTile(drawLetter(bagState, random), random));
    }
  }
  return { cells, bagState };
}

export function indexOf(row, col) {
  return row * BOARD_SIZE + col;
}

export function rowOf(index) {
  return Math.floor(index / BOARD_SIZE);
}

export function colOf(index) {
  return index % BOARD_SIZE;
}

/** True when two cells touch: sideways, up, down or diagonal. */
export function areNeighbours(a, b) {
  if (a === b) return false;
  const dr = Math.abs(rowOf(a) - rowOf(b));
  const dc = Math.abs(colOf(a) - colOf(b));
  return dr <= 1 && dc <= 1;
}

/** The letters of a path, in order, as one word. */
export function pathWord(board, path) {
  return path.map((index) => board.cells[index].letter).join('');
}

/** The point value of a path before any chain multiplier: letter values, doubled on gold tiles. */
export function pathValue(board, path) {
  let total = 0;
  for (const index of path) {
    const tile = board.cells[index];
    total += tile.gold ? tile.value * 2 : tile.value;
  }
  return total;
}

/**
 * Pop the tiles on a path: they leave the board, the tiles above each gap fall
 * down, and fresh letters rain in at the top. Returns the letters that fell in,
 * so the renderer can animate them.
 */
export function popPath(board, path, random) {
  const removed = new Set(path);
  const fresh = [];
  for (let col = 0; col < BOARD_SIZE; col += 1) {
    const kept = [];
    for (let row = BOARD_SIZE - 1; row >= 0; row -= 1) {
      const index = indexOf(row, col);
      if (!removed.has(index)) kept.push(board.cells[index]);
    }
    let row = BOARD_SIZE - 1;
    for (const tile of kept) {
      board.cells[indexOf(row, col)] = tile;
      row -= 1;
    }
    while (row >= 0) {
      const tile = makeTile(drawLetter(board.bagState, random), random);
      board.cells[indexOf(row, col)] = tile;
      fresh.push(indexOf(row, col));
      row -= 1;
    }
  }
  return fresh;
}

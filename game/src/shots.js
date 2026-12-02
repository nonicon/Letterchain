// The screenshot scenes behind ?shot=start|play|chain|end. Each one plays the
// real rules forward from a fresh game with a fixed seed, steered by a simple
// autopilot (find the best word the board offers, play it, repeat), so every
// frame is what a short game really looks like and the same seed always gives
// the same frame.
import { BOARD_SIZE, areNeighbours } from './board.js';
import { MIN_WORD, SCREEN_END, SCREEN_PLAY, SCREEN_TITLE, breakChain, currentMultiplier, scoreWord, startGame, submitSelection, tick } from './game.js';
import { WORDS, isWord } from './words.js';

// Every prefix of every listed word, so the search prunes dead branches early.
const PREFIXES = new Set();
for (const word of WORDS) {
  for (let len = 1; len <= word.length; len += 1) PREFIXES.add(word.slice(0, len));
}

/** The best-paying word path the board offers right now (depth-first, capped at 6 letters). */
export function findBestPath(game) {
  const board = game.board;
  if (!board) return null;
  let best = null;
  let bestScore = -1;

  function visit(path) {
    const word = path.map((i) => board.cells[i].letter).join('');
    if (path.length >= MIN_WORD && isWord(word)) {
      if (!game.requiredStart || word[0] === game.requiredStart) {
        const points = scoreWord(board, path, currentMultiplier(game));
        if (points > bestScore) {
          bestScore = points;
          best = [...path];
        }
      }
    }
    if (path.length >= 6) return;
    const last = path[path.length - 1];
    for (let next = 0; next < BOARD_SIZE * BOARD_SIZE; next += 1) {
      if (path.includes(next) || !areNeighbours(last, next)) continue;
      const prefix = word + board.cells[next].letter;
      if (!PREFIXES.has(prefix.toLowerCase())) continue;
      path.push(next);
      visit(path);
      path.pop();
    }
  }

  for (let start = 0; start < BOARD_SIZE * BOARD_SIZE; start += 1) {
    const first = board.cells[start].letter;
    if (game.requiredStart && first !== game.requiredStart) continue;
    if (!PREFIXES.has(first.toLowerCase())) continue;
    visit([start]);
  }
  return best;
}

/** Play one autopilot word; breaks the chain first when the board offers none. */
function playOne(game) {
  let path = findBestPath(game);
  if (!path && game.requiredStart) {
    breakChain(game);
    path = findBestPath(game);
  }
  if (!path) return false;
  game.selection = [...path];
  const result = submitSelection(game);
  return result.ok;
}

/**
 * Set `game` to the named scene and return the screen to show. The play scene
 * leaves a word half-selected so the frame shows the trace, the word bar and
 * the chain banner together; the chain scene does the same at a high
 * multiplier; the end scene plays a round out to its real end screen.
 */
export function stageShot(name, game) {
  startGame(game);
  if (name === 'start') {
    game.screen = SCREEN_TITLE;
    return { screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    for (let i = 0; i < 5; i += 1) if (!playOne(game)) break;
    const path = findBestPath(game);
    if (path) game.selection = [...path];
    game.timeLeft = 47;
    return { screen: SCREEN_PLAY };
  }
  if (name === 'chain') {
    for (let i = 0; i < 11; i += 1) if (!playOne(game)) break;
    const path = findBestPath(game);
    if (path) game.selection = [...path];
    game.timeLeft = 23;
    return { screen: SCREEN_PLAY };
  }
  // end: play a round out, then let the clock run out for real.
  for (let i = 0; i < 10; i += 1) if (!playOne(game)) break;
  game.timeLeft = 0.5;
  tick(game, 0.6);
  return { screen: SCREEN_END };
}

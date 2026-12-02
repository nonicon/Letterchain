// The game itself: rounds, the chain rule, scoring and the clock. It holds no
// DOM and draws nothing; the renderer reads this state and the input layer
// calls its verbs (start, select, submit, clear, next).
import { areNeighbours, createBoard, pathValue, pathWord, popPath } from './board.js';
import { buildBag } from './letters.js';
import { isWord } from './words.js';

export const ROUND_SECONDS = 60;
export const ROUND_TARGETS = [150, 190, 230];
export const ROUND_COUNT = 3;
export const MIN_WORD = 3;
export const MAX_CHAIN_MULTIPLIER = 5;

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_END = 'end';

/** Length bonus: longer words earn more per letter, so reaching is rewarded. */
export function lengthBonus(wordLength) {
  if (wordLength >= 8) return 3;
  if (wordLength >= 6) return 2;
  if (wordLength >= 5) return 1;
  return 0;
}

/** Points for a word: letter values + length bonus, times the chain multiplier. */
export function scoreWord(board, path, multiplier) {
  const word = pathWord(board, path);
  return (pathValue(board, path) + lengthBonus(word.length)) * multiplier;
}

export function createGame(random) {
  const bagState = { bag: buildBag(random) };
  return {
    random,
    bagState,
    screen: SCREEN_TITLE,
    round: 1,
    score: 0,
    best: 0,
    timeLeft: ROUND_SECONDS,
    // A board from the start, so the title screen shows the game behind its panel.
    board: createBoard(bagState, random),
    selection: [],
    chain: 0, // words chained in a row; 0 means no chain running
    requiredStart: null, // the letter the next word must start with
    wordsPlayed: 0,
    longestWord: '',
    bestChain: 0,
    roundScore: 0,
    endKind: null, // 'round-clear' | 'round-fail' | 'game-win' | 'game-over'
    message: '',
    messageKind: '',
    lastPlayed: null, // { word, points, path } of the last accepted word
    tickAccumulator: 0,
  };
}

export function startRound(game) {
  game.bagState = { bag: buildBag(game.random) };
  game.board = createBoard(game.bagState, game.random);
  game.selection = [];
  game.chain = 0;
  game.requiredStart = null;
  game.roundScore = 0;
  game.timeLeft = ROUND_SECONDS;
  game.tickAccumulator = 0;
  game.lastPlayed = null;
  game.screen = SCREEN_PLAY;
  game.message = 'Round ' + game.round + ': play any word to start the chain.';
  game.messageKind = '';
}

export function startGame(game) {
  game.round = 1;
  game.score = 0;
  game.wordsPlayed = 0;
  game.longestWord = '';
  game.bestChain = 0;
  game.endKind = null;
  startRound(game);
}

/** Add a tile to the selection, or trim back to it when re-tapped (backtracking). */
export function selectTile(game, index) {
  if (game.screen !== SCREEN_PLAY || !game.board) return false;
  const at = game.selection.indexOf(index);
  if (at !== -1) {
    game.selection = game.selection.slice(0, at + 1);
    return true;
  }
  if (game.selection.length > 0) {
    const last = game.selection[game.selection.length - 1];
    if (!areNeighbours(last, index)) return false;
  }
  game.selection = [...game.selection, index];
  return true;
}

/** The word the current selection spells. */
export function selectedWord(game) {
  if (!game.board || game.selection.length === 0) return '';
  return pathWord(game.board, game.selection);
}

/** The points the current selection would earn, at the current multiplier. */
export function selectedPoints(game) {
  if (!game.board || game.selection.length < MIN_WORD) return 0;
  return scoreWord(game.board, game.selection, currentMultiplier(game));
}

/** The multiplier the next accepted word earns. */
export function currentMultiplier(game) {
  return Math.min(game.chain + 1, MAX_CHAIN_MULTIPLIER);
}

/** Why the current selection cannot be played, or '' when it can. */
export function selectionError(game) {
  const word = selectedWord(game);
  if (game.selection.length < MIN_WORD) return 'Words need at least ' + MIN_WORD + ' letters.';
  if (game.requiredStart && word[0] !== game.requiredStart) {
    return 'The chain needs a word starting with ' + game.requiredStart + '.';
  }
  if (!isWord(word)) return '"' + word + '" is not in the word list.';
  return '';
}

/**
 * Play the current selection. Returns an outcome object the renderer and sound
 * layer read: { ok, word, points, path } on success, { ok: false, reason } on refusal.
 */
export function submitSelection(game) {
  if (game.screen !== SCREEN_PLAY || !game.board) return { ok: false, reason: '' };
  const reason = selectionError(game);
  if (reason) {
    game.message = reason;
    game.messageKind = 'error';
    return { ok: false, reason };
  }
  const word = selectedWord(game);
  const points = selectedPoints(game);
  const path = [...game.selection];
  popPath(game.board, path, game.random);
  game.selection = [];
  game.score += points;
  game.roundScore += points;
  game.wordsPlayed += 1;
  if (word.length > game.longestWord.length) game.longestWord = word;
  game.chain += 1;
  if (game.chain > game.bestChain) game.bestChain = game.chain;
  game.requiredStart = word[word.length - 1];
  game.lastPlayed = { word, points, path };
  game.message = word + ' scores ' + points + ' points. Next word starts with ' + game.requiredStart + '.';
  game.messageKind = 'good';
  return { ok: true, word, points, path };
}

export function clearSelection(game) {
  game.selection = [];
}

/**
 * Break the chain on purpose: when the board offers no word starting with the
 * required letter, the player starts over with any word. The multiplier resets
 * to x1, but the game never strands the player with nothing to play.
 */
export function breakChain(game) {
  if (game.screen !== SCREEN_PLAY || !game.requiredStart) return false;
  game.chain = 0;
  game.requiredStart = null;
  game.selection = [];
  game.message = 'Chain broken. Play any word to start a new chain.';
  game.messageKind = '';
  return true;
}

/** Advance the clock by dt seconds; returns 'time-up' when the round ends. */
export function tick(game, dt) {
  if (game.screen !== SCREEN_PLAY) return null;
  game.timeLeft -= dt;
  if (game.timeLeft > 0) return null;
  game.timeLeft = 0;
  game.screen = SCREEN_END;
  if (game.roundScore >= ROUND_TARGETS[game.round - 1]) {
    game.endKind = game.round === ROUND_COUNT ? 'game-win' : 'round-clear';
  } else {
    game.endKind = game.round === ROUND_COUNT ? 'game-over' : 'round-fail';
  }
  if (game.score > game.best) game.best = game.score;
  return 'time-up';
}

/** What the end screen shows for the round that just finished. */
export function endSummary(game) {
  const target = ROUND_TARGETS[game.round - 1];
  if (game.endKind === 'game-win') {
    return {
      title: 'You win!',
      subtitle: 'All three rounds cleared with ' + game.score + ' points. The chain held.',
      button: 'Play again',
    };
  }
  if (game.endKind === 'round-clear') {
    return {
      title: 'Round ' + game.round + ' clear!',
      subtitle: 'Target ' + target + ' beaten with ' + game.roundScore + ' points. The board resets for round ' + (game.round + 1) + '.',
      button: 'Start round ' + (game.round + 1),
    };
  }
  if (game.endKind === 'game-over') {
    return {
      title: 'Out of time',
      subtitle: 'Round ' + game.round + ' needed ' + target + ' points; you made ' + game.roundScore + '. Final score ' + game.score + '.',
      button: 'Try again',
    };
  }
  return {
    title: 'Round ' + game.round + ' missed',
    subtitle: 'Round ' + game.round + ' needed ' + target + ' points; you made ' + game.roundScore + '. Final score ' + game.score + '.',
    button: 'Try again',
  };
}

/** Move on from the end screen: next round, or a fresh game. */
export function advanceFromEnd(game) {
  if (game.endKind === 'round-clear') {
    game.round += 1;
    startRound(game);
  } else {
    startGame(game);
  }
}

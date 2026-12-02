// The renderer: it turns game state into DOM. Tiles are built once per board
// and updated in place, so a drag never loses its pointer to a rebuilt node.
import { BOARD_SIZE, colOf, rowOf } from './board.js';
import { MIN_WORD, ROUND_TARGETS, SCREEN_END, SCREEN_PLAY, SCREEN_TITLE, currentMultiplier, endSummary, selectedPoints, selectedWord } from './game.js';

export function createRenderer(els) {
  let tileEls = [];
  let boardRef = null;

  function buildTiles(board) {
    els.board.innerHTML = '';
    tileEls = [];
    for (let index = 0; index < BOARD_SIZE * BOARD_SIZE; index += 1) {
      const tile = board.cells[index];
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tile';
      button.dataset.index = String(index);
      button.setAttribute('role', 'gridcell');
      button.setAttribute('aria-label', 'Row ' + (rowOf(index) + 1) + ', column ' + (colOf(index) + 1) + ', letter ' + tile.letter);
      const letter = document.createElement('span');
      letter.className = 'letter';
      letter.textContent = tile.letter;
      const value = document.createElement('span');
      value.className = 'value';
      value.textContent = String(tile.value);
      button.append(letter, value);
      els.board.append(button);
      tileEls.push(button);
    }
    boardRef = board;
  }

  function syncTiles(game) {
    if (!game.board) return;
    if (game.board !== boardRef) buildTiles(game.board);
    const selected = new Set(game.selection);
    for (let index = 0; index < tileEls.length; index += 1) {
      const tile = game.board.cells[index];
      const el = tileEls[index];
      el.querySelector('.letter').textContent = tile.letter;
      el.querySelector('.value').textContent = String(tile.value);
      el.classList.toggle('gold', tile.gold);
      el.classList.toggle('selected', selected.has(index));
      el.setAttribute('aria-label', 'Row ' + (rowOf(index) + 1) + ', column ' + (colOf(index) + 1) + ', letter ' + tile.letter);
    }
  }

  function update(game) {
    els.score.textContent = String(game.score);
    els.round.textContent = game.round + ' / 3';
    els.best.textContent = String(game.best);
    els.timeLeft.textContent = String(Math.ceil(game.timeLeft));
    els.timerBar.style.width = Math.max(0, (game.timeLeft / 60) * 100) + '%';
    els.timerBar.classList.toggle('low', game.timeLeft <= 10);
    els.roundTarget.textContent = String(ROUND_TARGETS[game.round - 1]);

    els.chainCount.textContent = '×' + currentMultiplier(game);
    if (game.requiredStart) {
      els.chainRule.innerHTML = 'Next word must start with <strong>' + game.requiredStart + '</strong>.';
    } else {
      els.chainRule.textContent = 'Play any word to start the chain.';
    }

    const word = selectedWord(game);
    els.wordPreview.textContent = word === '' ? '\u00a0' : word;
    const points = selectedPoints(game);
    els.wordPoints.textContent = word.length >= MIN_WORD && points > 0 ? '+' + points + ' pts' : '';

    els.message.textContent = game.message;
    els.message.className = 'message' + (game.messageKind ? ' ' + game.messageKind : '');

    els.submitBtn.disabled = game.screen !== SCREEN_PLAY || game.selection.length < MIN_WORD;
    els.clearBtn.disabled = game.screen !== SCREEN_PLAY || game.selection.length === 0;
    els.breakBtn.disabled = game.screen !== SCREEN_PLAY || !game.requiredStart;

    syncTiles(game);

    els.titleScreen.classList.toggle('hidden', game.screen !== SCREEN_TITLE);
    els.endScreen.classList.toggle('hidden', game.screen !== SCREEN_END);
    if (game.screen === SCREEN_END) {
      const summary = endSummary(game);
      els.endTitle.textContent = summary.title;
      els.endSubtitle.textContent = summary.subtitle;
      els.endScore.textContent = String(game.score);
      els.endWords.textContent = String(game.wordsPlayed);
      els.endLongest.textContent = game.longestWord === '' ? '—' : game.longestWord.toUpperCase();
      els.endChain.textContent = '×' + Math.min(game.bestChain, 5) + ' (' + game.bestChain + ' words)';
      els.endBtn.textContent = summary.button;
    }
  }

  /** A brief pop on the tiles that were just played, then the board re-syncs. */
  function animatePop(path, after) {
    for (const index of path) tileEls[index]?.classList.add('pop');
    window.setTimeout(() => {
      for (const index of path) tileEls[index]?.classList.remove('pop');
      after();
    }, 280);
  }

  /** A shake on the selected tiles when a word is refused. */
  function animateShake(path) {
    for (const index of path) tileEls[index]?.classList.add('shake');
    window.setTimeout(() => {
      for (const index of path) tileEls[index]?.classList.remove('shake');
    }, 320);
  }

  /** A floating "+N" where the word was played. */
  function floatScore(points) {
    if (tileEls.length === 0) return;
    const rect = els.board.getBoundingClientRect();
    const span = document.createElement('span');
    span.className = 'float-score';
    span.textContent = '+' + points;
    span.style.left = rect.left + rect.width / 2 + 'px';
    span.style.top = rect.top + rect.height / 2 + 'px';
    document.body.append(span);
    window.setTimeout(() => span.remove(), 950);
  }

  /** Mark the keyboard cursor tile (arrow-key navigation). */
  function setCursor(index) {
    for (const el of tileEls) el.classList.remove('cursor');
    if (index >= 0 && index < tileEls.length) tileEls[index]?.classList.add('cursor');
  }

  return { update, animatePop, animateShake, floatScore, setCursor, tileEls: () => tileEls };
}

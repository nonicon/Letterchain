// Input: drag across tiles with mouse or touch, tap tiles one by one, or play
// entirely from the keyboard (arrow keys move, Space picks a letter, Enter
// plays the word, Esc clears). The input layer only calls the game's verbs;
// it never scores or changes state on its own.
import { areNeighbours, BOARD_SIZE } from './board.js';
import { SCREEN_PLAY, breakChain, clearSelection, selectTile, submitSelection } from './game.js';

export function createInput(game, els, hooks) {
  let dragging = false;
  let dragged = false;
  let cursor = 0;

  function isNeighbourOfLast(index) {
    if (game.selection.length === 0) return false;
    const last = game.selection[game.selection.length - 1];
    return areNeighbours(last, index) || game.selection.includes(index);
  }

  function tileIndexFromEvent(event) {
    const el = document.elementFromPoint(event.clientX, event.clientY);
    const tile = el?.closest?.('.tile');
    if (!tile) return -1;
    return Number.parseInt(tile.dataset.index, 10);
  }

  function trySelect(index) {
    if (index < 0 || index >= BOARD_SIZE * BOARD_SIZE) return;
    if (selectTile(game, index)) {
      hooks.onChange();
      hooks.soundTick();
    }
  }

  function submit() {
    if (game.screen !== SCREEN_PLAY) return;
    const result = submitSelection(game);
    if (result.ok) {
      hooks.onPlayed(result);
    } else if (result.reason) {
      hooks.onRefused([...game.selection]);
      hooks.onChange();
    }
  }

  els.board.addEventListener('pointerdown', (event) => {
    if (game.screen !== SCREEN_PLAY) return;
    event.preventDefault();
    const index = tileIndexFromEvent(event);
    if (index < 0) return;
    dragging = true;
    dragged = false;
    // Tap-tap players keep their selection: a tap on a neighbour extends it, a
    // tap elsewhere starts a fresh word. Dragging always starts fresh.
    if (game.selection.length === 0 || !isNeighbourOfLast(index)) {
      clearSelection(game);
    }
    trySelect(index);
    try {
      els.board.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic or cancelled pointers cannot be captured; the drag still works
      // through the pointermove handler on the board.
    }
  });

  els.board.addEventListener('pointermove', (event) => {
    if (!dragging || game.screen !== SCREEN_PLAY) return;
    const before = game.selection.length;
    const index = tileIndexFromEvent(event);
    if (index >= 0) trySelect(index);
    if (game.selection.length > before) dragged = true;
  });

  function endDrag(event) {
    if (!dragging) return;
    dragging = false;
    // Release submits a drag; plain taps accumulate and the player submits
    // with the Play word button or Enter.
    if (dragged && game.selection.length > 0) submit();
  }

  els.board.addEventListener('pointerup', endDrag);
  els.board.addEventListener('pointercancel', () => {
    dragging = false;
  });

  els.submitBtn.addEventListener('click', submit);
  els.clearBtn.addEventListener('click', () => {
    clearSelection(game);
    hooks.onChange();
  });
  els.breakBtn.addEventListener('click', () => {
    if (breakChain(game)) {
      hooks.onBreak();
      hooks.onChange();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (game.screen !== SCREEN_PLAY) {
      if ((event.key === 'Enter' || event.key === ' ') && game.screen !== SCREEN_PLAY) {
        // Title and end screens have their own focused buttons; let them handle it.
      }
      return;
    }
    const row = Math.floor(cursor / BOARD_SIZE);
    const col = cursor % BOARD_SIZE;
    if (event.key === 'ArrowLeft' && col > 0) { cursor -= 1; event.preventDefault(); }
    else if (event.key === 'ArrowRight' && col < BOARD_SIZE - 1) { cursor += 1; event.preventDefault(); }
    else if (event.key === 'ArrowUp' && row > 0) { cursor -= BOARD_SIZE; event.preventDefault(); }
    else if (event.key === 'ArrowDown' && row < BOARD_SIZE - 1) { cursor += BOARD_SIZE; event.preventDefault(); }
    else if (event.key === ' ' || event.key === 'Spacebar') {
      event.preventDefault();
      trySelect(cursor);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      submit();
    } else if (event.key === 'Escape') {
      clearSelection(game);
      hooks.onChange();
    } else {
      return;
    }
    hooks.setCursor(cursor);
  });

  return {
    resetCursor() {
      cursor = 0;
      hooks.setCursor(cursor);
    },
  };
}

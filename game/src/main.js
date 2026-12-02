// Boot and the one loop: input is read as it happens, the clock advances in
// real time, and the renderer paints what is there. The game moves between
// three screens: title, play and round end.
//
// ?seed=N fixes the board. ?shot=start|play|chain|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { SCREEN_TITLE, advanceFromEnd, breakChain, createGame, startGame, tick } from './game.js';
import { createRandom } from './random.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

const BEST_KEY_STORAGE = 'letterchain-best';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const els = {
  board: document.getElementById('board'),
  score: document.getElementById('score'),
  round: document.getElementById('round'),
  best: document.getElementById('best'),
  timeLeft: document.getElementById('timeLeft'),
  timerBar: document.getElementById('timerBar'),
  roundTarget: document.getElementById('roundTarget'),
  chainCount: document.getElementById('chainCount'),
  chainRule: document.getElementById('chainRule'),
  wordPreview: document.getElementById('wordPreview'),
  wordPoints: document.getElementById('wordPoints'),
  message: document.getElementById('message'),
  submitBtn: document.getElementById('submitBtn'),
  clearBtn: document.getElementById('clearBtn'),
  breakBtn: document.getElementById('breakBtn'),
  helpBtn: document.getElementById('helpBtn'),
  soundBtn: document.getElementById('soundBtn'),
  titleScreen: document.getElementById('titleScreen'),
  endScreen: document.getElementById('endScreen'),
  endTitle: document.getElementById('endTitle'),
  endSubtitle: document.getElementById('endSubtitle'),
  endScore: document.getElementById('endScore'),
  endWords: document.getElementById('endWords'),
  endLongest: document.getElementById('endLongest'),
  endChain: document.getElementById('endChain'),
  endBtn: document.getElementById('endBtn'),
  startBtn: document.getElementById('startBtn'),
  status: document.getElementById('status'),
};

const game = createGame(createRandom(seed));
const renderer = createRenderer(els);
const sound = createSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY_STORAGE) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY_STORAGE, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

game.best = readBest();

function refresh() {
  renderer.update(game);
}

const input = createInput(game, els, {
  onChange() {
    refresh();
  },
  onPlayed(result) {
    sound.play();
    renderer.animatePop(result.path, refresh);
    renderer.floatScore(result.points);
    els.status.textContent = result.word + ' scores ' + result.points + ' points.';
    refresh();
  },
  onRefused(selection) {
    sound.refuse();
    renderer.animateShake(selection);
    els.status.textContent = game.message;
  },
  onBreak() {
    sound.refuse();
    els.status.textContent = game.message;
  },
  soundTick() {
    sound.tick();
  },
  setCursor(index) {
    renderer.setCursor(index);
  },
});

els.startBtn.addEventListener('click', () => {
  startGame(game);
  input.resetCursor();
  refresh();
});

els.endBtn.addEventListener('click', () => {
  advanceFromEnd(game);
  input.resetCursor();
  refresh();
});

els.helpBtn.addEventListener('click', () => {
  game.screen = SCREEN_TITLE;
  refresh();
});

els.soundBtn.addEventListener('click', () => {
  const enabled = sound.toggle();
  els.soundBtn.textContent = enabled ? 'Sound on' : 'Sound off';
  els.soundBtn.setAttribute('aria-pressed', String(enabled));
});

function runShot(name) {
  const scene = stageShot(name, game);
  if (game.score > game.best) game.best = game.score;
  let painted = 0;
  function paint() {
    renderer.update(game);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
  void scene;
}

if (shot) {
  runShot(shot);
} else {
  game.screen = SCREEN_TITLE;
  refresh();
  let last = performance.now();
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;
    const outcome = tick(game, dt);
    if (outcome === 'time-up') {
      if (game.endKind === 'round-clear' || game.endKind === 'game-win') sound.roundClear();
      else sound.roundFail();
      saveBest(game.best);
    }
    refresh();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

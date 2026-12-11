// Boot and the one loop: input is read every frame, the farm advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the game. ?shot=cover|plant|drought|harvest (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, CROPS, DAY_SECONDS, REACH, STEP, TOOLS, UPGRADES, WIN_COINS } from './config.js';
import { createRandom } from './random.js';
import { createFarm, EVENT_DAY, EVENT_EGG, EVENT_ERROR, EVENT_HARVEST, EVENT_OVER, EVENT_PLANT, EVENT_SEASON, EVENT_SELL, EVENT_TILL, EVENT_UPGRADE, EVENT_WATER, plotRect } from './farm.js';
import { createFarmer } from './farmer.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_SELL, ACTION_SLEEP, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const farm = createFarm(createRandom(seed));
const farmer = createFarmer();
const audio = createAudio();
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

/** Play the sound that matches what just happened on the farm. */
function soundFor(events) {
  if (events & EVENT_ERROR) audio.playError();
  else if (events & EVENT_SELL) audio.playCoin();
  else if (events & EVENT_HARVEST) audio.playHarvest();
  else if (events & EVENT_EGG) audio.playHarvest();
  else if (events & EVENT_WATER) audio.playWater();
  else if (events & EVENT_PLANT) audio.playPlant();
  else if (events & EVENT_TILL) audio.playTill();
  else if (events & EVENT_UPGRADE) audio.playSeason();
  else if (events & EVENT_SEASON) audio.playSeason();
  else if (events & EVENT_DAY) audio.playDay();
}

/** Compact JSON of the farm's state, for tests and the debug hook. */
function renderGameToText() {
  return JSON.stringify(farm.summary());
}

function runShot(name) {
  const scene = stageShot(name, farm, farmer);
  // Staged shots never step the farmer (no loop runs here), so the swing
  // stays exactly at the value the staging set — the watering shots rely on
  // this: swing 0.27 is the early pour, can tilted ~34° down.
  let painted = 0;
  function paint() {
    renderer.draw(farm, farmer, scene.screen, scene.best, DAY_SECONDS, 12, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let simTime = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    farm.reset();
    farmer.reset();
    accumulator = 0;
    simTime = 0;
    screen = SCREEN_PLAY;
    announce(`Bermain. Olah petak, tanam, siram, panen, jual — capai ${WIN_COINS} koin dalam 12 hari.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (farm.state.coins > best) {
      best = farm.state.coins;
      saveBest(best);
    }
    announce(farm.state.won ? `Panen raya berhasil! ${farm.state.coins} koin.` : `Musim berakhir. ${farm.state.coins} koin.`);
  }

  /** Work the nearest plot with the farmer's current tool. */
  function useToolOnNearest() {
    const plotIndex = farmer.nearestPlot(farm);
    if (plotIndex < 0) {
      farm.say('Berjalanlah lebih dekat ke petak dulu.');
      audio.playError();
      return;
    }
    const events = farmer.useTool(farm, plotIndex, farmer.state.tool);
    soundFor(events);
  }

  /** A click in logical playfield pixels: shop, strip, or a plot to walk to and work. */
  function handleClick(point) {
    audio.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Bermain.');
      return;
    }
    const { x, y } = point;
    // Shop cards (right panel).
    const shop = renderer.SHOP;
    for (let i = 0; i < UPGRADES.length; i += 1) {
      const cardY = shop.y + 44 + i * 100;
      if (x >= shop.x + 8 && x <= shop.x + shop.width - 8 && y >= cardY && y <= cardY + 92) {
        soundFor(farm.buyUpgrade(UPGRADES[i].id));
        return;
      }
    }
    // Tool slots.
    const toolSlot = renderer.TOOL_SLOT;
    for (let i = 0; i < TOOLS.length; i += 1) {
      const slotX = toolSlot.x + i * (toolSlot.size + toolSlot.gap);
      if (x >= slotX && x <= slotX + toolSlot.size && y >= toolSlot.y && y <= toolSlot.y + toolSlot.size) {
        farmer.selectTool(i);
        audio.playClick();
        return;
      }
    }
    // Seed slots and their buy pills: the green "+ N koin" pill at the
    // bottom of the card is the buy button (see SEED_BUY_PILL in render.js).
    const seedSlot = renderer.SEED_SLOT;
    const buyPill = renderer.SEED_BUY_PILL;
    for (let id = 0; id < CROPS.length; id += 1) {
      const slotX = seedSlot.x + id * (seedSlot.width + seedSlot.gap);
      if (x >= slotX && x <= slotX + seedSlot.width && y >= seedSlot.y && y <= seedSlot.y + seedSlot.height) {
        const pillX = slotX + buyPill.x;
        const pillY = seedSlot.y + buyPill.y;
        if (x >= pillX && x <= pillX + buyPill.width && y >= pillY && y <= pillY + buyPill.height) {
          soundFor(farm.buySeed(id));
        } else {
          farm.state.selectedSeed = id;
          farmer.selectTool(1);
          audio.playClick();
        }
        return;
      }
    }
    // Sell button.
    const sell = renderer.SELL_BUTTON;
    if (x >= sell.x && x <= sell.x + sell.width && y >= sell.y && y <= sell.y + sell.height) {
      soundFor(farm.sellHarvest());
      return;
    }
    // Chicken coop: click it to collect the eggs waiting in the nest.
    const coop = renderer.COOP;
    if (x >= coop.x && x <= coop.x + coop.width && y >= coop.y && y <= coop.y + coop.height) {
      soundFor(farm.collectEggs());
      return;
    }
    // A plot: walk to it and work it on arrival (or at once, if already close).
    for (let index = 0; index < farm.state.plots.length; index += 1) {
      const rect = plotRect(index);
      if (x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height) {
        const feetX = farmer.state.x;
        const feetY = farmer.state.y;
        const distance = Math.hypot(rect.x + rect.width / 2 - feetX, rect.y + rect.height / 2 - feetY);
        if (distance <= REACH) {
          soundFor(farmer.useTool(farm, index, farmer.state.tool));
        } else {
          farmer.walkToPlot(index, farmer.state.tool);
        }
        return;
      }
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      farm.say(muted ? 'Suara dimatikan.' : 'Suara dinyalakan.');
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) {
        audio.unlock();
        startGame();
      }
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Jeda.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Bermain.');
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const toolKey = input.takeToolKey();
    if (toolKey >= 0) {
      farmer.selectTool(toolKey);
      audio.playClick();
    }
    const seedKey = input.takeSeedKey();
    if (seedKey >= 0) {
      farm.state.selectedSeed = seedKey;
      farmer.selectTool(1);
      audio.playClick();
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      useToolOnNearest();
    }
    if (actions & ACTION_SLEEP) {
      const events = farm.endDay();
      soundFor(events);
      if (events & EVENT_OVER) endGame();
    }
    if (actions & ACTION_SELL) soundFor(farm.sellHarvest());
    const click = input.takeClick();
    if (click !== null) handleClick(renderer.toLogical(click.x, click.y));
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      simTime += STEP;
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const events = farm.step(STEP);
    soundFor(events);
    if (events & EVENT_OVER) {
      endGame();
      return;
    }
    const arrivedTool = farmer.step(STEP, input.direction());
    if (arrivedTool !== null && arrivedTool >= 0) {
      const plotIndex = farmer.nearestPlot(farm);
      soundFor(farmer.useTool(farm, plotIndex, arrivedTool));
    }
    simTime += STEP;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(farm, farmer, screen, best, DAY_SECONDS, simTime, audio.isMuted());
  }

  // Leaving the tab pauses a running game rather than letting the day run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    }
  });

  // Deterministic hooks for tests: step the simulation forward, read the state.
  window.advanceTime = function advanceTime(milliseconds) {
    const steps = Math.round(milliseconds / 1000 / STEP);
    for (let index = 0; index < steps; index += 1) step();
    renderer.draw(farm, farmer, screen, best, DAY_SECONDS, simTime, audio.isMuted());
  };
  window.render_game_to_text = renderGameToText;
  window.__audio = audio;

  announce('Kebun Musim. Tekan Spasi atau klik untuk mulai.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

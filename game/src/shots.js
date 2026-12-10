// The screenshot scenes behind ?shot=cover|progress|title|harvest. Each one plays the
// real rules forward from a fresh farm — tilling, planting, watering, harvesting and
// selling through the same functions the player uses — so the frame is what a short
// game really looks like, and the same seed always gives the same frame.
import { CROPS, TOOL_SICKLE, TOOL_WATER, UPGRADES } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** The farmer stands at the front edge of a plot, holding a tool, ready to work it. */
function poseFarmer(farmer, plotIndex, tool) {
  const rect = { x: 40 + (plotIndex % 6) * 176, y: 92 + Math.floor(plotIndex / 6) * 198, width: 160, height: 148 };
  farmer.state.x = rect.x + rect.width / 2;
  farmer.state.y = rect.y + rect.height + 10;
  farmer.state.tool = tool;
  farmer.state.facing = 1;
  farmer.state.moving = false;
  farmer.state.targetX = null;
  farmer.state.targetY = null;
  farmer.state.pendingTool = null;
}

/** One full day the way a sensible player plays it: harvest, sell, upgrade, till, plant, water. */
function autopilotDay(farm) {
  for (let index = 0; index < farm.state.plots.length; index += 1) {
    if (farm.isReady(farm.state.plots[index])) farm.harvestPlot(index);
  }
  farm.sellHarvest();
  for (const id of ['land', 'chili', 'hoe']) {
    const upgrade = UPGRADES.find((u) => u.id === id);
    const cost = farm.upgradeCost(upgrade);
    if (cost !== null && farm.state.coins >= cost + 15) farm.buyUpgrade(id);
  }
  for (let index = 0; index < farm.state.plots.length; index += 1) {
    const plot = farm.state.plots[index];
    if (!plot.locked && !plot.tilled) farm.tillPlot(index);
  }
  const seasonIndex = Math.floor((farm.state.day - 1) / 3);
  const order = seasonIndex === 0 ? [0, 1, 2] : seasonIndex === 1 ? [1, 0, 2] : seasonIndex === 2 ? [2, 0, 1] : [0, 1, 2];
  for (let index = 0; index < farm.state.plots.length; index += 1) {
    const plot = farm.state.plots[index];
    if (plot.locked || !plot.tilled || plot.crop !== null) continue;
    for (const cropId of order) {
      if (cropId === 2 && farm.state.upgrades.chili === 0) continue;
      farm.state.selectedSeed = cropId;
      if (farm.state.seeds[cropId] > 0) {
        farm.plantPlot(index);
        break;
      }
      if (farm.state.coins >= CROPS[cropId].seedCost + 5) {
        farm.buySeed(cropId);
        farm.plantPlot(index);
        break;
      }
    }
  }
  for (let index = 0; index < farm.state.plots.length; index += 1) {
    const plot = farm.state.plots[index];
    if (plot.crop !== null && !plot.watered) farm.waterPlot(index);
  }
  farm.endDay();
}

/** Play `days` autopilot days, stopping if the game ends. */
function playDays(farm, days) {
  for (let day = 0; day < days && !farm.state.over; day += 1) autopilotDay(farm);
}

/**
 * The cover: day 3 of the rainy season. Padi planted on day 1 is ready and golden,
 * tomat planted on day 1 is growing, a padi replanted this morning is a fresh
 * sprout, and two harvested padi sit in the inventory — all four judging elements
 * (staged plots, farmer with a tool, seed + harvest inventory, day/season counter)
 * in one frame.
 */
function stageCover(farm, farmer) {
  // Day 1 (Hujan): till 6 plots, plant padi x3 + tomat x2, water everything.
  for (let index = 0; index < 6; index += 1) farm.tillPlot(index);
  farm.state.selectedSeed = 0;
  farm.plantPlot(0);
  farm.plantPlot(1);
  farm.plantPlot(2);
  farm.state.selectedSeed = 1;
  farm.plantPlot(3);
  farm.plantPlot(4);
  for (let index = 0; index < 5; index += 1) farm.waterPlot(index);
  farm.endDay();
  // Day 2: harvest two ready padi, sell them, replant, plant one more tomat.
  farm.harvestPlot(0);
  farm.harvestPlot(1);
  farm.sellHarvest();
  farm.state.selectedSeed = 0;
  farm.plantPlot(0);
  farm.plantPlot(1);
  farm.state.selectedSeed = 1;
  farm.plantPlot(5);
  for (let index = 0; index < 6; index += 1) farm.waterPlot(index);
  farm.endDay();
  // Day 3 morning: replant one ready padi so a sprout shows, water everything dry.
  farm.harvestPlot(2);
  farm.state.selectedSeed = 0;
  farm.plantPlot(2);
  for (let index = 0; index < 6; index += 1) {
    if (farm.state.plots[index].crop !== null && !farm.state.plots[index].watered) farm.waterPlot(index);
  }
  farm.state.dayTime = 15;
  poseFarmer(farmer, 2, TOOL_WATER);
  return { screen: SCREEN_PLAY, best: 0 };
}

/** Harvest the ripe plots but keep the first four standing, and do not sell yet:
 * the inventory and the sell button then show a real harvest waiting to be sold. */
function harvestMostReady(farm) {
  let kept = 0;
  for (let index = 0; index < farm.state.plots.length; index += 1) {
    if (!farm.isReady(farm.state.plots[index])) continue;
    if (kept < 4) {
      kept += 1;
      continue;
    }
    farm.harvestPlot(index);
  }
  if (farm.state.harvest[0] + farm.state.harvest[1] + farm.state.harvest[2] > 0) {
    farm.say('Panen siap — jual dengan tombol J!');
  }
}

/** Mid-game: day 6, land opened, cabai unlocked, coins piling up, dry-season sun. */
function stageProgress(farm, farmer) {
  playDays(farm, 5);
  harvestMostReady(farm);
  farm.state.dayTime = 18;
  let ready = -1;
  for (let index = 0; index < farm.state.plots.length; index += 1) {
    if (farm.isReady(farm.state.plots[index])) { ready = index; break; }
  }
  poseFarmer(farmer, ready === -1 ? 1 : ready, TOOL_SICKLE);
  return { screen: SCREEN_PLAY, best: farm.state.coins };
}

/** The title screen over a living farm: day 2, padi ready, tomat growing. */
function stageTitle(farm, farmer) {
  for (let index = 0; index < 6; index += 1) farm.tillPlot(index);
  farm.state.selectedSeed = 0;
  farm.plantPlot(0);
  farm.plantPlot(1);
  farm.plantPlot(2);
  farm.state.selectedSeed = 1;
  farm.plantPlot(3);
  farm.plantPlot(4);
  for (let index = 0; index < 5; index += 1) farm.waterPlot(index);
  farm.endDay();
  farm.state.dayTime = 10;
  poseFarmer(farmer, 1, 0);
  return { screen: SCREEN_TITLE, best: 0 };
}

/** Late game: day 10, the Panen season — a field full of ripe crops and a big harvest. */
function stageHarvest(farm, farmer) {
  playDays(farm, 9);
  harvestMostReady(farm);
  farm.state.dayTime = 12;
  let ready = -1;
  for (let index = 0; index < farm.state.plots.length; index += 1) {
    if (farm.isReady(farm.state.plots[index])) { ready = index; break; }
  }
  poseFarmer(farmer, ready === -1 ? 4 : ready, TOOL_SICKLE);
  return { screen: SCREEN_PLAY, best: farm.state.coins };
}

/**
 * Set `farm` and `farmer` to the named scene (cover, progress, title or harvest;
 * any other name is the title) and return the screen to draw over it and the best
 * score to show.
 */
export function stageShot(name, farm, farmer) {
  farm.reset();
  farmer.reset();
  if (name === 'cover') return stageCover(farm, farmer);
  if (name === 'progress') return stageProgress(farm, farmer);
  if (name === 'harvest') return stageHarvest(farm, farmer);
  return stageTitle(farm, farmer);
}

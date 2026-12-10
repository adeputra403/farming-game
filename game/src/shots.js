// The screenshot scenes behind ?shot=cover|progress|title|harvest. Each one plays the
// real rules forward from a fresh farm — tilling, planting, watering, harvesting and
// selling through the same functions the player uses — so the frame is what a short
// game really looks like, and the same seed always gives the same frame.
import { CROPS, TOOL_SICKLE, TOOL_WATER, UPGRADES } from './config.js';
import { SCREEN_PLAY } from './render.js';

/** The farmer stands at the front edge of a plot, holding a tool, ready to work it. */
function poseFarmer(farmer, plotIndex, tool, xOffset) {
  const rect = { x: 40 + (plotIndex % 6) * 176, y: 92 + Math.floor(plotIndex / 6) * 198, width: 160, height: 148 };
  farmer.state.x = rect.x + rect.width / 2 + (xOffset || 0);
  farmer.state.y = rect.y + rect.height + 10;
  farmer.state.tool = tool;
  farmer.state.facing = 1;
  farmer.state.moving = false;
  farmer.state.swing = 0;
  farmer.state.targetX = null;
  farmer.state.targetY = null;
  farmer.state.pendingTool = null;
}

/** The farmer stands on the path below the field, mid-swing with his tool. */
function poseFarmerOnPath(farmer, x, y, tool, swing) {
  farmer.state.x = x;
  farmer.state.y = y;
  farmer.state.tool = tool;
  farmer.state.facing = 1;
  farmer.state.moving = false;
  farmer.state.swing = swing || 0;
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
 * The cover: day 3 of the rainy season, all four growth stages in one frame.
 * Kangkung planted on day 1 is ready (a watered kangkung doubles its growth in
 * the rain and is ripe in one day); tomat planted on day 1 is half-grown after
 * two watered days (2/3); tomat planted on day 2 is a fresh sprout (1/3); and
 * kangkung and tomat planted this morning are still seed dots. One ready
 * kangkung is harvested this morning so the inventory shows a real harvest.
 * The farmer waters from the path below the field.
 */
function stageCover(farm, farmer) {
  // Day 1 (Hujan): till 6 plots, plant kangkung x2 + tomat x1, water everything.
  for (let index = 0; index < 6; index += 1) farm.tillPlot(index);
  farm.state.selectedSeed = 0;
  farm.plantPlot(0);
  farm.plantPlot(4);
  farm.state.selectedSeed = 1;
  farm.plantPlot(1);
  for (let index = 0; index < 5; index += 1) farm.waterPlot(index);
  farm.endDay();
  // Day 2: plant one more tomat, water everything dry.
  farm.state.selectedSeed = 1;
  farm.plantPlot(2);
  for (let index = 0; index < 6; index += 1) {
    if (farm.state.plots[index].crop !== null && !farm.state.plots[index].watered) farm.waterPlot(index);
  }
  farm.endDay();
  // Day 3 morning: harvest one ready kangkung, replant it with tomat, plant
  // fresh kangkung in the empty plot, water everything dry.
  farm.harvestPlot(4);
  farm.state.selectedSeed = 1;
  farm.plantPlot(4);
  farm.state.selectedSeed = 0;
  farm.plantPlot(3);
  for (let index = 0; index < 6; index += 1) {
    if (farm.state.plots[index].crop !== null && !farm.state.plots[index].watered) farm.waterPlot(index);
  }
  farm.state.dayTime = 15;
  farm.state.messageTime = 0;
  poseFarmerOnPath(farmer, 560, 505, TOOL_WATER, 0.14);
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
  // Stand at the plot's right edge, not its centre: at 1.5x size the farmer
  // would hide the ripe crop he is about to harvest.
  poseFarmer(farmer, ready === -1 ? 1 : ready, TOOL_SICKLE, 55);
  return { screen: SCREEN_PLAY, best: farm.state.coins };
}

/** The drought: day 8, the Kemarau season. The autopilot has played seven days,
 * so the morning's crops are all unwatered — cracked soil, wilted leaves, an
 * orange sky. The farmer stands at the edge of a crop plot mid-swing with the
 * watering can, and the premise rides as a small message over the path instead
 * of a title screen that would hide the field. */
function stageDrought(farm, farmer) {
  playDays(farm, 7);
  farm.state.dayTime = 20;
  let target = -1;
  for (let index = 6; index < 12; index += 1) {
    const plot = farm.state.plots[index];
    if (!plot.locked && plot.crop !== null) { target = index; break; }
  }
  if (target === -1) target = 1;
  farm.say('Kebun Musim — panen cukup sayur sebelum 4 musim berganti!');
  poseFarmer(farmer, target, TOOL_WATER, 55);
  farmer.state.swing = 0.14;
  return { screen: SCREEN_PLAY, best: farm.state.coins };
}

/** Late game: day 10, the Tuai season — a field full of ripe crops and a big harvest. */
function stageHarvest(farm, farmer) {
  playDays(farm, 9);
  harvestMostReady(farm);
  farm.state.dayTime = 12;
  let ready = -1;
  for (let index = 0; index < farm.state.plots.length; index += 1) {
    if (farm.isReady(farm.state.plots[index])) { ready = index; break; }
  }
  // Stand at the plot's right edge, not its centre: at 1.5x size the farmer
  // would hide the ripe crop he is about to harvest.
  poseFarmer(farmer, ready === -1 ? 4 : ready, TOOL_SICKLE, 55);
  return { screen: SCREEN_PLAY, best: farm.state.coins };
}

/**
 * Set `farm` and `farmer` to the named scene (cover, progress, drought or
 * harvest; any other name is the cover) and return the screen to draw over it
 * and the best score to show.
 */
export function stageShot(name, farm, farmer) {
  farm.reset();
  farmer.reset();
  if (name === 'cover') return stageCover(farm, farmer);
  if (name === 'progress') return stageProgress(farm, farmer);
  if (name === 'drought') return stageDrought(farm, farmer);
  if (name === 'harvest') return stageHarvest(farm, farmer);
  return stageCover(farm, farmer);
}

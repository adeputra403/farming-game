// The screenshot scenes behind ?shot=cover|plant|drought|harvest. Each one plays the
// real rules forward from a fresh farm — tilling, planting, watering, harvesting and
// selling through the same functions the player uses — so the frame is what a short
// game really looks like, and the same seed always gives the same frame.
// Shot order (redirect Kyrito 17:45 WIB): (1) day 5 Pancaroba watering = cover,
// (2) day 2 Hujan planting, (3) day 8 Kemarau watering a wilted plant,
// (4) day 10 Tuai harvesting cabai.
import { CROPS, TOOL_SEED, TOOL_SICKLE, TOOL_WATER, UPGRADES } from './config.js';
import { SCREEN_PLAY } from './render.js';

/**
 * The farmer stands INSIDE the plot he is working (reference style): his feet
 * are 10px above the plot's bottom edge and his body is at the plot's left
 * third, so the crop — shifted +26px right by the renderer — stays visible
 * to his right and his tool/water lands on it. Feet at (rect.x + 46,
 * rect.y + height - 52) keep nearestPlot on this plot (distance to its centre
 * ~40px, far below REACH 210) and the whole 1.5x figure fits inside the
 * 160x148 plot (hat top ~24px below the plot's top edge).
 */
function poseFarmer(farmer, plotIndex, tool) {
  const rect = { x: 40 + (plotIndex % 6) * 176, y: 92 + Math.floor(plotIndex / 6) * 198, width: 160, height: 148 };
  farmer.state.x = rect.x + 46;
  farmer.state.y = rect.y + rect.height - 52;
  farmer.state.tool = tool;
  farmer.state.facing = 1;
  farmer.state.moving = false;
  farmer.state.swing = 0;
  farmer.state.targetX = null;
  farmer.state.targetY = null;
  farmer.state.pendingTool = null;
}

/** Water every plot that has a crop and is dry. */
function waterAllDry(farm) {
  for (let index = 0; index < farm.state.plots.length; index += 1) {
    const plot = farm.state.plots[index];
    if (plot.crop !== null && !plot.watered) farm.waterPlot(index);
  }
}

/**
 * The cover: day 5 of the Pancaroba season, all 12 plots open and filled, three
 * crops in all four growth stages. The five days are played with the real rules,
 * and the money is the binding constraint — the script below is the cheapest
 * route that still opens both land levels and the chili upgrade by day 5:
 *
 * Day 1 (Hujan): till 6 plots, plant kangkung in all 6 (the starting seeds).
 * Day 2: harvest 6 kangkung (+150), buy land level 1, till 6-8, plant kangkung
 *   6-8. Day 3: harvest 3 kangkung (+75), plant tomat 0-1 + kangkung 2-8.
 * Day 4 (Pancaroba): harvest the 5 kangkung in plots 4-8 (+125), buy land
 *   level 2 + chili, till 9-11, plant kangkung 4-8, tomat 9-10, cabai 11.
 * Day 5 morning: harvest one ripe tomat for a real harvest in the inventory,
 *   replant it with kangkung, and buy one spare seed of kangkung and tomat
 *   (a spare cabai seed does not fit the day-5 budget, so the cabai card
 *   honestly shows 0 seeds).
 *
 * Day-5 field (verified by the probe in hidden_files): plot 0 kangkung seed,
 * 1 tomat ready, 2-3 kangkung ready, 4-8 kangkung growing, 9-10 tomat growing,
 * 11 cabai sprout; coins 3, seeds [1,5,0], harvest [0,1,0]. The farmer waters
 * the cabai sprout in plot 11.
 */
function stageCover(farm, farmer) {
  // Day 1 (Hujan): till 6 plots, plant kangkung in all of them, water.
  for (let index = 0; index < 6; index += 1) farm.tillPlot(index);
  farm.state.selectedSeed = 0;
  for (let index = 0; index < 6; index += 1) farm.plantPlot(index);
  waterAllDry(farm);
  farm.endDay();
  // Day 2: harvest the 6 kangkung, sell, buy land level 1, till 6-8, plant
  // kangkung there, water.
  for (let index = 0; index < 6; index += 1) farm.harvestPlot(index);
  farm.sellHarvest();
  farm.buyUpgrade('land');
  for (let index = 6; index < 9; index += 1) farm.tillPlot(index);
  farm.state.selectedSeed = 0;
  for (let index = 6; index < 9; index += 1) {
    if (farm.state.seeds[0] > 0) farm.plantPlot(index);
    else { farm.buySeed(0); farm.plantPlot(index); }
  }
  waterAllDry(farm);
  farm.endDay();
  // Day 3: harvest the 3 kangkung, sell, plant tomat 0-1 (kept standing — they
  // are the ripe stage-3 row on day 5) and kangkung 2-8, water.
  for (let index = 6; index < 9; index += 1) farm.harvestPlot(index);
  farm.sellHarvest();
  farm.state.selectedSeed = 1;
  for (let index = 0; index < 2; index += 1) { farm.buySeed(1); farm.plantPlot(index); }
  farm.state.selectedSeed = 0;
  for (let index = 2; index < 9; index += 1) {
    if (farm.state.seeds[0] > 0) farm.plantPlot(index);
    else { farm.buySeed(0); farm.plantPlot(index); }
  }
  waterAllDry(farm);
  farm.endDay();
  // Day 4 (Pancaroba): harvest the 5 kangkung in plots 4-8, sell, buy land
  // level 2 + chili, till 9-11, plant kangkung 4-8, tomat 9-10, cabai 11, water.
  for (let index = 4; index < 9; index += 1) farm.harvestPlot(index);
  farm.sellHarvest();
  farm.buyUpgrade('land');
  for (let index = 9; index < 12; index += 1) farm.tillPlot(index);
  farm.buyUpgrade('chili');
  farm.state.selectedSeed = 0;
  for (let index = 4; index < 9; index += 1) { farm.buySeed(0); farm.plantPlot(index); }
  farm.state.selectedSeed = 1;
  for (let index = 9; index < 11; index += 1) { farm.buySeed(1); farm.plantPlot(index); }
  farm.state.selectedSeed = 2;
  farm.buySeed(2);
  farm.plantPlot(11);
  waterAllDry(farm);
  farm.endDay();
  // Day 5 morning: harvest one ripe tomat (plot 0) for a real harvest in the
  // inventory, replant it with kangkung, and buy one spare seed of kangkung
  // and tomat. (A spare cabai seed does not fit the day-5 budget — the script
  // already spent 369 of the 390 coins earned on both land levels + chili —
  // so the cabai card honestly shows 0 seeds; the cabai is in the field.)
  farm.harvestPlot(0);
  farm.state.selectedSeed = 0;
  farm.buySeed(0);
  farm.plantPlot(0);
  farm.buySeed(0);
  farm.buySeed(1);
  farm.state.selectedSeed = 0;
  farm.state.dayTime = 15;
  farm.state.messageTime = 0;
  farm.state.message = '';
  // The farmer waters the cabai sprout in plot 11, at its left edge.
  poseFarmer(farmer, 11, TOOL_WATER);
  farmer.state.swing = 0.14;
  return { screen: SCREEN_PLAY, best: 0 };
}

/**
 * Planting: day 2 of the Hujan season. Day 1 planted kangkung 0-2 and tomat
 * 3-5. This morning one kangkung is harvested and sold, land level 1 is
 * bought and tilled, and kangkung + tomat are planted in the new plots — so
 * the field shows ripe kangkung, tomat sprouts, fresh seeds, one empty tilled
 * plot, and three locked plots at the real 140-koin price. The farmer holds
 * the tugal in the empty plot 0, about to plant kangkung.
 */
function stagePlant(farm, farmer) {
  // Day 1 (Hujan): till 6 plots, plant kangkung 0-2 + tomat 3-5, water.
  for (let index = 0; index < 6; index += 1) farm.tillPlot(index);
  farm.state.selectedSeed = 0;
  for (let index = 0; index < 3; index += 1) farm.plantPlot(index);
  farm.state.selectedSeed = 1;
  for (let index = 3; index < 6; index += 1) farm.plantPlot(index);
  waterAllDry(farm);
  farm.endDay();
  // Day 2 morning: harvest one ripe kangkung, sell, buy land level 1, till
  // 6-8, plant kangkung 6-7 + tomat 8.
  farm.harvestPlot(0);
  farm.sellHarvest();
  farm.buyUpgrade('land');
  for (let index = 6; index < 9; index += 1) farm.tillPlot(index);
  farm.state.selectedSeed = 0;
  farm.plantPlot(6);
  farm.plantPlot(7);
  farm.state.selectedSeed = 1;
  farm.plantPlot(8);
  farm.state.selectedSeed = 0;
  farm.state.dayTime = 12;
  farm.state.messageTime = 0;
  poseFarmer(farmer, 0, TOOL_SEED);
  return { screen: SCREEN_PLAY, best: farm.state.coins };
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

/** The drought: day 8, the Kemarau season. The autopilot has played seven days,
 * so the morning's crops are all unwatered — cracked soil, wilted leaves (the
 * wilt rule: unwatered in Kemarau), an orange sky. The farmer stands inside
 * a wilted growing cabai's plot, mid-swing with the watering can, water
 * falling on it. No opening banner here: it only belongs to day 1. */
function stageDrought(farm, farmer) {
  playDays(farm, 7);
  farm.state.dayTime = 20;
  farm.state.messageTime = 0;
  farm.state.message = '';
  // Prefer a wilted crop that is still growing (a cabai) over a ripe one.
  let target = -1;
  for (let index = 6; index < 12; index += 1) {
    const plot = farm.state.plots[index];
    if (!plot.locked && plot.crop !== null && !farm.isReady(plot)) { target = index; break; }
  }
  if (target === -1) {
    for (let index = 0; index < 12; index += 1) {
      const plot = farm.state.plots[index];
      if (!plot.locked && plot.crop !== null) { target = index; break; }
    }
  }
  if (target === -1) target = 1;
  poseFarmer(farmer, target, TOOL_WATER);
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
  // Stand inside the plot, at its left third: the ripe crop is shifted
  // right by the renderer, so it stays visible beside him.
  poseFarmer(farmer, ready === -1 ? 4 : ready, TOOL_SICKLE);
  return { screen: SCREEN_PLAY, best: farm.state.coins };
}

/**
 * Set `farm` and `farmer` to the named scene (cover, plant, drought or
 * harvest; any other name is the cover) and return the screen to draw over it
 * and the best score to show.
 */
export function stageShot(name, farm, farmer) {
  farm.reset();
  farmer.reset();
  if (name === 'cover') return stageCover(farm, farmer);
  if (name === 'plant') return stagePlant(farm, farmer);
  if (name === 'drought') return stageDrought(farm, farmer);
  if (name === 'harvest') return stageHarvest(farm, farmer);
  return stageCover(farm, farmer);
}

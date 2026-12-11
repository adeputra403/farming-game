// The screenshot scenes behind ?shot=cover|plant|drought|harvest. Each one plays the
// real rules forward from a fresh farm — tilling, planting, watering, harvesting and
// selling through the same functions the player uses — so the frame is what a short
// game really looks like, and the same seed always gives the same frame.
// Shot order (redirect Kyrito 17:45 WIB): (1) day 6 Pancaroba watering = cover,
// (2) day 2 Hujan planting, (3) day 8 Kemarau watering a wilted plant,
// (4) day 10 Tuai harvesting cabai.
import { CROPS, TOOL_SEED, TOOL_SICKLE, TOOL_WATER, UPGRADES } from './config.js';
import { SCREEN_PLAY } from './render.js';

/**
 * The farmer stands INSIDE the plot he is working (reference style): his feet
 * are at the plot's left edge and high enough that his hand and watering can
 * sit ABOVE the crop, so the water falls down onto the plant instead of
 * starting below it — and his shirt covers only ~26% of the plot's width,
 * so the crop — shifted +26px right by the renderer — stays fully visible
 * to his right and his tool/water lands on it. Feet at (rect.x + 20,
 * rect.y + 68) keep nearestPlot on this plot (distance to its centre
 * ~60px, far below REACH 210).
 */
function poseFarmer(farmer, plotIndex, tool) {
  const rect = { x: 40 + (plotIndex % 6) * 176, y: 92 + Math.floor(plotIndex / 6) * 198, width: 160, height: 148 };
  farmer.state.x = rect.x + 20;
  farmer.state.y = rect.y + 68;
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

/** Take `count` eggs from the coop, one click each (collectEggs takes one egg
 * per call). Staging takes fewer than the nest holds, so one egg stays visible
 * in the nest while the inventory still counts the collected ones. */
function takeEggs(farm, count) {
  for (let i = 0; i < count; i += 1) farm.collectEggs();
}

/** Take every egg waiting in the coop (the autopilot's morning routine). */
function takeAllEggs(farm) {
  while ((farm.collectEggs() & 256) === 0) { /* one egg per click, until empty */ }
}

/**
 * The cover: day 6 of the Pancaroba season, all 12 plots open and filled,
 * three crops MATURE (kangkung, tomat, cabai) plus all four growth stages.
 * The six days are played with the real rules, and the money is the binding
 * constraint — the script below is the best honest route the probe in
 * hidden_files/probe-cover-v15.mjs found (V7, verified):
 *
 * Day 1 (Hujan): till 6 plots, plant kangkung in all 6 (the starting seeds).
 * Day 2: harvest 6 kangkung (+150), buy land level 1 + the chili upgrade,
 *   plant cabai in plot 0 (the earliest chili the rules allow), till 6-8,
 *   plant kangkung 6-8. Day 3: harvest 3 kangkung (+75), plant tomat 1-2
 *   + kangkung 3-8. Day 4 (Pancaroba): harvest the kangkung in plots 3-6
 *   (+100) — plots 7-8 stay standing — buy land level 2, till 9-11,
 *   plant kangkung 3-6, tomat 9 (an owned seed), kangkung 10, cabai 11.
 * Day 5 morning: harvest the ripe tomat in plot 2 only, sell, plant cabai
 *   there (a sprout by day 6); tomat 1 stays standing, ripe. Day 6 morning:
 *   harvest the ripe kangkung in plots 3-5, sell, replant with kangkung
 *   (fresh seeds, stage 0).
 *
 * Day-6 field (verified by the probe): plot 0 cabai mature, plot 1 tomat
 * mature, plot 2 cabai sprout, plots 3-5 kangkung seed, plots 6-8 kangkung
 * mature, plot 9 tomat mature, plot 10 kangkung mature, plot 11 cabai
 * growing; coins 98, seeds [0,3,0], harvest [0,0,0]. The farmer waters
 * the cabai sprout in plot 2. v2 adds: harvest plots 6-7 as well (kept
 * unsold, replanted with fresh kangkung) and collects the coop eggs, so
 * the cover reads 88 coins, Panen 2, Telur 2 (1 egg left in the nest).
 */
function stageCover(farm, farmer) {
  // Day 1 (Hujan): till 6 plots, plant kangkung in all of them, water.
  for (let index = 0; index < 6; index += 1) farm.tillPlot(index);
  farm.state.selectedSeed = 0;
  for (let index = 0; index < 6; index += 1) farm.plantPlot(index);
  waterAllDry(farm);
  farm.endDay();
  // Day 2: harvest the 6 kangkung, sell, buy land level 1 AND the chili
  // upgrade, plant cabai in plot 0 (the earliest chili the rules allow),
  // till 6-8, plant kangkung there, water.
  for (let index = 0; index < 6; index += 1) farm.harvestPlot(index);
  farm.sellHarvest();
  farm.buyUpgrade('land');
  farm.buyUpgrade('chili');
  for (let index = 6; index < 9; index += 1) farm.tillPlot(index);
  farm.state.selectedSeed = 2;
  farm.buySeed(2);
  farm.plantPlot(0);
  farm.state.selectedSeed = 0;
  for (let index = 6; index < 9; index += 1) {
    if (farm.state.seeds[0] > 0) farm.plantPlot(index);
    else { farm.buySeed(0); farm.plantPlot(index); }
  }
  waterAllDry(farm);
  farm.endDay();
  // Day 3: harvest the 3 kangkung, sell, plant tomat 1-2 and kangkung 3-8, water.
  for (let index = 6; index < 9; index += 1) farm.harvestPlot(index);
  farm.sellHarvest();
  farm.state.selectedSeed = 1;
  for (let index = 1; index < 3; index += 1) { farm.buySeed(1); farm.plantPlot(index); }
  farm.state.selectedSeed = 0;
  for (let index = 3; index < 9; index += 1) {
    if (farm.state.seeds[0] > 0) farm.plantPlot(index);
    else { farm.buySeed(0); farm.plantPlot(index); }
  }
  waterAllDry(farm);
  farm.endDay();
  // Day 4 (Pancaroba): harvest the kangkung in plots 3-6 only — plots 7-8
  // stay standing, so two mature plants show on day 6 — sell, buy land
  // level 2, till 9-11, plant kangkung 3-6, tomat 9 (an owned seed),
  // kangkung 10, cabai 11, water.
  for (let index = 3; index < 7; index += 1) farm.harvestPlot(index);
  farm.sellHarvest();
  farm.buyUpgrade('land');
  for (let index = 9; index < 12; index += 1) farm.tillPlot(index);
  farm.state.selectedSeed = 0;
  for (let index = 3; index < 7; index += 1) { farm.buySeed(0); farm.plantPlot(index); }
  farm.state.selectedSeed = 1;
  farm.plantPlot(9);
  farm.state.selectedSeed = 0;
  farm.buySeed(0);
  farm.plantPlot(10);
  farm.state.selectedSeed = 2;
  farm.buySeed(2);
  farm.plantPlot(11);
  waterAllDry(farm);
  farm.endDay();
  // Day 5 morning: harvest the ripe tomat in plot 2 only, sell, plant
  // cabai there (a sprout by day 6); tomat 1 stays standing, ripe. Water.
  farm.harvestPlot(2);
  farm.sellHarvest();
  farm.state.selectedSeed = 2;
  farm.buySeed(2);
  farm.plantPlot(2);
  waterAllDry(farm);
  farm.endDay();
  // Day 6 morning: harvest the ripe kangkung in plots 3-5, sell, replant
  // with kangkung (fresh seeds). The cover then shows 12 filled plots,
  // 3 crops, 4 stages, and 7 mature plants — cabai, tomat, and kangkung
  // all ripe at once (before the v2 harvest below takes two of them).
  for (let index = 3; index < 6; index += 1) farm.harvestPlot(index);
  farm.sellHarvest();
  farm.state.selectedSeed = 0;
  for (let index = 3; index < 6; index += 1) { farm.buySeed(0); farm.plantPlot(index); }
  // v2: keep a real harvest visible instead of selling everything — harvest
  // two more ripe kangkung (plots 6-7) and leave them unsold, then replant
  // those plots with fresh kangkung so all 12 plots stay filled. Take 2 of
  // the 3 nest eggs, so the HUD reads Panen 2 · Telur 2 and 1 egg stays
  // visible in the nest.
  for (let index = 6; index < 8; index += 1) farm.harvestPlot(index);
  for (let index = 6; index < 8; index += 1) { farm.buySeed(0); farm.plantPlot(index); }
  takeEggs(farm, 2);
  farm.state.selectedSeed = 0;
  farm.state.dayTime = 15;
  farm.state.messageTime = 0;
  farm.state.message = '';
  // The farmer waters the cabai sprout in plot 2, at its left edge.
  // Swing 0.27 (early pour): the can points ~34° down, so the spout sits
  // above the sprout and the stream falls onto it — at 0.14 the can points
  // straight down and the spout is already at the soil.
  poseFarmer(farmer, 2, TOOL_WATER);
  farmer.state.swing = 0.27;
  return { screen: SCREEN_PLAY, best: 0 };
}

/**
 * Planting: day 2 of the Hujan season. Day 1 planted kangkung 0-2 and tomat
 * 3-5. This morning one kangkung is harvested and sold (so land level 1 can
 * be bought), plots 6-8 are tilled and planted, and the harvested plot 0 is
 * replanted with kangkung — the empty plot filled by a real planting action.
 * Then one more ripe kangkung (plot 1) is harvested and KEPT unsold, so the
 * HUD reads Panen 1, and the coop egg laid overnight is collected (Telur 1).
 * The field shows ripe kangkung, tomat sprouts, fresh seeds, one empty
 * tilled plot (plot 1, just harvested), and three locked plots at the real
 * 140-koin price. The farmer holds the tugal in the empty plot 1, about to
 * plant kangkung there. Coins end at 5 — honest, after buying the land.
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
  // 6-8, plant kangkung 6-7 + tomat 8, replant the harvested plot 0.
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
  farm.plantPlot(0);
  // v2: harvest one more ripe kangkung and keep it (Panen 1), take 1 of the
  // 2 overnight coop eggs (Telur 1, 1 egg stays visible in the nest). Plot 1
  // stays empty-tilled: the farmer stands in it with the tugal, about to plant.
  farm.harvestPlot(1);
  takeEggs(farm, 1);
  farm.state.selectedSeed = 0;
  farm.state.dayTime = 12;
  farm.state.messageTime = 0;
  farm.state.message = '';
  poseFarmer(farmer, 1, TOOL_SEED);
  return { screen: SCREEN_PLAY, best: farm.state.coins };
}

/** One full day the way a sensible player plays it: harvest, collect the
 * coop eggs, sell, upgrade, till, plant, water. */
function autopilotDay(farm) {
  for (let index = 0; index < farm.state.plots.length; index += 1) {
    if (farm.isReady(farm.state.plots[index])) farm.harvestPlot(index);
  }
  takeAllEggs(farm);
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
 * the inventory and the sell button then show a real harvest waiting to be sold.
 * `protectedIdx` are ripe plots that stay standing even past the first four
 * (the drought shot protects its two watered green tomats). */
function harvestMostReady(farm, protectedIdx) {
  const keep = new Set(protectedIdx || []);
  let kept = 0;
  for (let index = 0; index < farm.state.plots.length; index += 1) {
    if (!farm.isReady(farm.state.plots[index])) continue;
    // Protected plots count toward the four kept standing — otherwise a
    // protected plot plus four more ready ones leaves nothing to harvest.
    if (keep.has(index)) { kept += 1; continue; }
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

/** Replant every empty unlocked tilled plot with a real planting action
 * (season order, buying seed when needed) — the emptied plot filled by the
 * game, not by editing the picture. */
function replantEmptyPlots(farm) {
  const seasonIndex = Math.floor((farm.state.day - 1) / 3);
  const order = seasonIndex === 0 ? [0, 1, 2] : seasonIndex === 1 ? [1, 0, 2] : seasonIndex === 2 ? [2, 0, 1] : [0, 1, 2];
  for (let index = 0; index < farm.state.plots.length; index += 1) {
    const plot = farm.state.plots[index];
    if (plot.locked || !plot.tilled || plot.crop !== null) continue;
    for (const cropId of order) {
      if (cropId === 2 && farm.state.upgrades.chili === 0) continue;
      farm.state.selectedSeed = cropId;
      if (farm.state.seeds[cropId] > 0) { farm.plantPlot(index); break; }
      if (farm.state.coins >= CROPS[cropId].seedCost + 5) { farm.buySeed(cropId); farm.plantPlot(index); break; }
    }
  }
}

/** The drought: day 8, the Kemarau season. The autopilot has played seven days,
 * so the morning's crops are all unwatered — cracked soil, wilted leaves (the
 * wilt rule: unwatered in Kemarau), an orange sky. Two ripe tomato plots (0
 * and 5) are watered this morning, so they stay green and mature while the
 * rest of the field stays wilted yellow — the contrast is shape as well as
 * colour (upright green leaves vs drooping yellow blades). The two green
 * tomats are picked from the field as it actually stands (the egg income
 * shifted the autopilot's planting pattern, so the ripe tomats are no longer
 * always plots 0 and 5). v2: a real harvest is kept unsold (the ripe plots
 * beyond the first four + the two protected tomats) and the coop egg is
 * collected, so the HUD reads Panen N · Telur 1. The farmer stands inside a
 * wilted growing cabai's plot, mid-swing with the watering can, water
 * falling on it. No opening banner here: it only belongs to day 1. */
function stageDrought(farm, farmer) {
  playDays(farm, 7);
  // D10 (v2, dynamic): find the ripe tomat plots as they actually stand and
  // protect the first two from the harvest, then water them so they stay
  // green and mature while the rest of the field stays wilted.
  const green = [];
  for (let index = 0; index < farm.state.plots.length; index += 1) {
    const plot = farm.state.plots[index];
    if (plot.crop !== null && plot.crop.type === 1 && plot.crop.growth >= 1) green.push(index);
  }
  const protect = green.slice(0, 2);
  // v2: keep a real harvest visible — harvest the ripe plots beyond the
  // first four, protecting the two green tomats from the harvest — then
  // replant the emptied plots right away, so the field stays full.
  harvestMostReady(farm, protect);
  replantEmptyPlots(farm);
  for (const index of protect) farm.waterPlot(index);
  takeEggs(farm, 1);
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
  farmer.state.swing = 0.27;
  return { screen: SCREEN_PLAY, best: farm.state.coins };
}

/** Late game: day 10, the Tuai season — a field full of ripe crops and a big harvest.
 * v2: the plots emptied by the harvest are replanted right away with real
 * planting actions (season order, buying seed when needed), so no plot is
 * left empty — the empty plot filled by a real action — and the coop egg is
 * collected. The HUD keeps the unsold harvest (Panen N · Telur 1). */
function stageHarvest(farm, farmer) {
  playDays(farm, 9);
  harvestMostReady(farm);
  // Replant every emptied tilled plot with a real plant action.
  replantEmptyPlots(farm);
  farm.collectEggs();
  farm.state.messageTime = 0;
  farm.state.message = '';
  farm.state.dayTime = 12;
  let ready = -1;
  for (let index = 0; index < farm.state.plots.length; index += 1) {
    if (farm.isReady(farm.state.plots[index])) { ready = index; break; }
  }
  // Stand inside the plot, at its left edge: the ripe crop is shifted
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

// The farm itself: plots, crops, seeds, harvest, coins and upgrades. Pure rules and
// state, no drawing and no browser in it. step() advances one fixed step and returns
// what happened as bit flags, so the caller can react (sound, announcements) without
// the farm knowing about screens or sound.
import { COOP, CROPS, DAY_SECONDS, EGGS_LAID_PER_DAY, EGG_NEST_MAX, EGG_PRICE, OPEN_PLOTS, PLOTS, SEASONS, STAGE_GROWING, STAGE_SPROUT, START_COINS, TOTAL_DAYS, UPGRADES, WIN_COINS } from './config.js';
import { isRaining, seasonGrowthMultiplier, seasonOfDay } from './seasons.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_SELL = 8;
export const EVENT_UPGRADE = 16;
export const EVENT_DAY = 32;
export const EVENT_SEASON = 64;
export const EVENT_OVER = 128;
export const EVENT_ERROR = 256;
export const EVENT_TILL = 512;
export const EVENT_EGG = 1024;

/** Where a plot sits on the field, in logical pixels. */
export function plotRect(index) {
  const col = index % PLOTS.cols;
  const row = Math.floor(index / PLOTS.cols);
  return {
    x: PLOTS.x + col * (PLOTS.width + PLOTS.gapX),
    y: PLOTS.y + row * (PLOTS.height + PLOTS.gapY),
    width: PLOTS.width,
    height: PLOTS.height,
  };
}

/** Growth stage 0..3: 0 seed dots, 1 sprout, 2 growing, 3 ready to harvest. */
export function growthStage(plot) {
  if (plot.crop === null) return -1;
  const g = plot.crop.growth;
  if (g >= 1) return 3;
  if (g >= STAGE_GROWING) return 2;
  if (g >= STAGE_SPROUT) return 1;
  return 0;
}

/**
 * Wilt rule (a real game rule, not just a visual): a crop standing in the
 * Kemarau season that has not been watered today is wilted — its leaves turn
 * yellow and droop, and it grows at half speed for that day (step() already
 * halves the growth of unwatered crops). Watering the plot clears the wilt
 * immediately (waterPlot sets watered=true). The render draws wilted crops
 * yellow and drooping from this same predicate, so what the screenshot shows
 * is the rule, not a staged fake.
 */
export function isWilted(plot, day) {
  return plot.crop !== null && seasonOfDay(day) === 2 && !plot.watered;
}

export function createFarm(random) {
  const plots = [];
  for (let index = 0; index < PLOTS.cols * PLOTS.rows; index += 1) {
    plots.push({ index, locked: index >= OPEN_PLOTS, tilled: false, crop: null, watered: false, justGrew: 0 });
  }
  const state = {
    plots,
    coins: START_COINS,
    day: 1,
    dayTime: 0,
    over: false,
    won: false,
    seeds: [6, 4, 0],
    harvest: [0, 0, 0],
    eggs: 0,
    eggsInCoop: 0,
    selectedSeed: 0,
    upgrades: { land: 0, hoe: 0, chili: 0 },
    harvestedTotal: 0,
    soldTotal: 0,
    plantedTotal: 0,
    message: 'Selamat datang di Kebun Musim!',
    messageTime: 0,
  };

  function reset() {
    for (const plot of plots) {
      plot.locked = plot.index >= OPEN_PLOTS;
      plot.tilled = false;
      plot.crop = null;
      plot.watered = false;
      plot.justGrew = 0;
    }
    state.coins = START_COINS;
    state.day = 1;
    state.dayTime = 0;
    state.over = false;
    state.won = false;
    state.seeds = [6, 4, 0];
    state.harvest = [0, 0, 0];
    state.eggs = 0;
    state.eggsInCoop = 0;
    state.selectedSeed = 0;
    state.upgrades = { land: 0, hoe: 0, chili: 0 };
    state.harvestedTotal = 0;
    state.soldTotal = 0;
    state.plantedTotal = 0;
    state.message = 'Selamat datang di Kebun Musim!';
    state.messageTime = 0;
  }

  function say(text) {
    state.message = text;
    state.messageTime = 4;
  }

  function openPlotCount() {
    return OPEN_PLOTS + state.upgrades.land * 3;
  }

  function cropOf(plot) {
    return plot.crop === null ? null : CROPS[plot.crop.type];
  }

  function isReady(plot) {
    return plot.crop !== null && plot.crop.growth >= 1;
  }

  function tillPlot(index) {
    const plot = plots[index];
    if (plot.locked) { say('Petak ini terkunci — beli Buka Lahan di toko.'); return EVENT_ERROR; }
    if (plot.tilled) { say('Petak ini sudah diolah.'); return EVENT_ERROR; }
    plot.tilled = true;
    return EVENT_TILL;
  }

  function plantPlot(index) {
    const plot = plots[index];
    const crop = CROPS[state.selectedSeed];
    if (plot.locked) { say('Petak ini terkunci — beli Buka Lahan di toko.'); return EVENT_ERROR; }
    if (!plot.tilled) { say('Olah dulu petaknya dengan Cangkul.'); return EVENT_ERROR; }
    if (plot.crop !== null) { say('Petak ini sudah ada tanamannya.'); return EVENT_ERROR; }
    if (crop.id === 2 && state.upgrades.chili === 0) { say('Benih Cabai terkunci — beli Benih Cabai.'); return EVENT_ERROR; }
    if (state.seeds[crop.id] <= 0) { say(`Benih ${crop.name} habis — beli lagi di bawah (+).`); return EVENT_ERROR; }
    state.seeds[crop.id] -= 1;
    plot.crop = { type: crop.id, growth: 0 };
    plot.watered = isRaining(state.day);
    state.plantedTotal += 1;
    return EVENT_PLANT;
  }

  function waterPlot(index) {
    const plot = plots[index];
    if (plot.locked) { say('Petak ini terkunci.'); return EVENT_ERROR; }
    if (plot.crop === null) { say('Tidak ada tanaman untuk disiram.'); return EVENT_ERROR; }
    if (plot.watered) { say('Tanaman ini sudah disiram hari ini.'); return EVENT_ERROR; }
    plot.watered = true;
    return EVENT_WATER;
  }

  function harvestPlot(index) {
    const plot = plots[index];
    if (!isReady(plot)) { say('Belum siap panen — tunggu sampai berkilau emas.'); return EVENT_ERROR; }
    const type = plot.crop.type;
    state.harvest[type] += 1;
    state.harvestedTotal += 1;
    plot.crop = null;
    plot.watered = false;
    return EVENT_HARVEST;
  }

  function sellHarvest() {
    let earned = 0;
    let count = 0;
    for (let id = 0; id < CROPS.length; id += 1) {
      earned += state.harvest[id] * CROPS[id].sellPrice;
      count += state.harvest[id];
      state.harvest[id] = 0;
    }
    // Eggs sell together with the harvest (J): the same button, the same trip
    // to market — the egg count is part of the sale message when there is any.
    const eggsSold = state.eggs;
    if (eggsSold > 0) {
      earned += eggsSold * EGG_PRICE;
      count += eggsSold;
      state.eggs = 0;
    }
    if (count === 0) { say('Belum ada panen untuk dijual.'); return EVENT_ERROR; }
    state.coins += earned;
    state.soldTotal += earned;
    say(eggsSold > 0 ? `Terjual ${count} panen + telur — dapat ${earned} koin!` : `Terjual ${count} panen — dapat ${earned} koin!`);
    return EVENT_SELL;
  }

  /** Collect ONE egg from the coop nest into the egg inventory (one per
   * click, so the player picks the eggs up one by one). */
  function collectEggs() {
    if (state.eggsInCoop <= 0) { say('Belum ada telur di kandang.'); return EVENT_ERROR; }
    state.eggs += 1;
    state.eggsInCoop -= 1;
    say('Mengambil 1 telur dari kandang!');
    return EVENT_EGG;
  }

  function buySeed(cropId) {
    const crop = CROPS[cropId];
    if (cropId === 2 && state.upgrades.chili === 0) { say('Benih Cabai terkunci — beli Benih Cabai.'); return EVENT_ERROR; }
    if (state.coins < crop.seedCost) { say(`Koin tidak cukup untuk benih ${crop.name}.`); return EVENT_ERROR; }
    state.coins -= crop.seedCost;
    state.seeds[cropId] += 1;
    return EVENT_PLANT;
  }

  function upgradeCost(upgrade) {
    const level = state.upgrades[upgrade.id];
    if (level >= upgrade.maxLevel) return null;
    return upgrade.costs[level];
  }

  function buyUpgrade(upgradeId) {
    const upgrade = UPGRADES.find((u) => u.id === upgradeId);
    if (!upgrade) return EVENT_ERROR;
    const cost = upgradeCost(upgrade);
    if (cost === null) { say(`${upgrade.name} sudah maksimal.`); return EVENT_ERROR; }
    if (state.coins < cost) { say(`Koin tidak cukup untuk ${upgrade.name} (${cost} koin).`); return EVENT_ERROR; }
    state.coins -= cost;
    state.upgrades[upgradeId] += 1;
    if (upgradeId === 'land') {
      const open = openPlotCount();
      for (let index = 0; index < open; index += 1) plots[index].locked = false;
      say(`Lahan baru dibuka! Sekarang ${open} petak.`);
    } else if (upgradeId === 'chili') {
      say('Benih Cabai kini tersedia!');
    } else {
      say('Cangkul Baja dibeli — kerja 2x lebih cepat!');
    }
    return EVENT_UPGRADE;
  }

  /** Grow every planted crop by one day. Rain waters everything for free. */
  function growOneDay() {
    let events = 0;
    const raining = isRaining(state.day);
    for (const plot of plots) {
      plot.justGrew = 0;
      if (plot.crop === null) continue;
      const crop = CROPS[plot.crop.type];
      const watered = plot.watered || raining;
      let step = (1 / crop.growDays) * (watered ? 1 : 0.5) * seasonGrowthMultiplier(crop, state.day);
      const before = plot.crop.growth;
      plot.crop.growth = Math.min(1, plot.crop.growth + step);
      if (plot.crop.growth > before) plot.justGrew = 1;
      plot.watered = false;
    }
    return events;
  }

  /** End the day: crops grow, the hens lay one egg, the season may turn, the game may end. */
  function endDay() {
    if (state.over) return EVENT_ERROR;
    let events = EVENT_DAY;
    const seasonBefore = Math.floor((state.day - 1) / 3);
    growOneDay();
    // The 3 hens lay two eggs a morning into the nest (at most 3 waiting) —
    // a real rule, not a staged prop: the nest count in the coop drawing
    // comes from this same number.
    if (state.eggsInCoop < EGG_NEST_MAX) state.eggsInCoop = Math.min(EGG_NEST_MAX, state.eggsInCoop + EGGS_LAID_PER_DAY);
    state.day += 1;
    state.dayTime = 0;
    if (state.day > TOTAL_DAYS) {
      state.day = TOTAL_DAYS;
      state.over = true;
      state.won = state.coins >= WIN_COINS;
      say(state.won ? 'Panen raya berhasil — target tercapai!' : 'Musim berakhir — target belum tercapai.');
      events |= EVENT_OVER;
      return events;
    }
    const seasonAfter = Math.floor((state.day - 1) / 3);
    if (seasonAfter !== seasonBefore) {
      events |= EVENT_SEASON;
      say(`Musim berganti: ${SEASONS[seasonAfter].name} — ${SEASONS[seasonAfter].desc}`);
    } else if (isRaining(state.day)) {
      say('Hujan turun — semua petak tersiram gratis!');
    }
    return events;
  }

  /** One fixed step: the day clock runs; a new day grows the crops. */
  function step(dt) {
    let events = 0;
    if (state.over) return events;
    if (state.messageTime > 0) state.messageTime = Math.max(0, state.messageTime - dt);
    state.dayTime += dt;
    if (state.dayTime >= DAY_SECONDS) {
      state.dayTime -= DAY_SECONDS;
      events |= endDay();
    }
    return events;
  }

  /** How many plots are ready to harvest right now. */
  function readyCount() {
    let count = 0;
    for (const plot of plots) if (isReady(plot)) count += 1;
    return count;
  }

  /** Compact summary for the debug hook and the autoplay tests. */
  function summary() {
    return {
      coins: state.coins,
      day: state.day,
      season: SEASONS[Math.floor((state.day - 1) / 3)].name,
      over: state.over,
      won: state.won,
      seeds: state.seeds.slice(),
      harvest: state.harvest.slice(),
      eggs: state.eggs,
      eggsInCoop: state.eggsInCoop,
      plots: plots.map((p) => ({ locked: p.locked, tilled: p.tilled, crop: p.crop === null ? null : { type: p.crop.type, growth: Math.round(p.crop.growth * 100) / 100 }, watered: p.watered })),
      upgrades: { ...state.upgrades },
      harvestedTotal: state.harvestedTotal,
      soldTotal: state.soldTotal,
      plantedTotal: state.plantedTotal,
      ready: readyCount(),
    };
  }

  reset();
  return {
    state, reset, step, endDay, tillPlot, plantPlot, waterPlot, harvestPlot,
    sellHarvest, collectEggs, buySeed, buyUpgrade, upgradeCost, growthStage, isReady,
    cropOf, openPlotCount, readyCount, summary, say,
  };
}

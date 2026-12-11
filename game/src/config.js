// Every tuning number, crop, season, upgrade and colour in one place. The playfield
// is a fixed 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Real seconds in one farm day; the day can also be ended early by sleeping. */
export const DAY_SECONDS = 30;

/** Days in the whole game: 4 seasons x 3 days each. */
export const TOTAL_DAYS = 12;
export const DAYS_PER_SEASON = 3;

/** Coins the player starts with, and the coins needed to win at the end of day 12. */
export const START_COINS = 40;
export const WIN_COINS = 900;

/** The field: 6 columns x 2 rows of plots. The first 6 are open; the rest are unlocked by upgrade. */
export const PLOTS = { cols: 6, rows: 2, x: 40, y: 92, width: 160, height: 148, gapX: 16, gapY: 50 };
export const OPEN_PLOTS = 6;

/** The chicken coop: 3 hens in the farmyard band below the field. Two eggs are
 * laid in the nest each morning (at most 3 waiting); click the coop to collect
 * ONE egg per click, and J sells them together with the harvest at 15 coins
 * each. One egg per click (not all at once) means a screenshot can show both
 * a collected egg in the inventory AND an egg still waiting in the nest. */
export const EGG_PRICE = 15;
export const EGGS_LAID_PER_DAY = 2;
export const EGG_NEST_MAX = 3;
export const COOP = { x: 470, y: 458, width: 410, height: 102 };

/** The farmer: Pak Seno, walking between the plots (drawn 1.5x life size).
 * Staged screenshots pose him at the plot's left edge, high enough that his
 * hand and watering can sit above the crop (see shots.js), so the crop —
 * drawn shifted right to stay visible beside him — is never covered. */
export const FARMER = { width: 69, height: 96, speed: 270, startX: 560, startY: 470 };

/** How close the farmer must be to a plot to work it. */
export const REACH = 210;

/**
 * Growth stages: 0 seed dots, 1 sprout, 2 growing, 3 ready to harvest. The
 * thresholds are low on purpose: a crop must actually pass through the
 * half-grown stage in real play (a watered tomat is at 1/3 after one day,
 * 2/3 after two), so every stage is visible in the screenshots. The day-6
 * cover leans on them: a cabai planted on day 5 sits at exactly 0.25
 * (sprout) while the day-2 cabai is already mature.
 */
export const STAGE_SPROUT = 0.25;
export const STAGE_GROWING = 0.5;

/** Tools: 0 hoe, 1 tugal (planting dibble), 2 water, 3 sickle. */
export const TOOL_HOE = 0;
export const TOOL_SEED = 1;
export const TOOL_WATER = 2;
export const TOOL_SICKLE = 3;
export const TOOLS = [
  { id: TOOL_HOE, name: 'Cangkul', key: '1', verb: 'Olah' },
  { id: TOOL_SEED, name: 'Tugal', key: '2', verb: 'Tanam' },
  { id: TOOL_WATER, name: 'Gayung', key: '3', verb: 'Siram' },
  { id: TOOL_SICKLE, name: 'Sabit', key: '4', verb: 'Panen' },
];

/**
 * Crops. growDays is the days from planting to ready when watered every day in a
 * neutral season; a matching season doubles daily growth, a dry day halves it.
 */
export const CROPS = [
  { id: 0, name: 'Kangkung', seedCost: 5, sellPrice: 25, growDays: 2, season: 0, colour: '#6db33f', leaf: '#4da33f', desc: 'Sayur daun, suka Hujan' },
  { id: 1, name: 'Tomat', seedCost: 8, sellPrice: 45, growDays: 3, season: 1, colour: '#e0492f', leaf: '#4e9a3d', desc: 'Buah merah, suka Pancaroba' },
  { id: 2, name: 'Cabai', seedCost: 12, sellPrice: 80, growDays: 4, season: 2, colour: '#c62f1d', leaf: '#3f8f3a', desc: 'Paling mahal, suka Kemarau' },
];

/**
 * The four seasons of one farm year, in order. season 3 (Tuai) matches no crop.
 * Each season paints the field differently — sky, grass and path colours plus
 * its own particles — so two days in different seasons never look alike.
 */
export const SEASONS = [
  { id: 0, name: 'Hujan', rain: true, sky: '#8fb4d4', grass: '#6da34a', path: '#a8854f', leaves: null, desc: 'Hujan menyiram semua petak' },
  { id: 1, name: 'Pancaroba', rain: false, sky: '#f2d8a0', grass: '#a9bd55', path: '#c9a06a', leaves: '#d8a83c', desc: 'Cuaca berubah-ubah' },
  { id: 2, name: 'Kemarau', rain: false, sky: '#f2a95c', grass: '#c9b25e', path: '#d8b078', leaves: null, desc: 'Panas terik, siram tiap hari' },
  { id: 3, name: 'Tuai', rain: false, sky: '#e8907c', grass: '#b98d4e', path: '#c99a5e', leaves: '#e8b23c', desc: 'Musim panen raya' },
];

/** Upgrades. land has two levels (6 -> 9 -> 12 plots); the others are one-off. */
export const UPGRADES = [
  { id: 'land', name: 'Buka Lahan', desc: '+3 petak', costs: [60, 140], maxLevel: 2 },
  { id: 'hoe', name: 'Cangkul Baja', desc: '2x cepat', costs: [80], maxLevel: 1 },
  { id: 'chili', name: 'Benih Cabai', desc: 'Buka Cabai', costs: [50], maxLevel: 1 },
];

export const PALETTE = {
  backdrop: '#2b1d12',
  sky: '#a8c8e0',
  grass: '#8fbf5a',
  path: '#c9a06a',
  soil: '#6b4a2f',
  soilTilled: '#4e3018',
  soilWet: '#3d2412',
  fence: '#8a5a2b',
  panel: '#fff3d6',
  panelDark: '#5a3a1e',
  text: '#3a2410',
  textLight: '#fff8e6',
  muted: '#8a6a45',
  gold: '#f2c94c',
  red: '#d84a35',
  green: '#5da33a',
  water: '#4aa8dd',
  highlight: '#ffe066',
  locked: '#6b6b6b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'kebun-musim.best';

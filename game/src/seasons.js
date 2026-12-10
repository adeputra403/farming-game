// The farm calendar: day counter, the four seasons, weather, and how the season
// changes a crop's daily growth. No drawing and no browser in it.
import { DAYS_PER_SEASON, SEASONS } from './config.js';

/** Which season a day belongs to: 3 days per season, 4 seasons in the year. */
export function seasonOfDay(day) {
  return Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
}

/** Is it raining today? Only the Hujan season rains, and rain waters every plot. */
export function isRaining(day) {
  return SEASONS[seasonOfDay(day)].rain;
}

/**
 * Daily growth multiplier for a crop in this season: 2x when the season matches
 * the crop, 1x otherwise. This is the planning hook: plant kangkung before the rain,
 * cabai before the dry heat.
 */
export function seasonGrowthMultiplier(crop, day) {
  return crop.season === seasonOfDay(day) ? 2 : 1;
}

/** Fraction of the current day that has passed, for the sun dial. */
export function dayProgress(dayTime, dayLength) {
  return Math.min(1, dayTime / dayLength);
}

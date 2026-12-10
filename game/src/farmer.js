// Pak Seno, the farmer: walks between the plots, holds the selected tool, and works
// the plot he stands near. Movement is free (keyboard) or click-to-walk (mouse);
// working a plot needs him close to it, and the target plot glows before the action.
import { FARMER, FIELD, PLOTS, REACH, TOOL_HOE, TOOL_SEED, TOOL_SICKLE, TOOL_WATER } from './config.js';
import { plotRect } from './farm.js';

export function createFarmer() {
  const state = {
    x: FARMER.startX,
    y: FARMER.startY,
    facing: 1,
    moving: false,
    tool: TOOL_HOE,
    swing: 0,
    targetX: null,
    targetY: null,
    pendingTool: null,
    cooldown: 0,
  };

  function reset() {
    state.x = FARMER.startX;
    state.y = FARMER.startY;
    state.facing = 1;
    state.moving = false;
    state.tool = TOOL_HOE;
    state.swing = 0;
    state.targetX = null;
    state.targetY = null;
    state.pendingTool = null;
    state.cooldown = 0;
  }

  /** The plot nearest the farmer, if it is within reach. */
  function nearestPlot(farm) {
    const feetX = state.x;
    const feetY = state.y;
    let best = -1;
    let bestDistance = Infinity;
    for (let index = 0; index < farm.state.plots.length; index += 1) {
      const plot = farm.state.plots[index];
      if (plot.locked) continue;
      const rect = plotRect(index);
      const cx = rect.x + rect.width / 2;
      const cy = rect.y + rect.height / 2;
      const distance = Math.hypot(cx - feetX, cy - feetY);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = index;
      }
    }
    return bestDistance <= REACH ? best : -1;
  }

  /** Walk toward a plot (mouse click): stop at its front edge and work it on arrival. */
  function walkToPlot(index, tool) {
    const rect = plotRect(index);
    state.targetX = rect.x + rect.width / 2;
    state.targetY = rect.y + rect.height + 10;
    state.pendingTool = tool;
  }

  function stopWalking() {
    state.targetX = null;
    state.targetY = null;
    state.pendingTool = null;
  }

  /**
   * One fixed step. `direction` is {x, y} from the keys (-1..1 each). Returns the plot
   * index the farmer arrived at for a pending click-to-work, or -1.
   */
  function step(dt, direction, cooldownScale) {
    if (state.swing > 0) state.swing = Math.max(0, state.swing - dt);
    if (state.cooldown > 0) state.cooldown = Math.max(0, state.cooldown - dt);
    state.moving = false;
    let arrived = -1;

    if (state.targetX !== null) {
      const dx = state.targetX - state.x;
      const dy = state.targetY - state.y;
      const distance = Math.hypot(dx, dy);
      if (distance < 6) {
        state.targetX = null;
        state.targetY = null;
        arrived = state.pendingTool === null ? -1 : state.pendingTool;
        state.pendingTool = null;
      } else {
        const speed = FARMER.speed * dt;
        state.x += (dx / distance) * speed;
        state.y += (dy / distance) * speed;
        state.facing = dx < 0 ? -1 : 1;
        state.moving = true;
      }
    } else if (direction.x !== 0 || direction.y !== 0) {
      const length = Math.hypot(direction.x, direction.y);
      state.x += (direction.x / length) * FARMER.speed * dt;
      state.y += (direction.y / length) * FARMER.speed * dt;
      state.facing = direction.x < 0 ? -1 : direction.x > 0 ? 1 : state.facing;
      state.moving = true;
      state.pendingTool = null;
    }

    state.x = Math.min(FIELD.width - 24, Math.max(24, state.x));
    state.y = Math.min(560, Math.max(70, state.y));
    return arrived;
  }

  /** Try to work `plotIndex` with `tool` through the farm rules; starts the swing.
   * The swing starts at 0.28 and decays in step(); staged screenshots set it
   * directly — 0.27 is the early pour, when the can is tilted ~34° down. The
   * day-6 cover poses him at plot 2 (a cabai sprout) at 0.27 for the same reason. */
  function useTool(farm, plotIndex, tool) {
    if (state.cooldown > 0 || plotIndex < 0) return 0;
    let events = 0;
    if (tool === TOOL_HOE) events = farm.tillPlot(plotIndex);
    else if (tool === TOOL_SEED) events = farm.plantPlot(plotIndex);
    else if (tool === TOOL_WATER) events = farm.waterPlot(plotIndex);
    else if (tool === TOOL_SICKLE) events = farm.harvestPlot(plotIndex);
    if (events !== 0 && (events & 256) === 0) {
      state.swing = 0.28;
      state.cooldown = farm.state.upgrades.hoe > 0 ? 0.14 : 0.28;
    }
    return events;
  }

  function selectTool(tool) {
    state.tool = tool;
    stopWalking();
  }

  reset();
  return { state, reset, step, nearestPlot, walkToPlot, stopWalking, useTool, selectTool };
}

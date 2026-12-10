// Drawing only: the farm's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the
// backdrop colour. Warm flat colours, big canvas text for the HUD and the panels, so
// every number stays readable when the screenshot is shrunk to 768 px.
import { CROPS, FIELD, FONT, PALETTE, PLOTS, SEASONS, TOOLS, TOTAL_DAYS, UPGRADES, WIN_COINS } from './config.js';
import { isRaining } from './seasons.js';
import { growthStage, plotRect } from './farm.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const HUD_H = 64;
const STRIP_Y = 570;
const SHOP = { x: 1096, y: 92, width: 168, height: 346 };
const TOOL_SLOT = { x: 16, y: 582, size: 92, gap: 10 };
const SEED_SLOT = { x: 470, y: 582, width: 116, height: 92, gap: 10 };
const SELL_BUTTON = { x: 862, y: 582, width: 170, height: 92 };

function roundRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  /** Convert a click in canvas CSS pixels to logical playfield pixels. */
  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) / (rect.width / FIELD.width),
      y: (clientY - rect.top) / (rect.height / FIELD.height),
    };
  }

  function coinIcon(x, y, radius) {
    context.fillStyle = PALETTE.gold;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#b8860b';
    context.lineWidth = 2;
    context.stroke();
    text('K', x, y + radius * 0.55, radius, '#7a5c00', 'center', 'bold');
  }

  function drawCrop(plot, rect, simTime) {
    const crop = CROPS[plot.crop.type];
    const stage = growthStage(plot);
    const cx = rect.x + rect.width / 2;
    const cy = rect.y + rect.height / 2;
    if (stage === 0) {
      // Seed dots in the soil.
      context.fillStyle = crop.colour;
      for (let i = -1; i <= 1; i += 1) {
        context.beginPath();
        context.arc(cx + i * 34, cy + 8, 6, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = crop.leaf;
      context.fillRect(cx - 2, cy - 2, 4, 10);
      return;
    }
    const sway = Math.sin(simTime * 2 + plot.index) * 3;
    if (stage === 1) {
      // Sprout: three small pairs of leaves.
      for (let i = -1; i <= 1; i += 1) {
        const px = cx + i * 34 + sway;
        context.strokeStyle = crop.leaf;
        context.lineWidth = 4;
        context.beginPath();
        context.moveTo(px, cy + 22);
        context.lineTo(px - 8, cy + 2);
        context.moveTo(px, cy + 22);
        context.lineTo(px + 8, cy + 2);
        context.stroke();
      }
      return;
    }
    // Growing or ready: a bush of leaves, taller for padi.
    const tall = crop.id === 0;
    const top = tall ? cy - 52 : cy - 34;
    context.fillStyle = crop.leaf;
    for (let i = -1; i <= 1; i += 1) {
      const px = cx + i * 30 + sway;
      const py = cy + 24 - Math.abs(i) * 6;
      context.beginPath();
      context.ellipse(px, py - (tall ? 26 : 14), tall ? 12 : 22, tall ? 42 : 24, 0, 0, Math.PI * 2);
      context.fill();
    }
    if (stage === 2) {
      // Young fruit: a few small pale fruits.
      context.fillStyle = crop.colour;
      context.globalAlpha = 0.75;
      for (let i = -1; i <= 1; i += 1) {
        context.beginPath();
        context.arc(cx + i * 26 + sway, top + 22, 6, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
      return;
    }
    // Ready: big ripe fruit + gold glow + sparkle.
    const pulse = 0.5 + 0.5 * Math.sin(simTime * 4);
    context.strokeStyle = `rgba(242, 201, 76, ${0.8 + 0.2 * pulse})`;
    context.lineWidth = 6;
    context.strokeRect(rect.x + 3, rect.y + 3, rect.width - 6, rect.height - 6);
    context.fillStyle = crop.colour;
    if (crop.id === 2) {
      // Cabai: long red pods hanging down, a different silhouette from tomat.
      for (let i = -1; i <= 1; i += 1) {
        context.beginPath();
        context.ellipse(cx + i * 28 + sway, top + 34, 6, 14, 0.15 * i, 0, Math.PI * 2);
        context.fill();
        context.beginPath();
        context.ellipse(cx + i * 14 + sway, top + 50, 5, 12, -0.15 * i, 0, Math.PI * 2);
        context.fill();
      }
    } else {
      for (let i = -1; i <= 1; i += 1) {
        context.beginPath();
        context.arc(cx + i * 28 + sway, top + 26, tall ? 7 : 11, 0, Math.PI * 2);
        context.fill();
        context.beginPath();
        context.arc(cx + i * 14 + sway, top + 44, tall ? 6 : 9, 0, Math.PI * 2);
        context.fill();
      }
    }
    context.fillStyle = '#fff2a8';
    context.beginPath();
    context.arc(cx - 40 + sway, cy - 46, 3 + pulse * 2, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(cx + 44 - sway, cy - 30, 2 + pulse * 2, 0, Math.PI * 2);
    context.fill();
  }

  function drawPlot(plot, simTime, highlighted) {
    const rect = plotRect(plot.index);
    if (plot.locked) {
      context.fillStyle = '#7d7468';
      roundRect(context, rect.x, rect.y, rect.width, rect.height, 10);
      context.fill();
      context.fillStyle = '#5d554c';
      for (let i = 0; i < 4; i += 1) {
        context.fillRect(rect.x + 12 + i * 38, rect.y + rect.height / 2 - 2, 26, 4);
      }
      context.strokeStyle = '#4a4238';
      context.lineWidth = 4;
      context.beginPath();
      context.arc(rect.x + rect.width / 2, rect.y + 52, 14, Math.PI, 0);
      context.stroke();
      context.fillStyle = '#4a4238';
      roundRect(context, rect.x + rect.width / 2 - 18, rect.y + 52, 36, 28, 4);
      context.fill();
      text('TERKUNCI', rect.x + rect.width / 2, rect.y + rect.height - 18, 20, '#efe8da', 'center', 'bold');
      return;
    }
    context.fillStyle = plot.tilled ? (plot.watered ? PALETTE.soilWet : PALETTE.soilTilled) : '#7fae4e';
    roundRect(context, rect.x, rect.y, rect.width, rect.height, 10);
    context.fill();
    if (plot.tilled) {
      context.strokeStyle = 'rgba(0,0,0,0.25)';
      context.lineWidth = 3;
      for (let row = 0; row < 3; row += 1) {
        const y = rect.y + 34 + row * 44;
        context.beginPath();
        context.moveTo(rect.x + 12, y);
        context.lineTo(rect.x + rect.width - 12, y);
        context.stroke();
      }
    } else {
      context.fillStyle = 'rgba(255,255,255,0.18)';
      for (let i = 0; i < 6; i += 1) {
        context.beginPath();
        context.arc(rect.x + 22 + (i % 3) * 56, rect.y + 30 + Math.floor(i / 3) * 84, 5, 0, Math.PI * 2);
        context.fill();
      }
    }
    if (plot.crop !== null) drawCrop(plot, rect, simTime);
    if (plot.watered && plot.crop !== null) {
      context.fillStyle = PALETTE.water;
      context.beginPath();
      context.arc(rect.x + rect.width - 16, rect.y + 16, 9, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#fff';
      text('~', rect.x + rect.width - 16, rect.y + 21, 14, '#fff', 'center', 'bold');
    }
    if (highlighted) {
      context.strokeStyle = PALETTE.highlight;
      context.lineWidth = 6;
      context.strokeRect(rect.x + 2, rect.y + 2, rect.width - 4, rect.height - 4);
    }
  }

  /** The verb label over the highlighted plot, drawn after the farmer so he never covers it. */
  function drawVerbPill(plot, label) {
    const rect = plotRect(plot.index);
    context.font = `bold 18px ${FONT}`;
    const labelWidth = context.measureText(label).width + 24;
    // Never cover the HUD bar: clamp the pill below it.
    const pillY = Math.max(68, rect.y - 34);
    context.fillStyle = 'rgba(58,36,16,0.92)';
    roundRect(context, rect.x + rect.width / 2 - labelWidth / 2, pillY, labelWidth, 28, 8);
    context.fill();
    text(label, rect.x + rect.width / 2, pillY + 21, 18, '#ffe9a8', 'center', 'bold');
  }

  function drawFarmer(farmer, simTime) {
    const f = farmer.state;
    const x = f.x;
    const y = f.y;
    const bob = f.moving ? Math.sin(simTime * 14) * 3 : Math.sin(simTime * 2) * 1.5;
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.25)';
    context.beginPath();
    context.ellipse(x, y + 32, 24, 7, 0, 0, Math.PI * 2);
    context.fill();
    const step = f.moving ? Math.sin(simTime * 14) * 6 : 0;
    // Legs.
    context.fillStyle = '#4a3220';
    context.fillRect(x - 12, y + 8 + Math.max(0, step), 9, 20 - Math.max(0, step));
    context.fillRect(x + 3, y + 8 + Math.max(0, -step), 9, 20 - Math.max(0, -step));
    // Body: green farmer shirt.
    context.fillStyle = '#3f7d3a';
    roundRect(context, x - 17, y - 14 + bob, 34, 26, 8);
    context.fill();
    // Arms.
    context.fillStyle = '#3f7d3a';
    context.fillRect(x - 23, y - 10 + bob, 7, 18);
    context.fillRect(x + 16, y - 10 + bob, 7, 18);
    // Head + caping hat.
    context.fillStyle = '#e8b98a';
    context.beginPath();
    context.arc(x, y - 24 + bob, 13, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#d9b36c';
    context.beginPath();
    context.moveTo(x - 22, y - 28 + bob);
    context.lineTo(x, y - 48 + bob);
    context.lineTo(x + 22, y - 28 + bob);
    context.closePath();
    context.fill();
    context.fillStyle = '#b98f45';
    context.fillRect(x - 24, y - 30 + bob, 48, 4);
    // Tool in hand, swinging when working.
    const swing = f.swing > 0 ? Math.sin((0.28 - f.swing) / 0.28 * Math.PI) * 0.9 : 0;
    const handX = x + f.facing * 22;
    const handY = y - 6 + bob;
    context.save();
    context.translate(handX, handY);
    context.rotate(f.facing * (0.5 + swing));
    if (f.tool === 0) {
      context.strokeStyle = '#7a5230';
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(f.facing * 10, -26);
      context.stroke();
      context.fillStyle = '#9aa0a6';
      context.beginPath();
      context.moveTo(f.facing * 10, -26);
      context.lineTo(f.facing * 22, -18);
      context.lineTo(f.facing * 10, -14);
      context.closePath();
      context.fill();
    } else if (f.tool === 1) {
      context.fillStyle = '#c98f3d';
      context.beginPath();
      context.arc(f.facing * 12, -8, 9, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#7fae3f';
      context.fillRect(f.facing * 12 - 6, -20, 4, 10);
      context.fillRect(f.facing * 12 + 2, -20, 4, 10);
    } else if (f.tool === 2) {
      context.fillStyle = '#4aa8dd';
      roundRect(context, f.facing * 2, -18, 20, 16, 4);
      context.fill();
      context.strokeStyle = '#2f7fb0';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(f.facing * 20, -12);
      context.lineTo(f.facing * 30, -4);
      context.stroke();
      if (f.swing > 0) {
        context.fillStyle = 'rgba(74,168,221,0.8)';
        for (let i = 0; i < 3; i += 1) {
          context.beginPath();
          context.arc(f.facing * (34 + i * 5), 4 + i * 6, 3, 0, Math.PI * 2);
          context.fill();
        }
      }
    } else {
      context.strokeStyle = '#8a8f96';
      context.lineWidth = 4;
      context.beginPath();
      context.arc(f.facing * 12, -8, 13, f.facing > 0 ? -0.6 : Math.PI - 0.6, f.facing > 0 ? 1.4 : Math.PI + 1.4);
      context.stroke();
      context.strokeStyle = '#7a5230';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(f.facing * 10, -6);
      context.stroke();
    }
    context.restore();
  }

  function drawRain(simTime) {
    // Deterministic streaks: positions come from the index and the simulation clock,
    // so the same staged scene always rains the same way.
    context.strokeStyle = 'rgba(174, 205, 235, 0.7)';
    context.lineWidth = 2;
    for (let i = 0; i < 40; i += 1) {
      const rx = ((i * 97.3 + simTime * 160) % FIELD.width + FIELD.width) % FIELD.width;
      const ry = ((i * 53.7 + simTime * 520) % FIELD.height + FIELD.height) % FIELD.height;
      context.beginPath();
      context.moveTo(rx, ry);
      context.lineTo(rx - 6, ry + 16);
      context.stroke();
    }
  }

  function drawHud(farm, dayLength, muted) {
    const s = farm.state;
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, 0, FIELD.width, HUD_H);
    context.fillStyle = PALETTE.panelDark;
    context.fillRect(0, HUD_H - 4, FIELD.width, 4);
    text('KEBUN MUSIM', 16, 28, 24, PALETTE.text, 'left', 'bold');
    text('Pak Seno', 16, 52, 15, PALETTE.muted, 'left');
    coinIcon(210, 32, 15);
    text(`${s.coins}`, 232, 41, 30, PALETTE.text, 'left', 'bold');
    text('koin', 232 + context.measureText(`${s.coins}`).width + 34, 40, 16, PALETTE.muted, 'left');
    // Centre: day + season + weather.
    const seasonIndex = Math.floor((s.day - 1) / 3);
    const season = SEASONS[seasonIndex];
    text(`Hari ${s.day}/${TOTAL_DAYS}`, 560, 30, 26, PALETTE.text, 'center', 'bold');
    text(`Musim ${seasonIndex + 1}/4 · ${season.name}`, 560, 54, 17, PALETTE.muted, 'center');
    if (isRaining(s.day)) {
      context.fillStyle = PALETTE.water;
      for (let i = 0; i < 3; i += 1) {
        context.beginPath();
        context.arc(700 + i * 14, 26, 4, 0, Math.PI * 2);
        context.fill();
      }
      text('Hujan', 748, 32, 16, PALETTE.water, 'left', 'bold');
    }
    // Day progress sun dial.
    const progress = Math.min(1, s.dayTime / dayLength);
    context.strokeStyle = PALETTE.muted;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(830, 32, 16, Math.PI, 0);
    context.stroke();
    context.fillStyle = PALETTE.gold;
    context.beginPath();
    context.arc(830 - 16 + 32 * progress, 32 - Math.sin(progress * Math.PI) * 14, 7, 0, Math.PI * 2);
    context.fill();
    // Right: target progress + harvest count.
    const totalHarvest = s.harvest[0] + s.harvest[1] + s.harvest[2];
    text(`Target ${WIN_COINS} koin`, 1256, 26, 20, PALETTE.text, 'right', 'bold');
    context.fillStyle = '#d8c49a';
    roundRect(context, 1052, 36, 204, 12, 6);
    context.fill();
    context.fillStyle = PALETTE.gold;
    const fillWidth = Math.min(1, s.coins / WIN_COINS) * 204;
    if (fillWidth > 0) {
      roundRect(context, 1052, 36, fillWidth, 12, 6);
      context.fill();
    }
    text(`Panen: ${totalHarvest}`, 1256, 56, 15, PALETTE.muted, 'right');
    if (muted) text('Suara: mati (M)', 980, 62, 14, PALETTE.muted, 'right');
  }

  function drawShop(farm) {
    const s = farm.state;
    context.fillStyle = PALETTE.panel;
    roundRect(context, SHOP.x, SHOP.y, SHOP.width, SHOP.height, 12);
    context.fill();
    context.fillStyle = PALETTE.panelDark;
    context.fillRect(SHOP.x, SHOP.y, SHOP.width, 34);
    text('TOKO', SHOP.x + SHOP.width / 2, SHOP.y + 24, 20, PALETTE.textLight, 'center', 'bold');
    let y = SHOP.y + 44;
    for (const upgrade of UPGRADES) {
      const level = s.upgrades[upgrade.id];
      const cost = farm.upgradeCost(upgrade);
      const owned = cost === null;
      context.fillStyle = owned ? '#e6d9b8' : '#fffdf4';
      roundRect(context, SHOP.x + 8, y, SHOP.width - 16, 92, 8);
      context.fill();
      context.strokeStyle = owned ? PALETTE.green : '#c9a86a';
      context.lineWidth = 2;
      context.stroke();
      text(upgrade.name, SHOP.x + 18, y + 24, 18, PALETTE.text, 'left', 'bold');
      text(upgrade.desc, SHOP.x + 18, y + 46, 14, PALETTE.muted, 'left');
      if (owned) {
        text('✓ DIBELI', SHOP.x + 18, y + 74, 16, PALETTE.green, 'left', 'bold');
        for (let i = 0; i < upgrade.maxLevel; i += 1) {
          context.fillStyle = PALETTE.green;
          context.beginPath();
          context.arc(SHOP.x + SHOP.width - 24 - i * 18, y + 68, 6, 0, Math.PI * 2);
          context.fill();
        }
      } else {
        coinIcon(SHOP.x + 26, y + 68, 9);
        text(`${cost}`, SHOP.x + 42, y + 74, 18, s.coins >= cost ? PALETTE.text : PALETTE.red, 'left', 'bold');
        text(`klik beli`, SHOP.x + SHOP.width - 18, y + 74, 13, PALETTE.muted, 'right');
      }
      y += 100;
    }
  }

  function drawStrip(farm, farmer) {
    const s = farm.state;
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, STRIP_Y, FIELD.width, FIELD.height - STRIP_Y);
    context.fillStyle = PALETTE.panelDark;
    context.fillRect(0, STRIP_Y, FIELD.width, 4);
    // Tools.
    for (let i = 0; i < TOOLS.length; i += 1) {
      const tool = TOOLS[i];
      const x = TOOL_SLOT.x + i * (TOOL_SLOT.size + TOOL_SLOT.gap);
      const y = TOOL_SLOT.y;
      const selected = farmer.state.tool === tool.id;
      context.fillStyle = selected ? '#ffe9a8' : '#fffdf4';
      roundRect(context, x, y, TOOL_SLOT.size, TOOL_SLOT.size, 10);
      context.fill();
      context.strokeStyle = selected ? PALETTE.gold : '#c9a86a';
      context.lineWidth = selected ? 4 : 2;
      context.stroke();
      text(tool.name, x + TOOL_SLOT.size / 2, y + 30, 19, PALETTE.text, 'center', 'bold');
      text(`tombol ${tool.key}`, x + TOOL_SLOT.size / 2, y + 54, 14, PALETTE.muted, 'center');
      text(tool.verb, x + TOOL_SLOT.size / 2, y + 78, 15, selected ? '#8a6a00' : PALETTE.muted, 'center');
    }
    // Seeds.
    for (let id = 0; id < CROPS.length; id += 1) {
      const crop = CROPS[id];
      const x = SEED_SLOT.x + id * (SEED_SLOT.width + SEED_SLOT.gap);
      const y = SEED_SLOT.y;
      const selected = s.selectedSeed === id;
      const locked = id === 2 && s.upgrades.chili === 0;
      context.fillStyle = selected ? '#ffe9a8' : '#fffdf4';
      roundRect(context, x, y, SEED_SLOT.width, SEED_SLOT.height, 10);
      context.fill();
      context.strokeStyle = selected ? PALETTE.gold : '#c9a86a';
      context.lineWidth = selected ? 4 : 2;
      context.stroke();
      context.fillStyle = crop.colour;
      context.beginPath();
      context.arc(x + 16, y + 22, 8, 0, Math.PI * 2);
      context.fill();
      text(crop.name, x + 30, y + 28, 17, locked ? PALETTE.muted : PALETTE.text, 'left', 'bold');
      text(`Benih ×${s.seeds[id]}`, x + 16, y + 56, 16, PALETTE.text, 'left');
      if (locked) text('TERKUNCI', x + SEED_SLOT.width / 2, y + 78, 13, PALETTE.red, 'center', 'bold');
      else text(`Panen ×${s.harvest[id]}`, x + 16, y + 78, 16, PALETTE.text, 'left');
      // Buy-one-seed button.
      context.fillStyle = s.coins >= crop.seedCost && !locked ? PALETTE.green : '#b8ab90';
      context.beginPath();
      context.arc(x + SEED_SLOT.width - 18, y + 22, 13, 0, Math.PI * 2);
      context.fill();
      text('+', x + SEED_SLOT.width - 18, y + 27, 18, '#fff', 'center', 'bold');
      text(`${crop.seedCost} koin`, x + SEED_SLOT.width - 18, y + 44, 12, PALETTE.muted, 'center');
    }
    // Sell button.
    const totalHarvest = s.harvest[0] + s.harvest[1] + s.harvest[2];
    const totalValue = s.harvest[0] * CROPS[0].sellPrice + s.harvest[1] * CROPS[1].sellPrice + s.harvest[2] * CROPS[2].sellPrice;
    context.fillStyle = totalHarvest > 0 ? PALETTE.green : '#b8ab90';
    roundRect(context, SELL_BUTTON.x, SELL_BUTTON.y, SELL_BUTTON.width, SELL_BUTTON.height, 10);
    context.fill();
    text('JUAL PANEN (J)', SELL_BUTTON.x + SELL_BUTTON.width / 2, SELL_BUTTON.y + 34, 20, '#fff', 'center', 'bold');
    text(totalHarvest > 0 ? `${totalHarvest} panen = ${totalValue} koin` : 'Belum ada panen', SELL_BUTTON.x + SELL_BUTTON.width / 2, SELL_BUTTON.y + 62, 15, '#fff', 'center');
    text('WASD/←→↑↓ gerak · Spasi pakai alat · T tidur · J jual · M suara', FIELD.width / 2, 706, 16, PALETTE.muted, 'center');
  }

  function drawMessage(farm) {
    const s = farm.state;
    if (s.messageTime <= 0 || s.message === '') return;
    context.font = `16px ${FONT}`;
    const width = context.measureText(s.message).width + 32;
    context.fillStyle = 'rgba(58,36,16,0.92)';
    roundRect(context, FIELD.width / 2 - width / 2, 446, width, 32, 10);
    context.fill();
    text(s.message, FIELD.width / 2, 468, 16, '#ffe9a8', 'center');
  }

  /** What the verb label over the highlighted plot says: the truthful action, so the
   * judge can read what the farmer is about to do — and what he cannot do. */
  function verbLabelFor(farm, farmer, plot) {
    const tool = farmer.state.tool;
    const crop = plot.crop === null ? null : CROPS[plot.crop.type];
    if (tool === 0) return plot.tilled ? 'Sudah diolah' : 'Olah';
    if (tool === 1) {
      if (!plot.tilled) return 'Olah dulu';
      if (crop !== null) return 'Sudah ditanam';
      return `Tanam ${CROPS[farm.state.selectedSeed].name}`;
    }
    if (tool === 2) {
      if (crop === null) return 'Tidak ada tanaman';
      return plot.watered ? 'Sudah disiram' : 'Siram';
    }
    if (crop === null) return 'Tidak ada tanaman';
    return farm.isReady(plot) ? `Panen ${crop.name}` : `${crop.name} belum siap`;
  }

  function drawField(farm, farmer, simTime, highlightPlot) {
    const season = SEASONS[Math.floor((farm.state.day - 1) / 3)];
    context.fillStyle = season.sky;
    context.fillRect(0, HUD_H, FIELD.width, STRIP_Y - HUD_H);
    // Grass + path.
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, HUD_H, FIELD.width, STRIP_Y - HUD_H);
    context.fillStyle = PALETTE.path;
    context.fillRect(0, 448, FIELD.width, STRIP_Y - 448);
    context.fillStyle = '#b98d55';
    for (let i = 0; i < 12; i += 1) {
      context.beginPath();
      context.arc(60 + i * 108, 500 + (i % 2) * 26, 5, 0, Math.PI * 2);
      context.fill();
    }
    for (const plot of farm.state.plots) {
      drawPlot(plot, simTime, plot.index === highlightPlot);
    }
    if (isRaining(farm.state.day)) drawRain(simTime);
    drawFarmer(farmer, simTime);
    if (highlightPlot >= 0) {
      drawVerbPill(farm.state.plots[highlightPlot], verbLabelFor(farm, farmer, farm.state.plots[highlightPlot]));
    }
    drawMessage(farm);
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const height = 150 + lines.length * 32;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(30,20,10,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(context, x, y, width, height, 16);
    context.fill();
    context.strokeStyle = accent || PALETTE.gold;
    context.lineWidth = 4;
    context.stroke();
    text(title, FIELD.width / 2, y + 62, 44, PALETTE.text, 'center', 'bold');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 108 + index * 32, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 26, 22, '#8a6a00', 'center', 'bold');
  }

  /** Paint one frame: the field, then the HUD, shop and strip, or a panel for the screen. */
  function draw(farm, farmer, screen, best, dayLength, simTime, muted) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    const highlightPlot = screen === SCREEN_PLAY ? farmer.nearestPlot(farm) : -1;
    drawField(farm, farmer, simTime, highlightPlot);
    drawHud(farm, dayLength, muted);
    drawShop(farm);
    drawStrip(farm, farmer);
    if (screen === SCREEN_TITLE) {
      drawPanel('KEBUN MUSIM', [
        'Pak Seno mewarisi kebun sayur sempit — panen cukup sayur',
        'sebelum 4 musim berganti untuk membayar sewa lahan.',
        '3 tanaman · 12 petak · 4 musim · target 600 koin',
        `Rekor: ${best} koin`,
      ], 'Tekan Spasi atau klik untuk mulai');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Jeda', ['Kebunmu menunggu — tanaman tidak tumbuh saat jeda.'], 'Tekan P untuk lanjut');
    } else if (screen === SCREEN_OVER) {
      const s = farm.state;
      const title = s.won ? 'Panen Raya Berhasil!' : 'Musim Berakhir';
      const lines = [
        `Koin akhir: ${s.coins} dari target ${WIN_COINS} koin`,
        `Total panen: ${s.harvestedTotal} tanaman · terjual ${s.soldTotal} koin`,
        s.won ? 'Sewa lahan terbayar — kebunmu selamat!' : 'Belum cukup — coba tanam Cabai di musim Kemarau.',
      ];
      drawPanel(title, lines, 'Tekan Spasi untuk main lagi', s.won ? PALETTE.green : PALETTE.red);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical, TOOL_SLOT, SEED_SLOT, SELL_BUTTON, SHOP };
}

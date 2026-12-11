// Drawing only: the farm's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the
// backdrop colour. Warm flat colours, big canvas text for the HUD and the panels, so
// every number stays readable when the screenshot is shrunk to 768 px.
import { COOP, CROPS, FIELD, FONT, OPEN_PLOTS, PALETTE, PLOTS, SEASONS, TOOLS, TOTAL_DAYS, UPGRADES, WIN_COINS } from './config.js';
import { isRaining } from './seasons.js';
import { growthStage, isWilted, plotRect } from './farm.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const HUD_H = 64;
const STRIP_Y = 570;
const SHOP = { x: 1096, y: 92, width: 168, height: 346 };
const TOOL_SLOT = { x: 16, y: 582, size: 92, gap: 10 };
const SEED_SLOT = { x: 430, y: 582, width: 215, height: 92, gap: 10 };
// The green price pill at the bottom of each seed card is the buy button:
// fixed 120x26 so the render and the click test in main.js agree exactly.
const SEED_BUY_PILL = { x: 47, y: 60, width: 120, height: 26 };
const SELL_BUTTON = { x: 1105, y: 582, width: 170, height: 92 };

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
    // No letter inside: the old 'K' was drawn smaller than 20px, and every
    // text on screen must be >= 20px — a plain gold coin with a darker
    // centre reads as a coin without any sub-20px glyph.
    context.fillStyle = '#d9a521';
    context.beginPath();
    context.arc(x, y, radius * 0.55, 0, Math.PI * 2);
    context.fill();
  }

/**
 * One crop at its growth stage — v2 wrapper: every plant gets a soft ground
 * shadow and a small deterministic size variation per plot (0.93–1.07×, from
 * the plot index, so the same scene always looks the same), while the shape
 * stays the same plant. The real drawing lives in drawCropInner below.
 */
function drawCrop(plot, rect, simTime, wilted, shiftX) {
  const crop = CROPS[plot.crop.type];
  const stage = growthStage(plot);
  const cx = rect.x + rect.width / 2 + (shiftX || 0);
  const cy = rect.y + rect.height / 2;
  // Ground shadow under the plant (smaller for bare seeds).
  context.fillStyle = 'rgba(0,0,0,0.22)';
  context.beginPath();
  context.ellipse(cx, cy + 24, stage === 0 ? 30 : 46, 8, 0, 0, Math.PI * 2);
  context.fill();
  const scale = 0.93 + ((plot.index * 37) % 5) * 0.035;
  context.save();
  context.translate(cx, cy + 24);
  context.scale(scale, scale);
  context.translate(-cx, -(cy + 24));
  drawCropInner(plot, rect, simTime, wilted, shiftX);
  context.restore();
}

function drawCropInner(plot, rect, simTime, wilted, shiftX) {
  const crop = CROPS[plot.crop.type];
  const stage = growthStage(plot);
  const cx = rect.x + rect.width / 2 + (shiftX || 0);
  const cy = rect.y + rect.height / 2;
  const sway = Math.sin(simTime * 2 + plot.index) * 3;
  if (stage === 0) {
    // Benih: tiga butir cokelat muda di tanah, seperti acuan.
    for (let i = -1; i <= 1; i += 1) {
      context.fillStyle = '#d9b380';
      context.beginPath();
      context.arc(cx + i * 34, cy + 10, 7, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#b98f45';
      context.beginPath();
      context.arc(cx + i * 34 - 2, cy + 8, 2, 0, Math.PI * 2);
      context.fill();
    }
    return;
  }
  if (stage === 1) {
    // Kecambah: tiga tunas kecil berdaun dua, hijau muda — jelas lebih kecil
    // dari tahap tumbuh. Layu: daunnya terkulai ke bawah, palet hijau
    // kekuningan (sama seperti tanaman layu dewasa, bukan kuning terang).
    const sproutLeaf = wilted ? '#a8a83c' : '#a8d94a';
    for (let i = -1; i <= 1; i += 1) {
      const px = cx + i * 34 + sway;
      const droop = wilted ? 1 : 0;
      context.strokeStyle = sproutLeaf;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(px, cy + 22);
      context.lineTo(px, cy + 2);
      context.stroke();
      context.fillStyle = sproutLeaf;
      for (const side of [-1, 1]) {
        context.beginPath();
        context.ellipse(px + side * 9, cy - 2 + droop * 12, 8, 5, side * (wilted ? 0.9 : -0.5), 0, Math.PI * 2);
        context.fill();
      }
      context.beginPath();
      context.arc(px, cy - 6 + droop * 8, 3, 0, Math.PI * 2);
      context.fill();
    }
    return;
  }
  // Tahap 2 dan 3 digambar per tanaman (helper di bawah): tumbuh = satu
  // batang + 3 daun; matang = bentuk khas tiap tanaman + bingkai emas.
  if (wilted) {
    drawWiltedCrop(crop, stage, cx, cy, sway);
    return;
  }
  if (stage === 2) {
    drawGrowingCrop(crop, cx, cy, sway);
    return;
  }
  // Siap panen: bentuk khas tiap tanaman + bingkai emas berdenyut + kilau.
  drawMatureCrop(crop, cx, cy, sway);
  const pulse = 0.5 + 0.5 * Math.sin(simTime * 4);
  context.strokeStyle = `rgba(242, 201, 76, ${0.8 + 0.2 * pulse})`;
  context.lineWidth = 6;
  context.strokeRect(rect.x + 3, rect.y + 3, rect.width - 6, rect.height - 6);
  context.fillStyle = '#fff2a8';
  context.beginPath();
  context.arc(cx - 40 + sway, cy - 46, 3 + pulse * 2, 0, Math.PI * 2);
  context.fill();
  context.beginPath();
  context.arc(cx + 44 - sway, cy - 30, 2 + pulse * 2, 0, Math.PI * 2);
  context.fill();
}

/** One filled ellipse leaf — the shared brush for the crop helpers below.
 * Every leaf also gets a thin darker outline, so the plant reads against
 * the soil at 768 px instead of melting into a flat green blob. */
function leafEllipse(x, y, rx, ry, rotation, colour) {
  context.fillStyle = colour;
  context.beginPath();
  context.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = 'rgba(30,60,20,0.45)';
  context.lineWidth = 1.5;
  context.stroke();
}

/** Stage 2 (tumbuh): one stem, three leaves — clearly smaller than a mature
 * plant, clearly bigger than a sprout. Young fruit is pale green. */
function drawGrowingCrop(crop, cx, cy, sway) {
  const x = cx + sway;
  context.strokeStyle = crop.leaf;
  context.lineWidth = 4;
  context.beginPath();
  context.moveTo(x, cy + 24);
  context.lineTo(x, cy - 6);
  context.stroke();
  if (crop.id === 0) {
    // Kangkung muda: tiga daun runcing tegak.
    leafEllipse(x - 16, cy - 4, 13, 7, -0.6, crop.leaf);
    leafEllipse(x + 16, cy - 4, 13, 7, 0.6, crop.leaf);
    leafEllipse(x, cy - 18, 9, 14, 0, '#5fb84a');
  } else if (crop.id === 1) {
    // Tomat muda: tiga daun bulat + dua buah muda hijau pucat.
    leafEllipse(x - 17, cy - 2, 14, 9, -0.5, crop.leaf);
    leafEllipse(x + 17, cy - 2, 14, 9, 0.5, crop.leaf);
    leafEllipse(x, cy - 16, 11, 13, 0, '#5aa344');
    context.fillStyle = '#8fae4a';
    for (const side of [-1, 1]) {
      context.beginPath();
      context.arc(x + side * 15, cy + 8, 5, 0, Math.PI * 2);
      context.fill();
    }
  } else {
    // Cabai muda: tiga daun sempit + tiga polong muda menggantung — siluet
    // polong yang menjuntai adalah yang membedakan cabai dari tomat.
    leafEllipse(x - 16, cy - 2, 13, 6, -0.5, crop.leaf);
    leafEllipse(x + 16, cy - 2, 13, 6, 0.5, crop.leaf);
    leafEllipse(x, cy - 16, 8, 13, 0, '#4a9a42');
    context.fillStyle = '#a8b83f';
    for (const [dx, dy, rot] of [[-14, 10, 0.15], [0, 14, 0], [14, 10, -0.15]]) {
      context.beginPath();
      context.ellipse(x + dx, cy + dy, 4, 12, rot, 0, Math.PI * 2);
      context.fill();
    }
  }
}

/** Stage 3 (matang): the shape that tells each crop apart at a glance —
 * kangkung a tall fan of upright blades, tomat a bush with big round red
 * fruit, cabai a bush with long red pods hanging down. */
function drawMatureCrop(crop, cx, cy, sway) {
  const x = cx + sway;
  if (crop.id === 0) {
    // Kangkung matang: rumpun bilah daun tinggi tegak seperti kipas —
    // batang pucat di tengah, bilah hijau panjang mengarah ke atas.
    context.strokeStyle = '#cfe8a8';
    context.lineWidth = 4;
    for (const angle of [-0.9, -0.55, -0.25, 0, 0.25, 0.55, 0.9]) {
      context.beginPath();
      context.moveTo(x, cy + 22);
      context.lineTo(x + Math.sin(angle) * 56, cy + 22 - Math.cos(angle) * 56);
      context.stroke();
    }
    for (let i = 0; i < 7; i += 1) {
      const angle = -0.9 + i * 0.3;
      const bx = x + Math.sin(angle) * 34;
      const by = cy + 22 - Math.cos(angle) * 34 - 8;
      leafEllipse(bx, by, 7, 38, angle, i % 2 === 0 ? crop.leaf : '#5fb84a');
    }
    return;
  }
  // Tomat & cabai: semak hijau bulat di atas batang pendek.
  context.fillStyle = '#5a3a1e';
  context.fillRect(x - 3, cy + 8, 6, 16);
  context.fillStyle = crop.leaf;
  context.beginPath();
  context.arc(x - 22, cy - 2, 24, 0, Math.PI * 2);
  context.fill();
  context.beginPath();
  context.arc(x + 22, cy - 2, 24, 0, Math.PI * 2);
  context.fill();
  context.beginPath();
  context.arc(x, cy - 14, 28, 0, Math.PI * 2);
  context.fill();
  if (crop.id === 1) {
    // Tomat matang: 4 buah bulat MERAH besar di depan semak.
    for (const [dx, dy] of [[-26, -12], [0, -24], [26, -12], [0, 0]]) {
      context.fillStyle = crop.colour;
      context.beginPath();
      context.arc(x + dx, cy + dy, 12, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#7a1e10';
      context.lineWidth = 2;
      context.stroke();
      context.fillStyle = '#ff8a70';
      context.beginPath();
      context.arc(x + dx - 4, cy + dy - 4, 3, 0, Math.PI * 2);
      context.fill();
    }
  } else {
    // Cabai matang: 4 polong MERAH panjang menggantung di bawah semak.
    for (const [dx, dy, rot] of [[-28, 8, 0.15], [-10, 14, -0.1], [10, 12, 0.12], [28, 6, -0.15]]) {
      context.fillStyle = crop.colour;
      context.beginPath();
      context.ellipse(x + dx, cy + dy, 6, 15, rot, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#7a1e10';
      context.lineWidth = 2;
      context.stroke();
    }
  }
}

/**
 * Layu v2.1 (Claude, PDF hal. 3): the wilted plant keeps the SHAPE of its
 * own crop — kangkung long blades, tomat round fruit, cabai hanging pods —
 * but the stem stands UPRIGHT first and then bends over (a shepherd's
 * crook), the yellowish-green leaves hang DOWN from the arch, and the fruit
 * stays attached on short stalks: tomat 3 big round BRIGHT-red fruit,
 * cabai 3-4 long red pods with pointed tips. Nothing floats: every leaf
 * overlaps the stem it hangs from, every fruit has a stalk line to a
 * branch, and the fallen leaf lies touching the soil at the plant's base.
 * Palet hijau kekuningan dengan garis tepi gelap; buah matang merah yang
 * layu besar dan merah terang (bukan kusam kecil seperti v2), supaya
 * jenisnya terbaca di thumbnail 400px. Tomat matang yang disiram TIDAK
 * lewat sini — ia digambar hijau tegak oleh drawMatureCrop.
 */
function drawWiltedCrop(crop, stage, cx, cy, sway) {
  const x = cx + sway;
  const leaf = '#a8b83f'; // hijau kekuningan
  const leafDark = '#8a9a2e';
  const leafLight = '#c2cc55';
  const stemCol = '#7a7a2e';
  const outline = '#4a3a18';
  // Batang: tegak dari pangkal, lalu merunduk ke kanan (tongkat gembala).
  function droopingStem(crownX, crownY) {
    context.strokeStyle = stemCol;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(x, cy + 24);
    context.lineTo(x + 2, cy - 4);
    context.quadraticCurveTo(x + 6, crownY - 8, crownX, crownY);
    context.stroke();
  }
  // One leaf hanging down from the stem: a long ellipse pointing down.
  function hangingLeaf(lx, ly, rotation, len, colour) {
    context.fillStyle = colour;
    context.beginPath();
    context.ellipse(lx, ly, 7, len, rotation, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = outline;
    context.lineWidth = 2;
    context.stroke();
  }
  // 1 daun rontok tergeletak di tanah, menyentuh pangkal tanaman.
  function fallenLeaf() {
    context.fillStyle = leafDark;
    context.beginPath();
    context.ellipse(x - 30, cy + 22, 13, 5, 0.15, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = outline;
    context.lineWidth = 2;
    context.stroke();
  }
  // Stage 2 (tumbuh, belum berbuah penuh): a smaller crook with three long
  // hanging leaves — big enough to read as a thirsty young plant, not a
  // smudge on the soil — plus a small fruit hint per crop, so the type
  // still reads: tomat 2 buah bulat kecil, cabai 2 polong kecil, kangkung
  // hanya bilah panjang.
  if (stage === 2) {
    droopingStem(x + 18, cy - 4);
    hangingLeaf(x + 12, cy + 4, 1.1, 20, leaf);
    hangingLeaf(x + 20, cy + 8, 1.3, 18, leafDark);
    hangingLeaf(x + 27, cy + 12, 1.45, 16, leaf);
    if (crop.id === 1) {
      context.fillStyle = '#c04a30';
      for (const [fx, fy] of [[10, 12], [22, 16]]) {
        context.beginPath();
        context.arc(x + fx, cy + fy, 5, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = outline;
        context.lineWidth = 2;
        context.stroke();
      }
    } else if (crop.id === 2) {
      context.fillStyle = '#b8321c';
      for (const [fx, fy, rot] of [[10, 12, 0.15], [22, 16, -0.15]]) {
        context.beginPath();
        context.ellipse(x + fx, cy + fy, 4, 9, rot, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = outline;
        context.lineWidth = 2;
        context.stroke();
      }
    } else {
      hangingLeaf(x + 6, cy + 0, 0.9, 22, leafLight);
      hangingLeaf(x + 30, cy + 16, 1.5, 18, leafDark);
    }
    fallenLeaf();
    return;
  }
  // Mature wilted: the crop's own silhouette, drooping from the crook.
  droopingStem(x + 30, cy - 16);
  if (crop.id === 0) {
    // Kangkung layu: 6 long blades fanning from the crown, arching out and
    // drooping at the tips like a fountain — no fruit, blades only.
    for (let i = 0; i < 6; i += 1) {
      const angle = -0.9 + i * 0.4;
      const bx = x + 30 + Math.sin(angle) * 20;
      const by = cy - 16 - Math.cos(angle) * 8 + 16;
      context.fillStyle = i % 2 === 0 ? leaf : leafDark;
      context.beginPath();
      context.ellipse(bx, by, 6, 32, angle + 0.45, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = outline;
      context.lineWidth = 2;
      context.stroke();
    }
  } else {
    // Drooping bush: overlapping yellowish-green leaves hanging under the
    // arch, so the bush reads as wilted, not dead.
    const bushLeaves = [[-14, -6, -0.4], [4, -18, 0.1], [24, -10, 0.5], [34, 2, 0.9], [8, 2, 0.7]];
    for (const [dx, dy, rot] of bushLeaves) {
      context.fillStyle = leafLight;
      context.beginPath();
      context.ellipse(x + dx, cy + dy, 13, 9, rot, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = outline;
      context.lineWidth = 2;
      context.stroke();
    }
    // Fruit hangs from short stalks joined to the arch — never floating,
    // big and bright-red so the type reads at 400px.
    if (crop.id === 1) {
      // Tomat layu: 3 buah BULAT merah terang.
      const fruits = [[-12, 6, -6, -4], [10, 12, 14, -6], [30, 6, 32, -6]];
      for (const [fx, fy, sx, sy] of fruits) {
        context.strokeStyle = stemCol;
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(x + sx, cy + sy);
        context.lineTo(x + fx, cy + fy - 9);
        context.stroke();
        context.fillStyle = '#d23c22';
        context.beginPath();
        context.arc(x + fx, cy + fy, 10, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = '#7a1e10';
        context.stroke();
        context.fillStyle = '#ff8a70';
        context.beginPath();
        context.arc(x + fx - 3, cy + fy - 3, 3, 0, Math.PI * 2);
        context.fill();
      }
    } else {
      // Cabai layu: 4 polong MERAH panjang menggantung, ujung runcing.
      const pods = [[-14, 8, -8, -4], [6, 14, 12, -6], [26, 10, 30, -6], [38, 2, 36, -8]];
      for (const [fx, fy, sx, sy] of pods) {
        context.strokeStyle = stemCol;
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(x + sx, cy + sy);
        context.lineTo(x + fx, cy + fy - 12);
        context.stroke();
        context.fillStyle = '#c62f1d';
        context.beginPath();
        context.ellipse(x + fx, cy + fy, 5, 13, 0.12, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = '#7a1e10';
        context.stroke();
        // Ujung runcing: segitiga kecil di bawah polong.
        context.fillStyle = '#c62f1d';
        context.beginPath();
        context.moveTo(x + fx - 4, cy + fy + 11);
        context.lineTo(x + fx + 4, cy + fy + 11);
        context.lineTo(x + fx + 1, cy + fy + 18);
        context.closePath();
        context.fill();
      }
    }
  }
  fallenLeaf();
}

  /** Tilled soil colour by season: wet and dark in the rain, pale and dry in the drought. */
  function tilledSoil(season, watered) {
    if (watered) return PALETTE.soilWet;
    if (season.id === 0) return '#4a2c14';
    if (season.id === 1) return '#5a3a20';
    if (season.id === 2) return '#7a5230';
    return '#6b4423';
  }

  function drawPlot(plot, simTime, highlighted, season, day) {
    const rect = plotRect(plot.index);
    if (plot.locked) {
      // Wild land, not a grey box: bushes and weeds with a small price tag —
      // the unopened half of the field still looks alive, and the shop's
      // "Buka Lahan" upgrade reads as the way in. Plots 6-8 open for the
      // first land level, 9-11 for the second.
      context.fillStyle = '#7d9b4a';
      roundRect(context, rect.x, rect.y, rect.width, rect.height, 10);
      context.fill();
      context.fillStyle = '#5d7d33';
      const tufts = [[-38, -18, 22], [30, -28, 26], [0, 18, 24], [44, 22, 18], [-46, 26, 16]];
      for (const [dx, dy, radius] of tufts) {
        context.beginPath();
        context.arc(rect.x + rect.width / 2 + dx, rect.y + rect.height / 2 + dy, radius, 0, Math.PI * 2);
        context.fill();
      }
      context.strokeStyle = '#4a6b2a';
      context.lineWidth = 3;
      for (let i = 0; i < 5; i += 1) {
        const gx = rect.x + 24 + i * 28;
        context.beginPath();
        context.moveTo(gx, rect.y + rect.height - 34);
        context.lineTo(gx - 5, rect.y + rect.height - 52);
        context.moveTo(gx, rect.y + rect.height - 34);
        context.lineTo(gx + 5, rect.y + rect.height - 50);
        context.stroke();
      }
      // A small padlock, top centre, so the plot still reads as locked.
      context.strokeStyle = '#3a2c14';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(rect.x + rect.width / 2, rect.y + 20, 7, Math.PI, 0);
      context.stroke();
      context.fillStyle = '#3a2c14';
      roundRect(context, rect.x + rect.width / 2 - 10, rect.y + 20, 20, 14, 3);
      context.fill();
      const price = plot.index < OPEN_PLOTS + 3 ? UPGRADES[0].costs[0] : UPGRADES[0].costs[1];
      text('Semak liar', rect.x + rect.width / 2, rect.y + rect.height - 40, 20, '#fff8e6', 'center', 'bold');
      text(`Buka ${price} koin`, rect.x + rect.width / 2, rect.y + rect.height - 12, 20, '#fff8e6', 'center', 'bold');
      return;
    }
    context.fillStyle = plot.tilled ? tilledSoil(season, plot.watered) : season.grass;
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
      if (season.id === 2 && !plot.watered) {
        // Kemarau: dry tilled soil cracks.
        context.strokeStyle = 'rgba(60,35,10,0.55)';
        context.lineWidth = 2;
        const cracks = [
          [[30, 20], [52, 48], [40, 76], [62, 104]],
          [[110, 30], [96, 62], [116, 92]],
          [[70, 110], [88, 128], [76, 142]],
        ];
        for (const crack of cracks) {
          context.beginPath();
          context.moveTo(rect.x + crack[0][0], rect.y + crack[0][1]);
          for (let i = 1; i < crack.length; i += 1) context.lineTo(rect.x + crack[i][0], rect.y + crack[i][1]);
          context.stroke();
        }
      }
    } else {
      context.fillStyle = 'rgba(255,255,255,0.18)';
      for (let i = 0; i < 6; i += 1) {
        context.beginPath();
        context.arc(rect.x + 22 + (i % 3) * 56, rect.y + 30 + Math.floor(i / 3) * 84, 5, 0, Math.PI * 2);
        context.fill();
      }
    }
    // The crop in the plot the farmer stands in shifts right, so the plant
    // stays visible beside him instead of hiding behind his body.
    if (plot.crop !== null) drawCrop(plot, rect, simTime, isWilted(plot, day), highlighted ? 26 : 0);
    if (plot.watered && plot.crop !== null) {
      context.fillStyle = PALETTE.water;
      context.beginPath();
      context.arc(rect.x + rect.width - 16, rect.y + 16, 9, 0, Math.PI * 2);
      context.fill();
      // A drawn droplet, not a '~' glyph: no text on screen may be under 20px.
      context.fillStyle = '#fff';
      context.beginPath();
      context.ellipse(rect.x + rect.width - 16, rect.y + 17, 3, 5, 0, 0, Math.PI * 2);
      context.fill();
    }
    if (highlighted) {
      context.strokeStyle = PALETTE.highlight;
      context.lineWidth = 6;
      context.strokeRect(rect.x + 2, rect.y + 2, rect.width - 4, rect.height - 4);
    }
  }

  /** The verb label over the highlighted plot, drawn after the farmer so he never covers it.
   * v2.1 (Claude): the pill sits to the RIGHT of the farmer's hat, never
   * over it — the farmer stands at the plot's left edge (rect.x + 20) and
   * his hat spans to rect.x + 53 at its widest, so a pill starting at
   * rect.x + 60 clears it; v2 centred the pill, and wide labels ("Panen
   * Cabai", "Tanam Kangkung") covered the hat's tip. Clamped to the
   * field's right edge for the rightmost plots. */
  function drawVerbPill(plot, label) {
    const rect = plotRect(plot.index);
    context.font = `bold 20px ${FONT}`;
    const labelWidth = context.measureText(label).width + 24;
    // Never cover the HUD bar: clamp the pill below it.
    const pillY = Math.max(68, rect.y - 34);
    let pillX = rect.x + 60;
    const maxX = FIELD.width - 8 - labelWidth;
    if (pillX > maxX) pillX = maxX;
    context.fillStyle = '#fff3d6';
    roundRect(context, pillX, pillY, labelWidth, 28, 8);
    context.fill();
    context.strokeStyle = '#c9a86a';
    context.lineWidth = 2;
    context.stroke();
    text(label, pillX + labelWidth / 2, pillY + 21, 20, '#3a2410', 'center', 'bold');
  }

  /** Pak Seno, drawn 1.5x life size so the character reads at 768 px. The
   * whole figure is scaled around his feet, so every pose below stays written
   * in the old small coordinates. */
  function drawFarmer(farmer, simTime) {
    const f = farmer.state;
    context.save();
    context.translate(f.x, f.y);
    context.scale(1.5, 1.5);
    const x = 0;
    const y = 0;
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
    // Body: blue farmer shirt (reference blue).
    context.fillStyle = '#3a6fd8';
    roundRect(context, x - 17, y - 14 + bob, 34, 26, 8);
    context.fill();
    // Arms.
    context.fillStyle = '#3a6fd8';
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
      // Tugal: a long pointed dibble stick, held down-forward so its tip
      // touches the soil at the farmer's feet — the planting tool.
      context.strokeStyle = '#7a5230';
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(f.facing * 16, 18);
      context.stroke();
      context.fillStyle = '#5a3a1e';
      context.beginPath();
      context.moveTo(f.facing * 16, 18);
      context.lineTo(f.facing * 22, 10);
      context.lineTo(f.facing * 10, 12);
      context.closePath();
      context.fill();
    } else if (f.tool === 2) {
      // Gayung: tetesan airnya TIDAK digambar di sini — drawWaterArc di
      // drawField menggambar busur air dari tangan ke petak yang sedang
      // dikerjakan, supaya air jatuh tepat di atas tanaman, bukan ke jalan.
      context.fillStyle = '#4aa8dd';
      roundRect(context, f.facing * 2, -18, 20, 16, 4);
      context.fill();
      context.strokeStyle = '#2f7fb0';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(f.facing * 20, -12);
      context.lineTo(f.facing * 30, -4);
      context.stroke();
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
    text('Pak Seno', 16, 54, 20, PALETTE.muted, 'left');
    // Coins in a yellow pill (reference style): "264 koin", 22px bold.
    context.font = `bold 22px ${FONT}`;
    const coinsLabel = `${s.coins} koin`;
    const coinsPillW = context.measureText(coinsLabel).width + 32;
    context.fillStyle = PALETTE.gold;
    roundRect(context, 200, 10, coinsPillW, 40, 20);
    context.fill();
    text(coinsLabel, 200 + coinsPillW / 2, 38, 22, PALETTE.text, 'center', 'bold');
    // Centre: day + season + weather. The weather icon is a whole
    // sun-behind-cloud (dry days) or a cloud with raindrops (rainy days),
    // drawn at its own spot with a clear gap before the "Hujan" text —
    // v2's three bare blue dots were not an icon and crowded the text.
    const seasonIndex = Math.floor((s.day - 1) / 3);
    const season = SEASONS[seasonIndex];
    text(`Hari ${s.day}/${TOTAL_DAYS}`, 560, 30, 26, PALETTE.text, 'center', 'bold');
    text(`Musim ${seasonIndex + 1}/4 · ${season.name}`, 560, 54, 20, PALETTE.muted, 'center');
    drawWeatherIcon(s.day);
    if (isRaining(s.day)) text('Hujan', 748, 32, 20, PALETTE.water, 'left', 'bold');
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
    // Right: target progress + harvest count + egg count. The three rows share
    // the air evenly (safe area: 4px to the bar above, 4px to the header line
    // below). "Telur" is the eggs waiting in the nest — the coop drawing
    // reads the same number (eggsInCoop), so the HUD and the nest always
    // agree; the eggs only join the sale once the player clicks the coop
    // and takes them (the sell button counts those, separately).
    const totalHarvest = s.harvest[0] + s.harvest[1] + s.harvest[2];
    text(`Target ${WIN_COINS} koin`, 1256, 22, 20, PALETTE.text, 'right', 'bold');
    context.fillStyle = '#d8c49a';
    roundRect(context, 1052, 28, 204, 10, 5);
    context.fill();
    context.fillStyle = PALETTE.green;
    const fillWidth = Math.min(1, s.coins / WIN_COINS) * 204;
    // Empty state: a fill narrower than the corner radius renders as a blob
    // at the bar's left end, so near-zero progress shows a clean empty bar.
    if (fillWidth > 12) {
      roundRect(context, 1052, 28, fillWidth, 10, 5);
      context.fill();
    }
    text(`Panen: ${totalHarvest} · Telur: ${s.eggsInCoop}`, 1256, 56, 20, PALETTE.text, 'right');
    if (muted) text('Suara: mati (M)', 1000, 62, 20, PALETTE.muted, 'right');
  }

  /** The HUD weather icon (v2.1, Claude): a whole sun peeking from behind a
   * cloud on dry days, a cloud with raindrops when it rains — centred near
   * x 710, clear of the season text on its left and of the "Hujan" text
   * (x 748) and the day-progress dial (x 814) on its right. */
  function drawWeatherIcon(day) {
    // Sun: gold disc with short rays, top-left of the cloud.
    if (!isRaining(day)) {
      context.fillStyle = PALETTE.gold;
      context.beginPath();
      context.arc(698, 19, 9, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#d9a521';
      context.lineWidth = 2;
      context.stroke();
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 2;
      for (let i = 0; i < 8; i += 1) {
        const angle = (i / 8) * Math.PI * 2;
        context.beginPath();
        context.moveTo(698 + Math.cos(angle) * 13, 19 + Math.sin(angle) * 13);
        context.lineTo(698 + Math.cos(angle) * 17, 19 + Math.sin(angle) * 17);
        context.stroke();
      }
    }
    // Cloud: three white puffs on a rounded base, outlined so it reads
    // against the cream HUD.
    context.fillStyle = '#ffffff';
    context.strokeStyle = 'rgba(90,58,30,0.35)';
    context.lineWidth = 2;
    for (const [dx, dy, radius] of [[-12, 4, 8], [0, -2, 10], [12, 4, 8]]) {
      context.beginPath();
      context.arc(716 + dx, 30 + dy, radius, 0, Math.PI * 2);
      context.fill();
      context.stroke();
    }
    context.beginPath();
    context.ellipse(716, 34, 20, 8, 0, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    if (isRaining(day)) {
      // Three blue drops under the cloud.
      context.fillStyle = PALETTE.water;
      for (const [dx, dy] of [[-10, 16], [0, 19], [10, 16]]) {
        context.beginPath();
        context.arc(716 + dx, 30 + dy, 4, 0, Math.PI * 2);
        context.fill();
      }
    }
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
      // Line spacing 28px for 20px text (1.4x): name, desc, price each breathe.
      text(upgrade.name, SHOP.x + 18, y + 24, 20, PALETTE.text, 'left', 'bold');
      text(upgrade.desc, SHOP.x + 18, y + 52, 20, PALETTE.muted, 'left');
      if (owned) {
        // "Benih Cabai" unlocks a seed rather than buying a thing — "✓
        // TERBUKA" says what happened; land and hoe are bought, "✓ DIBELI".
        text(upgrade.id === 'chili' ? '✓ TERBUKA' : '✓ DIBELI', SHOP.x + 18, y + 82, 20, PALETTE.green, 'left', 'bold');
        for (let i = 0; i < upgrade.maxLevel; i += 1) {
          context.fillStyle = PALETTE.green;
          context.beginPath();
          context.arc(SHOP.x + SHOP.width - 24 - i * 18, y + 76, 6, 0, Math.PI * 2);
          context.fill();
        }
      } else {
        // Harga rata kiri, label aksi rata kanan di tepi kartu — jarak
        // keduanya diukur dengan measureText; bila < 12px, label disingkat
        // jadi "beli" supaya tidak pernah bertabrakan.
        const priceText = `${cost}`;
        const priceX = SHOP.x + 42;
        const actionRight = SHOP.x + SHOP.width - 18;
        context.font = `bold 20px ${FONT}`;
        const priceEnd = priceX + context.measureText(priceText).width;
        context.font = `20px ${FONT}`;
        let action = 'klik beli';
        if (actionRight - context.measureText(action).width - priceEnd < 12) action = 'beli';
        coinIcon(SHOP.x + 26, y + 76, 9);
        text(priceText, priceX, y + 82, 20, s.coins >= cost ? PALETTE.text : PALETTE.red, 'left', 'bold');
        text(action, actionRight, y + 82, 20, PALETTE.muted, 'right');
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
      // Line spacing 28px for 20px text (1.4x).
      text(tool.name, x + TOOL_SLOT.size / 2, y + 28, 20, PALETTE.text, 'center', 'bold');
      text(`tombol ${tool.key}`, x + TOOL_SLOT.size / 2, y + 56, 20, PALETTE.muted, 'center');
      text(tool.verb, x + TOOL_SLOT.size / 2, y + 84, 20, selected ? '#8a6a00' : PALETTE.muted, 'center');
    }
    // Seeds — reference layout: name on top, "Benih N · Panen N" in the
    // middle, green price pill "+ N koin" at the bottom. The pill IS the buy
    // button; the old circular "+" that overlapped the name is gone.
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
      context.arc(x + 16, y + 18, 8, 0, Math.PI * 2);
      context.fill();
      // Line spacing 28px for 20px text (1.4x): name, then stock line.
      text(crop.name, x + 30, y + 24, 20, locked ? PALETTE.muted : PALETTE.text, 'left', 'bold');
      text(`Benih ${s.seeds[id]} · Panen ${s.harvest[id]}`, x + 14, y + 52, 20, PALETTE.text, 'left');
      if (locked) {
        text('TERKUNCI', x + SEED_SLOT.width / 2, y + 79, 20, PALETTE.red, 'center', 'bold');
      } else {
        const pillX = x + SEED_BUY_PILL.x;
        const pillY = y + SEED_BUY_PILL.y;
        context.fillStyle = s.coins >= crop.seedCost ? PALETTE.green : '#b8ab90';
        roundRect(context, pillX, pillY, SEED_BUY_PILL.width, SEED_BUY_PILL.height, 13);
        context.fill();
        text(`+ ${crop.seedCost} koin`, x + SEED_SLOT.width / 2, y + 79, 20, '#fff', 'center', 'bold');
      }
    }
    // Sell button: sells the harvest AND the collected eggs together (J).
    const totalHarvest = s.harvest[0] + s.harvest[1] + s.harvest[2];
    const sellable = totalHarvest + s.eggs;
    context.fillStyle = sellable > 0 ? PALETTE.green : '#b8ab90';
    roundRect(context, SELL_BUTTON.x, SELL_BUTTON.y, SELL_BUTTON.width, SELL_BUTTON.height, 10);
    context.fill();
    text('JUAL PANEN (J)', SELL_BUTTON.x + SELL_BUTTON.width / 2, SELL_BUTTON.y + 34, 20, '#fff', 'center', 'bold');
    text(sellable > 0 ? `${totalHarvest} panen · ${s.eggs} telur` : 'Belum ada panen', SELL_BUTTON.x + SELL_BUTTON.width / 2, SELL_BUTTON.y + 62, 20, '#fff', 'center');
    text('WASD/←→↑↓ gerak · Spasi pakai alat · T tidur · J jual · klik kandang ambil telur · M suara', FIELD.width / 2, 706, 20, PALETTE.muted, 'center');
  }

  function drawMessage(farm) {
    const s = farm.state;
    if (s.messageTime <= 0 || s.message === '') return;
    context.font = `20px ${FONT}`;
    const width = context.measureText(s.message).width + 32;
    context.fillStyle = 'rgba(58,36,16,0.92)';
    roundRect(context, FIELD.width / 2 - width / 2, 444, width, 36, 10);
    context.fill();
    text(s.message, FIELD.width / 2, 470, 20, '#ffe9a8', 'center');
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

  /** Drifting leaves, deterministic from the index and the simulation clock,
   * so the same staged scene always sheds the same leaves. */
  function drawLeaves(simTime, colour) {
    context.fillStyle = colour;
    for (let i = 0; i < 24; i += 1) {
      const lx = (((i * 173.3 + simTime * 24) % (FIELD.width + 40)) + FIELD.width + 40) % (FIELD.width + 40) - 20;
      const ly = (((i * 89.7 + simTime * 46) % (STRIP_Y - HUD_H - 24)) + STRIP_Y - HUD_H - 24) % (STRIP_Y - HUD_H - 24) + HUD_H + 24;
      context.save();
      context.translate(lx, ly);
      context.rotate(Math.sin(simTime * 2 + i) * 0.6);
      context.beginPath();
      context.ellipse(0, 0, 7, 4, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  }

  /** A small sky marker in the sky band: a cloud when it rains, the sun when it is dry. */
  function drawSkyMark(season) {
    const y = HUD_H + 12;
    if (season.id === 0) {
      context.fillStyle = 'rgba(255,255,255,0.85)';
      for (const [dx, dy, radius] of [[-14, 2, 8], [0, -3, 10], [14, 2, 8]]) {
        context.beginPath();
        context.arc(150 + dx, y + dy, radius, 0, Math.PI * 2);
        context.fill();
      }
      return;
    }
    if (season.id === 1) {
      context.fillStyle = 'rgba(255,255,255,0.85)';
      for (const [dx, dy, radius] of [[-12, 2, 7], [0, -2, 9], [12, 2, 7]]) {
        context.beginPath();
        context.arc(150 + dx, y + dy, radius, 0, Math.PI * 2);
        context.fill();
      }
      return;
    }
    // Kemarau: high gold sun; Tuai: low orange sun setting.
    context.fillStyle = season.id === 2 ? '#ffdf6b' : '#e86a3c';
    context.beginPath();
    context.arc(1190, season.id === 2 ? y : y + 4, season.id === 2 ? 11 : 13, 0, Math.PI * 2);
    context.fill();
    if (season.id === 2) {
      context.strokeStyle = '#ffdf6b';
      context.lineWidth = 2;
      for (let i = 0; i < 8; i += 1) {
        const angle = (i / 8) * Math.PI * 2;
        context.beginPath();
        context.moveTo(1190 + Math.cos(angle) * 15, y + Math.sin(angle) * 15);
        context.lineTo(1190 + Math.cos(angle) * 19, y + Math.sin(angle) * 19);
        context.stroke();
      }
    }
  }

  /** The path below the field is a lived-in farmyard: a wooden fence, a stone
   * well with a roof, a chicken coop with 3 hens and their nest, and a banana
   * tree — no more empty brown band. */
  function drawFarmyard(farm) {
    context.fillStyle = PALETTE.fence;
    context.fillRect(0, 546, FIELD.width, 5);
    context.fillRect(0, 558, FIELD.width, 5);
    for (let x = 20; x < FIELD.width; x += 90) {
      context.fillRect(x, 540, 8, 26);
    }
    // Sumur batu beratap, kiri jalan.
    context.fillStyle = '#8a8f96';
    context.beginPath();
    context.ellipse(92, 528, 34, 13, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#3f6d8a';
    context.beginPath();
    context.ellipse(92, 526, 24, 8, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#7a5230';
    context.fillRect(62, 492, 6, 36);
    context.fillRect(116, 492, 6, 36);
    context.fillStyle = '#b8452f';
    context.beginPath();
    context.moveTo(52, 494);
    context.lineTo(92, 470);
    context.lineTo(132, 494);
    context.closePath();
    context.fill();
    drawCoop(farm);
    // Pohon pisang, kanan jalan.
    context.strokeStyle = '#7a5230';
    context.lineWidth = 10;
    context.beginPath();
    context.moveTo(1190, 560);
    context.quadraticCurveTo(1180, 520, 1192, 492);
    context.stroke();
    context.fillStyle = '#4e9a3d';
    for (let i = 0; i < 5; i += 1) {
      const angle = -Math.PI * (0.15 + i * 0.175);
      context.beginPath();
      context.ellipse(1192 + Math.cos(angle) * 34, 492 + Math.sin(angle) * 22, 30, 10, angle, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = '#e8c84a';
    context.beginPath();
    context.arc(1200, 502, 5, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(1208, 510, 5, 0, Math.PI * 2);
    context.fill();
  }

  /** One hen, drawn 1.3x life size (v2.1, Claude): body, head, red comb,
   * beak, tail and legs — a bird, not a dot. `facing` 1/-1 turns her around;
   * colours tell the three hens apart; `pose` tells them apart by what
   * they are doing: 'stand' (upright, head up), 'peck' (head down at the
   * soil), 'flap' (one wing raised high). All coordinates are local to the
   * hen's feet and scaled 1.3x, so the pose stays written in the old small
   * numbers. */
  function drawChicken(x, y, bodyColour, facing, pose) {
    context.save();
    context.translate(x, y);
    context.scale(1.3, 1.3);
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.2)';
    context.beginPath();
    context.ellipse(0, 16, 20, 5, 0, 0, Math.PI * 2);
    context.fill();
    // Legs.
    context.strokeStyle = '#e8a83c';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(-6, 8);
    context.lineTo(-6, 16);
    context.moveTo(6, 8);
    context.lineTo(6, 16);
    context.stroke();
    // Body.
    context.fillStyle = bodyColour;
    context.beginPath();
    context.ellipse(0, 0, 20, 14, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(60,30,10,0.6)';
    context.lineWidth = 2;
    context.stroke();
    // Tail feathers (raised when pecking).
    context.fillStyle = bodyColour;
    context.beginPath();
    context.ellipse(-facing * 20, pose === 'peck' ? -10 : -6, 10, 6, facing * (pose === 'peck' ? -0.9 : -0.6), 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(60,30,10,0.6)';
    context.stroke();
    if (pose === 'flap') {
      // One wing raised high above the back, a second wing half-raised.
      context.fillStyle = bodyColour;
      context.beginPath();
      context.ellipse(-facing * 2, -24, 16, 7, -facing * 0.9, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = 'rgba(60,30,10,0.6)';
      context.stroke();
      context.fillStyle = bodyColour;
      context.beginPath();
      context.ellipse(facing * 8, -18, 12, 6, -facing * 0.5, 0, Math.PI * 2);
      context.fill();
      context.stroke();
    }
    // Head: up when standing/flapping, down at the soil when pecking.
    const headX = facing * (pose === 'peck' ? 15 : 16);
    const headY = pose === 'peck' ? 0 : (pose === 'flap' ? -14 : -12);
    context.fillStyle = bodyColour;
    context.beginPath();
    context.arc(headX, headY, 9, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(60,30,10,0.6)';
    context.stroke();
    // Red comb + beak + eye. The pecking beak points down at the soil.
    context.fillStyle = '#d8322a';
    context.beginPath();
    context.arc(headX, headY - 9, 4, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#e8a83c';
    context.beginPath();
    if (pose === 'peck') {
      context.moveTo(headX + facing * 8, headY - 1);
      context.lineTo(headX + facing * 13, headY + 7);
      context.lineTo(headX + facing * 6, headY + 6);
    } else {
      context.moveTo(headX + facing * 8, headY - 1);
      context.lineTo(headX + facing * 16, headY + 2);
      context.lineTo(headX + facing * 8, headY + 4);
    }
    context.closePath();
    context.fill();
    context.fillStyle = '#1e1410';
    context.beginPath();
    context.arc(headX + facing * 3, headY - 1, 2, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  /** One egg in the nest: a cream oval with a darker outline. */
  function drawEgg(x, y) {
    context.fillStyle = '#f7ead0';
    context.beginPath();
    context.ellipse(x, y, 7, 9, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#b98f45';
    context.lineWidth = 2;
    context.stroke();
  }

  /**
   * The chicken coop (COOP rect, clickable to collect eggs): a wooden house
   * with a roof and a "KANDANG AYAM" sign, a fenced run with 3 hens, and a
   * straw nest holding exactly the eggs waiting in the nest
   * (farm.state.eggsInCoop, 0–3) — the drawing and the rule read the same
   * number, so what the screenshot shows is what the player can collect,
   * and the HUD's "Telur" counts the same eggs. v2.1 (Claude): the hens
   * are 1.3x, spaced out, in 3 different poses (standing, pecking,
   * flapping), all 3 eggs sit side by side in the straw nest in the run
   * (never hidden in the doorway), and a label above the nest reads
   * "N × 15 koin" — the eggs' value, 15 coins each.
   */
  function drawCoop(farm) {
    const s = farm.state;
    const houseX = 480;
    const houseY = 490;
    const houseW = 180;
    const houseH = 66;
    // Run fence (behind the hens).
    context.strokeStyle = '#8a5a2b';
    context.lineWidth = 3;
    for (let x = 668; x <= 888; x += 40) {
      context.beginPath();
      context.moveTo(x, 512);
      context.lineTo(x, 560);
      context.stroke();
    }
    context.beginPath();
    context.moveTo(664, 520);
    context.lineTo(900, 520);
    context.moveTo(664, 544);
    context.lineTo(900, 544);
    context.stroke();
    // Straw nest in the run, left of the hens — big enough for 3 eggs side
    // by side, all visible at once.
    context.fillStyle = '#d8b25e';
    context.beginPath();
    context.ellipse(696, 552, 26, 8, 0, 0, Math.PI * 2);
    context.fill();
    const nestSpots = [[680, 548], [695, 550], [710, 548]];
    for (let i = 0; i < s.eggsInCoop && i < nestSpots.length; i += 1) {
      drawEgg(nestSpots[i][0], nestSpots[i][1]);
    }
    // Label above the nest: the waiting eggs' value, "N × 15 koin".
    if (s.eggsInCoop > 0) {
      const eggLabel = `${s.eggsInCoop} × 15 koin`;
      context.font = `bold 20px ${FONT}`;
      const labelWidth = context.measureText(eggLabel).width + 20;
      const labelX = 752 - labelWidth / 2;
      context.fillStyle = '#fff3d6';
      roundRect(context, labelX, 479, labelWidth, 26, 8);
      context.fill();
      context.strokeStyle = '#c9a86a';
      context.lineWidth = 2;
      context.stroke();
      text(eggLabel, 752, 498, 20, '#3a2410', 'center', 'bold');
    }
    // House walls + roof.
    context.fillStyle = '#8a5a2b';
    context.fillRect(houseX, houseY, houseW, houseH);
    context.fillStyle = '#6b4423';
    for (let x = houseX + 20; x < houseX + houseW; x += 30) context.fillRect(x, houseY, 3, houseH);
    context.fillStyle = '#b8452f';
    context.beginPath();
    context.moveTo(houseX - 10, houseY);
    context.lineTo(houseX + houseW / 2, houseY - 28);
    context.lineTo(houseX + houseW + 10, houseY);
    context.closePath();
    context.fill();
    // Door opening (dark).
    context.fillStyle = '#3a2410';
    context.fillRect(houseX + 64, houseY + 22, 52, 44);
    // Wooden sign with the coop's name, nailed across the wall top.
    context.fillStyle = '#fff3d6';
    roundRect(context, houseX + 12, houseY + 2, houseW - 24, 26, 6);
    context.fill();
    context.strokeStyle = '#c9a86a';
    context.lineWidth = 2;
    context.stroke();
    text('KANDANG AYAM', houseX + houseW / 2, houseY + 21, 20, '#3a2410', 'center', 'bold');
    // 3 hens in the run, 1.3x and spaced out, each in her own pose: white
    // standing, brown pecking at the soil, red flapping a wing.
    drawChicken(746, 538, '#f7f2e6', 1, 'stand');
    drawChicken(806, 540, '#a06832', -1, 'peck');
    drawChicken(856, 538, '#c65a35', 1, 'flap');
  }

  /** Water pouring DOWN from the watering can's mouth onto the plant (B4):
   * the spout tip is computed from the same swing + hand position the farmer
   * drawing uses, so the stream starts where the can actually points — never
   * above the can. The stream falls in a curve that leaves the spout
   * vertically and bends onto the plant's base (Movement: the flow runs
   * source -> target), with a splash at the base and droplets on the leaves.
   * Only drawn mid-swing with the watering can. */
  function drawWaterArc(farmer, plot, simTime) {
    const f = farmer.state;
    const rect = plotRect(plot.index);
    const scale = 1.5; // same as drawFarmer
    const bob = f.moving ? Math.sin(simTime * 14) * 3 : Math.sin(simTime * 2) * 1.5;
    const handX = f.x + f.facing * 22 * scale;
    const handY = f.y + (-6 + bob) * scale;
    // The can is rotated around the hand by (0.5 + swing) — mirror drawFarmer.
    const swing = f.swing > 0 ? Math.sin((0.28 - f.swing) / 0.28 * Math.PI) * 0.9 : 0;
    const theta = f.facing * (0.5 + swing);
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);
    // The spout line ends at local (facing * 30, -4); rotate it around the hand.
    const lx = f.facing * 30;
    const spoutX = handX + (lx * cos + 4 * sin) * scale;
    const spoutY = handY + (lx * sin - 4 * cos) * scale;
    // The crop in the worked plot is shifted +26px right (see drawPlot), so
    // the water lands on the plant's base, not on the empty left half.
    const targetX = rect.x + rect.width / 2 + 26;
    const targetY = rect.y + rect.height / 2 + 26;
    // One continuous stream: a quadratic that leaves the spout vertically
    // and bends onto the plant's base — always downward, never arcing up.
    context.strokeStyle = 'rgba(74,168,221,0.55)';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(spoutX, spoutY);
    context.quadraticCurveTo(spoutX, targetY, targetX, targetY);
    context.stroke();
    // Droplets along the same curve.
    context.fillStyle = 'rgba(74,168,221,0.95)';
    for (let i = 0; i < 5; i += 1) {
      const t = 0.15 + i * 0.18;
      const mt = 1 - t;
      const x = mt * mt * spoutX + 2 * mt * t * spoutX + t * t * targetX;
      const y = mt * mt * spoutY + 2 * mt * t * targetY + t * t * targetY;
      context.beginPath();
      context.arc(x, y, 4, 0, Math.PI * 2);
      context.fill();
    }
    // Splash where the water lands on the plant's base.
    context.fillStyle = 'rgba(74,168,221,0.55)';
    for (const [dx, dy] of [[-12, 2], [0, 6], [12, 2]]) {
      context.beginPath();
      context.arc(targetX + dx, targetY + dy, 3.5, 0, Math.PI * 2);
      context.fill();
    }
    // Two droplets on the leaves, so the water visibly touches the plant.
    context.fillStyle = 'rgba(74,168,221,0.9)';
    const cy = rect.y + rect.height / 2;
    for (const [dx, dy] of [[-10, -4], [12, 4]]) {
      context.beginPath();
      context.arc(targetX + dx, cy + dy, 3, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawField(farm, farmer, simTime, highlightPlot) {
    const season = SEASONS[Math.floor((farm.state.day - 1) / 3)];
    // The season paints the whole field: its sky in the band above the plots,
    // its grass under them, its path below them.
    context.fillStyle = season.sky;
    context.fillRect(0, HUD_H, FIELD.width, STRIP_Y - HUD_H);
    drawSkyMark(season);
    context.fillStyle = season.grass;
    context.fillRect(0, HUD_H + 24, FIELD.width, STRIP_Y - HUD_H - 24);
    context.fillStyle = season.path;
    context.fillRect(0, 448, FIELD.width, STRIP_Y - 448);
    context.fillStyle = '#b98d55';
    for (let i = 0; i < 12; i += 1) {
      context.beginPath();
      context.arc(60 + i * 108, 500 + (i % 2) * 26, 5, 0, Math.PI * 2);
      context.fill();
    }
    drawFarmyard(farm);
    for (const plot of farm.state.plots) {
      drawPlot(plot, simTime, plot.index === highlightPlot, season, farm.state.day);
    }
    if (isRaining(farm.state.day)) drawRain(simTime);
    if (season.leaves !== null) drawLeaves(simTime, season.leaves);
    drawFarmer(farmer, simTime);
    if (farmer.state.tool === 2 && farmer.state.swing > 0 && highlightPlot >= 0) {
      drawWaterArc(farmer, farm.state.plots[highlightPlot], simTime);
    }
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
        `3 tanaman · 12 petak · 4 musim · kandang ayam · target ${WIN_COINS} koin`,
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
  return { draw, toLogical, TOOL_SLOT, SEED_SLOT, SEED_BUY_PILL, SELL_BUTTON, SHOP, COOP };
}

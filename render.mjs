// render.mjs — draws the 28 November 2026 front page as a 1024x1024 PNG.
// Node 22, standard library only. The picture is painted pixel by pixel into
// an RGB buffer, letters come from a hand-made 5x7 bitmap font below, and the
// PNG file is assembled chunk by chunk with node:zlib doing the compression.
// Run: node render.mjs  ->  writes entry.png beside this file.

import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 3);

function rgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
const PAPER = rgb('#f6f0e0');
const INK = rgb('#1c1a17');
const SOFT = rgb('#4a463f');
const FAINT = rgb('#8a8378');
const RED = rgb('#a8231c');
const WHITE = rgb('#fffdf6');

function setPixel(x, y, c) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function fillRect(x, y, w, h, c) {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) setPixel(xx, yy, c);
}
function strokeRect(x, y, w, h, t, c) {
  fillRect(x, y, w, t, c); fillRect(x, y + h - t, w, t, c);
  fillRect(x, y, t, h, c); fillRect(x + w - t, y, t, h, c);
}
function fillCircle(cx, cy, r, c) {
  for (let yy = cy - r; yy <= cy + r; yy++) for (let xx = cx - r; xx <= cx + r; xx++) {
    const dx = xx - cx, dy = yy - cy;
    if (dx * dx + dy * dy <= r * r) setPixel(xx, yy, c);
  }
}
function drawLine(x0, y0, x1, y1, t, c) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let s = 0; s <= steps; s++) {
    const x = Math.round(x0 + (x1 - x0) * s / steps);
    const y = Math.round(y0 + (y1 - y0) * s / steps);
    fillRect(x - (t >> 1), y - (t >> 1), t, t, c);
  }
}
function fillTriangle(ax, ay, bx, by, cx, cy, c) {
  const minX = Math.max(0, Math.floor(Math.min(ax, bx, cx)));
  const maxX = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)));
  const minY = Math.max(0, Math.floor(Math.min(ay, by, cy)));
  const maxY = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
  const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  if (area === 0) return;
  for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
    const w0 = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / area;
    const w1 = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / area;
    const w2 = 1 - w0 - w1;
    if (w0 >= -0.001 && w1 >= -0.001 && w2 >= -0.001) setPixel(x, y, c);
  }
}
function fillStar(cx, cy, spikes, rOuter, rInner, c) {
  const pts = [];
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const a = (Math.PI * i) / spikes - Math.PI / 2;
    pts.push([cx + Math.round(r * Math.cos(a)), cy + Math.round(r * Math.sin(a))]);
  }
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    fillTriangle(cx, cy, a[0], a[1], b[0], b[1], c);
  }
}

// ---- 5x7 bitmap font, drawn by hand for this poster ----
const GLYPHS = {
  'A': ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  'B': ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  'C': ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  'D': ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  'E': ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  'F': ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  'G': ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.###.'],
  'H': ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  'I': ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  'J': ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  'K': ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  'L': ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  'M': ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  'N': ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  'O': ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  'P': ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  'Q': ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  'R': ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  'S': ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  'T': ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  'U': ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  'V': ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  'W': ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  'X': ['#...#', '.#.#.', '..#..', '..#..', '..#..', '.#.#.', '#...#'],
  'Y': ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  'Z': ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#..##', '#.#.#', '##..#', '#...#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '..##.', '.#...', '#....', '#####'],
  '3': ['.###.', '#...#', '....#', '..##.', '....#', '#...#', '.###.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '..#..', '..#..', '..#..'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.....', '..#..'],
  ',': ['.....', '.....', '.....', '.....', '..#..', '..#..', '.#...'],
  "'": ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  ':': ['.....', '..#..', '..#..', '.....', '..#..', '..#..', '.....'],
  '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
  '(': ['...##', '..#..', '.#...', '.#...', '.#...', '..#..', '...##'],
  ')': ['##...', '..#..', '...#.', '...#.', '...#.', '..#..', '##...'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '..##.', '..#..', '.....', '..#..'],
  '+': ['.....', '.....', '..#..', '.###.', '..#..', '.....', '.....'],
  '=': ['.....', '.....', '#####', '.....', '#####', '.....', '.....'],
  '%': ['##..#', '##.#.', '....#', '...#.', '..#..', '.#...', '#.###'],
};

function textWidth(str, scale) {
  return str.length === 0 ? 0 : str.length * 6 * scale - scale;
}
function drawText(str, x, y, scale, color, bold = false) {
  const passes = bold ? [0, Math.max(1, scale >> 1)] : [0];
  for (const off of passes) {
    let cx = x + off;
    for (const ch of str.toUpperCase()) {
      const g = GLYPHS[ch] || GLYPHS['?'];
      for (let row = 0; row < 7; row++) for (let col = 0; col < 5; col++) {
        if (g[row][col] === '#') fillRect(cx + col * scale, y + row * scale, scale, scale, color);
      }
      cx += 6 * scale;
    }
  }
  return textWidth(str, scale) + (bold ? Math.max(1, scale >> 1) : 0);
}
function drawCentered(str, cx, y, scale, color, bold = false) {
  const w = textWidth(str, scale) + (bold ? Math.max(1, scale >> 1) : 0);
  drawText(str, Math.round(cx - w / 2), y, scale, color, bold);
}
function drawRight(str, rightX, y, scale, color, bold = false) {
  const w = textWidth(str, scale) + (bold ? Math.max(1, scale >> 1) : 0);
  drawText(str, rightX - w, y, scale, color, bold);
}
function wrapText(str, scale, maxWidth) {
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line === '' ? word : line + ' ' + word;
    if (textWidth(trial, scale) <= maxWidth || line === '') line = trial;
    else { lines.push(line); line = word; }
  }
  if (line !== '') lines.push(line);
  return lines;
}

// ---- hero illustration: a school, a depot shed, and the blast between them ----
function drawHeroScene(x0, y0, x1, y1) {
  const sky = rgb('#d7e7f2'), hill = rgb('#9db6c9'), ground = rgb('#7fa35c');
  fillRect(x0, y0, x1 - x0, y1 - y0, sky);
  // sun and its rays, top right
  fillCircle(902, y0 + 34, 20, rgb('#f0b233'));
  for (const [dx, dy] of [[30, 0], [-30, 0], [0, -30], [21, -21], [-21, -21], [21, 21]]) {
    drawLine(902, y0 + 34, 902 + dx, y0 + 34 + dy, 3, rgb('#f0b233'));
  }
  // distant ridge behind everything
  fillTriangle(x0, y1 - 32, x0 + 210, y0 + 42, x0 + 430, y1 - 32, hill);
  fillTriangle(x0 + 330, y1 - 32, x0 + 560, y0 + 58, x0 + 760, y1 - 32, rgb('#87a2ba'));
  fillRect(x0, y1 - 32, x1 - x0, 32, ground);
  // two small birds on the left sky
  drawLine(120, y0 + 40, 132, y0 + 32, 2, INK); drawLine(132, y0 + 32, 144, y0 + 40, 2, INK);
  drawLine(160, y0 + 56, 170, y0 + 49, 2, INK); drawLine(170, y0 + 49, 180, y0 + 56, 2, INK);
  // the school: cream walls, red roof, a flag on top
  const sx = 92, sy = y1 - 88;
  drawLine(210, sy - 58, 210, sy - 26, 3, INK);
  fillRect(210, sy - 58, 30, 15, RED);
  fillTriangle(70, sy, 210, sy - 30, 350, sy, rgb('#a33f2e'));
  fillRect(sx, sy, 236, 56, rgb('#f3e2b2'));
  strokeRect(sx, sy, 236, 56, 2, INK);
  for (const wx of [sx + 18, sx + 66, sx + 148, sx + 196]) {
    fillRect(wx, sy + 14, 26, 22, rgb('#5b84a8'));
    drawLine(wx + 13, sy + 14, wx + 13, sy + 36, 2, WHITE);
    drawLine(wx, sy + 25, wx + 26, sy + 25, 2, WHITE);
  }
  fillRect(sx + 104, sy + 20, 28, 36, rgb('#6b4a2f'));
  // smoke drifting up from behind the depot
  fillCircle(548, y0 + 26, 15, rgb('#c9c9c2'));
  fillCircle(580, y0 + 14, 20, rgb('#bdbdb6'));
  fillCircle(616, y0 + 24, 14, rgb('#c9c9c2'));
  // the blast itself: layered stars and a bright core
  fillStar(566, y1 - 62, 12, 66, 27, rgb('#e2571e'));
  fillStar(566, y1 - 62, 12, 42, 17, rgb('#f6b73c'));
  fillCircle(566, y1 - 62, 12, rgb('#fff3b0'));
  // the mining depot shed on the right, low and grey
  fillRect(648, y1 - 62, 150, 30, rgb('#8d8d84'));
  strokeRect(648, y1 - 62, 150, 30, 2, INK);
  fillTriangle(640, y1 - 62, 723, y1 - 82, 806, y1 - 62, rgb('#5d5d57'));
  fillRect(706, y1 - 48, 30, 16, rgb('#3f3f3a'));
  // scattered school books on the grass in front
  fillRect(392, y1 - 20, 28, 10, RED);
  fillRect(438, y1 - 14, 24, 9, rgb('#2456a6'));
  fillRect(836, y1 - 16, 26, 10, rgb('#0e7c7b'));
  strokeRect(x0, y0, x1 - x0, y1 - y0, 3, INK);
}

// ---- small panel icons, one per story ----
function drawIcon(kind, x, y) {
  if (kind === 'drone') {
    fillRect(x + 11, y + 11, 10, 8, INK);
    for (const [ax, ay] of [[2, 2], [24, 2], [2, 22], [24, 22]]) {
      drawLine(x + 15, y + 15, x + ax + 3, y + ay + 3, 2, INK);
      drawLine(x + ax - 2, y + ay + 3, x + ax + 8, y + ay + 3, 2, SOFT);
    }
  } else if (kind === 'ballot') {
    fillRect(x + 6, y + 2, 20, 12, WHITE); strokeRect(x + 6, y + 2, 20, 12, 2, INK);
    fillRect(x + 2, y + 16, 28, 14, rgb('#2456a6'));
    fillRect(x + 8, y + 21, 16, 3, WHITE);
  } else if (kind === 'cross') {
    fillRect(x + 12, y + 3, 8, 26, RED);
    fillRect(x + 3, y + 12, 26, 8, RED);
  } else if (kind === 'scales') {
    drawLine(x + 16, y + 4, x + 16, y + 26, 3, INK);
    drawLine(x + 4, y + 7, x + 28, y + 7, 3, INK);
    fillTriangle(x + 1, y + 16, x + 7, y + 8, x + 13, y + 16, rgb('#8a5a2b'));
    fillTriangle(x + 19, y + 16, x + 25, y + 8, x + 31, y + 16, rgb('#8a5a2b'));
    fillRect(x + 9, y + 27, 14, 3, INK);
  } else if (kind === 'heli') {
    drawLine(x + 1, y + 5, x + 31, y + 5, 3, INK);
    drawLine(x + 16, y + 5, x + 16, y + 11, 3, INK);
    fillRect(x + 4, y + 12, 17, 11, rgb('#2e7d32'));
    fillCircle(x + 21, y + 17, 6, rgb('#2e7d32'));
    fillRect(x + 8, y + 15, 7, 6, rgb('#bfe3f5'));
    drawLine(x + 6, y + 16, x + 1, y + 10, 3, rgb('#2e7d32'));
    fillRect(x + 0, y + 6, 3, 9, INK);
    drawLine(x + 7, y + 27, x + 24, y + 27, 2, INK);
    drawLine(x + 10, y + 23, x + 10, y + 27, 2, INK);
    drawLine(x + 21, y + 23, x + 21, y + 27, 2, INK);
  } else if (kind === 'vial') {
    fillRect(x + 12, y + 8, 9, 20, rgb('#7fd4c1')); strokeRect(x + 12, y + 8, 9, 20, 2, INK);
    fillRect(x + 14, y + 2, 5, 6, INK);
    fillRect(x + 12, y + 19, 9, 9, rgb('#a83272'));
  }
}

// ---- the page itself ----
fillRect(0, 0, W, H, PAPER);
strokeRect(8, 8, W - 16, H - 16, 4, INK);
strokeRect(17, 17, W - 34, H - 34, 1, INK);

drawCentered('ALL THE WORLD NEWS OF ONE DAY - IN ONE PICTURE', 512, 32, 2, SOFT);
drawCentered('THE WORLD TODAY', 512, 56, 10, INK, true);
fillRect(28, 140, 968, 6, INK);
fillRect(28, 152, 968, 2, INK);
drawCentered('SATURDAY, 28 NOVEMBER 2026', 512, 164, 3, RED, true);
drawText('VOL. 1 - NO. 28', 28, 168, 2, SOFT);
drawRight('LATE EDITION', 996, 168, 2, SOFT);
drawCentered('KUNAR - KYIV - TAIPEI - GAZA CITY - MOMBASA - LIMA - KAMPALA', 512, 196, 2, FAINT);
fillRect(28, 218, 968, 2, INK);

// hero block
drawText('AFGHANISTAN - KUNAR PROVINCE', 28, 232, 2, RED, true);
drawRight("THE DAY'S LEAD STORY", 996, 232, 2, SOFT);
drawText('BLAST BESIDE SCHOOL', 28, 256, 5, INK, true);
drawText('KILLS SEVEN STUDENTS', 28, 300, 5, INK, true);
drawHeroScene(28, 348, 996, 488);
drawCentered('ASADABAD - A MINING EXPLOSIVES DEPOT BLEW UP BESIDE A MIDDLE SCHOOL', 512, 498, 2, SOFT);
drawText('SEVEN STUDENTS WERE KILLED AND UP TO 99 PEOPLE WERE INJURED IN THE', 28, 524, 2, INK);
drawText('SATURDAY MORNING BLAST. OFFICIALS BLAMED NEGLIGENCE AT THE DEPOT.', 28, 546, 2, INK);
fillRect(28, 574, 968, 4, INK);

// six panels in a 2 x 3 grid
const PANELS = [
  { tag: 'UKRAINE - WAR IN EUROPE', color: '#2456a6', icon: 'drone',
    head: 'RECORD DRONE NIGHT AS KYIV OFFERS SEA TRUCE',
    body: "1,246 DRONES CLAIMED DOWNED BY MOSCOW. KYIV AWAITS TRUCE REPLY." },
  { tag: 'TAIWAN - ELECTION DAY', color: '#0e7c7b', icon: 'ballot',
    head: 'TAIWAN VOTES: CITIES AND NUCLEAR FUTURE',
    body: 'LOCAL VOTE IN 22 CITIES. CHINA SENDS 33 JETS, 8 SHIPS.' },
  { tag: 'GAZA - AID WORKERS KILLED', color: '#b03a2e', icon: 'cross',
    head: 'STRIKE KILLS TWO AID WORKERS AT GAZA CLINIC',
    body: 'MSF NIGHT GUARDS KILLED OUTSIDE GAZA CITY CLINIC, CHARITY SAYS.' },
  { tag: 'KENYA - COURT VERDICT', color: '#8a5a2b', icon: 'scales',
    head: 'CULT LEADER GUILTY OVER 123 STARVATION DEATHS',
    body: 'PAUL MACKENZIE CONVICTED IN MOMBASA OVER SHAKAHOLA DEATHS.' },
  { tag: 'PERU - AIR CRASH', color: '#2e7d32', icon: 'heli',
    head: 'HELICOPTER CRASH KILLS EIGHT ON RESCUE MISSION',
    body: 'CHOPPER FELL IN VRAEM VALLEY. ONLY THE PILOT SURVIVED.' },
  { tag: 'UGANDA - HEALTH FIRST', color: '#a83272', icon: 'vial',
    head: "AFRICA'S FIRST MRNA EBOLA VACCINE TRIAL BEGINS",
    body: 'PHASE I TESTS START AMID AN EBOLA OUTBREAK IN DR CONGO.' },
];
const gridTop = 592, rowH = 108, colW = 474, gapX = 20, gapY = 6;
PANELS.forEach((p, i) => {
  const col = i % 2, row = Math.floor(i / 2);
  const x = 28 + col * (colW + gapX);
  const y = gridTop + row * (rowH + gapY);
  const accent = rgb(p.color);
  fillRect(x, y + 2, 6, rowH - 8, accent);
  drawText(p.tag, x + 16, y, 2, accent, true);
  drawIcon(p.icon, x + colW - 40, y - 2);
  wrapText(p.head, 2, colW - 24).slice(0, 2).forEach((ln, j) => drawText(ln, x + 16, y + 24 + j * 21, 2, INK, true));
  wrapText(p.body, 2, colW - 24).slice(0, 2).forEach((ln, j) => drawText(ln, x + 16, y + 70 + j * 21, 2, SOFT));
  if (row < 2) fillRect(x, y + rowH - 2, colW, 1, rgb('#d8d0ba'));
});

// footer briefs and the source line
const footY = gridTop + 3 * rowH + 2 * gapY + 6;
fillRect(28, footY, 968, 3, INK);
drawText('ALSO TODAY: SAUDI AIR DEFENCES STOP A MISSILE AIMED AT RIYADH.', 28, footY + 10, 2, INK, true);
drawText('GERMANY PASSES A RECORD 2027 BUDGET. CONSERVATIVES WIN IN VICTORIA.', 28, footY + 32, 2, INK, true);
drawCentered('SOURCES: AP - REUTERS - RFE/RL - PRESS TV - AZERTAC - ALL REPORTED 28 NOV 2026', 512, footY + 58, 1, FAINT);

// ---- PNG writer: signature, IHDR, one IDAT, IEND, each with its CRC ----
const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8;   // bit depth
ihdr[9] = 2;   // colour type 2: truecolour RGB
const raw = Buffer.alloc((W * 3 + 1) * H);
for (let y = 0; y < H; y++) {
  raw[y * (W * 3 + 1)] = 0; // filter type 0 (None) on every scanline
  Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (W * 3 + 1) + 1);
}
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);
const outPath = join(dirname(fileURLToPath(import.meta.url)), 'entry.png');
writeFileSync(outPath, png);
console.log('wrote ' + outPath + ' (' + png.length + ' bytes, ' + W + 'x' + H + ')');

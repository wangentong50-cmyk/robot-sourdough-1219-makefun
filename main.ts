import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { deflateSync } from "node:zlib";

// A friendly kitchen robot presents its first sourdough: the loaf is
// bigger than the robot's head and sagging hard to one side, yet the
// robot beams like it just won a baking show. Flat shapes, big
// silhouettes, no text. Pure Node stdlib: hand-rolled PNG encoder.
const W = 1024;
const H = 1024;
type RGBA = [number, number, number, number];
const px = new Uint8Array(W * H * 4);

function paint(x: number, y: number, c: RGBA): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  const a = c[3] / 255;
  px[i] = Math.round(c[0] * a + px[i] * (1 - a));
  px[i + 1] = Math.round(c[1] * a + px[i + 1] * (1 - a));
  px[i + 2] = Math.round(c[2] * a + px[i + 2] * (1 - a));
  px[i + 3] = 255;
}
const col = (r: number, g: number, b: number, a = 255): RGBA => [r, g, b, a];

function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGBA): void {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++)
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) paint(x, y, c);
}
function rrect(x0: number, y0: number, x1: number, y1: number, r: number, c: RGBA): void {
  for (let y = Math.floor(y0); y <= y1; y++)
    for (let x = Math.floor(x0); x <= x1; x++) {
      const qx = Math.max(x0 + r - x, 0, x - (x1 - r));
      const qy = Math.max(y0 + r - y, 0, y - (y1 - r));
      if (qx * qx + qy * qy <= r * r) paint(x, y, c);
    }
}
function poly(pts: [number, number][], c: RGBA): void {
  const ys = pts.map((p) => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[(i + 1) % pts.length];
      if ((ay <= y && by > y) || (by <= y && ay > y))
        xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2)
      for (let x = Math.ceil(xs[i]); x <= xs[i + 1]; x++) paint(x, y, c);
  }
}
function stroke(ax: number, ay: number, bx: number, by: number, w: number, c: RGBA): void {
  const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 2));
  for (let i = 0; i <= steps; i++)
    ellipse(ax + ((bx - ax) * i) / steps, ay + ((by - ay) * i) / steps, w / 2, w / 2, c);
}
function arc(cx: number, cy: number, r: number, a0: number, a1: number, w: number, c: RGBA): void {
  for (let a = a0; a <= a1; a += 0.008)
    ellipse(cx + r * Math.cos(a), cy + r * Math.sin(a), w / 2, w / 2, c);
}

// --- backdrop: deep teal kitchen so the golden loaf pops
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const t = y / H;
    paint(x, y, col(38 + 22 * t, 92 + 18 * t, 96 + 10 * t));
  }
ellipse(512, 470, 460, 420, col(255, 226, 160, 46)); // warm halo
// hanging lamps
for (const lx of [180, 844]) {
  stroke(lx, 0, lx, 96, 8, col(24, 52, 56));
  poly([[lx - 62, 150], [lx + 62, 150], [lx + 30, 92], [lx - 30, 92]], col(244, 166, 84));
  ellipse(lx, 162, 26, 18, col(255, 232, 170));
  ellipse(lx, 210, 90, 60, col(255, 226, 160, 36));
}
// tiled wall hints + counter
for (let gx = 64; gx < W; gx += 128) stroke(gx, 240, gx, 820, 4, col(255, 255, 255, 26));
rrect(0, 842, W, H, 0, col(122, 78, 50));
rrect(0, 842, W, 872, 0, col(158, 104, 64));
ellipse(512, 918, 350, 40, col(70, 42, 26, 120));

// --- robot: round mint body, cream belly, flour everywhere
ellipse(512, 700, 215, 205, col(150, 205, 190)); // body
ellipse(512, 740, 140, 140, col(250, 243, 224)); // belly
poly([[428, 640], [596, 640], [626, 852], [398, 852]], col(252, 250, 244)); // apron
rrect(462, 762, 562, 832, 16, col(236, 228, 208)); // pocket
ellipse(512, 700, 24, 24, col(238, 108, 92)); // chest light
ellipse(503, 691, 8, 7, col(255, 255, 255, 190));
// feet peeking under the apron
ellipse(424, 892, 72, 28, col(66, 92, 98));
ellipse(600, 892, 72, 28, col(66, 92, 98));

// arms stretched up to hold the tray overhead
stroke(356, 660, 268, 428, 54, col(150, 205, 190));
stroke(668, 660, 756, 428, 54, col(150, 205, 190));
ellipse(264, 416, 42, 42, col(250, 243, 224)); // oven mitts
ellipse(760, 416, 42, 42, col(250, 243, 224));
stroke(240, 392, 288, 440, 10, col(238, 108, 92)); // mitt stripes
stroke(736, 392, 784, 440, 10, col(238, 108, 92));

// --- head: dark face screen, one proud wink, flour handprint
rrect(340, 356, 684, 620, 105, col(172, 218, 203));
rrect(376, 392, 648, 584, 80, col(40, 56, 64));
ellipse(462, 482, 40, 50, col(140, 242, 220)); // wide hopeful eye
ellipse(449, 462, 13, 18, col(255, 255, 255));
arc(572, 492, 38, Math.PI * 1.1, Math.PI * 1.9, 15, col(140, 242, 220)); // wink
arc(512, 516, 54, Math.PI * 0.12, Math.PI * 0.88, 14, col(255, 214, 150)); // grin
ellipse(420, 542, 36, 20, col(255, 150, 140, 175)); // blush
ellipse(604, 542, 36, 20, col(255, 150, 140, 175));
ellipse(622, 438, 30, 22, col(255, 255, 255, 150)); // flour smear on screen
// chef hat, knocked sideways by the tray
ellipse(430, 352, 88, 52, col(252, 250, 244));
ellipse(512, 330, 96, 60, col(252, 250, 244));
ellipse(594, 356, 80, 48, col(246, 242, 232));
rrect(408, 372, 616, 412, 14, col(238, 232, 218));
ellipse(468, 318, 40, 18, col(255, 255, 255, 170));

// --- the star: a hilariously lopsided sourdough on a tilted tray
poly([[196, 392], [828, 352], [828, 388], [196, 428]], col(196, 140, 92)); // board, tilted
poly([[196, 392], [828, 352], [828, 366], [196, 406]], col(224, 172, 116));
// loaf body: tall proud dome on the left, collapsed sag on the right
ellipse(420, 268, 215, 138, col(216, 150, 78));
ellipse(640, 318, 165, 82, col(202, 132, 66));
ellipse(420, 238, 190, 112, col(232, 170, 94));
ellipse(640, 300, 140, 64, col(218, 148, 76));
poly([[252, 360], [792, 330], [792, 368], [252, 396]], col(190, 122, 60)); // crust base
// scored slashes, one neat, one sliding off the sag
arc(380, 220, 92, Math.PI * 1.15, Math.PI * 1.75, 17, col(250, 226, 178));
arc(520, 238, 80, Math.PI * 1.2, Math.PI * 1.7, 15, col(250, 226, 178));
stroke(618, 268, 706, 306, 15, col(246, 214, 162)); // the escapee slash
// flour dusting on the crust
for (const [fx, fy, fr] of [[330, 196, 34], [470, 172, 28], [560, 214, 22], [680, 282, 20]] as const)
  ellipse(fx, fy, fr, fr * 0.45, col(255, 250, 238, 165));
// a drip of dough escaping over the board's low edge
ellipse(806, 378, 26, 44, col(232, 170, 94));
ellipse(812, 430, 16, 22, col(232, 170, 94, 220));
// steam curls rising off the crust, biggest over the proud dome
const steamCurls: [number, number, number, number][] = [
  [392, 118, 34, 170],
  [560, 104, 28, 150],
  [688, 150, 24, 130],
];
for (const [sx, sy, sr, sa] of steamCurls)
  for (let i = 0; i <= 22; i++) {
    const t = i / 22;
    ellipse(sx + Math.sin(t * 6.2) * sr * 0.42, sy + sr - t * sr * 2, 7, 10, col(255, 255, 255, sa));
  }

// --- flour chaos: clouds at the feet, prints on the apron, specks
for (const [fx, fy, fr] of [[300, 884, 66], [392, 904, 52], [660, 896, 58], [744, 876, 44]] as const)
  ellipse(fx, fy, fr, fr * 0.42, col(255, 250, 240, 200));
ellipse(578, 800, 19, 23, col(228, 218, 198, 215)); // handprint palm
for (let f = 0; f < 4; f++) ellipse(560 + f * 12, 768, 6, 13, col(228, 218, 198, 215));
for (const [sx, sy] of [[250, 560], [786, 590], [210, 700], [822, 720], [320, 300], [720, 240]] as const)
  ellipse(sx, sy, 9, 6, col(255, 255, 255, 150));
// spilled flour sack tipped over at the side
poly([[96, 842], [196, 842], [182, 742], [112, 742]], col(238, 228, 204));
ellipse(147, 742, 38, 14, col(255, 250, 240));
ellipse(220, 856, 52, 16, col(255, 250, 240, 210));

// --- PNG encode (filter-0 rows, zlib deflate, CRC32 chunks)
const crcTable = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  let crc = 0xffffffff;
  for (const b of body) crc = crcTable[(crc ^ b) & 0xff] ^ (crc >>> 8);
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return Buffer.concat([len, body, tail]);
}
const raw = Buffer.alloc(H * (1 + W * 4));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 4)] = 0;
  raw.set(px.subarray(y * W * 4, (y + 1) * W * 4), y * (1 + W * 4) + 1);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
if (png.length > 1048576) throw new Error(`gate: ${png.length} bytes over 1 MiB`);
if (png.readUInt32BE(16) !== 1024 || png.readUInt32BE(20) !== 1024)
  throw new Error("gate: PNG must be 1024x1024");

const out = process.env.ENTRY_OUT ?? "/output/entry.png";
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, png, { mode: 0o644 });
chmodSync(out, 0o644);
console.log(`wrote ${png.length} byte 1024x1024 PNG to ${out}`);

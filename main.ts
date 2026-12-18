import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

// World's Worst Alarm Clock: Wake the Cat.
// One caption-free 1024x1024 PNG, drawn from scratch with a tiny rasterizer
// and a hand-written PNG encoder (no image libraries, no text anywhere).
// OPENER paints the immovable object (the cat); PUNCH, added below, is the
// unstoppable force (the clock) failing against it.

const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 4);

type RGBA = [number, number, number, number];
const rgb = (r: number, g: number, b: number, a = 255): RGBA => [r, g, b, a];

function blend(x: number, y: number, c: RGBA, cover: number): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  const a = (c[3] / 255) * cover;
  px[i] = Math.round(px[i] * (1 - a) + c[0] * a);
  px[i + 1] = Math.round(px[i + 1] * (1 - a) + c[1] * a);
  px[i + 2] = Math.round(px[i + 2] * (1 - a) + c[2] * a);
  px[i + 3] = 255;
}

// Fill any shape described by an inside-test, 3x3 supersampled for smooth edges.
function fill(
  x0: number, y0: number, x1: number, y1: number,
  inside: (x: number, y: number) => boolean,
  color: RGBA,
): void {
  const SS = 3;
  for (let y = Math.max(0, Math.floor(y0)); y < Math.min(H, Math.ceil(y1)); y++) {
    for (let x = Math.max(0, Math.floor(x0)); x < Math.min(W, Math.ceil(x1)); x++) {
      let hits = 0;
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++)
          if (inside(x + (sx + 0.5) / SS, y + (sy + 0.5) / SS)) hits++;
      if (hits > 0) blend(x, y, color, hits / (SS * SS));
    }
  }
}

function ellipse(cx: number, cy: number, rx: number, ry: number, color: RGBA, rot = 0): void {
  const cos = Math.cos(rot), sin = Math.sin(rot);
  const R = Math.max(rx, ry) + 2;
  fill(cx - R, cy - R, cx + R, cy + R, (x, y) => {
    const dx = x - cx, dy = y - cy;
    const u = (dx * cos + dy * sin) / rx;
    const v = (-dx * sin + dy * cos) / ry;
    return u * u + v * v <= 1;
  }, color);
}

function circle(cx: number, cy: number, r: number, color: RGBA): void {
  ellipse(cx, cy, r, r, color);
}

function ring(cx: number, cy: number, r: number, width: number, color: RGBA,
              a0 = 0, a1 = Math.PI * 2): void {
  fill(cx - r - width, cy - r - width, cx + r + width, cy + r + width, (x, y) => {
    const dx = x - cx, dy = y - cy;
    const d = Math.hypot(dx, dy);
    if (Math.abs(d - r) > width / 2) return false;
    let ang = Math.atan2(dy, dx);
    if (ang < a0) ang += Math.PI * 2;
    return ang >= a0 && ang <= a1;
  }, color);
}

function capsule(xa: number, ya: number, xb: number, yb: number, width: number, color: RGBA): void {
  const r = width / 2;
  const dx = xb - xa, dy = yb - ya;
  const len2 = dx * dx + dy * dy || 1;
  fill(Math.min(xa, xb) - r - 1, Math.min(ya, yb) - r - 1,
       Math.max(xa, xb) + r + 1, Math.max(ya, yb) + r + 1, (x, y) => {
    const t = Math.max(0, Math.min(1, ((x - xa) * dx + (y - ya) * dy) / len2));
    return Math.hypot(x - (xa + t * dx), y - (ya + t * dy)) <= r;
  }, color);
}

function poly(points: Array<[number, number]>, color: RGBA): void {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  fill(Math.min(...xs) - 1, Math.min(...ys) - 1, Math.max(...xs) + 1, Math.max(...ys) + 1,
    (x, y) => {
      let inside = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [xi, yi] = points[i], [xj, yj] = points[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
          inside = !inside;
      }
      return inside;
    }, color);
}

function roundedRect(x: number, y: number, w: number, h: number, r: number, color: RGBA): void {
  fill(x, y, x + w, y + h, (pxx, pyy) => {
    const cx = Math.max(x + r, Math.min(x + w - r, pxx));
    const cy = Math.max(y + r, Math.min(y + h - r, pyy));
    return Math.hypot(pxx - cx, pyy - cy) <= r;
  }, color);
}

// ---- OPENER: dawn room, rug, and one impossibly sleepy orange cat ----
function drawOpener(): void {
  // wall gradient, dawn teal up top to warm floor
  for (let y = 0; y < H; y++) {
    const t = y / H;
    const c = y < 760
      ? rgb(38 + 30 * t, 74 + 26 * t, 96 + 10 * t)
      : rgb(122, 84, 58);
    for (let x = 0; x < W; x++) blend(x, y, c, 1);
  }
  // floorboards
  for (let i = 0; i < 5; i++)
    capsule(0, 800 + i * 52, W, 800 + i * 52, 3, rgb(96, 64, 42, 160));
  // window with rising sun, top right
  roundedRect(700, 70, 250, 300, 18, rgb(24, 44, 58));
  roundedRect(716, 86, 218, 268, 12, rgb(250, 196, 110));
  circle(825, 300, 62, rgb(255, 226, 140));
  ellipse(770, 150, 58, 20, rgb(255, 240, 205, 220));
  ellipse(880, 120, 46, 16, rgb(255, 240, 205, 200));
  capsule(825, 86, 825, 354, 10, rgb(24, 44, 58));
  capsule(716, 220, 934, 220, 10, rgb(24, 44, 58));
  // sunbeam spilling toward the cat
  poly([[716, 354], [934, 354], [1010, 760], [560, 760]], rgb(255, 214, 130, 52));
  // rug
  ellipse(560, 838, 430, 118, rgb(96, 62, 128));
  ellipse(560, 838, 372, 92, rgb(122, 82, 158));
  ellipse(560, 838, 300, 66, rgb(146, 104, 182));

  const orange = rgb(244, 141, 44);
  const darkOrange = rgb(214, 104, 26);
  const cream = rgb(255, 231, 196);
  // tail curled around the front of the body, striped tip
  let prev: [number, number] | null = null;
  for (let i = 0; i <= 28; i++) {
    const t = i / 28;
    const ang = Math.PI * (0.92 - 0.8 * t);
    const p: [number, number] = [700 + Math.cos(ang) * 300, 736 + Math.sin(ang) * 92];
    if (prev) capsule(prev[0], prev[1], p[0], p[1], 54 - 14 * t, orange);
    prev = p;
  }
  for (const t of [0.86, 0.93]) {
    const ang = Math.PI * (0.92 - 0.8 * t);
    circle(700 + Math.cos(ang) * 300, 736 + Math.sin(ang) * 92, 22, darkOrange);
  }
  // huge loaf body
  ellipse(700, 676, 300, 172, orange, -0.04);
  ellipse(712, 756, 218, 76, cream); // belly
  // back stripes, tucked inside the silhouette
  for (const [sx, sy, rot] of [[548, 566, 0.55], [652, 540, 0.28], [762, 536, 0], [862, 562, -0.32]] as const)
    ellipse(sx, sy, 13, 34, darkOrange, rot);
  // hind paw sticking out, toe beans up
  ellipse(896, 792, 74, 44, orange, -0.35);
  for (const [tx, ty] of [[930, 764], [952, 788], [946, 816]] as const)
    circle(tx, ty, 13, rgb(244, 150, 160));
  ellipse(908, 798, 20, 16, rgb(244, 150, 160), -0.35);
  // head, resting heavy on the rug
  circle(470, 668, 138, orange);
  // ears: one up, one flopped flat in surrender
  poly([[378, 566], [400, 452], [470, 532]], orange);
  poly([[392, 548], [406, 482], [446, 528]], rgb(244, 150, 160));
  ellipse(570, 556, 62, 28, orange, 0.85);
  ellipse(578, 564, 34, 13, rgb(244, 150, 160), 0.85);
  // forehead stripes
  for (const sx of [434, 470, 506]) ellipse(sx, 556, 10, 28, darkOrange);
  // muzzle and nose
  ellipse(470, 726, 74, 48, cream);
  poly([[450, 694], [490, 694], [470, 716]], rgb(232, 110, 130));
  capsule(470, 716, 470, 730, 5, rgb(150, 80, 60));
  ring(452, 726, 18, 5, rgb(150, 80, 60), 0.15 * Math.PI, 0.85 * Math.PI);
  ring(488, 726, 18, 5, rgb(150, 80, 60), 0.15 * Math.PI, 0.85 * Math.PI);
  // blissfully shut eyes (downward arcs)
  ring(400, 636, 30, 9, rgb(90, 48, 24), 0.1 * Math.PI, 0.9 * Math.PI);
  ring(540, 636, 30, 9, rgb(90, 48, 24), 0.1 * Math.PI, 0.9 * Math.PI);
  // whiskers, utterly relaxed
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++)
      capsule(470 + s * 56, 706 + i * 14, 470 + s * 168, 688 + i * 26, 4, rgb(255, 244, 224, 200));
  // front paw draped over the flopped ear: not hearing it
  capsule(604, 764, 534, 606, 70, darkOrange);
  capsule(604, 764, 534, 606, 60, orange);
  circle(530, 598, 38, orange);
  for (const [tx, ty] of [[512, 578], [534, 570], [554, 584]] as const)
    circle(tx, ty, 8, rgb(244, 150, 160));
  // sleep bubbles drifting up (no letters, just bubbles)
  for (const [bx, by, br] of [[368, 424, 16], [332, 362, 24], [288, 288, 34]] as const) {
    circle(bx, by, br, rgb(190, 226, 250, 90));
    ring(bx, by, br - 2, 4, rgb(220, 242, 255, 200));
    circle(bx - br * 0.35, by - br * 0.35, br * 0.22, rgb(255, 255, 255, 220));
  }
}

// ---- PUNCH: the world's worst alarm clock, giving it everything ----
function drawPunch(): void {
  const red = rgb(216, 48, 58);
  const darkRed = rgb(168, 30, 42);
  const brass = rgb(245, 183, 49);
  const ink = rgb(52, 36, 40);
  const cx = 186, cy = 664, r = 106;

  // flailing left arm and stomping legs, drawn behind the body
  capsule(cx - 88, cy + 30, cx - 138, cy - 66, 26, darkRed);
  circle(cx - 142, cy - 74, 20, brass); // cymbal hand
  ellipse(cx - 142, cy - 74, 34, 12, brass, -0.5);
  capsule(cx - 52, cy + 96, cx - 84, cy + 168, 24, darkRed);
  ellipse(cx - 96, cy + 178, 40, 16, ink, 0.15); // planted foot
  capsule(cx + 52, cy + 96, cx + 118, cy + 140, 24, darkRed);
  ellipse(cx + 140, cy + 132, 40, 16, ink, -0.55); // mid-stomp foot
  // dust puffs from the stomping
  for (const [dx, dy, dr] of [[cx + 168, cy + 168, 20], [cx + 196, cy + 150, 14], [cx - 128, cy + 190, 16]] as const)
    circle(dx, dy, dr, rgb(226, 214, 196, 150));

  // twin bells, hammer caught mid-flail between them
  capsule(cx - 62, cy - 84, cx - 96, cy - 128, 16, ink);
  capsule(cx + 62, cy - 84, cx + 96, cy - 128, 16, ink);
  ellipse(cx - 104, cy - 140, 52, 34, brass, -0.55);
  ellipse(cx + 104, cy - 140, 52, 34, brass, 0.55);
  ellipse(cx - 118, cy - 152, 30, 16, rgb(255, 220, 120), -0.55);
  ellipse(cx + 90, cy - 152, 30, 16, rgb(255, 220, 120), 0.55);
  capsule(cx, cy - 100, cx + 34, cy - 162, 12, ink);
  circle(cx + 40, cy - 168, 17, red);
  // shake arcs around both bells
  ring(cx - 104, cy - 140, 64, 7, rgb(255, 236, 170, 220), Math.PI * 1.05, Math.PI * 1.75);
  ring(cx - 104, cy - 140, 80, 6, rgb(255, 236, 170, 140), Math.PI * 1.1, Math.PI * 1.7);
  ring(cx + 104, cy - 140, 72, 7, rgb(255, 236, 170, 220), Math.PI * 1.25, Math.PI * 1.95);
  ring(cx + 104, cy - 140, 92, 6, rgb(255, 236, 170, 140), Math.PI * 1.3, Math.PI * 1.9);

  // body and face
  circle(cx, cy, r, red);
  circle(cx, cy, r - 16, rgb(255, 246, 226));
  // hour ticks (dots, not numerals: still no text)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    circle(cx + Math.cos(a) * 72, cy + Math.sin(a) * 72, i % 3 === 0 ? 7 : 4, ink);
  }
  // hands straining at seven o'clock sharp
  capsule(cx, cy, cx + 34, cy - 52, 11, ink);
  capsule(cx, cy, cx - 18, cy + 62, 13, ink);
  circle(cx, cy, 11, red);
  // squeezed-shut shouting eyes and angled brows
  capsule(cx - 52, cy - 34, cx - 28, cy - 20, 9, ink);
  capsule(cx - 52, cy - 6, cx - 28, cy - 20, 9, ink);
  capsule(cx + 52, cy - 34, cx + 28, cy - 20, 9, ink);
  capsule(cx + 52, cy - 6, cx + 28, cy - 20, 9, ink);
  capsule(cx - 56, cy - 52, cx - 26, cy - 40, 10, ink);
  capsule(cx + 56, cy - 52, cx + 26, cy - 40, 10, ink);
  // wide-open screaming mouth with tongue
  ellipse(cx, cy + 44, 30, 36, rgb(110, 32, 44));
  ellipse(cx, cy + 64, 19, 14, rgb(244, 130, 150));
  // sweat flying off in every direction
  for (const [sx, sy, rot] of [[cx - 128, cy - 30, 0.7], [cx + 126, cy - 44, -0.7],
                               [cx - 112, cy + 62, 1.1], [cx + 118, cy + 40, -1.1]] as const) {
    ellipse(sx, sy, 11, 19, rgb(120, 200, 245), rot);
    circle(sx - 3, sy - 6, 4, rgb(230, 248, 255));
  }

  // right arm hoisting a megaphone at the cat's one upright ear
  capsule(cx + 84, cy + 44, cx + 128, cy - 58, 26, darkRed);
  poly([[cx + 116, cy - 92], [cx + 116, cy - 28], [cx + 196, cy + 2], [cx + 196, cy - 122]],
       rgb(64, 140, 196));
  ellipse(cx + 196, cy - 60, 16, 62, rgb(38, 96, 148));
  ellipse(cx + 196, cy - 60, 9, 47, rgb(24, 64, 104));
  capsule(cx + 116, cy - 28, cx + 128, cy + 8, 14, ink); // handle
  circle(cx + 124, cy - 52, 17, brass); // gripping hand
  // sound waves blasting out... and dying against the sleeping head
  ring(cx + 206, cy - 60, 32, 8, rgb(255, 236, 170, 235), Math.PI * 1.78, Math.PI * 2.22);
  ring(cx + 206, cy - 60, 56, 7, rgb(255, 236, 170, 160), Math.PI * 1.8, Math.PI * 2.2);
  ring(cx + 206, cy - 60, 80, 6, rgb(255, 236, 170, 90), Math.PI * 1.82, Math.PI * 2.18);
}

function validate(png: Buffer): string[] {
  const problems: string[] = [];
  if (png.length === 0) problems.push("png is empty");
  if (png.length > 1024 * 1024) problems.push(`png is ${png.length} bytes, cap is 1 MiB`);
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (!signature.every((b, i) => png[i] === b)) problems.push("missing PNG signature");
  if (png.readUInt32BE(16) !== W || png.readUInt32BE(20) !== H)
    problems.push(`IHDR is ${png.readUInt32BE(16)}x${png.readUInt32BE(20)}, want ${W}x${H}`);
  return problems;
}

// ---- hand-written PNG encoder ----
const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc(H * (1 + W * 4));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 4)] = 0; // filter: none
    Buffer.from(px.buffer, y * W * 4, W * 4).copy(raw, y * (1 + W * 4) + 1);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function main(): void {
  drawOpener();
  drawPunch();
  const png = encodePng();
  const problems = validate(png);
  if (problems.length > 0) {
    console.error("invalid entry:", problems.join("; "));
    process.exit(1);
  }
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, "entry.png"), png);
  console.log(`wrote ${W}x${H} png, ${png.length} bytes, to ${join(outDir, "entry.png")}`);
}

main();

import { mulberry32 } from "./neural";

/**
 * Deterministic generative artwork, computed at build time.
 * Each project or ecosystem entry gets a signature composition from its slug,
 * so visuals are unique, stable between builds and cost nothing on the client.
 */

export type ArtPattern = "flow" | "rings" | "grid" | "radial";

export type ArtPaths = {
  base: string[];
  accent: string[];
  nodes: { x: number; y: number; r: number; accent?: boolean }[];
};

export const ART_W = 1600;
export const ART_H = 1000;

export function seedFrom(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Smooth 2D value noise with a seeded lattice. */
function makeNoise(rand: () => number) {
  const size = 256;
  const perm = new Uint8Array(size * 2);
  const vals = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    perm[i] = i;
    vals[i] = rand();
  }
  for (let i = size - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = perm[i]!;
    perm[i] = perm[j]!;
    perm[j] = tmp;
  }
  for (let i = 0; i < size; i++) perm[i + size] = perm[i]!;
  const fade = (t: number) => t * t * (3 - 2 * t);
  const lattice = (x: number, y: number) => vals[perm[(perm[x & 255]! + y) & 511]! & 255]!;
  return (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = fade(xf);
    const v = fade(yf);
    const a = lattice(xi, yi);
    const b = lattice(xi + 1, yi);
    const c = lattice(xi, yi + 1);
    const d = lattice(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}

const r1 = (n: number) => Math.round(n * 10) / 10;

function toPath(points: [number, number][]) {
  return points.map(([x, y], i) => `${i ? "L" : "M"}${r1(x)} ${r1(y)}`).join("");
}

function flow(rand: () => number): ArtPaths {
  const noise = makeNoise(rand);
  const base: string[] = [];
  const accent: string[] = [];
  const nodes: ArtPaths["nodes"] = [];
  const lines = 34;
  for (let i = 0; i < lines; i++) {
    let x = -120 + rand() * 260;
    let y = (i / lines) * ART_H * 1.3 - 150;
    const pts: [number, number][] = [[x, y]];
    for (let s = 0; s < 34; s++) {
      const a = (noise(x * 0.0014 + 3, y * 0.0014) - 0.5) * Math.PI * 0.95 - 0.12;
      x += Math.cos(a) * 56;
      y += Math.sin(a) * 56;
      pts.push([x, y]);
    }
    const isAccent = i % 9 === 4;
    (isAccent ? accent : base).push(toPath(pts));
    if (isAccent) {
      const p = pts[Math.floor(pts.length * (0.35 + rand() * 0.4))]!;
      nodes.push({ x: r1(p[0]), y: r1(p[1]), r: 5, accent: true });
    } else if (i % 4 === 0) {
      const p = pts[Math.floor(rand() * pts.length)]!;
      nodes.push({ x: r1(p[0]), y: r1(p[1]), r: 2.5 });
    }
  }
  return { base, accent, nodes };
}

function rings(rand: () => number): ArtPaths {
  const base: string[] = [];
  const accent: string[] = [];
  const nodes: ArtPaths["nodes"] = [];
  const cx = ART_W * (0.58 + rand() * 0.12);
  const cy = ART_H * (0.46 + rand() * 0.1);
  const count = 22;
  for (let i = 1; i <= count; i++) {
    const r = i * 40;
    const k = 3 + (i % 4);
    const phase = rand() * Math.PI * 2;
    const amp = 0.025 + (i / count) * 0.05;
    const pts: [number, number][] = [];
    for (let s = 0; s <= 56; s++) {
      const th = (s / 56) * Math.PI * 2;
      const rr = r * (1 + amp * Math.sin(k * th + phase));
      pts.push([cx + Math.cos(th) * rr * 1.08, cy + Math.sin(th) * rr]);
    }
    const isAccent = i === 6 || i === 13;
    (isAccent ? accent : base).push(`${toPath(pts)}Z`);
    if (i % 5 === 0 || isAccent) {
      const th = rand() * Math.PI * 2;
      nodes.push({ x: r1(cx + Math.cos(th) * r * 1.08), y: r1(cy + Math.sin(th) * r), r: isAccent ? 5 : 2.5, accent: isAccent });
    }
  }
  nodes.push({ x: r1(cx), y: r1(cy), r: 4 });
  return { base, accent, nodes };
}

function grid(rand: () => number): ArtPaths {
  const base: string[] = [];
  const accent: string[] = [];
  const nodes: ArtPaths["nodes"] = [];
  const step = 80;
  for (let x = step; x < ART_W; x += step) base.push(`M${x} 0V${ART_H}`);
  for (let y = step; y < ART_H; y += step) base.push(`M0 ${y}H${ART_W}`);
  // A few orthogonal routes across the grid.
  for (let r = 0; r < 4; r++) {
    let x = step * (1 + Math.floor(rand() * 4));
    let y = step * (1 + Math.floor(rand() * 10));
    const pts: [number, number][] = [[x, y]];
    for (let s = 0; s < 7; s++) {
      if (s % 2 === 0) x = Math.min(ART_W - step, x + step * (2 + Math.floor(rand() * 5)));
      else y = Math.max(step, Math.min(ART_H - step, y + step * (Math.floor(rand() * 7) - 3)));
      pts.push([x, y]);
    }
    (r === 0 ? accent : base).push(toPath(pts));
    pts.forEach(([px, py], i) => {
      if (i === 0 || i === pts.length - 1 || rand() < 0.3) nodes.push({ x: px, y: py, r: r === 0 ? 6 : 3.5, accent: r === 0 });
    });
  }
  return { base, accent, nodes };
}

function radial(rand: () => number): ArtPaths {
  const noise = makeNoise(rand);
  const base: string[] = [];
  const accent: string[] = [];
  const nodes: ArtPaths["nodes"] = [];
  const cx = ART_W * 0.32;
  const cy = ART_H * 0.55;
  for (let i = 0; i < 44; i++) {
    let a = (i / 44) * Math.PI * 2;
    let x = cx;
    let y = cy;
    const pts: [number, number][] = [[x, y]];
    const len = 10 + Math.floor(rand() * 14);
    for (let s = 0; s < len; s++) {
      a += (noise(x * 0.004, y * 0.004) - 0.5) * 0.7;
      x += Math.cos(a) * 42;
      y += Math.sin(a) * 42;
      pts.push([x, y]);
    }
    const isAccent = i % 11 === 3;
    (isAccent ? accent : base).push(toPath(pts));
    const end = pts[pts.length - 1]!;
    nodes.push({ x: r1(end[0]), y: r1(end[1]), r: isAccent ? 5 : 2.2, accent: isAccent });
  }
  return { base, accent, nodes };
}

const generators: Record<ArtPattern, (rand: () => number) => ArtPaths> = { flow, rings, grid, radial };

export function generateArt(pattern: ArtPattern, seedText: string): ArtPaths {
  return generators[pattern](mulberry32(seedFrom(`${pattern}:${seedText}`)));
}

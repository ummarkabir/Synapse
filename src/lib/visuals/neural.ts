/**
 * Neural field renderer.
 *
 * A seeded 3D cloud of nodes joined to their nearest neighbours. Impulses travel the
 * network hop by hop (a synapse firing) and nodes flash as they receive a signal.
 * The pointer behaves like one more neuron: nearby nodes reach out to it.
 *
 * Pure Canvas 2D with a hand-rolled perspective projection: no WebGL dependency,
 * a few hundred draw calls per frame, and a static single-frame mode for
 * reduced-motion users.
 */

export type NeuralShape = "cloud" | "band";

export type NeuralOptions = {
  shape: NeuralShape;
  count: number;
  seed: number;
  tone: "dark" | "light";
  /** Field centre as a fraction of the canvas, per layout. */
  layout: (w: number, h: number) => { cx: number; cy: number; size: number };
  interactive: boolean;
  impulseRate: number;
};

type Node = {
  x: number;
  y: number;
  z: number;
  lobe: number;
  phase: number;
  // projected
  sx: number;
  sy: number;
  depth: number;
  scale: number;
  flash: number;
  neighbours: number[];
};

type Impulse = {
  path: number[];
  seg: number;
  t: number;
  speed: number;
};

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Built = { nodes: Node[]; bridges: [number, number][] };

function makeNode(x: number, y: number, z: number, rand: () => number, lobe: number): Node {
  return { x, y, z, lobe, phase: rand() * Math.PI * 2, sx: 0, sy: 0, depth: 0, scale: 1, flash: 0, neighbours: [] };
}

/** Connect each node to its k nearest neighbours within the same lobe. */
function connect(nodes: Node[], k: number) {
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i]!;
    const dists: { j: number; d: number }[] = [];
    for (let j = 0; j < nodes.length; j++) {
      if (i === j) continue;
      const b = nodes[j]!;
      if (b.lobe !== a.lobe) continue;
      dists.push({ j, d: (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2 });
    }
    dists.sort((p, q) => p.d - q.d);
    for (let n = 0; n < Math.min(k, dists.length); n++) {
      const j = dists[n]!.j;
      if (!a.neighbours.includes(j)) a.neighbours.push(j);
      const b = nodes[j]!;
      if (!b.neighbours.includes(i)) b.neighbours.push(i);
    }
  }
}

/**
 * "cloud": two neural clusters facing each other across a cleft, each trailing
 * dendrite filaments, joined by a handful of bridge connections — a synapse.
 * "band": a single flowing transmission ribbon.
 */
function buildNodes(shape: NeuralShape, count: number, rand: () => number): Built {
  const nodes: Node[] = [];
  const bridges: [number, number][] = [];

  if (shape === "band") {
    for (let i = 0; i < count; i++) {
      const u = rand() * 2 - 1;
      const x = u * 1.9;
      const y = Math.sin(u * 2.6) * 0.22 + (rand() - 0.5) * 0.36 * (1 - Math.abs(u) * 0.4);
      const z = (rand() - 0.5) * 0.9;
      nodes.push(makeNode(x, y, z, rand, 0));
    }
    connect(nodes, 2);
    return { nodes, bridges };
  }

  const golden = Math.PI * (3 - Math.sqrt(5));
  const lobes = [
    { cx: -0.66, cy: 0.1, r: 0.6, dir: -1 },
    { cx: 0.7, cy: -0.08, r: 0.54, dir: 1 },
  ];
  const perLobe = Math.floor((count * 0.78) / 2);
  const dendritesPerLobe = Math.floor((count * 0.22) / 2);

  lobes.forEach((lobe, li) => {
    // Soma: an organic shell with a sparse interior.
    for (let i = 0; i < perLobe; i++) {
      const yy = 1 - (i / (perLobe - 1)) * 2;
      const rr = Math.sqrt(1 - yy * yy);
      const th = golden * i + li;
      const interior = rand() < 0.2;
      const lump = 0.82 + 0.18 * Math.sin(th * 1.3 + yy * 2.7);
      const radius = (interior ? 0.25 + rand() * 0.5 : lump + (rand() - 0.5) * 0.1) * lobe.r;
      // Flatten the face that looks across the cleft.
      let x = Math.cos(th) * rr * radius;
      if (Math.sign(x) === -lobe.dir) x *= 0.62;
      nodes.push(makeNode(lobe.cx + x, lobe.cy + yy * radius * 0.9, Math.sin(th) * rr * radius, rand, li));
    }
    // Dendrites: filaments reaching away from the cleft.
    const filaments = 5;
    for (let f = 0; f < filaments; f++) {
      const ang = (f / (filaments - 1) - 0.5) * 2.2 + (rand() - 0.5) * 0.3;
      const tilt = (rand() - 0.5) * 0.9;
      const steps = Math.max(2, Math.floor(dendritesPerLobe / filaments));
      let x = lobe.cx + lobe.dir * lobe.r * 0.7 * Math.cos(ang);
      let y = lobe.cy + lobe.r * 0.7 * Math.sin(ang);
      let z = tilt * 0.3;
      for (let s = 0; s < steps; s++) {
        x += lobe.dir * (0.11 + rand() * 0.05) * Math.cos(ang);
        y += (0.1 + rand() * 0.05) * Math.sin(ang) + (rand() - 0.5) * 0.05;
        z += tilt * 0.08;
        nodes.push(makeNode(x, y, z, rand, li));
      }
    }
  });

  connect(nodes, 3);

  // Bridges across the cleft: pair the nodes of each lobe that face each other.
  const facing = (li: number) =>
    nodes
      .map((n, i) => ({ n, i }))
      .filter(({ n }) => n.lobe === li)
      .sort((a, b) => (li === 0 ? b.n.x - a.n.x : a.n.x - b.n.x))
      .slice(0, 5)
      .map(({ i }) => i);
  const left = facing(0);
  const right = facing(1);
  left.forEach((a, i) => {
    const b = right[i];
    if (b === undefined) return;
    bridges.push([a, b]);
    nodes[a]!.neighbours.push(b);
    nodes[b]!.neighbours.push(a);
  });

  return { nodes, bridges };
}

export class NeuralRenderer {
  private ctx: CanvasRenderingContext2D;
  private nodes: Node[];
  private edges: [number, number][] = [];
  private bridges: [number, number][] = [];
  private impulses: Impulse[] = [];
  private rand: () => number;
  private w = 0;
  private h = 0;
  private dpr = 1;
  private cx = 0;
  private cy = 0;
  private size = 0;
  private rotX = 0.22;
  private targetX = 0;
  private targetY = 0;
  private offY = 0;
  private pointer = { x: -9999, y: -9999, active: false };
  private lastSpawn = 0;
  private elapsed = 0;
  private colors: { node: string; edge: string; impulse: string; reach: string };
  /** 0 → 1 as the field scrolls away; disperses and fades the network. */
  progress = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    private opts: NeuralOptions,
  ) {
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) throw new Error("Canvas 2D not supported");
    this.ctx = ctx;
    this.rand = mulberry32(opts.seed);
    const built = buildNodes(opts.shape, opts.count, this.rand);
    this.nodes = built.nodes;
    this.bridges = built.bridges;
    const bridgeKeys = new Set(built.bridges.map(([a, b]) => (a < b ? `${a}-${b}` : `${b}-${a}`)));
    const seen = new Set<string>(bridgeKeys);
    this.nodes.forEach((n, i) =>
      n.neighbours.forEach((j) => {
        const key = i < j ? `${i}-${j}` : `${j}-${i}`;
        if (!seen.has(key)) {
          seen.add(key);
          this.edges.push([i, j]);
        }
      }),
    );
    this.colors =
      opts.tone === "dark"
        ? { node: "240,240,233", edge: "240,240,233", impulse: "183,250,116", reach: "183,250,116" }
        : { node: "16,17,16", edge: "16,17,16", impulse: "16,17,16", reach: "16,17,16" };
  }

  resize(width: number, height: number, dpr: number) {
    this.w = width;
    this.h = height;
    this.dpr = dpr;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    const { cx, cy, size } = this.opts.layout(width, height);
    this.cx = cx;
    this.cy = cy;
    this.size = size;
  }

  setPointer(x: number, y: number, active: boolean) {
    this.pointer.x = x;
    this.pointer.y = y;
    this.pointer.active = active;
    if (active) {
      this.targetY = ((x - this.cx) / Math.max(this.w, 1)) * 0.9;
      this.targetX = ((y - this.cy) / Math.max(this.h, 1)) * 0.5;
    } else {
      this.targetX = 0;
      this.targetY = 0;
    }
  }

  /** Fire a burst of impulses from the node nearest to a screen point. */
  fireAt(x: number, y: number, count = 3) {
    const i = this.nearest(x, y);
    if (i < 0) return;
    for (let n = 0; n < count; n++) this.spawn(i);
  }

  private nearest(x: number, y: number) {
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i]!;
      const d = (n.sx - x) ** 2 + (n.sy - y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  /** Walk `hops` random steps within one lobe, starting at `from`. */
  private walk(from: number, hops: number, lobe: number) {
    const path = [from];
    for (let h = 0; h < hops; h++) {
      const cur = this.nodes[path[path.length - 1]!]!;
      const options = cur.neighbours.filter((j) => this.nodes[j]!.lobe === lobe && !path.includes(j));
      if (!options.length) break;
      path.push(options[Math.floor(this.rand() * options.length)]!);
    }
    return path;
  }

  /** A signal that gathers in one cluster, crosses the cleft and spreads in the other. */
  private spawnTransmission() {
    const bridge = this.bridges[Math.floor(this.rand() * this.bridges.length)];
    if (!bridge) return this.spawn();
    const forward = this.rand() < 0.75;
    const [a, b] = forward ? bridge : [bridge[1], bridge[0]];
    const before = this.walk(a, 2 + Math.floor(this.rand() * 3), this.nodes[a]!.lobe).reverse();
    const after = this.walk(b, 2 + Math.floor(this.rand() * 3), this.nodes[b]!.lobe);
    this.impulses.push({ path: [...before, ...after], seg: 0, t: 0, speed: 1.8 + this.rand() * 1.2 });
  }

  private spawn(start?: number) {
    const from = start ?? Math.floor(this.rand() * this.nodes.length);
    const path = [from];
    const hops = 3 + Math.floor(this.rand() * 5);
    for (let h = 0; h < hops; h++) {
      const cur = this.nodes[path[path.length - 1]!]!;
      const options = cur.neighbours.filter((j) => j !== path[path.length - 2]);
      if (!options.length) break;
      path.push(options[Math.floor(this.rand() * options.length)]!);
    }
    if (path.length < 2) return;
    this.impulses.push({ path, seg: 0, t: 0, speed: 1.6 + this.rand() * 1.4 });
  }

  /** Advance the simulation by dt seconds and draw one frame. */
  frame(dt: number, animate: boolean) {
    const { ctx, nodes, colors } = this;
    if (animate) this.elapsed += dt;
    const t = this.elapsed;
    const intro = animate ? Math.min(1, t / 2.4) : 1;

    // Ease rotation towards pointer-influenced targets.
    if (animate) {
      this.rotX += (0.22 + this.targetX - this.rotX) * Math.min(1, dt * 1.8);
      this.offY += (this.targetY - this.offY) * Math.min(1, dt * 1.8);
    }
    const ry = (this.opts.shape === "cloud" ? Math.sin(t * 0.11) * 0.55 : t * 0.04) + this.offY;
    const cosY = Math.cos(ry);
    const sinY = Math.sin(ry);
    const cosX = Math.cos(this.rotX);
    const sinX = Math.sin(this.rotX);

    const disperse = 1 + this.progress * 0.9;
    const fade = 1 - this.progress * 0.9;
    const fov = 3.2;

    for (const n of nodes) {
      const breathe = animate ? Math.sin(t * 0.8 + n.phase) * 0.018 : 0;
      const x0 = n.x * (1 + breathe) * disperse;
      const y0 = n.y * (1 + breathe) * disperse;
      const z0 = n.z * (1 + breathe) * disperse;
      const x1 = x0 * cosY - z0 * sinY;
      const z1 = x0 * sinY + z0 * cosY;
      const y1 = y0 * cosX - z1 * sinX;
      const z2 = y0 * sinX + z1 * cosX;
      const s = fov / (fov + z2);
      n.sx = this.cx + x1 * s * this.size;
      n.sy = this.cy + y1 * s * this.size;
      n.scale = s;
      n.depth = Math.min(1, Math.max(0, (1.4 - z2) / 2.8));
      n.flash = Math.max(0, n.flash - dt * 1.6);
    }

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.lineCap = "round";

    // Edges, bucketed by depth to minimise state changes.
    const buckets: [number, number][][] = [[], [], []];
    for (const e of this.edges) {
      const d = (nodes[e[0]]!.depth + nodes[e[1]]!.depth) / 2;
      buckets[d < 0.38 ? 0 : d < 0.66 ? 1 : 2]!.push(e);
    }
    const edgeAlpha = [0.06, 0.13, 0.24];
    ctx.lineWidth = 0.8;
    buckets.forEach((bucket, bi) => {
      ctx.strokeStyle = `rgba(${colors.edge},${edgeAlpha[bi]! * intro * fade})`;
      ctx.beginPath();
      for (const [a, b] of bucket) {
        const na = nodes[a]!;
        const nb = nodes[b]!;
        ctx.moveTo(na.sx, na.sy);
        ctx.lineTo(nb.sx, nb.sy);
      }
      ctx.stroke();
    });

    // The cleft: bridge connections between the two clusters.
    if (this.bridges.length) {
      ctx.setLineDash([2, 5]);
      ctx.strokeStyle = `rgba(${colors.edge},${0.22 * intro * fade})`;
      ctx.beginPath();
      for (const [a, b] of this.bridges) {
        ctx.moveTo(nodes[a]!.sx, nodes[a]!.sy);
        ctx.lineTo(nodes[b]!.sx, nodes[b]!.sy);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Pointer reach: the cursor connects to its nearest nodes.
    const p = this.pointer;
    if (this.opts.interactive && p.active) {
      const reach = Math.min(190, this.size * 0.6);
      ctx.lineWidth = 0.9;
      let linked = 0;
      for (const n of nodes) {
        const d = Math.hypot(n.sx - p.x, n.sy - p.y);
        if (d < reach && linked < 6) {
          const a = (1 - d / reach) * 0.55 * fade;
          ctx.strokeStyle = `rgba(${colors.reach},${a})`;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(n.sx, n.sy);
          ctx.stroke();
          n.flash = Math.max(n.flash, (1 - d / reach) * 0.6);
          linked++;
        }
      }
      if (animate && linked > 0 && t - this.lastSpawn > 0.45) {
        this.lastSpawn = t;
        this.spawn(this.nearest(p.x, p.y));
      }
    }

    // Nodes
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i]!;
      const nodeIntro = Math.min(1, Math.max(0, intro * 1.6 - (i / nodes.length) * 0.6));
      const r = (0.7 + n.depth * 1.5) * n.scale;
      const a = (0.18 + n.depth * 0.62) * nodeIntro * fade;
      ctx.fillStyle = `rgba(${colors.node},${a})`;
      ctx.beginPath();
      ctx.arc(n.sx, n.sy, r, 0, Math.PI * 2);
      ctx.fill();
      if (n.flash > 0.02) {
        ctx.fillStyle = `rgba(${colors.impulse},${n.flash * 0.9 * fade})`;
        ctx.beginPath();
        ctx.arc(n.sx, n.sy, r + 2.5 * n.flash, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Impulses travelling the network
    if (animate) {
      if (intro > 0.6 && this.rand() < this.opts.impulseRate * dt) {
        if (this.bridges.length && this.rand() < 0.45) this.spawnTransmission();
        else this.spawn();
      }
      if (this.impulses.length > 28) this.impulses.splice(0, this.impulses.length - 28);
    }
    ctx.lineWidth = 1.6;
    this.impulses = this.impulses.filter((imp) => {
      const a = nodes[imp.path[imp.seg]!]!;
      const b = nodes[imp.path[imp.seg + 1]!]!;
      if (animate) {
        const len = Math.max(20, Math.hypot(b.sx - a.sx, b.sy - a.sy));
        imp.t += (dt * imp.speed * 120) / len;
      }
      if (imp.t >= 1) {
        b.flash = 1;
        imp.seg++;
        imp.t = 0;
        return imp.seg < imp.path.length - 1;
      }
      const x = a.sx + (b.sx - a.sx) * imp.t;
      const y = a.sy + (b.sy - a.sy) * imp.t;
      const tail = Math.max(0, imp.t - 0.35);
      const tx = a.sx + (b.sx - a.sx) * tail;
      const ty = a.sy + (b.sy - a.sy) * tail;
      const grad = ctx.createLinearGradient(tx, ty, x, y);
      grad.addColorStop(0, `rgba(${colors.impulse},0)`);
      grad.addColorStop(1, `rgba(${colors.impulse},${0.95 * fade})`);
      ctx.strokeStyle = grad;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.fillStyle = `rgba(${colors.impulse},${fade})`;
      ctx.beginPath();
      ctx.arc(x, y, 1.9, 0, Math.PI * 2);
      ctx.fill();
      return true;
    });
  }
}

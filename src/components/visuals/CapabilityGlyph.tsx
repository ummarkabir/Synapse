import type { CSSProperties } from "react";

import { cn } from "@/lib/cn";

type Glyph = "web" | "software" | "intelligence" | "strategy";

const d = (i: number) => ({ ["--i" as string]: i }) as CSSProperties;

/** Layered frames: interfaces stacked in depth. */
function Web() {
  return (
    <>
      <rect x="40" y="70" width="230" height="170" rx="6" className="glyph-draw opacity-35" pathLength={1} style={d(0)} />
      <rect x="80" y="110" width="230" height="170" rx="6" className="glyph-draw opacity-60" pathLength={1} style={d(1)} />
      <rect x="120" y="150" width="240" height="180" rx="6" className="glyph-draw" pathLength={1} style={d(2)} />
      {[
        [40, 70, 120, 150],
        [270, 70, 360, 150],
        [40, 240, 120, 330],
        [270, 240, 360, 330],
      ].map(([x1, y1, x2, y2], i) => (
        <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} className="glyph-fade opacity-30" strokeDasharray="3 5" style={d(3 + i)} />
      ))}
      <line x1="120" y1="176" x2="360" y2="176" className="glyph-draw" pathLength={1} style={d(4)} />
      <rect x="142" y="196" width="92" height="70" rx="3" className="glyph-draw" pathLength={1} style={d(5)} />
      <line x1="254" y1="204" x2="338" y2="204" className="glyph-draw" pathLength={1} style={d(6)} />
      <line x1="254" y1="222" x2="320" y2="222" className="glyph-draw" pathLength={1} style={d(6.5)} />
      <line x1="254" y1="240" x2="330" y2="240" className="glyph-draw" pathLength={1} style={d(7)} />
      <line x1="142" y1="296" x2="300" y2="296" className="glyph-draw opacity-50" pathLength={1} style={d(7.5)} />
      <circle cx="360" cy="150" r="6" className="glyph-node fill-neural stroke-none" style={d(8)} />
      <circle cx="360" cy="150" r="16" className="glyph-pulse stroke-neural" />
    </>
  );
}

/** A modular hierarchy: systems composed of dependable parts. */
function Software() {
  const mid = [100, 200, 300];
  const leaves: [number, number][] = [
    [100, 50],
    [100, 150],
    [200, 200],
    [300, 250],
    [300, 350],
  ];
  return (
    <>
      {mid.map((x, i) => (
        <path key={x} d={`M200 92 C200 140 ${x} 136 ${x} 182`} className="glyph-draw" pathLength={1} style={d(1 + i * 0.4)} />
      ))}
      {leaves.map(([parent, x], i) => (
        <path key={i} d={`M${parent} 198 C${parent} 250 ${x} 246 ${x} 292`} className="glyph-draw opacity-70" pathLength={1} style={d(3 + i * 0.3)} />
      ))}
      <rect x="186" y="64" width="28" height="28" rx="4" className="glyph-draw" pathLength={1} style={d(0)} />
      {mid.map((x, i) => (
        <rect key={x} x={x - 9} y="182" width="18" height="18" rx="3" className="glyph-draw" pathLength={1} style={d(2 + i * 0.3)} />
      ))}
      {leaves.map(([, x], i) => (
        <rect key={i} x={x - 16} y="292" width="32" height="32" rx="4" className="glyph-draw opacity-80" pathLength={1} style={d(4.5 + i * 0.25)} />
      ))}
      <path d="M200 92 C200 140 300 136 300 182 M300 198 C300 250 350 246 350 292" className="glyph-draw stroke-neural" strokeWidth="1.75" pathLength={1} style={d(6)} />
      <circle cx="350" cy="308" r="5" className="glyph-node fill-neural stroke-none" style={d(7)} />
    </>
  );
}

/** Layers of nodes, densely connected, with one live route through them. */
function Intelligence() {
  const layers = [
    { x: 60, n: 4 },
    { x: 150, n: 6 },
    { x: 250, n: 6 },
    { x: 340, n: 3 },
  ];
  const pts = layers.map(({ x, n }) => Array.from({ length: n }, (_, i) => [x, 80 + ((i + 0.5) * 240) / n] as [number, number]));
  const route = [pts[0]![1]!, pts[1]![3]!, pts[2]![2]!, pts[3]![1]!];
  return (
    <>
      {pts.slice(0, -1).map((layer, li) =>
        layer.flatMap(([x1, y1], a) =>
          pts[li + 1]!.map(([x2, y2], b) => (
            <line key={`${li}-${a}-${b}`} x1={x1} y1={y1} x2={x2} y2={y2} className="glyph-fade opacity-[0.18]" style={d(li)} />
          )),
        ),
      )}
      <path
        d={`M${route.map(([x, y]) => `${x} ${y}`).join(" L")}`}
        className="glyph-draw stroke-neural"
        strokeWidth="1.75"
        pathLength={1}
        style={d(4)}
      />
      {pts.flat().map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="5" className="glyph-node fill-[var(--surface-bg)]" style={d(1 + i * 0.08)} />
      ))}
      {route.map(([x, y], i) => (
        <circle key={`r${i}`} cx={x} cy={y} r="5" className="glyph-node fill-neural stroke-neural" style={d(5 + i * 0.3)} />
      ))}
    </>
  );
}

/** Many possible routes, one chosen path: strategy as navigation. */
function Strategy() {
  return (
    <>
      {Array.from({ length: 8 }, (_, r) =>
        Array.from({ length: 8 }, (_, c) => (
          <circle key={`${r}-${c}`} cx={60 + c * 40} cy={60 + r * 40} r="1.3" className="glyph-fade fill-current stroke-none opacity-30" style={d(0)} />
        )),
      )}
      <path d="M70 320 C70 200 180 260 220 170 S320 60 330 90" className="glyph-fade opacity-40" strokeDasharray="4 6" style={d(1)} />
      <path d="M70 320 C160 330 140 140 260 150 S330 130 330 90" className="glyph-fade opacity-40" strokeDasharray="4 6" style={d(1.5)} />
      <path d="M70 320 C40 160 260 300 300 200 S330 120 330 90" className="glyph-fade opacity-40" strokeDasharray="4 6" style={d(2)} />
      <path d="M70 320 C150 300 170 220 210 200 S300 170 330 90" className="glyph-draw stroke-neural" strokeWidth="1.75" pathLength={1} style={d(3)} />
      <circle cx="70" cy="320" r="8" className="glyph-node fill-current stroke-none" style={d(2.5)} />
      <circle cx="210" cy="200" r="4.5" className="glyph-node fill-neural stroke-none" style={d(5)} />
      <circle cx="330" cy="90" r="10" className="glyph-node fill-neural stroke-none" style={d(6)} />
      <circle cx="330" cy="90" r="24" className="glyph-draw" pathLength={1} style={d(6.5)} />
    </>
  );
}

const glyphs: Record<Glyph, () => React.JSX.Element> = {
  web: Web,
  software: Software,
  intelligence: Intelligence,
  strategy: Strategy,
};

/** Bespoke line diagram for each capability. Decorative; draws in on mount. */
export function CapabilityGlyph({ kind, className }: { kind: Glyph; className?: string }) {
  const G = glyphs[kind];
  return (
    <svg
      viewBox="0 0 400 400"
      className={cn("glyph h-full w-full overflow-visible", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
    >
      <G />
    </svg>
  );
}

import fs from "node:fs/promises";
import path from "node:path";

import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 };

type OgInput = {
  eyebrow: string;
  title: string;
  background?: string;
  foreground?: string;
  accent?: string;
};

let fontData: Promise<Buffer> | undefined;
function font() {
  fontData ??= fs.readFile(path.join(process.cwd(), "src/assets/fonts/host-grotesk-500.woff"));
  return fontData;
}

/** Branded social card used by every route's opengraph-image. */
export async function renderOg({ eyebrow, title, background = "#101110", foreground = "#F0F0E9", accent = "#B7FA74" }: OgInput) {
  const size = title.length > 34 ? 84 : title.length > 22 ? 104 : 128;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background,
          color: foreground,
          padding: "64px 72px",
          fontFamily: "Host Grotesk",
          position: "relative",
        }}
      >
        <svg width="1200" height="630" viewBox="0 0 1200 630" style={{ position: "absolute", top: 0, left: 0 }}>
          <g stroke={foreground} strokeOpacity="0.14" strokeWidth="1.2">
            <line x1="760" y1="120" x2="880" y2="200" />
            <line x1="880" y1="200" x2="830" y2="320" />
            <line x1="830" y1="320" x2="720" y2="260" />
            <line x1="720" y1="260" x2="760" y2="120" />
            <line x1="880" y1="200" x2="1010" y2="250" />
            <line x1="1010" y1="250" x2="1100" y2="160" />
            <line x1="1010" y1="250" x2="1080" y2="360" />
            <line x1="1080" y1="360" x2="960" y2="400" />
            <line x1="960" y1="400" x2="1010" y2="250" />
          </g>
          <line x1="880" y1="200" x2="1010" y2="250" stroke={accent} strokeWidth="2" />
          {[
            [760, 120],
            [880, 200],
            [830, 320],
            [720, 260],
            [1010, 250],
            [1100, 160],
            [1080, 360],
            [960, 400],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i === 1 || i === 4 ? 6 : 4} fill={i === 1 || i === 4 ? accent : foreground} fillOpacity={i === 1 || i === 4 ? 1 : 0.5} />
          ))}
        </svg>
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 34, letterSpacing: "-1.3px" }}>
          <svg width="52" height="32" viewBox="0 0 32 20">
            <path d="M2 10a8 8 0 0 1 8-8h1.5v16H10a8 8 0 0 1-8-8Z" fill={foreground} />
            <path d="M30 10a8 8 0 0 1-8 8h-1.5V2H22a8 8 0 0 1 8 8Z" fill={foreground} />
            <circle cx="16" cy="10" r="2.1" fill={accent} />
          </svg>
          Synapse
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <div style={{ display: "flex", fontSize: 22, letterSpacing: "3px", textTransform: "uppercase", opacity: 0.7 }}>{eyebrow}</div>
          <div style={{ display: "flex", fontSize: size, lineHeight: 0.92, letterSpacing: `${-size * 0.05}px`, maxWidth: 1000 }}>{title}</div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: [{ name: "Host Grotesk", data: await font(), weight: 500, style: "normal" }] },
  );
}

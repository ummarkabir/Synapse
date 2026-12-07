import { ART_H, ART_W, generateArt, type ArtPattern } from "@/lib/visuals/art";
import { cn } from "@/lib/cn";

type SignatureArtProps = {
  pattern: ArtPattern;
  seed: string;
  foreground: string;
  accent: string;
  className?: string;
  /** Opacity of the base linework. */
  density?: number;
};

/**
 * Generative signature artwork (build-time SVG). Decorative.
 * Lines are drawn in with a CSS animation when the parent carries `data-art-play`.
 */
export function SignatureArt({ pattern, seed, foreground, accent, className, density = 0.22 }: SignatureArtProps) {
  const art = generateArt(pattern, seed);
  return (
    <svg
      viewBox={`0 0 ${ART_W} ${ART_H}`}
      preserveAspectRatio="xMidYMid slice"
      className={cn("signature-art pointer-events-none absolute inset-0 h-full w-full", className)}
      aria-hidden="true"
      focusable="false"
    >
      <g fill="none" stroke={foreground} strokeOpacity={density} strokeWidth={1.1} vectorEffect="non-scaling-stroke">
        {art.base.map((d, i) => (
          <path key={i} d={d} vectorEffect="non-scaling-stroke" />
        ))}
      </g>
      <g fill="none" stroke={accent} strokeWidth={1.6} className="signature-accent">
        {art.accent.map((d, i) => (
          <path key={i} d={d} pathLength={1} vectorEffect="non-scaling-stroke" />
        ))}
      </g>
      <g>
        {art.nodes.map((n, i) => (
          <circle
            key={i}
            cx={n.x}
            cy={n.y}
            r={n.r}
            fill={n.accent ? accent : foreground}
            fillOpacity={n.accent ? 1 : density * 2.4}
          />
        ))}
      </g>
    </svg>
  );
}

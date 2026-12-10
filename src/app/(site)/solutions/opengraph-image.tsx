import { OG_SIZE, renderOg } from "@/lib/og";

export const alt = "Synapse — Solutions";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return renderOg({ eyebrow: "Solutions", title: "What we do. What we build." });
}

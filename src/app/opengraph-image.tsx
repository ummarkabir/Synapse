import { OG_SIZE, renderOg } from "@/lib/og";

export const alt = "Synapse — Intelligence by design.";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return renderOg({ eyebrow: "Independent Design & Technology Collective", title: "Intelligence by design." });
}

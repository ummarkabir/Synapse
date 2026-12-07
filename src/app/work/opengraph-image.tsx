import { OG_SIZE, renderOg } from "@/lib/og";

export const alt = "Synapse — Our Work";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return renderOg({ eyebrow: "Our Work", title: "Ideas made real." });
}

import { OG_SIZE, renderOg } from "@/lib/og";

export const alt = "Synapse — About";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return renderOg({ eyebrow: "About", title: "Progress begins with a connection." });
}

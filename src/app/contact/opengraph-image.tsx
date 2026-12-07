import { OG_SIZE, renderOg } from "@/lib/og";

export const alt = "Synapse — Contact";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return renderOg({ eyebrow: "Contact", title: "Good things begin with a conversation." });
}

import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#101110" }}>
        <svg width="120" height="76" viewBox="0 0 32 20">
          <path d="M2 10a8 8 0 0 1 8-8h1.5v16H10a8 8 0 0 1-8-8Z" fill="#F0F0E9" />
          <path d="M30 10a8 8 0 0 1-8 8h-1.5V2H22a8 8 0 0 1 8 8Z" fill="#F0F0E9" />
          <circle cx="16" cy="10" r="2.1" fill="#B7FA74" />
        </svg>
      </div>
    ),
    size,
  );
}

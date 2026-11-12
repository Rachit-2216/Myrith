import { ImageResponse } from "next/og";
export const alt =
  "MYRITH — Wisdom in every number. Local-first desktop finance, in development.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default function Image() {
  return new ImageResponse(
    <div
      style={{
        background: "#0a1413",
        color: "#f1ede3",
        width: "100%",
        height: "100%",
        padding: 70,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: 22,
          letterSpacing: 6,
        }}
      >
        <span>MYRITH</span>
        <span style={{ color: "#d8ba7e", fontSize: 16 }}>
          DESKTOP IN DEVELOPMENT
        </span>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          fontSize: 78,
          letterSpacing: -4,
        }}
      >
        <span>Your financial world.</span>
        <span style={{ color: "#d8ba7e" }}>A clearer perspective.</span>
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: 23,
          color: "#b4c2b9",
        }}
      >
        <span>Wisdom in every number.</span>
        <span>Local-first. Yours by design.</span>
      </div>
    </div>,
    size,
  );
}

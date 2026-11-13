import { ImageResponse } from "next/og";
export const alt = "MYRITH — Your financial life. Connected.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default function Image() {
  return new ImageResponse(
    <div
      style={{
        background: "#252b30",
        color: "#f8f7f4",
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
        <span style={{ color: "#e79a94", fontSize: 16 }}>
          PERSONAL FINANCE, CONNECTED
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
        <span>Your financial life.</span>
        <span style={{ color: "#e79a94" }}>Connected.</span>
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: 23,
          color: "#8fae9c",
        }}
      >
        <span>Wisdom in every number.</span>
        <span>Accounts. Investments. Rewards. Plans.</span>
      </div>
    </div>,
    size,
  );
}

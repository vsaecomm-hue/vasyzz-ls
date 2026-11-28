import { ImageResponse } from "next/og";

// iPhone home-screen icon (iOS applies its own rounded mask).
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "linear-gradient(160deg, #1f242b 0%, #080a0d 70%)", color: "#f3f5f7" }}>
        <div style={{ fontSize: 76, fontWeight: 800, letterSpacing: -5, lineHeight: 1 }}>VS</div>
        <div style={{ marginTop: 10, fontSize: 15, fontWeight: 700, letterSpacing: 5, color: "#a7b0ba" }}>LS</div>
      </div>
    ),
    size,
  );
}

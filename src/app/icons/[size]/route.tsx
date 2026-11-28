import { ImageResponse } from "next/og";

const SIZES = { "192": 192, "512": 512, maskable: 512 } as const;

export const dynamic = "force-static";
export function generateStaticParams() {
  return Object.keys(SIZES).map((size) => ({ size }));
}

export async function GET(_: Request, { params }: RouteContext<"/icons/[size]">) {
  const { size } = await params;
  const px = SIZES[size as keyof typeof SIZES];
  if (!px) return new Response("Not found", { status: 404 });
  const maskable = size === "maskable";
  // Maskable icons keep the mark inside the central 80 % safe zone.
  const font = Math.round(px * (maskable ? 0.32 : 0.44));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#080a0d", color: "#f3f5f7", fontSize: font, fontWeight: 800, letterSpacing: -font * 0.06 }}>
        VS
      </div>
    ),
    { width: px, height: px },
  );
}

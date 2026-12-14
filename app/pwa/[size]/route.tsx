import { ImageResponse } from "next/og";
import { iconDataUri } from "@/lib/icon";

const SIZES = [180, 192, 512];
export const dynamicParams = false;
export function generateStaticParams() {
  return SIZES.map((s) => ({ size: `${s}.png` }));
}

/** PNG-ikoner til hjemmeskærm og manifest: /pwa/180.png, /pwa/192.png, /pwa/512.png */
export async function GET(_: Request, { params }: { params: Promise<{ size: string }> }) {
  const n = Number((await params).size.replace(".png", ""));
  const size = SIZES.includes(n) ? n : 192;
  return new ImageResponse(<img src={iconDataUri(false)} width={size} height={size} alt="" />, { width: size, height: size });
}

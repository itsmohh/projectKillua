import { ImageResponse } from "next/og";
import { BRAND, SITE_NAME } from "@/lib/site";

export const alt = `${SITE_NAME}: find your next step after high school in New Jersey`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The picture people see when someone shares a link to the site. */
export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          padding: 80,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: BRAND.accent,
          color: BRAND.onAccent,
        }}
      >
        <div style={{ fontSize: 40 }}>{SITE_NAME}</div>
        <div style={{ fontSize: 88, lineHeight: 1.1 }}>
          Find your next step after high school
        </div>
        <div style={{ fontSize: 40 }}>
          Career training and pre-college programs in New Jersey
        </div>
      </div>
    ),
    size,
  );
}

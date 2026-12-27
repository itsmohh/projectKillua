import { ImageResponse } from "next/og";
import { BRAND, LOGO_LETTER } from "./site";

/** The site's icon, for browser tabs and phone home screens. */
export function drawIcon(size: number, borderRadius = 0) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: BRAND.accent,
          color: BRAND.onAccent,
          fontSize: size * 0.75,
          // The built-in font has no bold, so thicken the letter's edges.
          WebkitTextStroke: `${size * 0.03}px ${BRAND.onAccent}`,
          borderRadius,
        }}
      >
        {LOGO_LETTER}
      </div>
    ),
    { width: size, height: size },
  );
}

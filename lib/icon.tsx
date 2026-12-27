import { ImageResponse } from "next/og";
import { ICON_LETTER } from "./site";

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
          background: "#1447e6",
          color: "white",
          fontSize: size * 0.75,
          // The built-in font has no bold, so thicken the letter's edges.
          WebkitTextStroke: `${size * 0.03}px white`,
          borderRadius,
        }}
      >
        {ICON_LETTER}
      </div>
    ),
    { width: size, height: size },
  );
}

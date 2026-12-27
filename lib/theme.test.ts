import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BRAND } from "./site";

const css = readFileSync(path.join(__dirname, "../app/globals.css"), "utf8");
const [light, dark, hero, fixed] = [/^:root \{([^}]*)\}/m, /^ {2}:root \{([^}]*)\}/m, /> header \{([^}]*)\}/m, /^@theme \{([^}]*)\}/m].map(
  (block) =>
    Object.fromEntries(
      [...css.match(block)![1].matchAll(/--(?:color-)?([\w-]+): (#[0-9a-f]{6});/g)].map(
        ([, name, color]) => [name, color],
      ),
    ) as Record<string, string>,
);

/** How much two colors differ, from 1 to 21, as WCAG counts it. */
function contrast(a: string, b: string) {
  const [dim, bright] = [a, b]
    .map((color) => {
      const [red, green, blue] = [1, 3, 5].map((i) => {
        const part = parseInt(color.slice(i, i + 2), 16) / 255;
        return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    })
    .toSorted((x, y) => x - y);
  return (bright + 0.05) / (dim + 0.05);
}

describe.each([["light", light], ["dark", dark], ["hero", { danger: "#ffffff", ...hero }]])("%s mode", (_name, colors) => {
  const panels = ["background", "surface", "sunken"];

  it.each([
    ...["foreground", "muted", "primary", "primary-hover", "danger"].flatMap((text) =>
      panels.map((panel) => [text, panel]),
    ),
    ["on-primary", "primary"],
    ["on-primary", "primary-hover"],
  ])("%s text is readable on %s", (text, panel) => {
    expect(contrast(colors[text], colors[panel])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(panels)("control outlines stand out on %s", (panel) => {
    expect(contrast(colors.edge, colors[panel])).toBeGreaterThanOrEqual(3);
  });
});

it("ink is readable on notices", () => {
  expect(contrast(fixed.ink, fixed.notice)).toBeGreaterThanOrEqual(4.5);
});

it("keeps the search button the same green as the hero", () => {
  expect(fixed.forest).toBe(hero.background);
});

it("uses the same colors in pictures as on the site", () => {
  expect(BRAND).toEqual({ accent: light.primary, onAccent: light["on-primary"] });
});

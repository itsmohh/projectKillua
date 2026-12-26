export function slugify(text: string) {
  return simplify(text).replaceAll(" ", "-");
}

/** Lower case, no accents, "&" as "and", single spaces, no punctuation. */
export function simplify(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replaceAll("&", " and ")
    .replace(/['’.]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Words that DOL adds after a provider's name, or that sources disagree on. */
const EXTRA_WORDS =
  /\b(pcs|wioa title 2|adult ?post secondary.*|adult education|continuing education|career training center|campus)\b/g;

/**
 * The same school, spelled differently by two sources, should get the same key:
 * "Lincoln Technical Institute  S. Plainfield  PCS" and "Lincoln Technical
 * Institute-South Plainfield", both in South Plainfield.
 */
export function providerKey(name: string, city: string | null) {
  const place = simplify(city ?? "").replaceAll(" ", "");
  const words = simplify(name)
    .replace(EXTRA_WORDS, " ")
    .replace(/\bschools\b/g, "school")
    .replace(/\bs (?=\w)/g, "south ")
    .replace(/\bn (?=\w)/g, "north ")
    .replaceAll(" ", "");
  const short = place && words !== place ? words.replace(place, "") : words;
  return `${short}|${place}`;
}

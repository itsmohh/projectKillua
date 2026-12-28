/**
 * Words students type that our listings don't use, like "mechanic" or "chef".
 * Only add a word if every program in that field is a fair answer to it.
 */
const FIELD_WORDS: Record<string, string> = {
  electrical: "electrician electricity wiring wireman",
  hvac: "heating cooling refrigeration ac air conditioning technician",
  plumbing: "plumber pipefitter steamfitter pipes",
  carpentry: "carpenter woodworking construction framing",
  welding: "welder weld fabrication",
  masonry: "mason bricklayer brick concrete cement construction",
  "sheet-metal": "sheet metal worker construction",
  "construction-laborer": "construction laborer labor",
  "heavy-equipment": "heavy equipment operator crane bulldozer excavator construction",
  telecommunications: "telecom cable phone installer",
  automotive: "mechanic car auto automobile vehicle truck repair",
  cna: "cna nurse nursing aide",
  "practical-nursing": "nurse nursing lpn",
  "medical-assistant": "medical doctor office",
  phlebotomy: "phlebotomist blood",
  emt: "emt paramedic ambulance emergency",
  "pharmacy-technician": "pharmacist pharmacy",
  "dental-assistant": "dentist dental teeth",
  "medical-billing": "billing coder medical office",
  "surgical-technology": "surgery surgeon surgical",
  "sterile-processing": "sterile processing surgery",
  "ekg-technician": "ekg ecg heart",
  "veterinary-assistant": "vet veterinarian animal pet",
  "home-health-aide": "caregiver hha home health",
  "massage-therapy": "massage therapist spa",
  cosmetology: "hair hairdresser hairstylist stylist salon beauty makeup nails barber",
  culinary: "cook cooking chef food kitchen baking restaurant",
  it: "it computer cybersecurity cyber security networking support help desk tech",
  software: "coding coder programming programmer developer computer app tech",
  "web-design": "website coding computer designer developer tech",
  "data-analytics": "data analyst computer tech",
  "graphic-design": "art artist designer drawing animation",
  "cad-drafting": "cad drafter blueprint autocad",
  "film-video": "movie filmmaker video camera editing",
};

const GROUP_WORDS: Record<string, string> = {
  healthcare: "healthcare health medical hospital",
};

export function wordsForField(key: string, group: string) {
  return [FIELD_WORDS[key], GROUP_WORDS[group]].filter(Boolean).join(" ");
}

/** Words that say nothing about which program someone wants. */
const FILLER = new Set(
  ("a an and at be become can career class course do for how i in jersey job learn me my near new nj of old or " +
    "program school that the to training want with year").split(" "),
);

/** Ignores capitals, accents, punctuation and plurals. */
export function toWords(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((word) => (word.length > 3 ? word.replace(/sses$/, "ss").replace(/([^su])s$/, "$1") : word));
}

/** The words to look for. If they're all filler, like "job training", keeps them. */
export function queryWords(query: string) {
  const words = toWords(query);
  const useful = words.filter((word) => !FILLER.has(word));
  return useful.length > 0 ? useful : words;
}

/** Short words must match a whole word, so "it" doesn't find "with". */
export function wordMatches(word: string, inText: string) {
  return inText === word || (word.length >= 4 && inText.startsWith(word));
}

/**
 * The closest known word to a misspelled one, or null if nothing is close. Strict,
 * so "driving" doesn't become "drawing". People rarely miss the first letter.
 */
export function closestWord(word: string, known: Iterable<string>) {
  if (word.length < 5) return null;
  let best: string | null = null;
  let fewest = word.length >= 8 ? 3 : 2;
  for (const candidate of known) {
    if (candidate[0] !== word[0] || Math.abs(candidate.length - word.length) >= fewest) continue;
    const changes = countChanges(word, candidate);
    if (changes < fewest) [best, fewest] = [candidate, changes];
  }
  return best;
}

/** How many letters to add, remove, change or swap to turn one word into the other. */
function countChanges(a: string, b: string) {
  const rows = [Array.from({ length: b.length + 1 }, (_, i) => i)];
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const change = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(rows[i - 1][j] + 1, row[j - 1] + 1, rows[i - 1][j - 1] + change);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        row[j] = Math.min(row[j], rows[i - 2][j - 2] + 1);
      }
    }
    rows.push(row);
  }
  return rows[a.length][b.length];
}

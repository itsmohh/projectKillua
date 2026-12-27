import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";

const DIR = path.join(__dirname, "../../supabase/migrations");
const files = readdirSync(DIR).filter((name) => name.endsWith(".sql"));

it("turns on Row Level Security in the migration that creates each table", () => {
  expect(files.length).toBeGreaterThan(0);
  for (const file of files) {
    const sql = readFileSync(path.join(DIR, file), "utf8").replace(/--.*$/gm, "").toLowerCase();
    for (const [, table] of sql.matchAll(/create table (?:if not exists )?([\w."]+)/g)) {
      expect(sql, `${file}: ${table}`).toContain(
        `alter table ${table} enable row level security`,
      );
    }
  }
});

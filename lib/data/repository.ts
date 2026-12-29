import path from "node:path";
import { todayInNewJersey } from "./dates";
import { readDataFiles } from "./files";
import {
  openTrades,
  readAid,
  readGuide,
  readLicenses,
  readOccupations,
  readTrades,
  type Aid,
  type GuideFact,
  type Licenses,
  type OccupationsFile,
  type Trades,
} from "./reference";
import {
  programSchema,
  providerSchema,
  type Program,
  type Provider,
} from "./schema";
import { withCurrentStatus } from "./status";

/**
 * The only way pages and components read listings (see CLAUDE.md). Methods are
 * async so storage can move to Postgres without changing any callers.
 */
export type Repository = {
  /** The date listings are shown for, as YYYY-MM-DD. */
  today: string;
  /**
   * Published and closed programs, with open/closed worked out from their dates.
   * Drafts and archived ones are never returned.
   */
  listPrograms(): Promise<Program[]>;
  /** Null when the program doesn't exist or isn't public. */
  getProgram(slug: string): Promise<Program | null>;
  getProvider(slug: string): Promise<Provider | null>;
  /** The trades we cover, by key, with their job and school program codes. */
  getTrades(): Promise<Trades>;
  /** New Jersey wages for the jobs in those trades. */
  getOccupations(): Promise<OccupationsFile>;
  /** New Jersey's license rules, by trade. */
  getLicenses(): Promise<Licenses>;
  /** Ways to pay for training or college. */
  getAid(): Promise<Aid[]>;
  /** What the "Apprenticeships explained" page says. */
  getApprenticeshipFacts(): Promise<GuideFact[]>;
  /** What New Jersey says about working under 18. */
  getWorkingFacts(): Promise<GuideFact[]>;
};

export function createRepository(dataDir: string, today: string): Repository {
  const programs = () =>
    readDataFiles(dataDir, "programs")
      .map((file) => programSchema.parse(JSON.parse(file.text)))
      .filter(isPublic)
      .map((program) => withCurrentStatus(program, today));
  const providers = () =>
    readDataFiles(dataDir, "providers").map((file) =>
      providerSchema.parse(JSON.parse(file.text)),
    );

  return {
    today,
    async listPrograms() {
      return programs();
    },
    async getProgram(slug) {
      return programs().find((program) => program.slug === slug) ?? null;
    },
    async getProvider(slug) {
      return providers().find((provider) => provider.slug === slug) ?? null;
    },
    async getTrades() {
      return openTrades(readTrades());
    },
    async getOccupations() {
      return readOccupations();
    },
    async getLicenses() {
      return readLicenses();
    },
    async getAid() {
      return readAid();
    },
    async getApprenticeshipFacts() {
      return readGuide("apprenticeships");
    },
    async getWorkingFacts() {
      return readGuide("working-under-18");
    },
  };
}

function isPublic(program: Program) {
  return program.status === "published" || program.status === "closed";
}

/**
 * True when the site should show the fake listings in data/_examples: only on a
 * developer's computer or a Vercel preview, and only until real programs exist.
 * Anything else, including production, gets real listings only.
 */
export function shouldShowExamples(
  dataDir: string,
  env: { NODE_ENV?: string; VERCEL_ENV?: string },
): boolean {
  const isPreview =
    env.VERCEL_ENV === "preview" || env.NODE_ENV === "development";
  return isPreview && readDataFiles(dataDir, "programs").length === 0;
}

const dataDir = path.join(process.cwd(), "data");

export const showingExamples = shouldShowExamples(dataDir, process.env);

/**
 * The date is read once, when the module loads, because Cache Components doesn't
 * allow reading the clock while prerendering. The daily rebuild keeps it current.
 */
export const repository = createRepository(
  showingExamples ? path.join(dataDir, "_examples") : dataDir,
  todayInNewJersey(),
);

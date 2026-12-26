import path from "node:path";
import { readDataFiles } from "./files";
import {
  programSchema,
  providerSchema,
  type Program,
  type Provider,
} from "./schema";

/**
 * The only way pages and components read listings (see CLAUDE.md). Methods are
 * async so storage can move to Postgres without changing any callers.
 */
export type Repository = {
  /** Published and closed programs. Drafts and archived ones are never returned. */
  listPrograms(): Promise<Program[]>;
  /** Null when the program doesn't exist or isn't public. */
  getProgram(slug: string): Promise<Program | null>;
  getProvider(slug: string): Promise<Provider | null>;
};

export function createRepository(dataDir: string): Repository {
  const programs = () =>
    readDataFiles(dataDir, "programs")
      .map((file) => programSchema.parse(JSON.parse(file.text)))
      .filter(isPublic);
  const providers = () =>
    readDataFiles(dataDir, "providers").map((file) =>
      providerSchema.parse(JSON.parse(file.text)),
    );

  return {
    async listPrograms() {
      return programs();
    },
    async getProgram(slug) {
      return programs().find((program) => program.slug === slug) ?? null;
    },
    async getProvider(slug) {
      return providers().find((provider) => provider.slug === slug) ?? null;
    },
  };
}

function isPublic(program: Program) {
  return program.status === "published" || program.status === "closed";
}

/** Real listings only. The fake ones in data/_examples are never included. */
export const repository = createRepository(path.join(process.cwd(), "data"));

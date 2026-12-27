import type { Repository } from "./data/repository";

export const APPLY_CLICK_PATH = "/apply-click";

export type ApplyClick = { program_slug: string; program_type: string };

/**
 * What to save for a click: only the program and its type. The type comes from
 * our own data, so a made-up program or type is never counted.
 */
export async function readApplyClick(
  request: Request,
  repository: Pick<Repository, "getProgram">,
): Promise<ApplyClick | null> {
  // Browsers say when a request comes from another website.
  const from = request.headers.get("sec-fetch-site");
  if (from !== null && from !== "same-origin") return null;

  const slug = await request.text();
  const program = slug.length <= 200 ? await repository.getProgram(slug) : null;
  return program && { program_slug: program.slug, program_type: program.category ?? "unknown" };
}

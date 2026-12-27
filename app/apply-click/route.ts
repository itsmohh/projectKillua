import { readApplyClick } from "@/lib/apply-clicks";
import { repository } from "@/lib/data/repository";
import { createClient } from "@/lib/supabase/server";

const TIMEOUT_MS = 5000;

/** Counts a "How to apply" click. Nothing about the visitor is saved or logged. */
export async function POST(request: Request) {
  const click = await readApplyClick(request, repository);
  if (click) {
    try {
      const supabase = await createClient();
      const { error } = await supabase
        .from("apply_clicks")
        .insert(click)
        .abortSignal(AbortSignal.timeout(TIMEOUT_MS));
      if (error) throw new Error(`${error.code} ${error.message}`);
    } catch (error) {
      console.error("Couldn't count an apply click:", (error as Error).message);
    }
  }
  return new Response(null, { status: 204 });
}

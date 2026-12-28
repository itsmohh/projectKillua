import { deadlineCalendar } from "@/lib/calendar";
import { repository } from "@/lib/data/repository";
import { currentOffering, nextExactDeadline } from "@/lib/format";
import { SITE_URL } from "@/lib/site";

const NO_DEADLINES = [{ slug: "_none" }];

/** One file for each program with a deadline still to come. */
export async function generateStaticParams() {
  const programs = await repository.listPrograms();
  const slugs = programs
    .filter((program) => nextExactDeadline(currentOffering(program), repository.today))
    .map(({ slug }) => ({ slug }));
  return slugs.length > 0 ? slugs : NO_DEADLINES;
}

/** Puts a deadline on someone's own calendar, so we never need their email. */
export async function GET(_request: Request, { params }: RouteContext<"/programs/[slug]/deadline.ics">) {
  const program = await repository.getProgram((await params).slug);
  const deadline = program && nextExactDeadline(currentOffering(program), repository.today);
  if (!deadline) return new Response("Not found", { status: 404 });
  const { slug, title } = program;
  return new Response(
    deadlineCalendar({
      slug,
      title,
      deadline,
      url: `${SITE_URL}/programs/${slug}`,
      today: repository.today,
    }),
    { headers: { "Content-Type": "text/calendar; charset=utf-8" } },
  );
}

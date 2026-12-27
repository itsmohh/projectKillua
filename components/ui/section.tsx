import { PathIcon } from "./tag";
import type { Path } from "./paths";

export function PageTitle({ path, children }: { path?: Path; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      {path && <PathIcon path={path} />}
      <h1 className="text-4xl leading-[1.05] font-extrabold sm:text-5xl">{children}</h1>
    </div>
  );
}

/** A heading and what goes under it. */
export function Section({
  title,
  id,
  children,
}: {
  title: string;
  id?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="mt-12 scroll-mt-4">
      <h2 className="mb-4 text-2xl leading-tight font-extrabold sm:text-3xl">{title}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

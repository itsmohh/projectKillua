export function PageTitle({ children }: { children: React.ReactNode }) {
  return (
    <h1 className="text-3xl leading-tight font-semibold sm:text-4xl">{children}</h1>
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
      <h2 className="mb-4 text-xl leading-tight font-semibold sm:text-2xl">{title}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

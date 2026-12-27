export function PageTitle({ children }: { children: React.ReactNode }) {
  return (
    <h1 className="text-4xl leading-tight font-medium tracking-[-0.03em] sm:text-5xl">{children}</h1>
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
    <section id={id} className="mt-14 scroll-mt-4 sm:mt-16">
      <h2 className="mb-5 text-2xl leading-tight font-medium sm:text-3xl">{title}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

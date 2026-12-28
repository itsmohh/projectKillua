/** `long` is for program names, which are too long for the wide headline font. */
export function PageTitle({ long = false, children }: { long?: boolean; children: React.ReactNode }) {
  return (
    <h1
      className={
        long
          ? "text-3xl leading-tight font-semibold tracking-[-0.03em] sm:text-5xl"
          : "headline text-[min(7vw,1.875rem)] leading-[1.1] sm:text-5xl"
      }
    >
      {children}
    </h1>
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

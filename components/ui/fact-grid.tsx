/** Null means we don't know. Those facts are left out here. */
export type Fact = [label: string, value: string | null];

/** Short facts in columns, easy to scan. */
export function FactGrid({ facts }: { facts: Fact[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
      {facts
        .filter(([, value]) => value !== null)
        .map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mt-0.5 leading-snug font-medium">{value}</dd>
          </div>
        ))}
    </dl>
  );
}

type Props = Omit<React.ComponentProps<"input">, "type" | "className"> & {
  /** "radio" to pick one of a group, "checkbox" to turn one thing on or off. */
  type: "radio" | "checkbox";
  children: React.ReactNode;
};

/** A choice you can tap. It's a real form field, so keyboards and forms work. */
export function Chip({ children, ...input }: Props) {
  return (
    <label className="relative inline-flex shrink-0 min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-control border border-edge bg-surface px-2.5 sm:px-3.5 text-sm font-medium transition-colors hover:border-primary has-checked:border-primary has-checked:bg-primary has-checked:text-on-primary has-disabled:pointer-events-none has-disabled:border-line has-disabled:text-muted has-disabled:opacity-60 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary">
      <input {...input} className="absolute inset-0 cursor-pointer appearance-none rounded-control outline-none" />
      {children}
    </label>
  );
}

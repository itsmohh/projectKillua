type Props = Omit<React.ComponentProps<"input">, "type"> & {
  /** "radio" to pick one of a group, "checkbox" to turn one thing on or off. */
  type: "radio" | "checkbox";
  /** For the whole chip, to place it in a layout. */
  className?: string;
  children: React.ReactNode;
};

/** A choice you can tap. It's a real form field, so keyboards and forms work. */
export function Chip({ children, className = "", ...input }: Props) {
  return (
    <label className={`relative inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-control border border-edge bg-surface px-3.5 text-sm font-medium transition-colors hover:border-primary has-checked:border-primary has-checked:bg-primary has-checked:text-on-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary ${className}`}>
      <input {...input} className="absolute inset-0 cursor-pointer appearance-none rounded-control outline-none" />
      {children}
    </label>
  );
}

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
    <label className={`relative inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-full border-2 border-edge bg-surface px-3 font-bold transition-colors hover:border-foreground has-checked:border-foreground has-checked:bg-foreground has-checked:text-background has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-foreground ${className}`}>
      <input {...input} className="absolute inset-0 cursor-pointer appearance-none rounded-full outline-none" />
      {children}
    </label>
  );
}

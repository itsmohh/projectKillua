import { pressClass } from "./styles";

/** A panel. With `tappable`, put a `cardLinkClass` link inside to fill it. */
export function Card({
  as: Element = "div",
  tappable = false,
  className = "",
  children,
}: {
  as?: "div" | "article" | "li";
  tappable?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Element
      className={`rounded-card border-2 bg-surface p-5 shadow-card ${tappable ? `relative border-transparent ${pressClass} focus-within:border-foreground hover:border-foreground` : "border-transparent"} ${className}`}
    >
      {children}
    </Element>
  );
}

/** Stretches a link over its card, so the whole card is easy to tap. */
export const cardLinkClass = "after:absolute after:inset-0 after:rounded-card";

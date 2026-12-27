/** For a card you can tap. */
export const tappableClass =
  "transition duration-150 focus-within:border-primary hover:border-edge hover:shadow-card";

const VARIANTS = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover",
  secondary: "border border-edge bg-surface hover:bg-sunken",
};

/** For a <button>, or a link that's the main thing to do. */
export function buttonClass(variant: keyof typeof VARIANTS = "primary") {
  return `inline-flex min-h-12 items-center justify-center gap-2 rounded-control px-5 py-2.5 text-center font-medium transition-colors disabled:opacity-70 ${VARIANTS[variant]}`;
}

/** For links inside text. */
export const linkClass =
  "font-medium text-primary underline underline-offset-4 hover:text-primary-hover";

/** For text boxes and dropdowns. */
export const fieldClass =
  "block w-full rounded-control border border-edge bg-surface px-4 py-2.5 text-base placeholder:text-muted";

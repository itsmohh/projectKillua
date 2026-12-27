import { LOGO_LETTER, SITE_NAME } from "@/lib/site";

/** To swap in a real logo later, replace the first <span>. */
export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 text-base sm:text-lg font-semibold tracking-tight">
      <span
        aria-hidden="true"
        className="inline-flex size-7 max-[374px]:hidden sm:size-8 items-center justify-center rounded-md bg-primary text-on-primary"
      >
        {LOGO_LETTER}
      </span>
      {SITE_NAME}
    </span>
  );
}

import { ViewTransition } from "react";

/** Fades each new page in. The look is in app/globals.css. */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="page" exit="page" default="none">
      {/* ViewTransition needs one element to animate. */}
      <div>{children}</div>
    </ViewTransition>
  );
}

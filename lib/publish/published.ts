import { gitWith } from "../changes/git";

/** How many new listings with a review reached main today, New Jersey time. */
export function publishedOn(today: string, main: string) {
  // One entry per merge, dated by when it reached main.
  const names = gitWith(
    { TZ: "America/New_York" },
    "log",
    main,
    "--first-parent",
    "--diff-merges=first-parent",
    "--diff-filter=A",
    "--name-only",
    "--date=format-local:%Y-%m-%d",
    "--format=@%cd",
    "--since=2 days ago",
    "--",
    "data/reviews",
  );
  let day = "";
  let count = 0;
  for (const line of names.split("\n")) {
    if (line.startsWith("@")) day = line.slice(1);
    else if (line !== "" && day === today) count++;
  }
  return count;
}

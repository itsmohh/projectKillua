type Rule = { allow: boolean; path: string };
export type Robots = { rules: Rule[]; crawlDelay: number };

/** The part of a robots.txt that applies to `bot`, following RFC 9309. */
export function parseRobots(text: string, bot: string): Robots {
  const groups: { agents: string[]; rules: Rule[]; crawlDelay: number }[] = [];
  let readingAgents = false;

  for (const line of text.replace(/^\uFEFF/, "").split(/\r\n|\r|\n/)) {
    const match = line.replace(/#.*/, "").match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/);
    if (!match) continue;
    const field = match[1].toLowerCase();
    const value = match[2];

    if (field === "user-agent") {
      if (!readingAgents) groups.push({ agents: [], rules: [], crawlDelay: 0 });
      groups.at(-1)!.agents.push(value.toLowerCase());
      readingAgents = true;
      continue;
    }
    const group = groups.at(-1);
    if (!group) continue;
    if (field === "allow" || field === "disallow") {
      readingAgents = false;
      if (value) group.rules.push({ allow: field === "allow", path: value });
    } else if (field === "crawl-delay") {
      readingAgents = false;
      group.crawlDelay = Number(value) || 0;
    }
  }

  const naming = (agent: string) => groups.filter((g) => g.agents.includes(agent));
  const own = naming(bot.toLowerCase());
  const matching = own.length > 0 ? own : naming("*");
  return {
    rules: matching.flatMap((group) => group.rules),
    crawlDelay: Math.max(0, ...matching.map((group) => group.crawlDelay)),
  };
}

/** The longest matching rule wins, and "allow" wins a tie. */
export function isAllowed({ rules }: Robots, url: URL): boolean {
  const target = decode(url.pathname + url.search);
  const [best] = rules
    .filter((rule) => matches(decode(rule.path), target))
    .sort(
      (a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow),
    );
  return best?.allow ?? true;
}

function matches(pattern: string, target: string) {
  const isExact = pattern.endsWith("$");
  const source = (isExact ? pattern.slice(0, -1) : pattern)
    .split(/\*+/)
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  return new RegExp(`^${source}${isExact ? "$" : ""}`, "s").test(target);
}

/** So "/caf%C3%A9" and "/café" are the same path. */
function decode(path: string) {
  try {
    return decodeURI(path);
  } catch {
    return path;
  }
}

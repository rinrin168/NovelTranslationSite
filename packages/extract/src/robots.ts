// The parts of robots.txt that say whether one page may be fetched (RFC 9309).

type Rule = { allow: boolean; path: string };

/** The rules for our name, or else the rules for everyone. */
function rulesFor(text: string, agent: string): Rule[] {
  const groups: { agents: string[]; rules: Rule[] }[] = [];
  let group: (typeof groups)[number] | null = null;
  for (const line of text.split(/\r?\n|\r/)) {
    const found = /^\s*([A-Za-z-]+)\s*:\s*([^#]*)/.exec(line);
    if (!found) continue;
    const key = found[1].toLowerCase();
    const value = found[2].trim();
    if (key === "user-agent") {
      // Several user-agent lines in a row share the rules that follow.
      if (!group || group.rules.length) groups.push((group = { agents: [], rules: [] }));
      group.agents.push(value.toLowerCase());
    } else if (group && (key === "allow" || key === "disallow") && value) {
      group.rules.push({ allow: key === "allow", path: value });
    }
  }
  const named = groups.filter((g) => g.agents.includes(agent.toLowerCase()));
  return (named.length ? named : groups.filter((g) => g.agents.includes("*"))).flatMap((g) => g.rules);
}

/** `*` stands for anything and a final `$` for the end. Written without regex, so no pattern can stall it. */
function matches(path: string, pattern: string): boolean {
  const toEnd = pattern.endsWith("$");
  const parts = (toEnd ? pattern.slice(0, -1) : pattern).split("*");
  if (!path.startsWith(parts[0])) return false;
  let at = parts[0].length;
  for (let i = 1; i < parts.length; i++) {
    if (toEnd && i === parts.length - 1) return path.length - parts[i].length >= at && path.endsWith(parts[i]);
    const next = path.indexOf(parts[i], at);
    if (next < 0) return false;
    at = next + parts[i].length;
  }
  return !toEnd || at === path.length;
}

/** The longest matching rule wins; on a tie, allow wins. No rule means allowed. */
export function robotsAllows(text: string, path: string, agent = "NovelReaderBot"): boolean {
  let best: Rule | null = null;
  for (const rule of rulesFor(text, agent)) {
    if (!matches(path, rule.path)) continue;
    if (!best || rule.path.length > best.path.length || (rule.path.length === best.path.length && rule.allow)) best = rule;
  }
  return best?.allow ?? true;
}

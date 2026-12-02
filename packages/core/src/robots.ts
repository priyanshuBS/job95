/** Minimal robots.txt support for HTML page fetches (ATS JSON APIs are public APIs). */
import { politeFetch } from "./http";

type Rules = { allow: string[]; disallow: string[] };
const cache = new Map<string, Promise<Rules>>();

export function parseRobots(txt: string, agent = "job95bot"): Rules {
  const groups: Array<{ agents: string[]; allow: string[]; disallow: string[] }> = [];
  let cur: (typeof groups)[number] | null = null;
  let lastWasAgent = false;
  for (const rawLine of txt.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    const m = line.match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (!m) continue;
    const key = (m[1] ?? "").toLowerCase();
    const val = (m[2] ?? "").trim();
    if (key === "user-agent") {
      if (!cur || !lastWasAgent) {
        cur = { agents: [], allow: [], disallow: [] };
        groups.push(cur);
      }
      cur.agents.push(val.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!cur) continue;
    if (key === "allow" && val) cur.allow.push(val);
    if (key === "disallow" && val) cur.disallow.push(val);
  }
  const specific = groups.filter((g) => g.agents.some((a) => a !== "*" && agent.includes(a)));
  const chosen = specific.length ? specific : groups.filter((g) => g.agents.includes("*"));
  return { allow: chosen.flatMap((g) => g.allow), disallow: chosen.flatMap((g) => g.disallow) };
}

function matches(path: string, pattern: string): boolean {
  const re = new RegExp(
    "^" +
      pattern
        .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
        .replace(/\*/g, ".*")
        .replace(/\\\$$/, "$"),
  );
  return re.test(path);
}

export function isAllowedByRules(rules: Rules, path: string): boolean {
  // Longest match wins; allow wins ties.
  let best = { len: -1, allow: true };
  for (const p of rules.allow) if (matches(path, p) && p.length >= best.len) best = { len: p.length, allow: true };
  for (const p of rules.disallow) if (matches(path, p) && p.length > best.len) best = { len: p.length, allow: false };
  return best.allow;
}

export async function robotsAllowed(url: string): Promise<boolean> {
  const u = new URL(url);
  let p = cache.get(u.origin);
  if (!p) {
    p = (async () => {
      try {
        const res = await politeFetch(`${u.origin}/robots.txt`, { retries: 1, timeoutMs: 10_000 });
        if (!res.ok) {
          await res.body?.cancel().catch(() => {});
          return { allow: [], disallow: [] };
        }
        return parseRobots(await res.text());
      } catch {
        return { allow: [], disallow: [] };
      }
    })();
    cache.set(u.origin, p);
  }
  return isAllowedByRules(await p, u.pathname + u.search);
}

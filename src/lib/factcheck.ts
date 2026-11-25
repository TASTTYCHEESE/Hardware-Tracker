import { useEffect, useState } from 'react';
import { api } from './platform';
import type { Source } from './types';

// Fact checks of live news headlines. The news feed shows other sites' headlines the moment they
// publish, so they can't be checked first. A scheduled check reads every new headline, looks for
// independent sources, and writes the result to news-checks/checks.json in the app's repo. Headlines
// with only one source are followed for 5 days. The app shows the result on each headline.

export type Verdict = 'confirmed' | 'rumor' | 'corrected' | 'false' | 'unverified';

export interface NewsCheck {
  verdict: Verdict;
  /** what was checked or what is wrong, in plain words */
  note?: string;
  /** the correct headline, when the original got something wrong */
  title?: string;
  /** when it was last checked (ISO date) */
  checked: string;
  sources?: Source[];
  /** earlier verdicts, oldest first: shows how the check changed over time */
  history?: { date: string; verdict: Verdict; note?: string }[];
}

const URL = 'https://raw.githubusercontent.com/TASTTYCHEESE/Hardware-Tracker/main/news-checks/checks.json';
const VERDICTS: Verdict[] = ['confirmed', 'rumor', 'corrected', 'false', 'unverified'];
const str = (v: unknown, max = 600) => (typeof v === 'string' ? v.slice(0, max) : undefined);
const https = (u: unknown) => (typeof u === 'string' && /^https:\/\//i.test(u) ? u : undefined);

/** Reads the checks file defensively: anything malformed is dropped. */
export function parseChecks(text: string): Map<string, NewsCheck> {
  const out = new Map<string, NewsCheck>();
  let j: unknown;
  try {
    j = JSON.parse(text);
  } catch {
    return out;
  }
  const items = (j as { items?: unknown })?.items;
  if (!items || typeof items !== 'object') return out;
  for (const [link, raw] of Object.entries(items as Record<string, unknown>)) {
    const c = raw as Record<string, unknown>;
    if (!https(link) || !c || !VERDICTS.includes(c.verdict as Verdict)) continue;
    const sources = Array.isArray(c.sources)
      ? (c.sources as Record<string, unknown>[]).flatMap((s) => (https(s?.url) ? [{ title: str(s.title, 120) || 'Source', url: https(s.url)! }] : [])).slice(0, 6)
      : undefined;
    const history = Array.isArray(c.history)
      ? (c.history as Record<string, unknown>[]).flatMap((h) => (VERDICTS.includes(h?.verdict as Verdict) ? [{ date: str(h.date, 30) || '', verdict: h.verdict as Verdict, note: str(h.note) }] : [])).slice(-10)
      : undefined;
    out.set(link, { verdict: c.verdict as Verdict, note: str(c.note), title: str(c.title, 300), checked: str(c.checked, 30) || '', sources, history });
  }
  return out;
}

let cache: { at: number; map: Map<string, NewsCheck> } | null = null;
let pending: Promise<Map<string, NewsCheck>> | null = null;
function load(): Promise<Map<string, NewsCheck>> {
  if (cache && Date.now() - cache.at < 10 * 60e3) return Promise.resolve(cache.map);
  return (pending ??= api
    .fetchText(`${URL}?t=${Math.floor(Date.now() / 600e3)}`)
    .then((t) => parseChecks(t))
    .catch(() => cache?.map ?? new Map<string, NewsCheck>())
    .then((map) => {
      cache = { at: Date.now(), map };
      pending = null;
      return map;
    }));
}

/** Fact checks by article link. Refreshes every 10 minutes. */
export function useNewsChecks(): Map<string, NewsCheck> {
  const [map, setMap] = useState<Map<string, NewsCheck>>(() => cache?.map ?? new Map());
  useEffect(() => {
    let live = true;
    const go = () => load().then((m) => live && setMap(m));
    go();
    const t = setInterval(go, 10 * 60e3);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, []);
  return map;
}

export const VERDICT_LABEL: Record<Verdict, string> = {
  confirmed: 'Fact checked: confirmed',
  rumor: 'Only one source so far: we are following it',
  corrected: 'CORRECTED after our fact check',
  false: 'FALSE: our fact check found this is not true',
  unverified: 'Not confirmed: no second source after 5 days',
};

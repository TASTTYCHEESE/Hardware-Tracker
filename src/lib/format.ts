import { uiLocale } from './locale';
import type { Region } from './types';
import { COUNTRIES, type CountryCode } from './regions';

export const REGION_LABEL: Record<Region, string> = {
  ...(Object.fromEntries(COUNTRIES.map((c) => [c.code, c.name])) as Record<CountryCode, string>),
  EU: 'Europe',
  Global: 'Global',
};

export function money(v: number, currency: string, whole = false): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      ...(whole ? { minimumFractionDigits: 0 } : {}),
      maximumFractionDigits: whole || currency === 'JPY' || v >= 1000 ? 0 : 2,
    }).format(v);
  } catch {
    return `${v} ${currency}`;
  }
}

export function pct(from: number, to: number): number {
  return from ? ((to - from) / from) * 100 : 0;
}

export function fmtPct(p: number): string {
  // Tiny moves round to 0.0%: show them without a sign (not "-0.0%").
  const r = Math.round(p * 10) / 10;
  return r === 0 ? '0.0%' : `${r > 0 ? '+' : ''}${r.toFixed(1)}%`;
}

export function fmtDate(d: string | number): string {
  const date = typeof d === 'number' || d.length > 10 ? new Date(d) : new Date(`${d}T12:00:00`);
  return date.toLocaleDateString(uiLocale(), { day: 'numeric', month: 'short', year: 'numeric' });
}

export function ago(ts: number): string {
  if (!ts) return '';
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 60) return `${Math.max(m, 1)}m ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

/** Links from recaps and feeds: only http(s) web addresses, anything else becomes inert. */
export const safeUrl = (u: unknown): string | undefined => (typeof u === 'string' && /^https?:\/\//i.test(u) ? u : undefined);

/** "Graphics cards (GPUs)" -> "graphics cards (GPUs)": lower-case a category name for use mid-sentence,
 *  keeping abbreviations like GPUs, SSDs and AIO as they are. */
export function midSentence(name: string): string {
  return name.replace(/\b([A-Z])([a-z])/g, (_m, a: string, b: string) => a.toLowerCase() + b);
}


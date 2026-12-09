import { uiLocale } from './locale';
// PC Hardware catalog types (see tools/catalog/build.py for how it's built).

export interface CatalogCategoryInfo {
  id: string;
  name: string;
  group: 'hardware' | 'peripherals';
  description: string;
  count: number;
  makers: number;
  years: [number, number] | null;
  bytes: number;
  file: string;
}

export interface CatalogIndex {
  version: string;
  updated: string;
  categories: CatalogCategoryInfo[];
  offline?: boolean;
}

export interface CatalogField {
  k: string;
  label: string;
  unit?: string;
}

export interface CatalogItem {
  id: string;
  name: string;
  maker: string;
  year?: number;
  date?: string;
  year_note?: string;
  link?: string;
  /** extra specifications from Wikidata, label -> value */
  wd?: Record<string, string>;
  /** every spec the maker publishes, in the maker's own groups, with the page it came from */
  full?: FullSpecs;
  [key: string]: unknown;
}

export interface FullSpecs {
  /** where it came from, e.g. "Intel ARK" */
  src: string;
  url: string;
  /** [group, [[label, value], ...]] */
  g: [string, [string, string][]][];
}

/** Count of the maker's published specs on an item. */
export function fullCount(item: { full?: FullSpecs }): number {
  return item.full ? item.full.g.reduce((n, [, rows]) => n + rows.length, 0) : 0;
}

export function isFullSpecs(v: unknown): v is FullSpecs {
  return !!v && typeof v === 'object' && typeof (v as FullSpecs).src === 'string' && Array.isArray((v as FullSpecs).g);
}

export interface CatalogCategory {
  id: string;
  name: string;
  group: 'hardware' | 'peripherals';
  description: string;
  fields: CatalogField[];
  filters: string[];
  sources: { name: string; url: string }[];
  /** extra sort orders this category supports */
  sorts?: ('popular' | 'used')[];
  note?: string;
  items: CatalogItem[];
  stale?: boolean;
}

/** Keys that are shown in the header, not as specifications. */
export const META_KEYS = new Set(['id', 'name', 'maker', 'year', 'date', 'year_note', 'link', 'wd', 'chip_id', 'kind', 'full']);

const PRETTY: Record<string, string> = {
  maker: 'Manufacturer',
  year: 'Year',
  rpm: 'Spindle speed',
};

/** Label for a filter or spec key, using the category's field list when it has one. */
export function labelFor(cat: CatalogCategory, key: string): string {
  return cat.fields.find((f) => f.k === key)?.label ?? PRETTY[key] ?? key.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
}

const SIZE_UNITS = ['KB', 'MB', 'GB', 'TB'];

/** Moves a size to the unit that reads best: 0.096 MB -> 96 KB, 0.5 GB -> 512 MB, 2048 GB -> 2 TB, 5000 GB -> 5 TB. */
export function scaleSize(v: number, unit: string): [number, string] {
  let i = SIZE_UNITS.indexOf(unit);
  if (i < 0 || v <= 0) return [v, unit];
  while (v < 1 && i > 0) {
    // Source data writes small sizes as decimal fractions (0.25 MB, 0.064 MB); land on the binary size they stand for.
    const k = v * 1000;
    const p = 2 ** Math.round(Math.log2(k));
    v = Math.abs(p - k) / p < 0.03 ? p : Math.round(k * 1000) / 1000;
    i--;
  }
  while (v >= 1000 && i < SIZE_UNITS.length - 1 && (v % 1024 === 0 || v % 1000 === 0)) {
    v = v % 1024 === 0 ? v / 1024 : v / 1000;
    i++;
  }
  return [v, SIZE_UNITS[i]];
}

export function formatValue(v: unknown, unit?: string): string {
  if (v === null || v === undefined || v === '') return '–';
  if (typeof v === 'number' && unit && SIZE_UNITS.includes(unit)) [v, unit] = scaleSize(v, unit);
  if (typeof v === 'number') {
    const s = Number.isInteger(v) ? v.toLocaleString() : v.toLocaleString(uiLocale(), { maximumFractionDigits: 3 });
    return unit ? (unit === '"' || unit === '°' || unit === 'x' ? `${s}${unit}` : `${s} ${unit}`) : s;
  }
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  return unit && /^[\d.]+$/.test(String(v)) ? `${v} ${unit}` : String(v);
}

/** Spec rows for an item: the category's fields in order, then anything else it has. */
// GPU makers name the same things differently: CUDA cores (Nvidia), stream processors (AMD), Xe cores (Intel).
function gpuVendor(item: CatalogItem): 'nvidia' | 'amd' | 'intel' | null {
  const t = `${item.maker ?? ''} ${typeof item.chipset === 'string' ? item.chipset : ''} ${item.name}`;
  if (/nvidia|geforce|quadro|tesla|titan|\brtx\b|\bgtx\b/i.test(t)) return 'nvidia';
  if (/\bamd\b|\bati\b|radeon|firepro|instinct/i.test(t)) return 'amd';
  if (/intel|\barc\b/i.test(t)) return 'intel';
  return null;
}

export function gpuLabel(cat: CatalogCategory, item: CatalogItem, k: string): string | undefined {
  if (cat.id !== 'gpu' || (k !== 'cores' && k !== 'sms' && k !== 'rt_cores')) return undefined;
  const v = gpuVendor(item);
  if (k === 'rt_cores') return v === 'amd' ? 'Ray accelerators' : v === 'intel' ? 'Ray tracing units' : undefined;
  if (k === 'cores') return v === 'nvidia' ? 'CUDA cores' : v === 'amd' ? 'Stream processors' : 'Shading units (cores)';
  return v === 'nvidia' ? 'Streaming multiprocessors (SMs)' : v === 'amd' ? 'Compute units (CUs)' : v === 'intel' ? 'Xe cores' : undefined;
}

export function specRows(cat: CatalogCategory, item: CatalogItem): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  const done = new Set<string>();
  for (const f of cat.fields) {
    done.add(f.k);
    if (f.k === 'date') continue; // shown in the header
    if (item[f.k] === undefined || item[f.k] === null || item[f.k] === '') continue;
    rows.push({ label: gpuLabel(cat, item, f.k) ?? f.label, value: formatValue(item[f.k], f.unit) });
  }
  for (const [k, v] of Object.entries(item)) {
    if (done.has(k) || META_KEYS.has(k) || v === null || v === undefined || v === '') continue;
    rows.push({ label: labelFor(cat, k), value: formatValue(v) });
  }
  return rows;
}

export const fmtBytes = (n: number) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);

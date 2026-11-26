// Intel and AMD name the same spec differently ("Total Cores" vs "# of CPU Cores"). Compare lines these up
// under one name so an Intel chip and an AMD chip can be read side by side.
import type { FullSpecs } from './catalog';

const ALIASES: [string, string[]][] = [
  ['Cores', ['total cores', '# of cpu cores']],
  ['Threads', ['total threads', '# of threads']],
  ['Max boost clock', ['max turbo frequency', 'max. boost clock']],
  ['Base clock', ['processor base frequency', 'performance-core base frequency', 'base clock']],
  ['L2 cache', ['total l2 cache', 'l2 cache']],
  ['L3 cache', ['cache', 'l3 cache']],
  ['Base power (TDP)', ['processor base power', 'default tdp', 'tdp']],
  ['Max turbo power', ['maximum turbo power']],
  ['Socket', ['sockets supported', 'cpu socket']],
  ['Code name', ['code name', 'former codename']],
  ['Process', ['lithography', 'processor technology for cpu cores']],
  ['Launch date', ['launch date']],
  ['Launch price', ['recommended customer price', '1ku pricing']],
  ['Memory type', ['memory types', 'system memory type']],
  ['Memory channels', ['max # of memory channels', 'memory channels']],
  ['Max memory', ['max memory size (dependent on memory type)', 'max. memory']],
  ['ECC memory', ['ecc memory supported', 'ecc support']],
  ['PCIe version', ['pci express revision', 'pci express version']],
  ['PCIe lanes', ['max # of pci express lanes', 'native pcie lanes (total/usable)']],
  ['Integrated graphics', ['gpu name', 'graphics model']],
  ['Max temperature', ['tjunction', 'max. operating temperature (tjmax)']],
  ['Unlocked', ['unlocked for overclocking']],
  ['Instruction set', ['instruction set']],
  ['Instruction set extensions', ['instruction set extensions', 'supported extensions']],
];
const BY_LABEL = new Map<string, string>();
for (const [name, labels] of ALIASES) for (const l of labels) BY_LABEL.set(l, name);

/** Common name for a maker's spec label, or undefined when there isn't one. */
export function commonName(label: string): string | undefined {
  return BY_LABEL.get(label.toLowerCase());
}

/** The value of a common spec in a maker's list (first matching label wins). */
export function commonValue(full: FullSpecs, name: string): string | undefined {
  const labels = ALIASES.find(([n]) => n === name)?.[1] ?? [];
  for (const l of labels)
    for (const [, rows] of full.g) {
      const hit = rows.find(([k]) => k.toLowerCase() === l);
      if (hit) return hit[1];
    }
  return undefined;
}

export const COMMON_NAMES = ALIASES.map(([n]) => n);

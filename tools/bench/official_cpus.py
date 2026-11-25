#!/usr/bin/env python3
"""Laptop processors (and desktop ones the PCPartPicker catalog is missing) from the manufacturers' own spec pages.

Source: cpu-spec-dataset (https://github.com/felixsteinke/cpu-spec-dataset), which scrapes Intel ARK and
amd.com into CSV files and is kept up to date. build_list.py calls load() on every catalog build; when the
download fails it uses the copy saved in official-cpus.json, so a build never loses chips.

Scope, matching the desktop list:
  * AMD Ryzen laptop chips from the first ones (Raven Ridge, 2018) on, and AM4/AM5 desktop chips.
  * Intel Core laptop chips from 6th gen (Skylake, 2015, the LGA 1151 era) on, including Core Ultra,
    and LGA 1151/1200/1700/1851 desktop chips.
PRO, embedded, handheld and server versions are left out (the PRO chips are the same silicon as the
regular ones).

Usage: python3 tools/bench/official_cpus.py     refreshes official-cpus.json and prints a summary
"""
from __future__ import annotations

import csv
import io
import json
import os
import re
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, 'official-cpus.json')
BASE = 'https://raw.githubusercontent.com/felixsteinke/cpu-spec-dataset/main/dataset/'
SOURCE = {'name': 'Intel ARK and amd.com (via cpu-spec-dataset)', 'url': 'https://github.com/felixsteinke/cpu-spec-dataset'}

# Codename -> the desktop family whose tested chips the estimate is based on, and the release year
# when the row has no launch date. "APU" groups are the monolithic laptop/APU dies with less L3 cache.
AMD_CODE = {
    'Raven Ridge': ('Zen APU', 2018), 'Dali': ('Zen APU', 2020), 'Pollock': ('Zen APU', 2020),
    'Picasso': ('Zen+ APU', 2019),
    'Renoir': ('Zen 2 APU', 2020), 'Lucienne': ('Zen 2 APU', 2021), 'Mendocino': ('Zen 2 APU', 2022),
    'Cezanne': ('Zen 3 APU', 2021), 'Barcelo': ('Zen 3 APU', 2022), 'Barcelo R': ('Zen 3 APU', 2023),
    'Rembrandt': ('Zen 3 APU', 2022), 'Rembrandt R': ('Zen 3 APU', 2023),
    'Phoenix': ('Zen 4 APU', 2023), 'Hawk Point': ('Zen 4 APU', 2024),
    'Dragon Range': ('Zen 4', 2023),
    'Strix Point': ('Zen 5 APU', 2024), 'Krackan Point': ('Zen 5 APU', 2025), 'Gorgon Point': ('Zen 5 APU', 2026),
    'Gorgon Point AM5': ('Zen 5 APU', 2026),
    'Strix Halo': ('Zen 5', 2025), 'Gorgon Halo': ('Zen 5', 2026), 'Fire Range': ('Zen 5', 2025),
}
INTEL_CODE = {
    'Skylake': ('Skylake', 2015), 'Kaby Lake': ('Skylake', 2017), 'KABY LAKE': ('Skylake', 2017), 'Kaby Lake R': ('Skylake', 2017),
    'Kaby Lake G': ('Skylake', 2018), 'Coffee Lake': ('Skylake', 2018), 'Whiskey Lake': ('Skylake', 2018),
    'Comet Lake': ('Skylake', 2020), 'Rocket Lake': ('Rocket Lake', 2021),
    # Sunny Cove / Willow Cove: the same core family as Rocket Lake's Cypress Cove.
    'Ice Lake': ('Rocket Lake', 2019), 'Tiger Lake': ('Rocket Lake', 2020),
    'Alder Lake': ('Alder Lake', 2022), 'Raptor Lake': ('Raptor Lake', 2023),
    # Meteor Lake's Redwood Cove cores game about like Alder Lake's.
    'Meteor Lake': ('Alder Lake', 2023),
    'Lunar Lake': ('Arrow Lake', 2024), 'Arrow Lake': ('Arrow Lake', 2025), 'Panther Lake': ('Arrow Lake', 2026),
    'Wildcat Lake': ('Arrow Lake', 2026),
}
DESKTOP_SOCKETS = re.compile(r'\bAM4\b|\bAM5\b|LGA ?1151|LGA ?1200|LGA ?1700|LGA ?1851')
SKIP = re.compile(r'\bPRO\b|Surface|Microsoft|Z1|Z2|Extreme|\bEmbedded\b|\d{4,5}(E|TE|UE|HE|RE)\b|i3-N\d|\bN\d{3}\b', re.I)


def fetch(name: str) -> list[dict]:
    with urllib.request.urlopen(BASE + name, timeout=60) as r:
        return list(csv.DictReader(io.StringIO(r.read().decode('utf-8'))))


def ghz(s) -> float | None:
    m = re.search(r'([\d.]+)\s*GHz', s or '')
    return float(m.group(1)) if m else None


def watts(s) -> float | None:
    m = re.search(r'([\d.]+)\s*W', s or '')
    return float(m.group(1)) if m else None


def year_of(s) -> int | None:
    s = (s or '').strip()
    m = re.search(r"Q\d'(\d\d)\b", s) or re.search(r'/(\d\d)$', s)
    if m:
        return 2000 + int(m.group(1))
    m = re.search(r'(20\d\d)', s)
    return int(m.group(1)) if m else None


def clean(name: str) -> str:
    name = re.sub(r'[®™​]', '', name)
    name = re.sub(r'\s+(w/|with)\s.*$', '', name)
    name = re.sub(r'\s*(Mobile )?Processor\b', '', name, flags=re.I)
    name = re.sub(r'^(AMD|Intel)\s+', '', name)
    name = re.sub(r'\s*\(OEM Only\)', '', name)
    name = re.sub(r'^Core i(\d) (\d)', r'Core i\1-\2', name)
    return re.sub(r'\s+', ' ', name).strip()


def parse(amd: list[dict], intel: list[dict]) -> list[dict]:
    out = []
    for r in amd:
        raw = r.get('Name') or ''
        if 'Ryzen' not in raw or SKIP.search(raw):
            continue
        code = (r.get('Former Codename') or '').strip()
        sock = (r.get('CPU Socket') or '').strip()
        name = clean(raw)
        if code not in AMD_CODE:
            continue
        laptop = bool(re.search(r'\d{3,4}(U|H|HS|HX|HX3D)\b|Ryzen AI (\d|Max)', name)) and not re.search(r'\d{3}GE?$', name)
        if not laptop and not DESKTOP_SOCKETS.search(sock):
            continue
        group, y = AMD_CODE[code]
        if 'X3D' in name:
            group += ' X3D'
        out.append({'name': name, 'maker': 'AMD', 'form': 'laptop' if laptop else 'desktop', 'group': group, 'codename': code,
                    'socket': None if laptop else sock.replace('Socket ', '').split(',')[0].strip() or None,
                    'cores': int(r['# of CPU Cores']) if (r.get('# of CPU Cores') or '').isdigit() else None,
                    'threads': int(r['# of Threads']) if (r.get('# of Threads') or '').isdigit() else None,
                    'boost': ghz(r.get('Max. Boost Clock')) or ghz(r.get('Base Clock')),
                    'tdp': watts(r.get('Default TDP')), 'year': year_of(r.get('Launch Date')) or y})
    for r in intel:
        raw = r.get('CpuName') or ''
        seg = r.get('Vertical Segment') or ''
        if 'Core' not in raw or 'Core™2' in raw or SKIP.search(raw) or seg not in ('Mobile', 'Desktop'):
            continue
        code = re.sub(r'^Products formerly ', '', r.get('Code Name') or '').strip()
        if code not in INTEL_CODE:
            continue
        name = clean(raw)
        name = re.sub(r'^Core (Ultra \d|\d) (\d{3})', r'Core \1 \2', name)
        if re.search(r'Core m\d|Core M-|\d{4,5}Y\b|\b\d{3}V?Y\b', name):
            continue  # fanless 4.5-7 W chips
        sock = r.get('Sockets Supported') or ''
        laptop = seg == 'Mobile'
        if not laptop and not DESKTOP_SOCKETS.search(sock.replace('FC', '')):
            continue
        group, y = INTEL_CODE[code]
        if code == 'Arrow Lake' and re.search(r'\d{3}U$', name):
            group = 'Alder Lake'  # Arrow Lake-U is a Meteor Lake die (Redwood Cove cores)
        cores = r.get('Total Cores') or ''
        threads = r.get('Total Threads') or ''
        out.append({'name': name, 'maker': 'Intel', 'form': 'laptop' if laptop else 'desktop', 'group': group, 'codename': code,
                    'socket': None if laptop else re.sub(r'^FC', '', sock.split(',')[0].strip()) or None,
                    'cores': int(cores) if cores.isdigit() else None, 'threads': int(threads) if threads.isdigit() else None,
                    'boost': ghz(r.get('Performance-core Max Turbo Frequency')) or ghz(r.get('Max Turbo Frequency')) or ghz(r.get('Processor Base Frequency')),
                    'tdp': watts(r.get('Processor Base Power')) or watts(r.get('TDP')), 'year': year_of(r.get('Launch Date')) or y})
    seen, uniq = set(), []
    for c in out:
        k = c['name'].lower()
        if k not in seen:
            seen.add(k)
            uniq.append(c)
    return uniq


def load(refresh: bool = True) -> list[dict]:
    if refresh:
        try:
            chips = parse(fetch('amd-cpus.csv'), fetch('intel-cpus.csv'))
            if len(chips) > 300:  # a broken download must not wipe the list
                with open(CACHE, 'w', encoding='utf-8') as f:
                    json.dump({'source': SOURCE, 'chips': chips}, f, ensure_ascii=False, indent=0)
                return chips
        except Exception as e:  # noqa: BLE001
            print(f'official_cpus: download failed ({e}), using the saved copy')
    try:
        return json.load(open(CACHE, encoding='utf-8'))['chips']
    except FileNotFoundError:
        return []


if __name__ == '__main__':
    import collections
    chips = load()
    print(len(chips), collections.Counter((c['form'], c['maker']) for c in chips))

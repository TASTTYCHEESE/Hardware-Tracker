#!/usr/bin/env python3
"""Full specifications: every spec the maker publishes, attached to catalog items as `full`.

    item["full"] = {"src": "Intel ARK", "url": "<the maker's spec page>",
                    "g": [["Essentials", [["Launch date", "Q4'22"], ...]], ...]}

The app shows these under "All specifications" with a link to the maker's page they came from.

Processors: cpu-spec-dataset (https://github.com/felixsteinke/cpu-spec-dataset) scrapes every Intel ARK
and amd.com product page into CSV files, with the page each row came from. Only those official pages are
used. When the download fails (no internet), the copy saved in cpu-official.json is used.

Usage:
  python3 tools/specs/full.py             refresh cpu-official.json and add full specs to catalog/cpu.json
  build.py calls attach_all(CATEGORIES) on every catalog build.
"""
from __future__ import annotations

import csv
import io
import json
import os
import re
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
CPU_CACHE = os.path.join(HERE, 'cpu-official.json')
AMD_PAGES = os.path.join(HERE, 'amd-pages.json')  # amd.com pages read in full (the CSV misses some rows)
PAGES_DIR = os.path.join(HERE, 'pages')  # <category>.json: {item id: spec page read in full}, for parts no dataset covers
CPU_PAGES = os.path.join(PAGES_DIR, 'cpu.json')
CPU_BASE = 'https://raw.githubusercontent.com/felixsteinke/cpu-spec-dataset/main/dataset/'

# ---------- names ----------

def norm(s: str) -> str:
    s = re.sub(r'[®™‡†]|\(r\)|\(tm\)', '', s, flags=re.I).lower()
    s = re.sub(r'\b\d+(st|nd|rd|th) gen\b|\bprocessors?\b|\bapu\b|\bwith radeon.*$|\bcpu\b|\bmobile\b', '', s)
    s = re.sub(r'\([^)]*\)', '', s)
    s = re.sub(r'\bx[ -]series\b|\bextreme edition\b|\bwith .*thermal solution\b|\bavengers.*$|\bstandard folding box\b|\bboxed\b', '', s)
    s = re.sub(r'[^a-z0-9]+', ' ', s).strip()
    s = re.sub(r'^amd threadripper', 'amd ryzen threadripper', s)
    s = re.sub(r'\bcore2\b', 'core 2', s)  # Intel ARK writes "Core 2 Duo" as "Core(TM)2 Duo"
    return re.sub(r'\s+', ' ', s)


def clean_label(k: str) -> str:
    k = re.sub(r'[®™‡†*]', '', k)
    k = re.sub(r'\s+', ' ', k).strip()
    return k[:1].upper() + k[1:]


def clean_value(v: str) -> str:
    v = re.sub(r'[®™‡†]', '', v)
    v = re.sub(r'\s+', ' ', v).strip()
    # The scrape joins list entries with ". " ("eDP 1.4b. DP 1.4a. HDMI 2.1"); show them as a list.
    v = re.sub(r'\.\s(?=[A-Z0-9])', ', ', v)
    v = re.sub(r'(MT/s|MHz)\s+(Up to)', r'\1, \2', v)
    v = re.sub(r'^Products formerly ', '', v)
    v = re.sub(r'\s+,\s*', ', ', v)
    m = re.fullmatch(r'Q([1-4])\s*\'\s*(\d{2})', v)  # Intel "Q4'22"
    if m:
        v = f"Q{m.group(1)} {2000 + int(m.group(2)) if int(m.group(2)) < 70 else 1900 + int(m.group(2))}"
    m = re.fullmatch(r'(\d{1,2})/(\d{1,2})/(\d{4})', v)  # amd.com "11/07/2024" is month/day/year
    if m:
        mo, d, y = int(m.group(1)), int(m.group(2)), m.group(3)
        if 1 <= mo <= 12:
            v = f"{d} {['January','February','March','April','May','June','July','August','September','October','November','December'][mo-1]} {y}"
    return v


SKIP = {'cpuid', 'cpuname', 'name', 'sourceurl', 'datasheet', 'product brief', 'brief document', 'additional information'}

# ---------- Intel ARK sections (the same sections and order as the spec page) ----------

INTEL_CPU_ORDER = ['Total Cores', '# of Performance-cores', '# of Efficient-cores', '# of Low Power Efficient-cores', 'Total Threads',
                   'Max Turbo Frequency', 'Intel Thermal Velocity Boost Frequency', 'Intel Turbo Boost Max Technology 3.0 Frequency',
                   'Intel Turbo Boost Technology 2.0 Frequency', 'Performance-core Max Turbo Frequency', 'Efficient-core Max Turbo Frequency',
                   'Low Power Efficient-core Max Turbo Frequency', 'Processor Base Frequency', 'Performance-core Base Frequency',
                   'Efficient-core Base Frequency', 'Low Power Efficient-core Base Frequency', 'All Core Turbo Frequency', 'Burst Frequency',
                   'Cache', 'Total L2 Cache', 'Bus Speed', 'Processor Base Power', 'Maximum Turbo Power', 'Minimum Assured Power',
                   'Maximum Assured Power', 'TDP', 'Scenario Design Power (SDP)', 'Configurable TDP-up Base Frequency', 'Configurable TDP-up',
                   'Configurable TDP-down Base Frequency', 'Configurable TDP-down', 'VID Voltage Range']
INTEL_RULES = [
    ('Essentials', r'^(product collection|code name|vertical segment|processor number|lithography|cpu lithography|recommended customer price|description)$'),
    ('Supplemental information', r'^(marketing status|launch date|servicing status|end of|expected discontinuance|embedded options|use conditions|'
                                 r'included items|supply status|warranty|product tuning|extended temperature|functional safety)'),
    ('CPU specifications', r'cores$|threads$|frequency|^cache$|l2 cache|bus speed|power$|^tdp$|design power|configurable tdp|vid voltage|priority core'),
    ('Memory specifications', r'memory types|max memory|memory channels|memory bandwidth|ecc memory|maximum memory speed|edram|high bandwidth memory|'
                              r'persistent memory|physical address|optane'),
    ('GPU specifications', r'^(gpu (name|lithography|peak)|graphics|execution units|xe-cores|compute units|max resolution|directx|opengl|opencl|vulkan|'
                           r'# of displays|4k support|max refresh|intel quick sync|intel clear video|intel intru|h\.26|av1|vp9|multi-format|'
                           r'ray tracing|device id|macrovision|intel flexible display|intel media transcode|ai .* on gpu|intel deep learning boost .* on gpu)'),
    ('NPU specifications', r'npu|overall peak tops|sparsity|windows studio'),
    ('Expansion options', r'pci|dmi|scalability|upi|qpi|thunderbolt|usb|sata|integrated lan|wireless|uart|general purpose io|mipi|'
                          r'integrated ide|interfaces supported|4g wimax|baseband|protocol stack|rf transceiver|omni-path|fsb|my wifi'),
    ('Package specifications', r'sockets supported|max cpu configuration|package|tjunction|tcase|operating temperature|thermal solution|'
                               r'processing die|transistors|dts max'),
    ('Security and reliability', r'secure|sgx|trusted execution|boot guard|execute disable|memory encryption|os guard|control-flow|'
                                 r'mode-based|trust domain|vpro|hardware shield|active management|standard manageability|remote platform|'
                                 r'identity protection|threat detection|anti-theft|partner security|firmware resilience|run sure|'
                                 r'one-click|stable it|crypto|aes new|instruction replay|memory protection|virtualization|vt-x|'
                                 r'platform trust|on demand'),
]
INTEL_ORDER = ['Essentials', 'CPU specifications', 'Supplemental information', 'Memory specifications', 'GPU specifications',
               'NPU specifications', 'Expansion options', 'Package specifications', 'Advanced technologies', 'Security and reliability']

AMD_RULES = [
    ('Product IDs', r'^product id'),
    ('Graphics capabilities', r'graphics'),
    ('Connectivity', r'pci|memory|raid|mem bw|usb|nvme'),
    ('General specifications', r'.'),
]
AMD_ORDER = ['General specifications', 'Connectivity', 'Graphics capabilities', 'Product IDs', 'Key features']


def group(row: dict, rules: list, order: list[str], first: list[str] | None = None) -> list:
    out: dict[str, list] = {}
    for k, v in row.items():
        if not v or not str(v).strip() or k.strip().lower() in SKIP:
            continue
        label = clean_label(k)
        low = label.lower()
        g = next((name for name, rx in rules if re.search(rx, low)), 'Advanced technologies')
        out.setdefault(g, []).append([label, clean_value(str(v))])
    if first:
        rank = {k: i for i, k in enumerate(first)}
        for g in out:
            out[g].sort(key=lambda r: rank.get(r[0], len(rank)))
    return [[g, out[g]] for g in order if g in out]


def amd_group(row: dict) -> list:
    g = group({k: v for k, v in row.items() if k != 'Supported Technologies'}, AMD_RULES, AMD_ORDER)
    tech = row.get('Supported Technologies') or ''
    if tech.strip():
        g.append(['Key features', [['Supported technologies', clean_value(tech)]]])
    return g


# ---------- data ----------

def fetch(name: str) -> str:
    with urllib.request.urlopen(CPU_BASE + name, timeout=60) as r:
        return r.read().decode('utf-8', 'replace')


def load_cpus(refresh: bool = True) -> dict:
    """{normalized name: {"src", "url", "g"}} for every Intel and AMD chip on the makers' spec pages."""
    if refresh:
        try:
            amd = list(csv.DictReader(io.StringIO(fetch('amd-cpus.csv'))))
            intel = list(csv.DictReader(io.StringIO(fetch('intel-cpus.csv'))))
            out: dict = {}
            for r in amd:
                n = norm(r.get('Name', ''))
                n = n if n.startswith('amd') else 'amd ' + n
                url = (r.get('SourceUrl') or '').strip()
                if n and url.startswith('https://www.amd.com/') and n not in out:
                    out[n] = {'src': 'amd.com', 'url': url, 'g': amd_group(r)}
            for r in intel:
                n = norm(r.get('CpuName', ''))
                n = n if n.startswith('intel') else 'intel ' + n
                url = (r.get('SourceUrl') or '').strip()
                if url.startswith('https://intel.com/'):
                    url = 'https://www.' + url[len('https://'):]
                if n and url.startswith('https://www.intel.com/') and n not in out:
                    out[n] = {'src': 'Intel ARK', 'url': url, 'g': group(r, INTEL_RULES, INTEL_ORDER, INTEL_CPU_ORDER)}
            if len(out) > 2000:
                with open(CPU_CACHE, 'w', encoding='utf-8') as f:
                    json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
                return out
        except Exception as e:  # offline: use the saved copy
            print('full specs: download failed, using saved copy:', e, file=sys.stderr)
    with open(CPU_CACHE, encoding='utf-8') as f:
        return json.load(f)


def section_name(s: str) -> str:
    s = clean_label(s)
    return re.sub(r'\bids\b', 'IDs', s[:1] + s[1:].lower())


def merge_amd_page(f: dict, page: dict) -> dict:
    """The amd.com page as read, plus any row the CSV has that the page reading missed."""
    groups: list = []
    seen: set = set()
    for name, rows in page.get('sections') or []:
        out = []
        for k, v in rows:
            if not isinstance(k, str) or not isinstance(v, str) or not v.strip() or k.strip().lower() in SKIP:
                continue
            label = clean_label(k)
            out.append([label, clean_value(v)])
            seen.add(label.lower())
        if out:
            groups.append([section_name(name), out])
    for name, rows in f['g']:
        extra = [r for r in rows if r[0].lower() not in seen]
        if extra:
            g = next((x for x in groups if x[0] == name), None)
            if g:
                g[1].extend(extra)
            else:
                groups.append([name, extra])
    return {**f, 'g': groups}


def page_full(page: dict) -> dict | None:
    """A spec page read in full ({"ok", "src", "url", "sections"}) as an item's `full`."""
    if not isinstance(page, dict) or not page.get('ok') or not str(page.get('url', '')).startswith('https://'):
        return None
    f = merge_amd_page({'src': str(page.get('src') or 'maker'), 'url': page['url'], 'g': []}, page)
    return f if f['g'] else None


def spec(full: dict, label: str) -> str | None:
    for _, rows in full['g']:
        for k, v in rows:
            if k == label:
                return v
    return None


def num(v: str | None) -> float | None:
    m = re.match(r'\s*([\d.]+)', v or '')
    return float(m.group(1)) if m else None


def attach_cpus(items: list, refresh: bool = True) -> int:
    table = load_cpus(refresh)
    pages = json.load(open(AMD_PAGES, encoding='utf-8')) if os.path.exists(AMD_PAGES) else {}
    by_id = json.load(open(CPU_PAGES, encoding='utf-8')) if os.path.exists(CPU_PAGES) else {}
    n = 0
    for it in items:
        f = table.get(norm(it.get('name', ''))) or page_full(by_id.get(it.get('id')))
        if not f:
            it.pop('full', None)
            continue
        page = pages.get(f['url'])
        if f['src'] == 'amd.com' and isinstance(page, dict) and page.get('ok'):
            f = merge_amd_page(f, page)
        it['full'] = f
        n += 1
        # The maker's numbers win over the shop listing for the headline specs.
        threads = num(spec(f, 'Total Threads') or spec(f, '# of Threads'))
        if threads:
            it['threads'] = int(threads)
        # Socket, memory and PCIe were guessed from the architecture; use the maker's values instead.
        sock = spec(f, 'CPU Socket') or spec(f, 'Sockets Supported')
        mem = spec(f, 'System Memory Type') or spec(f, 'Memory Types')
        pcie = spec(f, 'PCI Express Version') or spec(f, 'PCI Express Revision')
        if sock:
            it['socket'] = re.sub(r'^FC', '', sock)
        if mem:
            kinds = sorted(set(re.findall(r'(?:LP)?DDR\d[A-Z]?', mem)), key=lambda x: x[::-1])
            it['memory_support'] = ', '.join(kinds) if kinds else mem
        if pcie:
            v = re.findall(r'\d\.\d', pcie)
            it['pcie'] = f"PCIe {max(v)}" if v else pcie
        if sock or mem or pcie:
            it.pop('platform_note', None)
    return n


def attach_pages(c: dict) -> int:
    """Spec pages read one by one (tools/specs/pages/<category>.json), for every category except processors."""
    path = os.path.join(PAGES_DIR, f"{c['id']}.json")
    if not os.path.exists(path):
        return 0
    pages = json.load(open(path, encoding='utf-8'))
    n = 0
    for it in c['items']:
        f = page_full(pages.get(it.get('id')))
        if f:
            it['full'] = f
            n += 1
    return n


def attach_all(categories: list, refresh: bool = True) -> None:
    for c in categories:
        if c['id'] != 'cpu':
            n = attach_pages(c)
            if n:
                print(f"full specs: {n} of {len(c['items'])} {c['id']}", file=sys.stderr)
            continue
        if c['id'] == 'cpu':
            n = attach_cpus(c['items'], refresh)
            src = {'name': 'Intel ARK and amd.com spec pages (via cpu-spec-dataset)', 'url': 'https://github.com/felixsteinke/cpu-spec-dataset'}
            if src not in c['sources']:
                c['sources'].append(src)
            print(f'full specs: {n} of {len(c["items"])} processors', file=sys.stderr)


if __name__ == '__main__':
    import glob
    cat_dir = os.path.join(HERE, '..', '..', 'catalog')
    paths = [os.path.join(cat_dir, 'cpu.json')] + [os.path.join(cat_dir, os.path.basename(p)) for p in glob.glob(os.path.join(PAGES_DIR, '*.json'))
                                                   if os.path.basename(p) != 'cpu.json']
    for path in paths:
        if not os.path.exists(path):
            continue
        cat = json.load(open(path, encoding='utf-8'))
        attach_all([cat], refresh=os.path.basename(path) == 'cpu.json')
        with open(path, 'w', encoding='utf-8') as f:
            f.write(json.dumps(cat, ensure_ascii=False, separators=(',', ':')))

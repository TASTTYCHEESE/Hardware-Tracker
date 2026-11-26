#!/usr/bin/env python3
"""Builds the full benchmark list (catalog/benchmarks.json) that the Benchmarks tab shows.

Every desktop processor from AM4, AM5, LGA 1151, LGA 1200, LGA 1700 and LGA 1851, and every desktop
GeForce GT/GTS/GTX/RTX, Radeon HD/R5/R7/R9/RX and Arc card from 2008 on, taken from the PC Hardware
catalog (catalog/cpu.json, catalog/gpu.json). The catalog is rebuilt every week and whenever the
daily recap adds a new product, and this list is rebuilt with it, so new chips show up on their own.

Scores:
  * tested: tools/bench/measured.json (combined from several review sites, see combine.py and
    combine_cpu.py). The daily recap adds new launches there once reviews are out.
  * estimate: chips nobody tested in the sources. GPUs: from FP32 compute with a per-architecture
    factor fitted on the tested cards of the same architecture. CPUs: from boost clock and core/thread
    count with a per-architecture factor fitted on tested chips. Architectures without any tested
    chip get no score ("not rated") instead of a guess.

Usage: python3 tools/bench/build_list.py [catalog_dir] [output_file]
"""
from __future__ import annotations

import json
import math
import os
import re
import statistics
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import official_cpus  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
CAT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'catalog')
M = json.load(open(os.path.join(HERE, 'measured.json'), encoding='utf-8'))
# --offline: use the saved copy of the official spec lists instead of downloading them.
REFRESH = '--offline' not in sys.argv
sys.argv = [a for a in sys.argv if a != '--offline']
try:
    ANCHORS = json.load(open(os.path.join(HERE, 'laptop-gpu-anchors.json'), encoding='utf-8'))
except FileNotFoundError:
    ANCHORS = {}
EXTRA = json.load(open(os.path.join(HERE, 'extra-chips.json'), encoding='utf-8'))


def items(cat):
    try:
        d = json.load(open(os.path.join(CAT, f'{cat}.json'), encoding='utf-8'))
    except FileNotFoundError:
        return []
    return d['items'] if isinstance(d, dict) else d


def norm(s: str) -> str:
    s = s.lower()
    s = re.sub(r'^(nvidia |amd |ati |intel )', '', s)
    s = re.sub(r'^(geforce |radeon )', '', s)
    return re.sub(r'[^a-z0-9]+', '', s)


def gb(mem) -> float | None:
    m = re.match(r'([\d.]+)\s*(GB|MB)', str(mem or ''))
    if not m:
        return None
    return float(m.group(1)) / (1024 if m.group(2) == 'MB' else 1)


def dx(v) -> float:
    try:
        return float(str(v).split()[0])
    except ValueError:
        return 0.0


# ---------------------------------------------------------------- GPUs
GPU_SKIP = re.compile(
    r'(\d{3,4}M\b|\bM\d{3}|TiM\b|\bMX\b|\d{3,4}MX\b|Mobile|Laptop|Max-Q|Embedded|MXM|IGP|\bPCI\b|AGP|PCIe x\d|Rev\. ?\d|\bES\b|Fake|Mac|'
    r'Rebrand|Green Edition|SP Edition|\d+SP\b|BIOS|PhysX|Limited Edition|Liquid Cooling|Anniversary|Low Power|'
    r'\b[GT][A-Z]?\d{3}$|\bAD\d{3}$|\bGA\d{3}$|\bTU\d{3}$|\bGP\d{3}$|\bGK\d{3}$|\bGM\d{3}$|Gbps|GDDR5X$|GDDR6X?$|DDR4$|'
    r'\b(GT|GTX|HD) \d{3,4}A\b|\d{3,4}A$|\d{3}D$|\d{3}DX$|\bX2\b|\d{3}X2$|295X2|Single PCB|TITAN Z|\b(295|590|690|5970|6990|7990)\b|'
    r'RTX 4010|RX 7400$|RX 580G|590 GME|RX 6600 LE|\b5090 D\b|\b4090 D\b|HD 4250|HD 4520|HD 4580|HD 47[0-3]0|HD 4810|HD 4855|HD 4860|HD 5490|'
    r'HD 55[3-9]0|HD 5630|HD 5690|HD 5730|HD 6230|HD 6250|HD 6290|HD 6350A|HD 6390|HD 6490|HD 65[13]0|HD 6610|HD 6930|HD 7730$|'
    r'R5 A\d|R7 A\d|R9 A\d|\bE\b|250XE|250E|360E|v2|Core 216 Rev)',
    re.I,
)


def gpu_family_ok(x) -> bool:
    n, mk = x['name'], x.get('maker')
    if x.get('kind') != 'GPU chip' or (x.get('year') or 0) < 2008:
        return False
    if mk == 'NVIDIA':
        ok = re.match(r'GeForce (GT|GTS|GTX|RTX) ', n)
    elif mk in ('AMD', 'ATI'):
        ok = re.match(r'Radeon (HD [4-8]\d{3}|R[579] |RX )', n)
    elif mk == 'Intel':
        ok = re.match(r'Arc [AB]\d{3}$', n)
    else:
        ok = None
    return bool(ok) and not GPU_SKIP.search(n) and x.get('slots') != 'IGP'


LAPTOP_GPU = re.compile(
    r'^(GeForce (GTX|RTX) \d{3,4}( Ti| SUPER)?( Laptop GPU| Max-Q)( Refresh)?( \d GB)?|GeForce GTX \d{3}MX?|'
    r'Radeon RX \d{3,4}M( XT)?|Radeon RX \d{3}X? Laptop GPU|Radeon RX Vega 56 Laptop GPU|Radeon R9 M\d{3}X?|Radeon HD [4-8]\d{3}M|'
    r'Arc A\d{3}M)$')


def laptop_gpu_ok(x) -> bool:
    n = x['name']
    return x.get('kind') == 'GPU chip' and (x.get('year') or 0) >= 2008 and bool(LAPTOP_GPU.match(n)) and 'Rebrand' not in n


# Architectures with no tested card of their own that game like a tested one.
ARCH_ALIAS = {'Maxwell': 'Maxwell 2.0'}


def display_gpu(n: str) -> str:
    # The catalog adds the memory size to chips that came in one size only, e.g. "RTX 3060 12 GB".
    n = re.sub(r' GHz Edition$', ' GHz', n)
    return n.replace(' Laptop GPU', ' Laptop')


def build_gpus():
    tested = {norm(g['name']): g for g in M['gpus']}
    chips = [x for x in items('gpu') if gpu_family_ok(x)] + EXTRA.get('gpus', [])
    chips += [{**x, 'form': 'laptop'} for x in items('gpu') if laptop_gpu_ok(x)]
    seen, rows = set(), []
    for x in chips:
        name = display_gpu(x['name'])
        key = norm(name)
        if key in seen:
            continue
        seen.add(key)
        t = tested.get(key) or tested.get(norm(re.sub(r' \d+ GB$', '', name)))
        # The bare name is only the right match when no other memory size of that card is tested separately.
        if t and t['name'] != name and norm(t['name']) != key:
            sizes = [g for g in M['gpus'] if norm(re.sub(r' \d+ GB$', '', g['name'])) == norm(re.sub(r' \d+ GB$', '', name)) and g['name'] != t['name']]
            if sizes:
                t = None
        maker = {'NVIDIA': 'Nvidia', 'ATI': 'AMD'}.get(x.get('maker'), x.get('maker'))
        r = {
            'name': name, 'maker': maker, 'year': x.get('year'), 'arch': x.get('architecture'), 'form': x.get('form', 'desktop'),
            'fp32': x.get('fp32'), 'vram': gb(x.get('memory')), 'dx': dx(x.get('directx')),
        }
        if t:
            exact = norm(t['name']) == key
            # Matched through the bare name (e.g. "RTX 3080 12 GB" -> tested "RTX 3080"): same chip, so the
            # score carries over as an estimate, but the memory size and release year stay this card's own.
            r.update({'score': t['score'], 's1080': t.get('s1080'), 's4k': t.get('s4k'), 'tested': exact and not t.get('est')})
            if exact:
                if t.get('msrp'):
                    r['msrp'] = t['msrp']
                if t.get('vram'):
                    r['vram'] = t['vram']
                if t.get('year'):
                    r['year'] = t['year']
        rows.append(r)
    # tested cards the catalog doesn't have (or names it differently)
    for t in M['gpus']:
        if norm(t['name']) not in seen and norm(re.sub(r' \d+ GB$', '', t['name'])) not in seen:
            rows.append({'name': t['name'], 'maker': t['maker'], 'year': t['year'], 'form': 'desktop', 'score': t['score'], 's1080': t.get('s1080'),
                         's4k': t.get('s4k'), 'vram': t.get('vram'), 'tested': not t.get('est'), 'msrp': t.get('msrp')})
            seen.add(norm(t['name']))

    # Estimates: log(score) = arch offset + b * log(fp32), b fitted on all tested cards.
    fit = [r for r in rows if r.get('score') and r.get('fp32')]
    lx = [math.log(r['fp32']) for r in fit]
    ly = [math.log(r['score']) for r in fit]
    mx, my = statistics.mean(lx), statistics.mean(ly)
    b = sum((p - mx) * (q - my) for p, q in zip(lx, ly)) / sum((p - mx) ** 2 for p in lx)
    off = {}
    for r in fit:
        off.setdefault(r['arch'], []).append(math.log(r['score']) - b * math.log(r['fp32']))
    off = {k: statistics.median(v) for k, v in off.items()}
    for a, b2 in ARCH_ALIAS.items():
        if a not in off and b2 in off:
            off[a] = off[b2]
    # Laptop GPUs: the spec sheet clock is the best case at the highest power limit, and laptops
    # rarely hold it. The factor comes from laptop-vs-desktop game tests (laptop-gpu-anchors.json):
    # what the laptop chip scores in tests divided by what its specs would give a desktop card.
    est = lambda r: math.exp(off[r['arch']] + b * math.log(r['fp32']))
    by_name = {r['name']: r for r in rows}
    # 1) Place the laptop chips that were tested against a desktop card, then the ones tested against
    #    those (laptop-vs-laptop results), on the same scale.
    placed = {}
    for a in ANCHORS.get('anchors', []):
        d = by_name.get(a['desktop'])
        if a['laptop'] in by_name and d and d.get('score'):
            placed.setdefault(a['laptop'], []).append(d['score'] * a['ratio'])
    placed = {k: statistics.mean(v) for k, v in placed.items()}
    for _ in range(3):
        for c in ANCHORS.get('checks', []):
            if c['b'] in placed and c['a'] not in placed and c['a'] in by_name:
                placed[c['a']] = placed[c['b']] * c['ratio']
            elif c['a'] in placed and c['b'] not in placed and c['b'] in by_name:
                placed[c['b']] = placed[c['a']] / c['ratio']
    # 2) Every other laptop chip: spec estimate times the median placed/spec ratio of those chips (the
    #    spec sheet clock of a laptop GPU says little about the power limit it really runs at).
    lap = [v / est(by_name[k]) for k, v in placed.items() if by_name[k].get('fp32') and by_name[k].get('arch') in off]
    lap_f = statistics.median(lap) if lap else None
    for k, v in placed.items():
        by_name[k].update({'score': v, 'tested': False, 'from_tests': True})
    # 1080p and 4K from 1440p, fitted on tested cards
    def res_fit(k):
        pts = [(math.log(r['score']), math.log(r[k])) for r in rows if r.get('score') and r.get(k)]
        ax, ay = statistics.mean(p for p, _ in pts), statistics.mean(q for _, q in pts)
        bb = sum((p - ax) * (q - ay) for p, q in pts) / sum((p - ax) ** 2 for p, _ in pts)
        return lambda s: math.exp(ay + bb * (math.log(s) - ax))
    f1080, f4k = res_fit('s1080'), res_fit('s4k')
    for r in rows:
        if r.get('from_tests'):
            r.update({'s1080': round(f1080(r['score']), 1), 's4k': round(f4k(r['score']), 1)})
        if r.get('score'):
            continue
        if r.get('fp32') and r.get('arch') in off and (r['form'] == 'desktop' or lap_f):
            s = est(r) * (lap_f if r['form'] == 'laptop' else 1)
            if r['form'] == 'laptop':
                # Never above the desktop card of the same name: it has more power and faster cooling.
                base = norm(re.sub(r' (Laptop|Max-Q).*$', '', r['name']))
                twins = [d['score'] for d in rows if d['form'] == 'desktop' and d.get('score') and norm(re.sub(r' \d+ GB$', '', d['name'])) == base]
                if twins:
                    s = min(s, max(twins))
            # Cards with under 4 GB lose more in current games (GTX 1060 3 GB vs 6 GB: about 20% after
            # the compute difference).
            if r.get('vram') and r['vram'] < 4:
                s *= 0.8
            r.update({'score': round(s, 1), 's1080': round(f1080(s), 1), 's4k': round(f4k(s), 1), 'tested': False})
        else:
            r['score'] = None  # not rated: no tested card of this architecture
    for r in rows:
        for k in ('score', 's1080', 's4k'):
            if r.get(k) is not None:
                r[k] = round(r[k]) if r[k] >= 10 else round(r[k], 1)
        r.pop('fp32', None)
    return rows, {'b': round(b, 3), 'laptop_factor': lap_f and round(lap_f, 3), 'laptop_anchors': len(lap),
                  'archs': {k: round(v, 3) for k, v in off.items()}}


# ---------------------------------------------------------------- CPUs
CPU_SOCKET = re.compile(r'AM4|AM5|LGA ?1151|LGA ?1200|LGA ?1700|LGA ?1851')
CPU_SKIP = re.compile(r'(\d{4}(U|H|HS|HX|HK|E|TE|ME|Y|B|C)\b|\d{3,4}(U|H|HS|HX|E)\b|PRO\b|Pro\b|Xeon|EPYC|\(1\dnm\)|Core i[79]-\d{4,5}(X|XE)$|2600E)', re.I)
CPU_JUNK = re.compile(r'Edition|Folding Box|\(.*\)')
CPU_NAME = re.compile(r'^(AMD |Intel )?(Ryzen|Athlon|Core|Pentium|Celeron|A\d+-\d{4})')
FAMILY = {
    'Skylake': 'Skylake', 'Kaby Lake': 'Skylake', 'Coffee Lake': 'Skylake', 'Coffee Lake Refresh': 'Skylake', 'Comet Lake': 'Skylake',
    'Raptor Lake Refresh': 'Raptor Lake',
}


# Games don't speed up in step with the clock (memory and cache matter too): within Raptor Lake, the
# 13600K (5.1 GHz) to 14900K (6.0 GHz) is +18% clock for about +10% in games.
CLOCK_EXP = 0.6


def cpu_group(name: str, arch: str) -> str:
    g = FAMILY.get(arch, arch)
    if 'X3D' in name:
        return g + ' X3D'
    if re.search(r'Ryzen \d \d{4}G', name):
        return g + ' APU'  # smaller cache than the desktop chips
    return g


def core_factor(cores, threads) -> float:
    cores, threads = cores or 0, threads or (cores or 0)
    if threads >= 12 or (cores >= 8):
        return 1.0
    if cores >= 6:
        return 0.97
    if cores >= 4:
        return 0.95 if threads >= 8 else 0.8
    return 0.62 if threads >= 4 else 0.48


def threads_of(x):
    t = x.get('threads')
    if t:
        return t
    n, c = x['name'], x.get('cores') or 0
    if re.search(r'Pentium (Gold|G4\d{3}|G5\d{3})', n):
        return c * 2
    if 'Celeron' in n:
        return c
    if 'Ryzen' in n:
        return c * 2 if not re.search(r'Ryzen 3 (1200|1300X|2200G|3200G)|Ryzen 5 (1400|1500X|2400G|3400G)', n) or re.search(r'1400|1500X|2400G|3400G', n) else c
    return None


def power_factor(r) -> float:
    """Laptop chips run below their rated boost clock once a game loads them for long, and laptops use
    slower memory: the lower the power limit, the bigger the gap. 45 W and up (H, HX): -5%, 35 W (HS):
    -10%, 15-30 W (U, P, V and the plain Ryzen AI chips): -15%."""
    if r.get('form') != 'laptop':
        # 35 W desktop chips (T, GE) hold their boost clock for less time too.
        return 0.9 if re.search(r'\d(T|GE)$', r['name']) else 1.0
    w = r.get('tdp')
    if w is None:
        n = r['name']
        w = 55 if re.search(r'HX', n) else 45 if re.search(r'\d(H|HK)\b', n) else 35 if re.search(r'HS\b', n) else 25
    return 0.85 if w <= 30 else 0.9 if w <= 40 else 0.95


def build_cpus():
    tested = {norm(c['name']): c for c in M['cpus']}
    official = official_cpus.load(refresh=REFRESH)
    off_group = {norm(c['name']): c for c in official}
    chips = EXTRA.get('cpus', []) + [x for x in items('cpu') if CPU_SOCKET.search(x.get('socket') or '') and CPU_NAME.match(x['name']) and not CPU_SKIP.search(x['name'])]
    chips += [{**c, 'microarchitecture': c['group']} for c in official if c['form'] == 'desktop' and not CPU_SKIP.search(c['name'])]
    chips += [{**c, 'microarchitecture': c['group']} for c in official if c['form'] == 'laptop']
    rows, seen = [], set()
    for x in chips:
        name = re.sub(r'^(AMD|Intel) ', '', x['name'])
        if CPU_JUNK.search(name):
            continue
        key = norm(name)
        if key in seen:
            continue
        seen.add(key)
        t = tested.get(key)
        o = off_group.get(key)
        r = {'name': name, 'maker': 'AMD' if 'Ryzen' in name or 'Athlon' in name or name.startswith('A') else 'Intel', 'year': x.get('year') or (o or {}).get('year'),
             'form': x.get('form', 'desktop'), 'arch': x.get('microarchitecture'), 'group': (o or {}).get('group'),
             'socket': None if x.get('form') == 'laptop' else re.sub(r'^Socket ', '', (x.get('socket') or '').split(' / ')[0]).replace('LGA', 'LGA ').replace('LGA  ', 'LGA ') or None,
             'cores': x.get('cores') or (o or {}).get('cores'), 'threads': (t or {}).get('threads') or x.get('threads') or (o or {}).get('threads') or threads_of(x), 'boost': x.get('boost_clock') or x.get('boost') or x.get('base_clock'),
             'tdp': x.get('tdp') if x.get('form') == 'laptop' else None}
        if t:
            r.update({'score': t['score'], 'tested': not t.get('est')})
            if t.get('msrp'):
                r['msrp'] = t['msrp']
            if t.get('year'):
                r['year'] = t['year']  # hand-checked launch year (the catalog has e.g. the 14900KS in 2023)
        rows.append(r)
    for t in M['cpus']:
        if norm(t['name']) not in seen:
            rows.append({'name': t['name'], 'maker': t['maker'], 'year': t['year'], 'form': 'desktop', 'score': t['score'], 'cores': t.get('cores'),
                         'threads': t.get('threads'), 'tested': not t.get('est'), 'msrp': t.get('msrp')})
            seen.add(norm(t['name']))
    grp = lambda r: r.get('group') or cpu_group(r['name'], r.get('arch') or '')
    unit = lambda r: r['boost'] ** CLOCK_EXP * core_factor(r['cores'], r['threads']) * power_factor(r)

    def offsets(pick):
        o = {}
        for r in rows:
            if pick(r) and r.get('boost') and r.get('score'):
                o.setdefault(grp(r), []).append(r['score'] / unit(r))
        return {k: statistics.median(v) for k, v in o.items()}
    off = offsets(lambda r: r.get('tested'))
    # Families where nothing is tested but a chip was placed from a tested sibling (desktop APUs).
    off.update({k: v for k, v in offsets(lambda r: r.get('score') is not None).items() if k not in off})
    # APU dies have a quarter to half the L3 cache of the desktop chips of the same core design. Where
    # no APU of a family has a score, use the average APU-to-desktop ratio of the families that have one.
    ratios = [off[k + ' APU'] / off[k] for k in ('Zen', 'Zen+', 'Zen 2', 'Zen 3', 'Zen 4', 'Zen 5') if k + ' APU' in off and k in off]
    if ratios:
        rr = statistics.mean(ratios)
        for k in ('Zen', 'Zen+', 'Zen 2', 'Zen 3', 'Zen 4', 'Zen 5'):
            if k in off and k + ' APU' not in off:
                off[k + ' APU'] = off[k] * rr
    # A tested sibling (same model number, other letters: 7700 / 7700K, 5600 / 5600X) is the best guide.
    sib = lambda r: (r.get('form'), grp(r), re.sub(r'(?<=\d)[A-Z]{1,3}$', '', r['name']))
    # Tested first, then the ones placed by hand from a tested sibling (measured.json "est").
    sibs = {}
    for r in rows:
        if r.get('score') is not None and r.get('boost'):
            sibs.setdefault(sib(r), []).append(r)
    # F / KF models are the same chip without graphics: same score as their twin.
    scored = {r['name']: r for r in rows if r.get('score') is not None}
    for r in rows:
        if r.get('score') is None:
            n = r['name']
            twin = scored.get(n + 'F') or (scored.get(n[:-1]) if n.endswith('F') else None)
            if twin:
                r.update({'score': twin['score'], 'tested': False})
    for r in rows:
        if r.get('score') is None:
            g = grp(r)
            near = sibs.get(sib(r))
            if r.get('boost') and near:
                r.update({'score': round(statistics.mean(t['score'] / unit(t) for t in near) * unit(r)), 'tested': False})
            elif r.get('boost') and g in off:
                r.update({'score': round(off[g] * unit(r)), 'tested': False})
            else:
                r['score'] = None
    for r in rows:
        for k in ('boost', 'group', 'tdp'):
            r.pop(k, None)
    return rows, {k: round(v, 2) for k, v in off.items()}


def main():
    gpus, gfit = build_gpus()
    cpus, cfit = build_cpus()
    key = lambda r: (-(r['score'] if r.get('score') is not None else -1), r['name'])
    gpus.sort(key=key)
    cpus.sort(key=key)
    clean = lambda rows: [{k: v for k, v in r.items() if v is not None} for r in rows]
    out = {
        'about': 'Every desktop CPU (AM4, AM5, LGA 1151-1851) and GPU (GeForce GT/GTX/RTX, Radeon HD/R/RX, Arc; 2008 on) with gaming scores. tested=true: from reviews (tools/bench/measured.json); tested=false: estimated from specs; no score: not rated. Built by tools/bench/build_list.py.',
        'gpu_fit': gfit, 'cpu_fit': cfit, 'gpus': clean(gpus), 'cpus': clean(cpus),
    }
    path = sys.argv[2] if len(sys.argv) > 2 else os.path.join(CAT, 'benchmarks.json')
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    print(f'{path}: {len(gpus)} GPUs ({sum(1 for g in gpus if g.get("tested"))} tested, {sum(1 for g in gpus if g.get("score") is None)} not rated), '
          f'{len(cpus)} CPUs ({sum(1 for c in cpus if c.get("tested"))} tested, {sum(1 for c in cpus if c.get("score") is None)} not rated)')


if __name__ == '__main__':
    main()

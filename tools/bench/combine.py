#!/usr/bin/env python3
"""Combine several GPU benchmark sources into one 1440p gaming score (RTX 4090 = 100).

Sources (tools/bench/*.tsv, copied from the sites, see the header of each file):
  A  Tom's Hardware 2026 suite, 1440p Ultra fps (11 games, Ryzen 7 9800X3D)       weight 3
  B  Tom's Hardware 2022-2024 suite, 1440p Ultra % (8 games, Core i9-12900K)       weight 2
  C  3DMark Steel Nomad average scores, UL Benchmarks (November 2026)               weight 1.5
  D  Tom's Hardware 2020-2021 suite, combined % (9 games x 6 settings)              weight 1

Each source is first put on the scale of source A with a fit on the cards both have
(log(A) = a + b * log(X)), so a source that squeezes fast cards together (older, CPU-limited
games) or spreads them apart (a 4K-class synthetic test) is corrected before averaging.
The final score is the weighted geometric mean of the sources that have the card.

Usage: python3 tools/bench/combine.py            prints the table
       python3 tools/bench/combine.py --json     prints {name: score}
"""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))


def read(name, col):
    out = {}
    for line in open(os.path.join(HERE, name), encoding='utf-8'):
        if not line.strip() or line.startswith('#'):
            continue
        parts = line.rstrip('\n').split('\t')
        v = parts[col] if col < len(parts) else '-'
        if v not in ('-', ''):
            out[parts[0]] = float(v)
    return out


A = read('toms-2026.tsv', 2)
B = read('toms-2022-24.tsv', 2)
B1080 = read('toms-2022-24.tsv', 1)
C = read('3dmark-steelnomad-2026-11.tsv', 1)
D = read('toms-2020-21.tsv', 1)


def fit(x, y):
    """Least squares on logs: log y = a + b log x."""
    keys = [k for k in x if k in y]
    lx = [math.log(x[k]) for k in keys]
    ly = [math.log(y[k]) for k in keys]
    n = len(keys)
    mx, my = sum(lx) / n, sum(ly) / n
    b = sum((p - mx) * (q - my) for p, q in zip(lx, ly)) / sum((p - mx) ** 2 for p in lx)
    a = my - b * mx
    res = [q - (a + b * p) for p, q in zip(lx, ly)]
    err = math.sqrt(sum(r * r for r in res) / n)
    lo = min(lx)

    def f(v):
        # Inside the range both sources measured: use the fit. Below it (old, slow cards) don't stretch
        # the gap further than anyone measured: keep the plain ratio to the slowest shared card.
        L = math.log(v)
        return math.exp(a + b * L) if L >= lo else math.exp(a + b * lo + (L - lo))
    return f, n, b, err


# Put everything on source A's scale (1440p fps in the 2026 suite).
fB, nB, bB, eB = fit(B, A)
# 1080p-only rows of B (slow cards): map B 1080p -> B 1440p first, then to A.
fB1080, nB1080, _, _ = fit(B1080, B)
fC, nC, bC, eC = fit(C, A)
# D overlaps A only a little: go through B's scale (D -> B -> A), which has many shared cards.
fD, nD, bD, eD = fit(D, {k: fB(v) for k, v in B.items()})

SOURCES = [
    ('A', 3.0, lambda k: A.get(k)),
    ('B', 2.0, lambda k: fB(B[k]) if k in B else (fB(fB1080(B1080[k])) if k in B1080 else None)),
    ('C', 1.5, lambda k: fC(C[k]) if k in C else None),
    ('D', 1.0, lambda k: fD(D[k]) if k in D else None),
]

names = sorted(set(A) | set(B) | set(B1080) | set(C) | set(D))
ref = None
rows = {}
dropped = []
for k in names:
    vals = [(w, f(k), s) for s, w, f in SOURCES if f(k)]
    if not vals:
        continue
    # A single run can go wrong (Tom's 2026 table has the RX 6600 at 24.8 fps at 1440p, below the
    # RTX 3050, while every other source puts it 10-15% ahead). With 3+ sources, leave out the one
    # furthest from the others when it is more than 25% away from their median.
    if len(vals) >= 3:
        def off(i):
            others = sorted(x for j, (_, x, _) in enumerate(vals) if j != i)
            m = len(others) // 2
            med = others[m] if len(others) % 2 else math.sqrt(others[m - 1] * others[m])
            return math.log(vals[i][1] / med)
        worst = max(range(len(vals)), key=lambda i: abs(off(i)))
        if abs(off(worst)) > math.log(1.25):
            dropped.append(f'{k}: {vals[worst][2]} ({math.exp(off(worst)) - 1:+.0%})')
            vals = vals[:worst] + vals[worst + 1:]
    tw = sum(w for w, _, _ in vals)
    g = math.exp(sum(w * math.log(v) for w, v, _ in vals) / tw)
    rows[k] = (g, ''.join(s for _, _, s in vals), [v for _, v, _ in vals])
ref = rows['GeForce RTX 4090'][0]
scores = {k: round(v[0] / ref * 100, 1) for k, v in rows.items()}

if '--json' in sys.argv:
    print(json.dumps(scores, indent=1))
else:
    print(f'fits: B->A n={nB} slope={bB:.2f} err={eB:.3f} | C->A n={nC} slope={bC:.2f} err={eC:.3f} | D->B n={nD} slope={bD:.2f} err={eD:.3f}')
    for k, s in sorted(scores.items(), key=lambda x: -x[1]):
        g, src, vals = rows[k]
        spread = (max(vals) / min(vals) - 1) * 100 if len(vals) > 1 else 0
        print(f'{s:6.1f}  {k:28s} sources={src:4s} spread={spread:4.1f}%')
    print('left out as outliers:', '; '.join(dropped) or 'none')

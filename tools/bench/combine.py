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


T = {res: read('toms-2026.tsv', col) for res, col in (('1080p', 1), ('1440p', 2), ('4K', 3))}
B1080 = read('toms-2022-24.tsv', 1)
B1440 = read('toms-2022-24.tsv', 2)
C = read('3dmark-steelnomad-2026-11.tsv', 1)
D = read('toms-2020-21.tsv', 1)
# Average fps of the RTX 4090 in Tom's 2026 suite (11 games, Ultra, Ryzen 7 9800X3D): the app turns
# scores into fps with these.
FPS_4090 = {res: T[res]['GeForce RTX 4090'] for res in T}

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


def combine(res):
    """Scores at one resolution, RTX 4090 = 100. Source A is Tom's 2026 suite at that resolution."""
    A = T[res]
    # Tom's 2022-24 suite has 1080p and 1440p; for 4K the 1440p column is the closest it has.
    Bm = B1080 if res == '1080p' else B1440
    Bother = B1440 if res == '1080p' else B1080
    fB, nB, bB, eB = fit(Bm, A)
    # Cards only tested at the other resolution in that suite (slow cards: 1080p only).
    fBo, _, _, _ = fit(Bother, Bm)
    fC, nC, bC, eC = fit(C, A)
    # D overlaps A only a little: go through B's scale (D -> B -> A), which has many shared cards.
    fD, nD, bD, eD = fit(D, {k: fB(v) for k, v in Bm.items()})
    sources = [
        ('A', 3.0, lambda k: A.get(k)),
        ('B', 2.0, lambda k: fB(Bm[k]) if k in Bm else (fB(fBo(Bother[k])) if k in Bother else None)),
        ('C', 1.5, lambda k: fC(C[k]) if k in C else None),
        ('D', 1.0, lambda k: fD(D[k]) if k in D else None),
    ]
    rows, dropped = {}, []
    for k in sorted(set(A) | set(B1080) | set(B1440) | set(C) | set(D)):
        vals = [(w, f(k), s) for s, w, f in sources if f(k)]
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
    fits = f'B->A n={nB} slope={bB:.2f} err={eB:.3f} | C->A n={nC} slope={bC:.2f} err={eC:.3f} | D->B n={nD} slope={bD:.2f} err={eD:.3f}'
    return scores, rows, dropped, fits


RESULTS = {res: combine(res) for res in ('1080p', '1440p', '4K')}

if '--json' in sys.argv:
    print(json.dumps({'fps4090': FPS_4090, 'scores': {res: r[0] for res, r in RESULTS.items()}}, indent=1))
else:
    for res in ('1440p', '1080p', '4K'):
        scores, rows, dropped, fits = RESULTS[res]
        print(f'=== {res} (RTX 4090 = 100 = {FPS_4090[res]} fps average) | fits: {fits}')
        for k, sc in sorted(scores.items(), key=lambda x: -x[1]):
            g, src, vals = rows[k]
            spread = (max(vals) / min(vals) - 1) * 100 if len(vals) > 1 else 0
            print(f'{sc:6.1f}  {sc * FPS_4090[res] / 100:6.1f} fps  {k:28s} sources={src:4s} spread={spread:4.1f}%')
        print('left out as outliers:', '; '.join(dropped) or 'none')
        print()

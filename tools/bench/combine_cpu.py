#!/usr/bin/env python3
"""Combine CPU gaming benchmark sources into one score (Ryzen 7 9800X3D = 100).

Sources (tools/bench/*.tsv):
  A  Tom's Hardware 2026 CPU hierarchy: RTX 5090, 1080p, 17 games (weight 3)
  T  TechSpot / Hardware Unboxed, 9850X3D review: RTX 5090, 14 games (weight 2)
  B  Tom's Hardware 2022 legacy table, Windows 11 (weight 1.5)
  C  Tom's Hardware 2020-2022 legacy table, Windows 10, RTX 3090 (weight 1)

CPU gaming scores are measured with the fastest graphics card at 1080p, so the CPU is the limit.
B and C are put on A's scale with the median ratio on the CPUs they share (C through B and A).
A plain ratio is used rather than a fitted slope: the shared CPUs sit in a narrow range, where a
slope would be mostly noise. Older CPUs measured only in C (with an RTX 3090) may look a little
better than they would with an RTX 5090; the app says these are from older tests.

Usage: python3 tools/bench/combine_cpu.py [--json]
"""
import json, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))


def read(name, col=1):
    out = {}
    for line in open(os.path.join(HERE, name), encoding='utf-8'):
        if line.startswith('#') or not line.strip():
            continue
        p = line.rstrip('\n').split('\t')
        out[p[0]] = float(p[col])
    return out


A = read('toms-cpu-2026.tsv')
T = read('techspot-cpu-9850x3d.tsv')
B = read('toms-cpu-2022-win11.tsv')
C = read('toms-cpu-2022-win10.tsv')


def ratio(x, y):
    r = sorted(y[k] / x[k] for k in x if k in y)
    return r[len(r) // 2] if len(r) % 2 else math.sqrt(r[len(r) // 2 - 1] * r[len(r) // 2])


rT = ratio(T, A)
rB = ratio(B, A)
BA = {k: v * rB for k, v in B.items()}
ref = dict(BA)
ref.update(A)
rC = ratio(C, ref)
SOURCES = [('A', 3.0, A, 1.0), ('T', 2.0, T, rT), ('B', 1.5, B, rB), ('C', 1.0, C, rC)]

rows = {}
for k in sorted(set(A) | set(T) | set(B) | set(C)):
    vals = [(w, d[k] * r, s) for s, w, d, r in SOURCES if k in d]
    g = math.exp(sum(w * math.log(v) for w, v, _ in vals) / sum(w for w, _, _ in vals))
    rows[k] = (g, ''.join(s for _, _, s in vals), [v for _, v, _ in vals])
base = rows['Ryzen 7 9800X3D'][0]
scores = {k: round(v[0] / base * 100, 1) for k, v in rows.items()}

if '--json' in sys.argv:
    print(json.dumps({'scores': scores, 'sources': {k: v[1] for k, v in rows.items()}}, indent=1))
else:
    print(f'scale: T->A {rT:.3f} | B->A {rB:.3f} | C->A {rC:.3f}')
    for k, s in sorted(scores.items(), key=lambda x: -x[1]):
        g, src, vals = rows[k]
        spread = (max(vals) / min(vals) - 1) * 100 if len(vals) > 1 else 0
        print(f'{s:6.1f}  {k:26s} sources={src:4s} spread={spread:4.1f}%')

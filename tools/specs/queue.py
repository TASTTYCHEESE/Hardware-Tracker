#!/usr/bin/env python3
"""Which parts still miss the maker's full spec list, most looked-at first.

    python3 tools/specs/queue.py [catalog_dir] [--batch CATEGORY N]

Prints a count per category. With --batch, writes the next N parts of that category (id, name, maker, year)
that have no `full` and no earlier "not found" note, as tab-separated lines for a page-reading run.
"""
from __future__ import annotations

import glob
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))


def order(i: dict):
    # Most popular / most used first, then newest.
    return (i.get('pop_rank') or 10**6, -(i.get('steam_share') or 0), -(i.get('year') or 0), i['name'])


def main() -> None:
    args = sys.argv[1:]
    cat_dir = args[0] if args and not args[0].startswith('--') else os.path.join(HERE, '..', '..', 'catalog')
    tried = {}
    for f in glob.glob(os.path.join(HERE, 'pages', '*.json')):
        tried[os.path.basename(f)[:-5]] = json.load(open(f, encoding='utf-8'))
    if '--batch' in args:
        k = args.index('--batch')
        cid, n = args[k + 1], int(args[k + 2])
        c = json.load(open(os.path.join(cat_dir, f'{cid}.json'), encoding='utf-8'))
        seen = tried.get(cid, {})
        todo = sorted((i for i in c['items'] if 'full' not in i and i['id'] not in seen and i.get('kind') != 'GPU chip'), key=order)
        skip = {'id', 'name', 'maker', 'year', 'pop_rank', 'steam_share', 'steam_peak', 'steam_peak_month', 'link', 'chip_id', 'kind', 'wd', 'full'}
        for i in todo[:n]:
            known = '; '.join(f"{k}={v}" for k, v in i.items() if k not in skip and isinstance(v, (str, int, float)))
            print(f"{i['id']}\t{i['name']}\t{i.get('maker') or ''}\t{i.get('year') or ''}\t{known}")
        return
    total = have = 0
    for f in sorted(glob.glob(os.path.join(cat_dir, '*.json'))):
        c = json.load(open(f, encoding='utf-8'))
        if 'items' not in c:
            continue
        n = len(c['items'])
        h = sum(1 for i in c['items'] if 'full' in i)
        total += n
        have += h
        print(f"{c['id']:18} {h:6} of {n:6} have the full list")
    print(f"{'all':18} {have:6} of {total:6}")


if __name__ == '__main__':
    main()

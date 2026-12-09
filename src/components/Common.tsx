import { RecapItemUpdate } from './FactCheck';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { safeUrl } from '../lib/format';
import type { Category, Direction, NewsItem, Source } from '../lib/types';

export const CATS: Category[] = ['GPU', 'CPU', 'RAM'];

/** How a category is written on screen: plural for GPUs and CPUs. */
export const CAT_LABEL: Record<Category, string> = { GPU: 'GPUs', CPU: 'CPUs', RAM: 'RAM', Industry: 'Industry', Other: 'Other' };
export const catLabel = (c: Category | 'All') => (c === 'All' ? 'All' : CAT_LABEL[c] ?? c);

export function CatBadge({ c }: { c: Category }) {
  return <span className={`badge cat-${c}`}>{CAT_LABEL[c] ?? c}</span>;
}

export function DirBadge({ d, text }: { d: Direction; text?: string }) {
  const arrow = d === 'up' ? '▲' : d === 'down' ? '▼' : d === 'mixed' ? '◆' : '■';
  const label = d === 'up' ? 'Rising' : d === 'down' ? 'Falling' : d === 'mixed' ? 'Mixed' : 'Flat';
  return (
    <span className={`dir dir-${d}`}>
      {arrow} {text ?? label}
    </span>
  );
}

export function Sources({ list }: { list?: Source[] }) {
  if (!list?.length) return null;
  return (
    <div className="sources">
      {list.map((s) => (
        <a key={s.url + s.title} href={safeUrl(s.url)} target="_blank" rel="noreferrer">
          {s.title}
        </a>
      ))}
    </div>
  );
}

export function NewsCard({ item, cat }: { item: NewsItem; cat?: Category }) {
  return (
    <article className="news-card">
      <header>
        {cat && <CatBadge c={cat} />}
        {item.status === 'rumor' && <span className="badge rumor">Rumor / leak</span>}
        {item.status === 'confirmed' && <span className="badge confirmed">Confirmed</span>}
        {item.status === 'unverified' && <span className="badge rumor">Not confirmed</span>}
      </header>
      <h4>{item.headline}</h4>
      <RecapItemUpdate item={item} />
      <p className={item.status === 'false' ? 'fc-struck' : undefined}>{item.detail}</p>
      <Sources list={item.sources} />
    </article>
  );
}

export function Sparkline({ values, w = 140, h = 36 }: { values: number[]; w?: number; h?: number }) {
  if (values.length < 2) return <svg width={w} height={h} className="spark" />;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * (w - 6) + 3},${h - 3 - ((v - min) / span) * (h - 6)}`);
  const down = values[values.length - 1] < values[values.length - 2];
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className={`spark ${down ? 'spark-down' : 'spark-up'}`} aria-hidden>
      <polyline points={pts.join(' ')} fill="none" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={pts[pts.length - 1].split(',')[0]} cy={pts[pts.length - 1].split(',')[1]} r="3" />
    </svg>
  );
}

/**
 * Wide tables: the horizontal scroll bar sits at the top and stays on screen while you scroll
 * down, and so do the column headers. Shift + wheel, a sideways trackpad swipe or a finger drag on a
 * phone scrolls sideways.
 * `top` is how far from the top of the page the bar should stick (below any sticky toolbar).
 */
export function StickyTable({ top = '0px', children }: { top?: string; children: ReactNode }) {
  const wrap = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [w, setW] = useState({ full: 0, view: 0 });
  useLayoutEffect(() => {
    const el = wrap.current;
    const inn = inner.current;
    if (!el || !inn) return;
    const measure = () => setW((o) => (o.full === inn.scrollWidth && o.view === el.clientWidth ? o : { full: inn.scrollWidth, view: el.clientWidth }));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    ro.observe(inn);
    return () => ro.disconnect();
  }, []);
  const over = w.full > w.view + 1;
  const shift = (x: number) => {
    if (!inner.current) return;
    inner.current.style.transform = x ? `translateX(${-x}px)` : '';
    // The first column (the product name) stays in place while the rest slides.
    inner.current.style.setProperty('--st-x', `${x}px`);
  };
  useEffect(() => {
    if (!over) shift(0);
    else if (bar.current) shift(bar.current.scrollLeft);
  }, [over, w.full, w.view]);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const b = bar.current;
      if (!b || b.scrollWidth <= b.clientWidth) return;
      const dx = e.shiftKey ? e.deltaX || e.deltaY : Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : 0;
      if (!dx) return;
      e.preventDefault();
      b.scrollLeft += dx;
    };
    // Phones: drag the table sideways with a finger (it doesn't scroll natively because the
    // header row has to stay pinned). Vertical drags still scroll the page as usual.
    let x0 = 0, y0 = 0, s0 = 0, lock: 'x' | 'y' | null = null, lastX = 0, lastT = 0, v = 0, raf = 0;
    const onStart = (e: TouchEvent) => {
      const b = bar.current;
      cancelAnimationFrame(raf);
      if (!b || e.touches.length !== 1) return (lock = 'y');
      x0 = lastX = e.touches[0].clientX;
      y0 = e.touches[0].clientY;
      s0 = b.scrollLeft;
      lastT = performance.now();
      v = 0;
      lock = null;
    };
    const onMove = (e: TouchEvent) => {
      const b = bar.current;
      if (!b || lock === 'y' || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - x0, dy = t.clientY - y0;
      if (!lock) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        lock = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
        if (lock === 'y') return;
      }
      e.preventDefault();
      b.scrollLeft = s0 - dx;
      const now = performance.now();
      if (now > lastT) v = (lastX - t.clientX) / (now - lastT);
      lastX = t.clientX;
      lastT = now;
    };
    const onEnd = () => {
      const b = bar.current;
      if (lock !== 'x' || !b || performance.now() - lastT > 100) return;
      // Keep gliding a little after the finger lets go.
      let last = performance.now();
      const glide = (now: number) => {
        b.scrollLeft += v * (now - last);
        v *= Math.pow(0.95, (now - last) / 16);
        last = now;
        if (Math.abs(v) > 0.02) raf = requestAnimationFrame(glide);
      };
      raf = requestAnimationFrame(glide);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
    };
  }, []);
  return (
    <div className="st-wrap" ref={wrap} style={{ ['--st-top' as string]: top, ['--st-bar' as string]: over ? '16px' : '0px' }}>
      {over && (
        <div className="st-bar" ref={bar} onScroll={(e) => shift(e.currentTarget.scrollLeft)} title="Scroll sideways (or Shift + mouse wheel)">
          <div style={{ width: w.full, height: 1 }} />
        </div>
      )}
      <div className="st-inner" ref={inner}>
        {children}
      </div>
    </div>
  );
}

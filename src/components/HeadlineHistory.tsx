import { useEffect, useState } from 'react';
import type { AppData } from '../lib/useData';
import { api, PHONE_KEEP_DAYS } from '../lib/platform';
import { fmtDate } from '../lib/format';

const KEEP: { v: 0 | 3 | 14 | 30; label: string }[] = [
  { v: 3, label: '3 days' },
  { v: 14, label: '2 weeks' },
  { v: 30, label: '1 month' },
  { v: 0, label: 'Forever' },
];
const OLDEST: { n: number; label: string }[] = [
  { n: 3, label: 'Oldest 3 days' },
  { n: 14, label: 'Oldest 2 weeks' },
  { n: 30, label: 'Oldest month' },
];

/** "3 days, Nov 13 to Nov 15" for a run of days; the dates themselves for a few picked ones. */
function describe(list: string[]): string {
  const d = [...list].sort();
  const n = `${d.length} ${d.length === 1 ? 'day' : 'days'}`;
  if (d.length <= 4) return `${n}: ${d.map(fmtDate).join('; ')}`;
  return `${n}, ${fmtDate(d[0])} to ${fmtDate(d[d.length - 1])}`;
}

/** Settings: how long saved headlines (Archive → each day's headlines) are kept, and deleting them. */
export function HeadlineHistory({ data }: { data: AppData }) {
  const desktop = api.platform === 'desktop';
  const s = data.settings;
  const [days, setDays] = useState<string[] | null>(null); // newest first
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState<{ days: string[]; what: string } | null>(null);
  const [done, setDone] = useState('');
  const load = () => api.listArchiveDays().then(setDays).catch(() => setDays([]));
  useEffect(() => {
    load();
  }, [s.newsKeepDays]);

  const oldestFirst = days ? [...days].reverse() : [];
  const ask = (list: string[], what: string) => {
    setDone('');
    if (list.length) setConfirm({ days: list, what });
  };
  const run = async () => {
    if (!confirm || !api.deleteArchiveDays) return;
    const n = await api.deleteArchiveDays(confirm.days).catch(() => 0);
    setConfirm(null);
    setPicked(new Set());
    setPicking(false);
    setDone(n === 1 ? 'Deleted 1 day of headlines.' : `Deleted ${n} days of headlines.`);
    load();
  };
  const toggle = (d: string) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(d)) n.delete(d);
      else n.add(d);
      return n;
    });

  return (
    <section className="card hh">
      <h3>Headline history</h3>
      <p className="muted small">
        The Archive keeps the news headlines of each day. Recaps aren't affected: they always stay.
        {!desktop && ` On this device the last ${PHONE_KEEP_DAYS / 7} weeks are kept, and the oldest day is removed as a new one comes in.`}
      </p>
      {desktop && (
        <div className="row hh-keep">
          <span className="small">Keep headlines for</span>
          <div className="seg">
            {KEEP.map((k) => (
              <button key={k.v} className={(s.newsKeepDays ?? 0) === k.v ? 'seg-btn on' : 'seg-btn'} onClick={() => data.setSettings({ newsKeepDays: k.v })}>
                {k.label}
              </button>
            ))}
          </div>
        </div>
      )}
      <p className="small hh-count">
        {days === null ? 'Loading…' : days.length === 0 ? 'No saved headlines yet.' : `${days.length} ${days.length === 1 ? 'day' : 'days'} saved, from ${fmtDate(oldestFirst[0])} to ${fmtDate(days[0])}.`}
      </p>
      {!!days?.length && api.deleteArchiveDays && (
        <>
          <div className="row hh-actions">
            <button className="btn small danger" onClick={() => ask(days, 'all saved headlines')}>
              Delete everything
            </button>
            {OLDEST.map((o) => (
              <button key={o.n} className="btn small ghost" disabled={days.length <= 1} onClick={() => ask(oldestFirst.slice(0, Math.min(o.n, days.length)), o.label.toLowerCase())}>
                {o.label}
              </button>
            ))}
            <button className="btn small ghost" onClick={() => setPicking((p) => !p)}>
              {picking ? 'Hide days' : 'Choose days…'}
            </button>
          </div>
          {picking && (
            <div className="hh-pick">
              <div className="row small">
                <button className="link-btn" onClick={() => setPicked(new Set(days))}>Select all</button>
                <button className="link-btn" onClick={() => setPicked(new Set())}>Select none</button>
                <span className="muted">Ticked days are deleted, the rest stay.</span>
              </div>
              <div className="hh-days">
                {days.map((d) => (
                  <label key={d} className="check small">
                    <input type="checkbox" checked={picked.has(d)} onChange={() => toggle(d)} />
                    {fmtDate(d)}
                  </label>
                ))}
              </div>
              <button className="btn small danger" disabled={!picked.size} onClick={() => ask([...picked], picked.size === 1 ? 'the ticked day' : `the ${picked.size} ticked days`)}>
                Delete ticked days ({picked.size})
              </button>
            </div>
          )}
          {confirm && (
            <div className="hh-confirm" role="alertdialog">
              <p className="small">
                Delete {confirm.what} ({describe(confirm.days)})? This can't be undone.
              </p>
              <div className="row">
                <button className="btn small danger" onClick={run}>Delete</button>
                <button className="btn small ghost" onClick={() => setConfirm(null)}>Cancel</button>
              </div>
            </div>
          )}
        </>
      )}
      {done && <p className="small ok">✓ {done}</p>}
    </section>
  );
}

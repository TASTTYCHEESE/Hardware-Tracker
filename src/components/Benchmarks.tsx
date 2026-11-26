import { useState } from 'react';
import type { AppData } from '../lib/useData';
import { BENCH_NOTE, bottleneck, cpuAvgFps, CPU_TEST, GPU_TEST, gpuAvgFps, gpuScore, type BenchItem, type Kind, type Res } from '../lib/bench';
import { useFullBench } from '../lib/useFullBench';

type FormPick = 'desktop' | 'laptop' | 'both';
const FORMS: [FormPick, string][] = [
  ['desktop', 'Desktop'],
  ['laptop', 'Laptop'],
  ['both', 'Both'],
];

function tag(b: BenchItem): string {
  if (b.unrated) return 'not rated: too old for current game tests';
  if (b.fromTests) return 'from laptop vs desktop tests';
  if (b.est) return 'estimate';
  return 'tested';
}

const remember = (k: string, fallback: string) => {
  try {
    return sessionStorage.getItem(k) ?? fallback;
  } catch {
    return fallback;
  }
};
const store = (k: string, v: string) => {
  try {
    sessionStorage.setItem(k, v);
  } catch {
    /* ignore */
  }
};

function BottleneckChecker() {
  const all = useFullBench();
  const byName = (a: BenchItem, b: BenchItem) => b.score - a.score || a.name.localeCompare(b.name);
  const cpus = all.cpus.filter((x) => !x.unrated).sort(byName);
  const gpus = all.gpus.filter((x) => !x.unrated).sort(byName);
  const [cpu, setCpu] = useState(() => remember('hwt-bn-cpu', 'Ryzen 7 7800X3D'));
  const [gpu, setGpu] = useState(() => remember('hwt-bn-gpu', 'GeForce RTX 5070'));
  const [res, setRes] = useState<Res>(() => remember('hwt-bn-res', '1440p') as Res);
  const c = cpus.find((x) => x.name === cpu) ?? cpus[0];
  const g = gpus.find((x) => x.name === gpu) ?? gpus[0];
  const r = bottleneck(c, g, res);
  const max = Math.max(r.cpuFps, r.gpuFps);
  const cls = r.limit === 'cpu' ? (r.loss >= 25 ? 'v-bad' : 'v-fair') : 'v-good';
  const title = r.limit === 'cpu' ? `CPU bottleneck (about ${r.loss}% lost)` : r.limit === 'gpu' ? 'No bottleneck: the graphics card sets the pace' : 'Balanced pair';

  return (
    <div className="card bn">
      <h3>Bottleneck checker</h3>
      <p className="muted small">Pick your processor, graphics card and screen resolution to see which part limits your frame rate in games.</p>
      <div className="bn-form">
        <label>
          <span className="muted small">Processor</span>
          <select className="select" value={c.name} onChange={(e) => (setCpu(e.target.value), store('hwt-bn-cpu', e.target.value))}>
            {cpus.map((x) => (
              <option key={x.name} value={x.name}>
                {x.name}
                {x.form === 'laptop' ? ' (laptop)' : ''}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="muted small">Graphics card</span>
          <select className="select" value={g.name} onChange={(e) => (setGpu(e.target.value), store('hwt-bn-gpu', e.target.value))}>
            {gpus.map((x) => (
              <option key={x.name}>{x.name}</option>
            ))}
          </select>
        </label>
        <div>
          <span className="muted small">Resolution</span>
          <div className="seg">
            {(['1080p', '1440p', '4K'] as Res[]).map((x) => (
              <button key={x} className={res === x ? 'seg-btn on' : 'seg-btn'} onClick={() => (setRes(x), store('hwt-bn-res', x))}>
                {x}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className={`deal-result bn-result ${cls}`}>
        <div className="deal-verdict">{title}</div>
        <div className="bn-bars">
          <div className="bn-line">
            <span>Processor can feed</span>
            <div className="bench-bar">
              <div className={r.limit === 'cpu' ? 'lim' : ''} style={{ width: `${(r.cpuFps / max) * 100}%` }} />
            </div>
            <b>{r.cpuFps} fps</b>
          </div>
          <div className="bn-line">
            <span>Graphics card can draw</span>
            <div className="bench-bar">
              <div className={r.limit !== 'cpu' ? 'lim' : ''} style={{ width: `${(r.gpuFps / max) * 100}%` }} />
            </div>
            <b>{r.gpuFps} fps</b>
          </div>
        </div>
        <p>{r.text}</p>
        {(c.est || g.est) && (
          <p className="muted small">
            {[c.est && c.name, g.est && g.name].filter(Boolean).join(' and ')} {c.est && g.est ? "weren't" : "wasn't"} tested directly, so this is an estimate.
          </p>
        )}
        <p className="muted small">You get about {r.fps} fps on average across the test games below at High and Ultra settings. Esports titles run much faster, and the heaviest new games slower.</p>
      </div>
    </div>
  );
}

export function Benchmarks({ data: _data }: { data: AppData }) {
  const [kind, setKind] = useState<Kind>(() => remember('hwt-bench-kind', 'gpu') as Kind);
  const [q, setQ] = useState('');
  const [maker, setMaker] = useState('all');
  const [res, setRes] = useState<Res>(() => remember('hwt-bench-res', '1440p') as Res);
  const [form, setForm] = useState<FormPick>(() => remember('hwt-bench-form', 'desktop') as FormPick);
  const [shown, setShown] = useState(150);
  const all = useFullBench();
  const gpu = kind === 'gpu';
  const scoreOf = (b: BenchItem) => (b.unrated ? -1 : gpu ? gpuScore(b, res) : b.score);
  const fpsOf = (b: BenchItem) => (gpu ? gpuAvgFps(b, res) : cpuAvgFps(b, res));
  // The fps the row shows (one decimal under 10).
  const shownOf = (b: BenchItem) => {
    if (b.unrated) return -1;
    const f = fpsOf(b);
    return f < 10 ? Math.round(f * 10) / 10 : Math.round(f);
  };
  // Same fps shown: the newer part first, then the one with better specs (more memory, or more
  // cores and threads), then the exact score. Processors at 1440p and 4K often share the RTX 5090's
  // limit, so there the score decides first: otherwise any new chip would rank above faster old ones.
  const list = [...(gpu ? all.gpus : all.cpus)]
    .filter((b) => form === 'both' || b.form === form)
    .sort(
      (a, b) =>
        shownOf(b) - shownOf(a) ||
        (gpu ? 0 : scoreOf(b) - scoreOf(a)) ||
        (b.year || 0) - (a.year || 0) ||
        (b.vram || 0) - (a.vram || 0) ||
        (b.cores || 0) - (a.cores || 0) ||
        (b.threads || 0) - (a.threads || 0) ||
        scoreOf(b) - scoreOf(a) ||
        a.name.localeCompare(b.name),
    );
  const makers = [...new Set(list.map((b) => b.maker))];
  const rows = list.filter((b) => (maker === 'all' || b.maker === maker) && q.toLowerCase().split(/\s+/).every((w) => b.name.toLowerCase().includes(w)));
  const top = list[0] && !list[0].unrated ? fpsOf(list[0]) : 100;
  const counts = { tested: list.filter((b) => !b.unrated && !b.est).length, est: list.filter((b) => b.est).length, unrated: list.filter((b) => b.unrated).length };

  return (
    <div className="page">
      <div className="section-head">
        <h1>Benchmarks</h1>
        <span className="muted small">How fast graphics cards and processors are in games, and which part holds your PC back.</span>
      </div>
      <div className="bench">
      <BottleneckChecker />
      <div className="card">
        <h3>{kind === 'gpu' ? 'Graphics card' : 'Processor'} performance ranking</h3>
        <p className="muted small">
          {gpu
            ? `Average frame rate across ${GPU_TEST.games.length} games at ${res}, and the score relative to the GeForce RTX 4090 (100).`
            : `Average frame rate at ${res} with a GeForce RTX 5090, and the score relative to the Ryzen 7 9800X3D (100) from ${CPU_TEST.games.length} games.`}
        </p>
        {!gpu && (
          <details className="bench-setup small">
            <summary>What are they tested on?</summary>
            <p>
              <strong>Games:</strong> {CPU_TEST.games.join(', ')}.
            </p>
            <p>
              <strong>PC:</strong> {CPU_TEST.pc}. <strong>Settings:</strong> {CPU_TEST.settings}.
            </p>
            <p className="muted">
              The score is the average across all the games (geometric mean), from Tom's Hardware's 2026 tests, checked against TechSpot / Hardware Unboxed's 14-game tests (they agree within about 2%). Older processors come from Tom's 2020-2022 tests, done with an RTX 3090. The sources give scores, not frame rates, so the fps is worked out from the score: the Ryzen 7 9800X3D feeds about 215 fps on average in the graphics card test games, and the others in proportion to their score. It's capped at what the RTX 5090 itself draws at that resolution (about 186 fps at 1440p and 127 fps at 4K), which is why the fastest chips show the same fps at higher resolutions: there the graphics card is the limit. The bottleneck checker above shows what a processor means with your own graphics card. Models marked "estimate" weren't tested themselves and are placed from a close sibling (for example the F version of a tested chip).
            </p>
          </details>
        )}
        {gpu && (
          <details className="bench-setup small">
            <summary>What are they tested on?</summary>
            <p>
              <strong>Games:</strong> {GPU_TEST.games.join(', ')}.
            </p>
            <p>
              <strong>PC:</strong> {GPU_TEST.pc}. <strong>Settings:</strong> {GPU_TEST.settings}.
            </p>
            <p className="muted">
              The fps is the average across all {GPU_TEST.games.length} games (geometric mean, so no single game counts more), from Tom's Hardware's 2026 tests. Cards that weren't in those tests are placed using Tom's older tests and 3DMark Steel Nomad, so their fps is an estimate of what they would get on the same PC.
            </p>
          </details>
        )}
        <div className="deal-row">
          <div className="seg">
            {(
              [
                ['gpu', 'Graphics cards'],
                ['cpu', 'Processors'],
              ] as [Kind, string][]
            ).map(([k, l]) => (
              <button
                key={k}
                className={kind === k ? 'seg-btn on' : 'seg-btn'}
                onClick={() => {
                  setKind(k);
                  setMaker('all');
                  setShown(150);
                  store('hwt-bench-kind', k);
                }}
              >
                {l}
              </button>
            ))}
          </div>
          <div className="seg">
            {FORMS.map(([k, l]) => (
              <button key={k} className={form === k ? 'seg-btn on' : 'seg-btn'} onClick={() => (setForm(k), setShown(150), store('hwt-bench-form', k))}>
                {l}
              </button>
            ))}
          </div>
          <div className="seg">
            {(['1080p', '1440p', '4K'] as Res[]).map((x) => (
              <button key={x} className={res === x ? 'seg-btn on' : 'seg-btn'} onClick={() => (setRes(x), store('hwt-bench-res', x))}>
                {x}
              </button>
            ))}
          </div>
          <select className="select" value={maker} onChange={(e) => setMaker(e.target.value)}>
            <option value="all">All brands</option>
            {makers.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
          <input className="search used-search" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <p className="muted small bench-counts">
          {list.length} {gpu ? 'graphics cards' : 'processors'}: {counts.tested} tested, {counts.est} estimated
          {counts.unrated ? `, ${counts.unrated} not rated` : ''}.{!all.full && ' Showing the built-in desktop list: the full list loads with the hardware catalog.'}
        </p>
        {!gpu && res !== '1080p' && (
          <p className="small bench-note">
            At {res} the RTX 5090 is the limit for the faster processors, so many of them show the same fps. The score below each one still shows how fast the processor itself is.
          </p>
        )}
        <div className="bench-list">
          {rows.slice(0, shown).map((b) => (
            <div key={b.name} className={b.unrated ? 'bench-row unrated' : 'bench-row'}>
              <div className="bench-name">
                <strong>
                  {b.name}
                  {form === 'both' && b.form === 'laptop' && !/laptop|max-q|\dm\b/i.test(b.name) ? ' (laptop)' : ''}
                </strong>
                <span className="muted small">
                  {b.year || ''}
                  {b.vram ? ` · ${b.vram} GB` : ''}
                  {b.cores ? ` · ${b.cores} cores${b.threads ? ` / ${b.threads} threads` : ''}` : ''}
                  {b.socket ? ` · ${b.socket}` : ''}
                  {' · '}
                  <span className={b.est || b.unrated ? 'bench-tag est' : 'bench-tag'}>{tag(b)}</span>
                </span>
              </div>
              <div className="bench-bar">
                {!b.unrated && <div className={`mk-${b.maker.toLowerCase()}`} style={{ width: `${Math.max(0.5, (fpsOf(b) / top) * 100)}%` }} />}
              </div>
              {b.unrated ? (
                <span className="bench-score muted">–</span>
              ) : (
                <span className="bench-score bench-fps">
                  <b>{shownOf(b)} fps</b>
                  <span className="muted small">score {scoreOf(b)}</span>
                </span>
              )}
            </div>
          ))}
          {!rows.length && <p className="muted">Nothing matches.</p>}
          {rows.length > shown && (
            <button className="btn" onClick={() => setShown((n) => n + 300)}>
              Show more ({rows.length - shown} left)
            </button>
          )}
        </div>
        <details className="bench-setup small">
          <summary>How are untested and laptop {gpu ? 'cards' : 'chips'} rated?</summary>
          {gpu ? (
            <p>
              Cards marked <b>tested</b> come from the game tests above. The rest are <b>estimates</b>: their computing power (from the TechPowerUp GPU database) is put on the same scale using the tested cards of the same generation, so they show what they'd get on the same PC in the same games. Laptop graphics run at lower power than the desktop card of the same name, so their spec sheet says less: they're placed using laptop vs desktop game tests (Notebookcheck, Tom's Hardware, Jarrod's Tech), and a laptop card is never shown above the desktop card with the same name. Real laptops vary a lot with their power limit and cooling, often by 10-20%. Generations nobody tests in current games any more (before about 2014) are shown as <b>not rated</b> instead of with a guessed number.
            </p>
          ) : (
            <p>
              Processors marked <b>tested</b> come from the game tests above. The rest are <b>estimates</b>, worked out from the tested chips of the same generation using the boost clock and the number of cores and threads (specs from PCPartPicker, Intel ARK and amd.com). Laptop processors are rated like the desktop chips with the same cores, minus 5% for 45 W and up, 10% for 35 W and 15% for 15-30 W models, because they can't hold their boost clock for long and use slower memory. Laptop APUs (Ryzen with built-in graphics) have less cache, so they're based on the desktop G chips. Chips from generations with no tested model are shown as <b>not rated</b>.
            </p>
          )}
          <p className="muted">New processors and graphics cards are added on their own when the hardware catalog is rebuilt (twice a week) once they appear in the spec databases, as estimates first. They get a tested score once two independent reviews agree.</p>
        </details>
      </div>
      <p className="muted small">{BENCH_NOTE}</p>
      </div>
    </div>
  );
}

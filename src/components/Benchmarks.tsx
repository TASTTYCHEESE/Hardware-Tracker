import { useState } from 'react';
import type { AppData } from '../lib/useData';
import { BENCH_NOTE, benchList, bottleneck, CPU_TEST, GPU_TEST, gpuAvgFps, gpuScore, type Kind, type Res } from '../lib/bench';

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
  const cpus = [...benchList('cpu')].sort((a, b) => b.score - a.score);
  const gpus = [...benchList('gpu')].sort((a, b) => b.score - a.score);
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
              <option key={x.name}>{x.name}</option>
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
  const gpu = kind === 'gpu';
  const scoreOf = (b: (ReturnType<typeof benchList>)[number]) => (gpu ? gpuScore(b, res) : b.score);
  const list = [...benchList(kind)].sort((a, b) => scoreOf(b) - scoreOf(a));
  const makers = [...new Set(list.map((b) => b.maker))];
  const rows = list.filter((b) => (maker === 'all' || b.maker === maker) && q.toLowerCase().split(/\s+/).every((w) => b.name.toLowerCase().includes(w)));
  const top = list[0] ? scoreOf(list[0]) : 100;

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
            : `Average gaming performance across ${CPU_TEST.games.length} games, relative to the Ryzen 7 9800X3D (100).`}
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
              The score is the average across all the games (geometric mean), from Tom's Hardware's 2026 tests, checked against TechSpot / Hardware Unboxed's 14-game tests (they agree within about 2%). Older processors come from Tom's 2020-2022 tests, done with an RTX 3090. The sources give scores, not frame rates, so there's no fps here: the bottleneck checker above shows what a processor means in fps with your graphics card. Models marked "estimate" weren't tested themselves and are placed from a close sibling (for example the F version of a tested chip).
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
                  store('hwt-bench-kind', k);
                }}
              >
                {l}
              </button>
            ))}
          </div>
          {gpu && (
            <div className="seg">
              {(['1080p', '1440p', '4K'] as Res[]).map((x) => (
                <button key={x} className={res === x ? 'seg-btn on' : 'seg-btn'} onClick={() => (setRes(x), store('hwt-bench-res', x))}>
                  {x}
                </button>
              ))}
            </div>
          )}
          <select className="select" value={maker} onChange={(e) => setMaker(e.target.value)}>
            <option value="all">All makers</option>
            {makers.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
          <input className="search used-search" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="bench-list">
          {rows.map((b) => (
            <div key={b.name} className="bench-row">
              <div className="bench-name">
                <strong>{b.name}</strong>
                <span className="muted small">
                  {b.year}
                  {b.vram ? ` · ${b.vram} GB` : ''}
                  {b.cores ? ` · ${b.cores} cores${b.threads ? ` / ${b.threads} threads` : ''}` : ''}
                  {b.est ? ' · estimate' : ''}
                </span>
              </div>
              <div className="bench-bar">
                <div className={`mk-${b.maker.toLowerCase()}`} style={{ width: `${(scoreOf(b) / top) * 100}%` }} />
              </div>
              {gpu ? (
                <span className="bench-score bench-fps">
                  <b>{Math.round(gpuAvgFps(b, res))} fps</b>
                  <span className="muted small">score {scoreOf(b)}</span>
                </span>
              ) : (
                <b className="bench-score">{b.score}</b>
              )}
            </div>
          ))}
          {!rows.length && <p className="muted">Nothing matches.</p>}
        </div>
      </div>
      <p className="muted small">{BENCH_NOTE}</p>
      </div>
    </div>
  );
}

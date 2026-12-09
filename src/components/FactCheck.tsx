import { VERDICT_LABEL, type NewsCheck } from '../lib/factcheck';
import { fmtDate, safeUrl } from '../lib/format';
import type { NewsItem } from '../lib/types';

const ICON = { confirmed: '✓', rumor: '⚠', corrected: '⚠', false: '✗', unverified: '?' } as const;

/** A headline, with the corrected version on top and the original crossed out when a fact check changed it. */
export function CheckedTitle({ title, check }: { title: string; check?: NewsCheck }) {
  if (check?.verdict === 'corrected' && check.title)
    return (
      <>
        {check.title}
        <span className="fc-orig">
          Original headline: <s>{title}</s>
        </span>
      </>
    );
  if (check?.verdict === 'false')
    return (
      <>
        <s>{title}</s>
      </>
    );
  return <>{title}</>;
}

/** The fact-check result for one headline. Corrections and false stories get a big box nobody can miss;
 *  confirmed and still-followed stories get a small tag. Nothing is shown until the headline is checked. */
export function FactCheckNote({ check, compact, links }: { check?: NewsCheck; compact?: boolean; links?: boolean }) {
  if (!check) return compact ? null : <span className="fc-tag fc-none">Not fact checked yet</span>;
  const v = check.verdict;
  const big = v === 'corrected' || v === 'false';
  const was = check.history?.length ? check.history[check.history.length - 1] : undefined;
  if (!big && compact) return <span className={`fc-tag fc-${v}`} title={check.note}>{ICON[v]} {v === 'confirmed' ? 'Fact checked' : v === 'rumor' ? 'One source' : 'Not confirmed'}</span>;
  return (
    <div className={`fc fc-${v}${big ? ' fc-big' : ''}`} role={big ? 'alert' : undefined}>
      <div className="fc-head">
        <span className="fc-icon">{ICON[v]}</span> {VERDICT_LABEL[v]}
        {check.checked && <span className="fc-date"> · checked {fmtDate(check.checked)}</span>}
      </div>
      {check.note && <div className="fc-note">{check.note}</div>}
      {was && was.verdict !== v && (
        <div className="fc-note fc-changed">
          Changed on {fmtDate(check.checked)}: was "{VERDICT_LABEL[was.verdict]}", now "{VERDICT_LABEL[v]}".
        </div>
      )}
      {!compact && check.sources && check.sources.length > 0 && (
        <div className="fc-src">
          Checked against:{' '}
          {check.sources.map((s, i) => (
            <span key={s.url}>
              {i > 0 && ', '}
              {links ? (
                <a href={safeUrl(s.url)} target="_blank" rel="noreferrer">
                  {s.title}
                </a>
              ) : (
                s.title
              )}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/** A recap item that a follow-up fact check changed: a clear box saying what changed and when. */
export function RecapItemUpdate({ item }: { item: NewsItem }) {
  if (!item.update) return null;
  const st = item.status;
  const cls = st === 'false' ? 'false' : st === 'corrected' ? 'corrected' : st === 'confirmed' ? 'confirmed' : 'rumor';
  const head = st === 'false' ? '✗ FALSE' : st === 'corrected' ? '⚠ CORRECTED' : st === 'confirmed' ? '✓ NOW CONFIRMED' : st === 'unverified' ? '? STILL NOT CONFIRMED' : '⚠ UPDATED';
  return (
    <div className={`fc fc-big fc-${cls}`} role="alert">
      <div className="fc-head">
        {head} after a follow-up fact check
        {item.update.date && <span className="fc-date"> · {fmtDate(item.update.date)}</span>}
      </div>
      <div className="fc-note">
        {item.update.from ? `Was: ${item.update.from}. ` : ''}
        {item.update.note}
      </div>
    </div>
  );
}

/** Clickable column header: click to sort by it, click again to reverse. Arrow shows the direction. */
export function SortTh({ label, dir, onClick, title }: { label: string; dir: 0 | 1 | -1; onClick: () => void; title?: string }) {
  return (
    <th className={dir ? 'sort-th on' : 'sort-th'} aria-sort={dir === 1 ? 'ascending' : dir === -1 ? 'descending' : 'none'} title={title}>
      <button type="button" className="sort-btn" onClick={onClick} title={title ?? `Sort by ${label}`}>
        {label}
        <span className="sort-arrow" aria-hidden="true">{dir === 1 ? '▲' : dir === -1 ? '▼' : '↕'}</span>
      </button>
    </th>
  );
}

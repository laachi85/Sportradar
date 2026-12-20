import { useState } from 'react';
import type { SourceRun } from '../../shared/types';
import { SOURCE_LABEL, SPORTS } from '../../shared/catalog';
import { fmtAgo } from '../lib/format';
import { Icon } from './ui';

/**
 * 12-20 Laachi („Igen”): a Beállítások minden forrást mutat, sportáganként (ugyanazokkal a nevekkel, mint a Követés).
 * Felül csak a most hibás sportágak állnak, a teljes lista egy gombbal nyílik (alapból csukva).
 * A TV-műsor és a kézi vb/Eb/olimpia-tábla minden sportághoz ad, ezért saját sorban.
 */
export interface SourceRowData {
  id: string;
  name: string;
  runs: SourceRun[];
}

export function sourceRows(runs: SourceRun[]): SourceRowData[] {
  const general: SourceRowData[] = [
    { id: 'tv', name: 'TV-műsor', runs: runs.filter((r) => r.source === 'porthu') },
    { id: 'majors', name: 'Vb, Eb, olimpia', runs: runs.filter((r) => r.source === 'majors') },
  ];
  const sports = [...SPORTS]
    .sort((a, b) => a.order - b.order)
    .map((s) => ({ id: s.id, name: s.name, runs: runs.filter((r) => r.sports?.includes(s.id)) }));
  return [...general, ...sports].filter((r) => r.runs.length);
}

/** Forrásnevek, legfeljebb 3, a többi „+N”-nel (a motorsportnak 12 forrása van). */
const labels = (runs: SourceRun[]) => {
  const all = [...new Set(runs.map((r) => SOURCE_LABEL[r.source] ?? r.source))];
  return all.length > 3 ? `${all.slice(0, 3).join(', ')} és még ${all.length - 3}` : all.join(', ');
};
/** A hibás források neve; ha egy forrásnak (pl. ESPN, 30 foci-liga) csak egy része hibás, a hibás részek száma is. */
const badLabels = (row: SourceRun[], bad: SourceRun[]) =>
  [...new Set(bad.map((r) => r.source))]
    .map((src) => {
      const n = bad.filter((r) => r.source === src).length;
      const total = row.filter((r) => r.source === src).length;
      const name = SOURCE_LABEL[src] ?? src;
      return n < total ? `${name} ${n} része` : name;
    })
    .join(', ');
const lastOk = (runs: SourceRun[]) => runs.map((r) => (r.ok ? r.startedAt : r.lastOkAt ?? '')).filter(Boolean).sort().at(-1);

export function rowState(row: SourceRowData, now: Date): { ok: boolean; text: string } {
  const bad = row.runs.filter((r) => !r.ok);
  const last = lastOk(row.runs);
  if (!bad.length) return { ok: true, text: `${labels(row.runs)} · ${last ? fmtAgo(last, now) : 'nincs friss adat'}` };
  const since = lastOk(bad);
  return { ok: false, text: `${badLabels(row.runs, bad)} most nem elérhető · ${since ? `utoljára ${fmtAgo(since, now)}` : 'még nem sikerült'}` };
}

function Line({ row, now }: { row: SourceRowData; now: Date }) {
  const s = rowState(row, now);
  return (
    <li>
      <span className={`src-dot${s.ok ? ' ok' : ''}`} aria-hidden="true" />
      <span className="src-m">
        <b>{row.name}</b>
        <small>
          {!s.ok && <span className="sr-only">hiba: </span>}
          {s.text}
        </small>
      </span>
    </li>
  );
}

export function SourceList({ runs, now, initialOpen = false }: { runs: SourceRun[]; now: Date; initialOpen?: boolean }) {
  const [open, setOpen] = useState(initialOpen);
  const rows = sourceRows(runs);
  const bad = rows.filter((r) => !rowState(r, now).ok);
  // A hibás sorok már felül állnak: a lenyitott lista nem ismétli őket.
  const rest = rows.filter((r) => !bad.includes(r));
  const last = lastOk(runs);
  return (
    <>
      <div className="src-g">
        <ul>
          {bad.length ? (
            bad.map((r) => <Line key={r.id} row={r} now={now} />)
          ) : (
            <li>
              <span className="src-dot ok" aria-hidden="true" />
              <span className="src-m">
                <b>Minden forrás rendben</b>
                <small>{last ? `frissítve ${fmtAgo(last, now)}` : 'nincs friss adat'}</small>
              </span>
            </li>
          )}
        </ul>
      </div>
      <button type="button" className="src-more" aria-expanded={open} aria-controls="src-all" onClick={() => setOpen(!open)}>
        <Icon name="caret" className={`i${open ? ' up' : ''}`} />
        {open ? 'Lista elrejtése' : bad.length ? `A többi ${rest.length} sportág forrásai` : `Mind a ${rows.length} sportág forrásai`}
      </button>
      {open && (
        <div id="src-all" className="src-g">
          <ul>
            {rest.map((r) => (
              <Line key={r.id} row={r} now={now} />
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

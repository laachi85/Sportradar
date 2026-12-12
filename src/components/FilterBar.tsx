import type { SportId } from '../../shared/types';
import { SERIES, SPORTS } from '../../shared/catalog';
import type { Filter } from '../lib/filters';
import { SportIcon } from './Icons';

interface Props {
  filter: Filter;
  onChange: (f: Filter) => void;
}

/** Egy sorban görgethető chipek; sportág választásakor alatta a sorozatok jelennek meg. */
export function FilterBar({ filter, onChange }: Props) {
  const activeSport: SportId | null = filter.scope.startsWith('sport:')
    ? (filter.scope.slice(6) as SportId)
    : filter.scope.startsWith('series:')
      ? (SERIES.find((s) => s.id === filter.scope.slice(7))?.sport ?? null)
      : null;
  const seriesOfSport = activeSport ? SERIES.filter((s) => s.sport === activeSport) : [];
  const chip = (label: React.ReactNode, active: boolean, onClick: () => void, key: string, cls = '') => (
    <button key={key} type="button" className={`chip ${cls}${active ? ' chip--on' : ''}`} aria-pressed={active} onClick={onClick}>
      {label}
    </button>
  );
  return (
    <div className="filters" role="group" aria-label="Szűrők">
      <div className="chips">
        {chip('Mind', filter.scope === 'all', () => onChange({ ...filter, scope: 'all' }), 'all')}
        {chip('Kedvencek', filter.scope === 'fav', () => onChange({ ...filter, scope: 'fav' }), 'fav')}
        {SPORTS.map((s) =>
          chip(
            <>
              <SportIcon sport={s.id} size={16} />
              {s.short}
            </>,
            activeSport === s.id,
            () => onChange({ ...filter, scope: activeSport === s.id ? 'all' : `sport:${s.id}` }),
            s.id,
            `sport-${s.id}`,
          ),
        )}
        <span className="chips__sep" aria-hidden="true" />
        {chip('Közvetített', filter.broadcastOnly, () => onChange({ ...filter, broadcastOnly: !filter.broadcastOnly }), 'bc')}
        {chip('Kiemelt', filter.featuredOnly, () => onChange({ ...filter, featuredOnly: !filter.featuredOnly }), 'ft')}
      </div>
      {seriesOfSport.length > 1 && activeSport && (
        <div className="chips chips--sub">
          {chip('Összes sorozat', filter.scope === `sport:${activeSport}`, () => onChange({ ...filter, scope: `sport:${activeSport}` }), 'sall')}
          {seriesOfSport.map((s) =>
            chip(s.name, filter.scope === `series:${s.id}`, () => onChange({ ...filter, scope: `series:${s.id}` }), s.id),
          )}
        </div>
      )}
    </div>
  );
}

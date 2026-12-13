import { useEffect, useState } from 'react';
import type { SourceId, SourceRun } from '../../shared/types';
import { useApp } from '../lib/appContext';
import { useSettings, type ThemePref } from '../lib/store';
import { fmtAgo } from '../lib/format';
import { followedSeries, followedSports, type FollowState } from '../lib/follow';
import { Icon } from '../components/ui';
import { DEFAULT_PUSH, NotifySettings, type PushMode, type PushPrefs } from '../components/NotifySettings';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

/** Az adatforrások egy helyen, egységes kategóriákban. A felület máshol nem nevez meg forrást. */
const GROUPS: { title: string; items: { name: string; covers: string; sources: SourceId[] }[] }[] = [
  {
    title: 'Szövetségek és ligák',
    items: [
      { name: 'FIS', covers: 'Sí és síugrás', sources: ['fis'] },
      { name: 'IBU', covers: 'Biatlon', sources: ['ibu'] },
      { name: 'ISU', covers: 'Műkorcsolya, gyorskorcsolya', sources: ['isu'] },
      { name: 'World Aquatics', covers: 'Úszás, vízilabda', sources: ['worldaquatics'] },
      { name: 'World Athletics', covers: 'Atlétika', sources: ['worldathletics'] },
      { name: 'IJF', covers: 'Cselgáncs', sources: ['ijf'] },
      { name: 'UCI', covers: 'Kerékpár', sources: ['uci'] },
      { name: 'UIPM', covers: 'Öttusa', sources: ['uipm'] },
      { name: 'FIE', covers: 'Vívás', sources: ['fie'] },
      { name: 'MLSZ', covers: 'NB I', sources: ['mlsz'] },
      { name: 'MKSZ', covers: 'Kézi NB I, Magyar Kupa', sources: ['mksz'] },
      { name: 'EHF', covers: 'Kézilabda', sources: ['ehf'] },
      { name: 'EuroLeague', covers: 'Euroliga', sources: ['euroleague'] },
      { name: 'MotoGP', covers: 'MotoGP', sources: ['motogp'] },
    ],
  },
  {
    title: 'Sportmédia',
    items: [
      { name: 'ESPN', covers: 'Foci, NBA, NHL, NFL, MLB, rögbi, golf, tenisz, Forma–1, IndyCar, NASCAR, UFC', sources: ['espn', 'espn-atp', 'espn-wta', 'espn-f1'] },
      { name: 'Jolpica', covers: 'Forma–1', sources: ['jolpica'] },
    ],
  },
  { title: 'TV-műsor', items: [{ name: 'port.hu', covers: 'Magyar sportcsatornák műsora', sources: ['porthu'] }] },
];

function state(runs: SourceRun[], now: Date): { ok: boolean; text: string } {
  if (!runs.length) return { ok: false, text: 'még nem futott' };
  const bad = runs.filter((r) => !r.ok).length;
  const last = runs.map((r) => (r.ok ? r.startedAt : r.lastOkAt ?? '')).filter(Boolean).sort().at(-1);
  const when = last ? `frissítve ${fmtAgo(last, now)}` : 'nincs friss adat';
  if (!bad) return { ok: true, text: when };
  return { ok: false, text: bad === runs.length ? `most nem elérhető · ${when}` : `${bad} része most nem elérhető · ${when}` };
}

export function Settings({ follow, onBack }: { follow: FollowState; onBack: () => void }) {
  const app = useApp();
  const [settings, setSettings] = useSettings();
  const [installEvt, setInstallEvt] = useState<BeforeInstallPromptEvent | null>(null);
  const [copied, setCopied] = useState(false);
  // MOCKUP: az állapotot a képernyőkép-szkript adja (window.__pushMock); az éles bekötés jóváhagyás után.
  const mock = (window as unknown as { __pushMock?: PushMode }).__pushMock ?? 'off';
  const [pushMode, setPushMode] = useState<PushMode>(mock);
  const [push, setPush] = useState<PushPrefs>(DEFAULT_PUSH);
  const standalone = window.matchMedia('(display-mode: standalone)').matches;

  useEffect(() => {
    const h = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', h);
    return () => window.removeEventListener('beforeinstallprompt', h);
  }, []);

  const qs = new URLSearchParams({ sports: followedSports(follow).join(','), series: followedSeries(follow).join(',') });
  const feed = `${window.location.origin}/api/feed.ics?${qs.toString().replace(/%2C/g, ',')}`;
  const webcal = feed.replace(/^https?:/, 'webcal:');

  const themes: [ThemePref, string][] = [
    ['system', 'Rendszer'],
    ['light', 'Világos'],
    ['dark', 'Sötét'],
  ];

  return (
    <div className="set">
      <header className="a-top">
        <button type="button" className="icon-btn" aria-label="Vissza a követéshez" onClick={onBack}>
          <Icon name="arrowL" />
        </button>
        <div>
          <h1>Beállítások</h1>
        </div>
      </header>

      <section className="set-s" aria-labelledby="set-theme">
        <h2 id="set-theme">Megjelenés</h2>
        <div className="seg" role="radiogroup" aria-label="Téma">
          {themes.map(([v, label]) => (
            <button key={v} type="button" role="radio" aria-checked={settings.theme === v} className={settings.theme === v ? 'on' : undefined} onClick={() => setSettings({ ...settings, theme: v })}>
              {label}
            </button>
          ))}
        </div>
        <p className="set-note">Minden időpont magyar idő szerint látszik.</p>
      </section>

      <NotifySettings mode={pushMode} prefs={push} onEnable={() => setPushMode('on')} onChange={setPush} onTest={() => {}} onDisable={() => setPushMode('off')} />

      <section className="set-s" aria-labelledby="set-cal">
        <h2 id="set-cal">Naptár-feliratkozás</h2>
        <p className="set-note">A követett sportágak eseményei a telefonod naptárában, magától frissülve.</p>
        <div className="set-act">
          <a className="btn-main" href={webcal}>
            <Icon name="cal" />
            Hozzáadás a naptárhoz
          </a>
          <button
            type="button"
            className="btn-sec"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(feed);
                setCopied(true);
                window.setTimeout(() => setCopied(false), 2500);
              } catch {
                setCopied(false);
              }
            }}
          >
            <Icon name="link" />
            <span aria-live="polite">{copied ? 'Link kimásolva' : 'Link másolása'}</span>
          </button>
        </div>
      </section>

      <section className="set-s" aria-labelledby="set-install">
        <h2 id="set-install">Telepítés</h2>
        {standalone ? (
          <p className="set-note">Az alkalmazás telepítve van.</p>
        ) : installEvt ? (
          <button
            type="button"
            className="btn-main"
            onClick={async () => {
              await installEvt.prompt();
              setInstallEvt(null);
            }}
          >
            Telepítés a kezdőképernyőre
          </button>
        ) : (
          <p className="set-note">Androidon a Chrome menüjében (⋮) válaszd az „Alkalmazás telepítése” pontot.</p>
        )}
      </section>

      <section className="set-s" aria-labelledby="set-src">
        <h2 id="set-src">Adatforrások</h2>
        {GROUPS.map((g) => (
          <div key={g.title} className="src-g">
            <h3>{g.title}</h3>
            <ul>
              {g.items.map((it) => {
                const s = state(app.sources.filter((r) => it.sources.includes(r.source)), app.now);
                return (
                  <li key={it.name}>
                    <span className={`src-dot${s.ok ? ' ok' : ''}`} aria-hidden="true" />
                    <span className="src-m">
                      <b>{it.name}</b>
                      <small>
                        {it.covers} · {s.ok ? '' : <span className="sr-only">hiba: </span>}
                        {s.text}
                      </small>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
        <p className="set-note">Óránként frissül. Ha egy forrás nem elérhető, az utolsó letöltött adat marad látható.</p>
      </section>
    </div>
  );
}

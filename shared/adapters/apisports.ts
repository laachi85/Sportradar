import { huStage, withStage } from '../stage';
import type { EventStatus, SportEvent, SportId } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, timedEvent } from './common';

/**
 * API-Sports (v1.handball / v1.volleyball.api-sports.io), fejléc „x-apisports-key”, kulcs: APISPORTS_KEY secret.
 * Élő próba 2026-12-13, ingyenes csomag:
 * - Idény szerinti lekérés (league+season) csak 2022–2024-re megy; a dátum szerinti (games?date=) viszont a
 *   tegnap–ma–holnap ablakban működik, és egy kérés a nap összes ligáját adja.
 * - Napi 100 kérés sportáganként külön számolva (a kézi és a röpi státusza külön számláló).
 * Ezért futásonként sportáganként 2 kérés: ma és holnap (UTC nap). A korábbi napok meccsei a tárban maradnak.
 * Csak a magyar bajnokság és kupa, valamint (röpiben) a CEV BL meccsei kellenek: a kézi BL-t az EHF adja.
 */
/** A név eleje a verseny („Női NB I: A – B”); a sportág és a szövetség a kártya fejlécében van (title.ts KICK). */
const RETRY_MS = 8000;
const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

type Kind = { comp: string; series: string; women: boolean };

const HANDBALL: Record<number, Kind> = {
  49: { comp: 'K&H Férfi Liga', series: 'hun-hb-men', women: false },
  51: { comp: 'Magyar Kupa', series: 'hun-hb-men', women: false },
  50: { comp: 'K&H Női Liga', series: 'hun-hb-women', women: true },
  52: { comp: 'Női Magyar Kupa', series: 'hun-hb-women', women: true },
  // 12-13 Laachi: a német bajnokság (TV-ben látható) saját sort kap. Teljes menetrend nyilvánosan nincs (handball.net API
  // és az opel-hbl.de Sportradar-widgetje zárt), így itt csak ma és holnap; a távolabbi meccseket a TV-műsor hozza (porthu → hbl).
  39: { comp: 'Bundesliga', series: 'hbl', women: false },
  41: { comp: 'DHB-Kupa', series: 'hbl', women: false },
  40: { comp: 'Német Szuperkupa', series: 'hbl', women: false },
};
const VOLLEYBALL: Record<number, Kind> = {
  258: { comp: 'Extraliga', series: 'hun-vb-men', women: false },
  82: { comp: 'Magyar Kupa', series: 'hun-vb-men', women: false },
  259: { comp: 'Női Extraliga', series: 'hun-vb-women', women: true },
  83: { comp: 'Női Magyar Kupa', series: 'hun-vb-women', women: true },
  248: { comp: 'Bajnokok Ligája', series: 'cev-cl', women: false },
  251: { comp: 'Női Bajnokok Ligája', series: 'cev-cl', women: true },
};

/** Az API ékezet nélkül írja a magyar csapatneveket: a gyakori szavakat visszaírjuk. */
const ACCENTS: Record<string, string> = {
  Balatonfuredi: 'Balatonfüredi', Balatonfured: 'Balatonfüred', Budakalasz: 'Budakalász', Csurgoi: 'Csurgói', Gyongyosi: 'Gyöngyösi',
  Kecskemeti: 'Kecskeméti', Kecskemet: 'Kecskemét', Komloi: 'Komlói', Ferencvaros: 'Ferencváros', Tatabanya: 'Tatabánya',
  Veszprem: 'Veszprém', Veszpremi: 'Veszprémi', Fehervar: 'Fehérvár', Budaors: 'Budaörs', Dunaujvarosi: 'Dunaújvárosi', Erdi: 'Érdi',
  Gyor: 'Győr', Kisvardai: 'Kisvárdai', Mosonmagyarovar: 'Mosonmagyaróvár', Siofok: 'Siófok', Vaci: 'Váci', Eszterhazy: 'Eszterházy',
  Bekescsabai: 'Békéscsabai', Bekesi: 'Békési', Eotvos: 'Eötvös', Jaszberenyi: 'Jászberényi', MAV: 'MÁV', Elore: 'Előre',
  Kaposvari: 'Kaposvári', Kaposvar: 'Kaposvár', Nyiregyhaza: 'Nyíregyháza', Nyiregyhazi: 'Nyíregyházi', Godolloi: 'Gödöllői',
  Ujpest: 'Újpest', Penzugyor: 'Pénzügyőr', Sumegi: 'Sümegi', Vegyesz: 'Vegyész', Rakosmente: 'Rákosmente', Haladas: 'Haladás',
  Kozgaz: 'Közgáz', Miskolci: 'Miskolci', Pecsi: 'Pécsi', Pecs: 'Pécs', Oroshazi: 'Orosházi', Mezokovesdi: 'Mezőkövesdi',
  Cegledi: 'Ceglédi', Tiszavasvari: 'Tiszavasvári', Szazhalombattai: 'Százhalombattai', Torokszentmiklosi: 'Törökszentmiklósi',
  Vecses: 'Vecsés', Balmazujvaros: 'Balmazújváros', Szigetszentmiklosi: 'Szigetszentmiklósi', Szigetszentmiklos: 'Szigetszentmiklós',
  Fuzesabonyi: 'Füzesabonyi', Gardony: 'Gárdony', Pazmand: 'Pázmánd', Hajdunanas: 'Hajdúnánás', Kozarmisleny: 'Kozármisleny',
  Mohacsi: 'Mohácsi', Szekszard: 'Szekszárd', Istvan: 'István', Nyiradony: 'Nyírádony', Algyo: 'Algyő', Buki: 'Büki', Godi: 'Gödi',
  Esztergomi: 'Esztergomi', Komarom: 'Komárom', Salgotarjani: 'Salgótarjáni', Ozdi: 'Ózdi', Varpalotai: 'Várpalotai', Ajka: 'Ajka',
  Szombathelyi: 'Szombathelyi', Hatvani: 'Hatvani', Tatai: 'Tatai', Erd: 'Érd', Miklos: 'Miklós', Szentendre: 'Szentendre',
};

/** Az API ékezet nélkül írja a német csapatneveket is („Fuchse Berlin”); az összehasonlító kulcs (normalizeName) ugyanaz marad. */
const UMLAUT: Record<string, string> = {
  Fuchse: 'Füchse', Goppingen: 'Göppingen', Lowen: 'Löwen', Lubbecke: 'Lübbecke', Dusseldorf: 'Düsseldorf', Munchen: 'München',
  Nurnberg: 'Nürnberg', Hullhorst: 'Hüllhorst', Lowenstein: 'Löwenstein', Wurzburg: 'Würzburg', Fussen: 'Füssen',
};
export const germanTeamName = (raw: string): string => raw.trim().replace(/[A-Za-z]+/g, (w) => UMLAUT[w] ?? w);

/** „Kisvardai KC W” → „Kisvárdai KC”: a női jel a sorozatból kiderül, a nevekben nem kell. */
export function teamName(raw: string, hungarian: boolean): string {
  const base = raw.replace(/\s+W$/, '').trim();
  if (!hungarian) return base;
  return base.replace(/[A-Za-z]+/g, (w) => ACCENTS[w] ?? w);
}

export function apiStatus(short: string | undefined): EventStatus | null {
  switch (short) {
    case 'FT':
    case 'AET':
    case 'AP':
    case 'AW':
    case 'AOT':
      return 'finished';
    case 'POST':
      return 'postponed';
    case 'CANC':
    case 'ABD':
      return 'cancelled';
    case undefined:
    case 'NS':
    case 'TBD':
      return null;
    default:
      return /^(1H|2H|HT|ET|BT|PT|S\d|LIVE|IN)$/.test(short) ? 'live' : null;
  }
}

interface ApiGame {
  week?: string | null;
  id: number;
  date: string;
  status?: { short?: string };
  country?: { name?: string };
  league?: { id?: number };
  teams?: { home?: { name?: string; logo?: string }; away?: { name?: string; logo?: string } };
}

// 12-14: a röpis képtár logói nem tiszták (catalog.ts isUnreliableTeamLogo), csak a kézisekét használjuk.
const logoOf = (u?: string) => (u && /^https:\/\/media\.api-sports\.io\/handball\/teams\/\d+\.png$/.test(u) ? { logo: u } : {});

function makeApiSports(sport: SportId, host: string, kinds: Record<number, Kind>, minutes: number): Adapter {
  return {
    source: 'apisports',
    label: sport === 'handball' ? 'Kézi NB I, Magyar Kupa, német Bundesliga (API-Sports, ma és holnap)' : 'Röpi Extraliga, Magyar Kupa, CEV BL (API-Sports, ma és holnap)',
    async run(ctx: FetchContext): Promise<SportEvent[]> {
      const key = ctx.secrets?.apiSportsKey;
      if (!key) return [];
      const fetchedAt = ctx.now.toISOString();
      const out: SportEvent[] = [];
      for (const off of [0, 1]) {
        const day = new Date(ctx.now.getTime() + off * 86400_000).toISOString().slice(0, 10);
        let body: { errors?: unknown; response?: ApiGame[] } = {};
        let errs: unknown[] = [];
        // 09:07 élesben: „Too many requests … per minute” a Cloudflare-ről (percenként 10 a keret). Rövid várakozás után újra.
        for (let attempt = 0; attempt < 3; attempt++) {
          if (attempt) await (ctx.sleep ?? defaultSleep)(RETRY_MS);
          body = JSON.parse(await ctx.fetchText(`https://${host}/games?date=${day}`, { headers: { 'x-apisports-key': key } })) as typeof body;
          errs = body.errors && typeof body.errors === 'object' ? Object.values(body.errors as object) : [];
          if (!errs.length || !/too many requests/i.test(String(errs[0]))) break;
        }
        if (errs.length) {
          // A holnapi nap hibája ne vigye el a mai meccseket.
          if (off > 0 && out.length) break;
          throw new Error(`apisports ${sport}: ${String(errs[0]).slice(0, 200)}`);
        }
        if (!Array.isArray(body.response)) throw new SourceFormatError('apisports', 'nincs response tömb');
        for (const g of body.response) {
          const k = kinds[g.league?.id ?? -1];
          const h = g.teams?.home?.name;
          const a = g.teams?.away?.name;
          if (!k || !h || !a || !g.date) continue;
          const hu = g.country?.name === 'Hungary';
          const de = g.country?.name === 'Germany';
          const home = de ? germanTeamName(h) : teamName(h, hu);
          const away = de ? germanTeamName(a) : teamName(a, hu);
          out.push(
            timedEvent(
              {
                id: `apisports:${sport}:${g.id}`,
                sport,
                series: k.series,
                name: withStage(k.comp, huStage(g.week && /^\d+$/.test(g.week) ? Number(g.week) : g.week), `${home} – ${away}`),
                start: g.date,
                end: null,
                participants: [{ name: home, ...logoOf(g.teams?.home?.logo) }, { name: away, ...logoOf(g.teams?.away?.logo) }],
                status: apiStatus(g.status?.short),
                featured: sport === 'handball' && hu,
                source: 'apisports',
                sourceUrl: null,
                fetchedAt,
                assumeMinutes: minutes,
              },
              ctx.now,
            ),
          );
        }
      }
      return out;
    },
  };
}

export const apiSportsHandball = makeApiSports('handball', 'v1.handball.api-sports.io', HANDBALL, 100);
export const apiSportsVolleyball = makeApiSports('volleyball', 'v1.volleyball.api-sports.io', VOLLEYBALL, 130);

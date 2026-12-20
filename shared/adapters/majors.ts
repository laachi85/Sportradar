import type { SportEvent, SportId } from '../types';
import { type Adapter, type FetchContext, dayEvent } from './common';

/**
 * Világesemények táblája: vb, Eb és olimpia ott, ahol a sportág rendes forrása ezeket nem (vagy csak a meccsek
 * napján) adja. 13-12 Laachi: „Eb, vb minden sportban, ahol van … valamint olimpiák”.
 *
 * Kézzel vett tábla, 0 lekérés. Forrás soronként (`url`): a szövetség vagy a szervező közleménye; az LA 2028
 * sportágankénti napjai az en.wikipedia „2028 Summer Olympics” Calendar szakaszából (az LA28 3.0-s versenyprogramja
 * alapján, csendes-óceáni idő szerinti napok). Ha a sportág saját forrása később ugyanazt a tornát hozza
 * (pl. az atlétikai naptár 400 napra előre látja az olimpiát), a táblabeli sor kimarad: lásd dropCoveredMajors.
 * Ahol nincs megbízható dátum (pl. ökölvívó-vb 2027, curling-Eb 2027, vízilabda-Eb 2028), nincs sor.
 */

interface Row {
  id: string;
  sport: SportId;
  series: string;
  name: string;
  start: string;
  end: string;
  venue: string | null;
  country: string | null;
  url: string;
  /** Ugyanebben a sorozatban ilyen nevű, átfedő esemény már a sportág saját forrásából jön → ez a sor kimarad. */
  covered: RegExp;
}

const OG = /olimpi|olymp/i;
const VB = /világbajnok|-vb|\bvb\b|world champ|weltmeister/i;
const LA = { venue: 'Los Angeles', country: 'USA' } as const;
const LA_URL = 'https://en.wikipedia.org/wiki/2028_Summer_Olympics#Calendar';

/** LA 2028, sportáganként (a kezdő és a záró versenynap). */
function la(id: string, sport: SportId, series: string, what: string, start: number, end: number): Row {
  const d = (n: number) => `2028-07-${String(n).padStart(2, '0')}`;
  return { id: `la2028-${id}`, sport, series, name: `Olimpia, ${what} · Los Angeles`, start: d(start), end: d(end), ...LA, url: LA_URL, covered: OG };
}

export const MAJORS: Row[] = [
  /* ---------- Többsportágú játékok ---------- */
  { id: 'eg2027', sport: 'multisport', series: 'european-games', name: 'Európa Játékok · Isztambul', start: '2027-06-16', end: '2027-06-27', venue: 'Isztambul', country: 'TUR', url: 'https://www.european-olympic-committees.org/', covered: /Európa Játékok|European Games/i },
  { id: 'og2028', sport: 'multisport', series: 'og-summer', name: 'Nyári olimpia · Los Angeles', start: '2028-07-14', end: '2028-07-30', ...LA, url: 'https://olympics.com/en/news/la-2028-olympic-paralympic-games-dates-confirmed', covered: OG },
  { id: 'og2030', sport: 'multisport', series: 'og-winter', name: 'Téli olimpia · Francia-Alpok', start: '2030-02-01', end: '2030-02-17', venue: 'Francia-Alpok, Nizza', country: 'FRA', url: 'https://olympics.com/en/news/olympic-winter-games-french-alps-2030-top-facts-you-need-to-know-about-the-host', covered: OG },

  /* ---------- Vb és Eb, ahol a sportág forrása nem adja ---------- */
  { id: 'hb-wch-m-2027', sport: 'handball', series: 'hb-champs', name: 'Férfi kézilabda-világbajnokság · Németország', start: '2027-01-13', end: '2027-01-31', venue: 'München, Stuttgart, Kiel, Magdeburg, Hannover, Köln', country: 'GER', url: 'https://www.ihf.info/media-center/news/match-schedule-confirmed-2027-ihf-mens-world-championship', covered: VB },
  { id: 'hb-wch-w-2027', sport: 'handball', series: 'hb-champs', name: 'Női kézilabda-világbajnokság · Magyarország', start: '2027-11-30', end: '2027-12-19', venue: 'Budapest, Debrecen, Győr, Tatabánya', country: 'HUN', url: 'https://www.eurohandball.com/en/news/en/how-teams-can-qualify-for-the-2027-womens-world-championship', covered: VB },
  { id: 'hb-euro-m-2028', sport: 'handball', series: 'hb-champs', name: 'Férfi kézilabda Európa-bajnokság · Spanyolország, Portugália, Svájc', start: '2028-01-13', end: '2028-01-30', venue: null, country: 'ESP', url: 'https://history.eurohandball.com/article/042275/EHF+EURO+hosts+for+2026+%26+2028+confirmed', covered: /Európa-bajnok|\bEb\b|EURO/i },
  { id: 'hb-euro-w-2028', sport: 'handball', series: 'hb-champs', name: 'Női kézilabda Európa-bajnokság · Dánia, Norvégia, Svédország', start: '2028-11-30', end: '2028-12-17', venue: null, country: 'DEN', url: 'https://history.eurohandball.com/article/042275/EHF+EURO+hosts+for+2026+%26+2028+confirmed', covered: /Európa-bajnok|\bEb\b|EURO/i },
  { id: 'bb-wc-2027', sport: 'basketball', series: 'bb-champs', name: 'Kosárlabda-világbajnokság (FIBA) · Doha', start: '2027-08-27', end: '2027-09-12', venue: 'Doha', country: 'QAT', url: 'https://www.fiba.basketball/en/news/get-ready-world-cup-2027-venues-confirmed-with-exactly-two-years-to-go', covered: VB },
  { id: 'bb-euro-w-2027', sport: 'basketball', series: 'bb-champs', name: 'Női kosárlabda Európa-bajnokság · Belgium, Svédország, Finnország, Litvánia', start: '2027-06-16', end: '2027-06-27', venue: 'Antwerpen, Stockholm, Espoo, Klaipėda, Vilnius', country: 'LTU', url: 'https://www.fiba.basketball/en/news/fiba-womens-eurobasket-2027-hosts-finalized', covered: /Európa-bajnok|EuroBasket/i },
  // 12-20: a női vb 2027-től novemberben; a főcsoport (Québec) napjai még nincsenek kiírva, a magyar válogatott a Divízió I/A-ban.
  { id: 'iihf-w-d1a-2027', sport: 'hockey', series: 'iihf-women', name: 'Női jégkorong-vb, Divízió I/A · Milánó (Magyarországgal)', start: '2027-11-08', end: '2027-11-14', venue: 'Milánó', country: 'ITA', url: 'https://en.wikipedia.org/wiki/2027_Women%27s_Ice_Hockey_World_Championships', covered: VB },
  { id: 'iihf-wc-2027', sport: 'hockey', series: 'iihf', name: 'Jégkorong-világbajnokság · Düsseldorf, Mannheim (Magyarország a B csoportban)', start: '2027-05-14', end: '2027-05-30', venue: 'Düsseldorf, Mannheim', country: 'GER', url: 'https://www.iihf.com/en/events/2027/wm', covered: VB },
  { id: 'vb-wc-m-2027', sport: 'volleyball', series: 'fivb-champs', name: 'Férfi röplabda-világbajnokság · Lengyelország', start: '2027-09-10', end: '2027-09-26', venue: 'Gdańsk, Katowice, Łódź, Olsztyn, Kraków', country: 'POL', url: 'https://worldofvolley.com/latest_news/fivb/334663/five-cities-in-poland-to-host-2027-fivb-mens-world-championship.html', covered: VB },
  { id: 'vb-wc-w-2027', sport: 'volleyball', series: 'fivb-champs', name: 'Női röplabda-világbajnokság · Egyesült Államok, Kanada', start: '2027-08-20', end: '2027-09-05', venue: 'Anaheim, Montréal, Omaha, Orlando, Québec', country: 'USA', url: 'https://en.volleyballworld.com/volleyball/competitions/men-world-championship/news/volleyball-world-championships-lock-in-future-hosts-usa-canada-to-co-host-women-s-2027-edition-qatar-awarded-men-s-2029', covered: VB },
  { id: 'wwc-2027', sport: 'soccer', series: 'wwc', name: 'Női labdarúgó-világbajnokság · Brazília', start: '2027-06-24', end: '2027-07-25', venue: null, country: 'BRA', url: 'https://www.foxsports.com/stories/soccer/2027-womens-world-cup-in-brazil-will-run-from-june-24-to-july-25', covered: /./ }, // 12-20: az ESPN (fifa.wwc) meccsenként adja; ha az fut, a sáv kimarad
  { id: 'rwc-2027', sport: 'rugby', series: 'rugby-wc', name: 'Rögbi-világbajnokság · Ausztrália', start: '2027-10-01', end: '2027-11-13', venue: 'Perth … Sydney', country: 'AUS', url: 'https://www.world.rugby/news/1020949/mens-rugby-world-cup-2027-schedule-revealed-with-first-tickets-available-from-18-february', covered: /Rögbi-világbajnokság|Rugby World Cup/i },
  // 12-13 Laachi (audit, „5 igen”): a Six Nations is látsszon előre; a meccseket az ESPN kb. egy hónappal előre hozza.
  { id: 'six-nations-m-2027', sport: 'rugby', series: 'six-nations', name: 'Hat Nemzet Bajnoksága (férfi)', start: '2027-02-05', end: '2027-03-13', venue: null, country: null, url: 'https://www.sixnationsrugby.com/en/m6n/news/mens-six-nations-2027-fixtures-and-schedule-confirmed', covered: /six nations|hat nemzet/i },
  { id: 'six-nations-w-2027', sport: 'rugby', series: 'six-nations', name: 'Hat Nemzet Bajnoksága (női)', start: '2027-04-10', end: '2027-05-15', venue: null, country: null, url: 'https://www.sixnationsrugby.com/en/w6n/news/five-rounds-of-super-saturdays-confirmed-for-2027-guinness-womens-six-nations', covered: /six nations|hat nemzet/i },
  { id: 'ath-ei-2027', sport: 'athletics', series: 'athletics-champs', name: 'Fedett pályás atlétikai Európa-bajnokság · Valencia', start: '2027-03-04', end: '2027-03-07', venue: 'Valencia', country: 'ESP', url: 'https://www.european-athletics.com/news/2027-european-athletics-indoor-championships-awarded-to-valencia', covered: /European Athletics Indoor|fedett pályás atlétikai Európa/i },
  { id: 'fil-wch-2027', sport: 'winter', series: 'fil', name: 'Szánkó-világbajnokság · Innsbruck-Igls', start: '2027-02-01', end: '2027-02-07', venue: 'Innsbruck-Igls', country: 'AUT', url: 'https://www.fil-luge.org/cdn/uploads/4-years-calendar-fil.pdf', covered: VB },

  /* ---------- LA 2028, sportáganként (ahol a sportág forrása nem adja) ---------- */
  la('artistic', 'swimming', 'wa-artistic', 'szinkronúszás', 25, 29),
  la('diving', 'swimming', 'wa-diving', 'műugrás', 16, 28),
  la('openwater', 'swimming', 'wa-openwater', 'nyílt vízi úszás', 17, 18),
  la('swimming', 'swimming', 'wa-swimming', 'úszás', 22, 30),
  la('waterpolo', 'waterpolo', 'wa-waterpolo', 'vízilabda', 12, 23),
  la('archery', 'archery', 'archery-champs', 'íjászat', 19, 28),
  la('athletics', 'athletics', 'athletics-champs', 'atlétika', 15, 30),
  la('badminton', 'badminton', 'bwf-champs', 'tollaslabda', 15, 24),
  la('baseball', 'baseball', 'baseball-og', 'baseball', 13, 19),
  la('softball', 'baseball', 'baseball-og', 'softball', 23, 29),
  la('basketball', 'basketball', 'bb-champs', 'kosárlabda', 12, 30),
  la('boxing', 'combat', 'boxing-champs', 'ökölvívás', 15, 30),
  la('canoe-slalom', 'canoe', 'canoe-world', 'szlalom kajak-kenu', 14, 22),
  la('canoe-sprint', 'canoe', 'canoe-world', 'gyorsasági kajak-kenu', 25, 29),
  la('cricket', 'cricket', 'cricket-intl', 'krikett', 12, 29),
  la('cycling-road', 'cycling', 'uci-road', 'országúti kerékpár', 19, 23),
  la('cycling-track', 'cycling', 'uci-track', 'pályakerékpár', 25, 30),
  la('cycling-bmx', 'cycling', 'uci-bmx', 'BMX', 15, 29),
  la('cycling-mtb', 'cycling', 'uci-mtb', 'hegyikerékpár', 17, 18),
  la('equestrian', 'equestrian', 'fei-champs', 'lovassport', 15, 29),
  la('fencing', 'fencing', 'fie', 'vívás', 15, 23),
  la('fieldhockey', 'fieldhockey', 'fih-champs', 'gyephoki', 12, 29),
  la('flagfootball', 'americanfootball', 'af-og', 'flag football', 15, 22),
  la('football', 'soccer', 'soccer-og', 'labdarúgás', 10, 29),
  la('golf', 'golf', 'golf-og', 'golf', 19, 29),
  la('gym-artistic', 'gymnastics', 'fig-artistic', 'szertorna', 15, 25),
  la('gym-rhythmic', 'gymnastics', 'fig-rhythmic', 'ritmikus gimnasztika', 27, 29),
  la('gym-trampoline', 'gymnastics', 'fig-trampoline', 'gumiasztal', 21, 21),
  la('handball', 'handball', 'hb-champs', 'kézilabda', 12, 28),
  la('judo', 'combat', 'ijf', 'cselgáncs', 15, 22),
  la('rowing', 'rowing', 'rowing-intl', 'evezés', 15, 25),
  la('rugby7', 'rugby', 'rugby-wc', 'hetes rögbi', 12, 18),
  la('sailing', 'sailing', 'sailing-og', 'vitorlázás', 16, 28),
  la('climbing', 'climbing', 'climbing-champs', 'sportmászás', 24, 29),
  la('squash', 'squash', 'psa-champs', 'squash', 15, 24),
  la('surfing', 'surfing', 'wsl-ct', 'szörf', 15, 18),
  la('tabletennis', 'tabletennis', 'tt-world', 'asztalitenisz', 15, 29),
  la('taekwondo', 'taekwondo', 'tkd-champs', 'taekwondo', 26, 29),
  la('tennis', 'tennis', 'tennis-og', 'tenisz', 19, 28),
  la('triathlon', 'triathlon', 'tri-champs', 'triatlon', 15, 20),
  la('volleyball', 'volleyball', 'fivb-champs', 'röplabda', 15, 30),
  la('beachvolley', 'volleyball', 'fivb-champs', 'strandröplabda', 15, 29),
  la('weightlifting', 'weightlifting', 'iwf-champs', 'súlyemelés', 25, 29),
  la('wrestling', 'combat', 'uww', 'birkózás', 24, 30),
  // Öttusa és sportlövészet: az UIPM és az ISSF naptára már hozza az olimpiát, ezért itt nincs sor.
];

const BY_ID = new Map(MAJORS.map((r) => [`majors:${r.id}`, r]));

export const majors: Adapter = {
  source: 'majors',
  label: 'Világesemények (vb, Eb, olimpia) kézi táblája',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    return MAJORS.filter((r) => r.end >= from).map((r) =>
      dayEvent(
        {
          id: `majors:${r.id}`,
          sport: r.sport,
          series: r.series,
          name: r.name,
          startDate: r.start,
          endDate: r.end,
          venue: r.venue,
          country: r.country,
          featured: true,
          source: 'majors',
          sourceUrl: r.url,
          fetchedAt,
        },
        ctx.now,
      ),
    );
  },
};

/**
 * Ha a sportág saját forrása ugyanabban a sorozatban, átfedő napokon már hozza a tornát (azonos jellegű névvel),
 * a táblabeli sor felesleges. Egyedi meccsek (pl. „Férfi kézilabda-vb: X – Y”) más sorozatban vannak, nem számítanak.
 */
export function dropCoveredMajors(list: SportEvent[]): SportEvent[] {
  const others = list.filter((e) => e.source !== 'majors');
  return list.filter((e) => {
    const r = e.source === 'majors' ? BY_ID.get(e.id) : undefined;
    if (!r) return true;
    return !others.some((o) => o.series === e.series && o.startDate <= e.endDate && o.endDate >= e.startDate && r.covered.test(o.name));
  });
}

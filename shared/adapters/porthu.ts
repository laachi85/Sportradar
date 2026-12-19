import type { Broadcast, SportEvent, SportId } from '../types';
import { type FetchContext, SourceFormatError, fetchJson, normalizeName, timedEvent } from './common';
import { addDays, budapestDate } from '../time';
import { dropSimulcasts } from '../catalog';
import { eventDiscipline, winterDiscipline } from '../winter';
import { tvTitlePlace } from '../places';

/**
 * Figyelt csatornák port.hu-azonosítói (a port.hu/tvapi/init válaszából, 2026-12-12).
 * A sportcsatornákon túl a közszolgálati és kereskedelmi adók, valamint a helyi TV-k is,
 * mert ezeken is van élő sport (pl. Duna World: NB I, kézi-Eb).
 * 00:23 Laachi: a 11 ritka csatorna (Extreme, Auto Motor, SuperTV2, 8 helyi TV) kikerült: élő sport nem volt rajtuk, csak felvétel/magazin.
 * Egy lekérés marad, a csatornák száma nem növeli a Worker-alkérések számát.
 */
export const TV_CHANNELS: { id: string; name: string }[] = [
  { id: 'tvchannel-290', name: 'M4 Sport' },
  { id: 'tvchannel-320', name: 'M4 Sport+' },
  { id: 'tvchannel-90', name: 'Sport1' },
  { id: 'tvchannel-44', name: 'Sport2' },
  { id: 'tvchannel-94', name: 'Eurosport 1' },
  { id: 'tvchannel-37', name: 'Eurosport 2' },
  { id: 'tvchannel-370', name: 'Arena4' },
  { id: 'tvchannel-375', name: 'Match4' },
  { id: 'tvchannel-305', name: 'Spíler1 TV' },
  { id: 'tvchannel-362', name: 'Spíler2 TV' },
  { id: 'tvchannel-1', name: 'M1' },
  { id: 'tvchannel-2', name: 'M2 / Petőfi TV' },
  { id: 'tvchannel-6', name: 'Duna' },
  { id: 'tvchannel-103', name: 'Duna World' },
  { id: 'tvchannel-301', name: 'M5' },
  { id: 'tvchannel-5', name: 'RTL' },
  { id: 'tvchannel-241', name: 'RTL Kettő' },
  { id: 'tvchannel-178', name: 'RTL Három' },
  { id: 'tvchannel-3', name: 'TV2' },
  { id: 'tvchannel-376', name: 'Max4' },
  { id: 'tvchannel-38', name: 'TV4' },
  { id: 'tvchannel-265', name: '9.Tv' },
];

export interface TvProgram {
  id: string;
  channelId: string;
  channel: string;
  title: string;
  episode: string | null;
  start: string;
  end: string | null;
  live: boolean;
  repeat: boolean;
  url: string | null;
}

interface PortProgram {
  id: string;
  start_datetime: string;
  end_datetime?: string | null;
  title: string;
  episode_title?: string | null;
  is_live_mp?: boolean;
  is_repeat?: boolean;
  film_url?: string | null;
}
type PortResponse = Record<string, { channels?: { id: string; programs?: PortProgram[] }[] }>;

export function parsePortHu(data: PortResponse): TvProgram[] {
  const seen = new Set<string>();
  const out: TvProgram[] = [];
  for (const day of Object.values(data)) {
    if (!day || !Array.isArray(day.channels)) throw new SourceFormatError('porthu', 'nincs channels');
    for (const ch of day.channels) {
      const meta = TV_CHANNELS.find((c) => c.id === ch.id);
      if (!meta) continue;
      for (const p of ch.programs ?? []) {
        if (seen.has(p.id)) continue;
        seen.add(p.id);
        out.push({
          id: p.id,
          channelId: ch.id,
          channel: meta.name,
          title: p.title.trim(),
          episode: p.episode_title?.trim() || null,
          start: new Date(p.start_datetime).toISOString(),
          end: p.end_datetime ? new Date(p.end_datetime).toISOString() : null,
          live: p.is_live_mp === true,
          repeat: p.is_repeat === true,
          url: p.film_url ? `https://port.hu${p.film_url}` : null,
        });
      }
    }
  }
  return out;
}

/** A port.hu kb. 13–14 napra előre ad műsort (2026-12-13 mérés: 12-26-ig, 22 csatorna, 11 MB); korábban csak 8 napot kértünk. */
export async function fetchTvPrograms(ctx: FetchContext, days = 14): Promise<TvProgram[]> {
  const from = budapestDate(ctx.now);
  const to = addDays(from, days);
  const q = TV_CHANNELS.map((c) => `channel_id%5B%5D=${c.id}`).join('&');
  const data = await fetchJson<PortResponse>(
    ctx,
    `https://port.hu/tvapi?${q}&i_datetime_from=${from}&i_datetime_to=${to}`,
  );
  return parsePortHu(data);
}

export interface TvClass {
  sport: SportId;
  /** Csak a motorsportnál: melyik sorozat. */
  series?: 'f1' | 'motogp' | 'worldsbk' | 'wec' | 'formulae' | 'indycar' | 'nascar' | 'wrc' | 'f2' | 'f3' | 'curling' | 'fil' | 'ibsf' | 'spengler'
    | 'dtm' | 'tcr-world' | 'tcr-europe' | 'btcc' | 'gtwc' | 'imsa' | 'n24' | 'etrc' | 'dakar' | 'w2rc' | 'mxgp' | 'supercross';
  /** Csak TV-ből ismert alsorozat (pl. szánkó a téli sportokon belül). */
  tvSeries?: string;
}

/** TV-cím eleje → FIS-sorozat. */
const FIS_TV: [RegExp, string][] = [
  [/^Alpesi sí(?=[:\s,]|$)/i, 'fis-al'],
  [/^Sífutás(?=[:\s,]|$)/i, 'fis-cc'],
  [/^Síugrás(?=[:\s,]|$)/i, 'fis-jp'],
  [/^Északi összetett(?=[:\s,]|$)/i, 'fis-nk'],
  [/^(Freestyle sí|Szabadstílusú sí|Síakrobatika|Akrobatikus sí)(?=[:\s,]|$)/i, 'fis-fs'],
  [/^Snowboard(?=[:\s,]|$)/i, 'fis-sb'],
];

/** A műsor címéből sportág. Csak egyértelmű kulcsszóra adunk találatot. */
export function classifyProgram(title: string): TvClass | null {
  const t = title.trim();
  // Magazin, összefoglaló, felvezető: nem verseny, nem jelenítjük meg.
  if (/összefoglaló|felvezető|beharangozó|magazin|Értékelő|CountDown|Góóól|Sporthíradó|Preview|Weekly|előzetes|Ez történt/i.test(t)) return null;
  if (/^Biatlon(?=[:\s,]|$)/i.test(t)) return { sport: 'biathlon' };
  if (/Gyorskorcsolya|Short track/i.test(t)) return { sport: 'speedskating' };
  if (/Műkorcsolya|Jégtánc/i.test(t)) return { sport: 'figureskating' };
  if (/Atlétik|Gyémánt Liga|Diamond League|Mezei futó/i.test(t)) return { sport: 'athletics' };
  // 12-13: a European Aquatics klubtornái hivatalos sorozatba (a meccs a menetrendből jön, az adás hozzá párosul).
  if (/Vízilabda/i.test(t) && /Bajnokok Ligája|Champions League/i.test(t)) return { sport: 'waterpolo', tvSeries: 'ea-wp-cl' };
  if (/Vízilabda/i.test(t) && /Euro Kupa|Euro Cup|Conference|Challenger/i.test(t)) return { sport: 'waterpolo', tvSeries: 'ea-wp-cups' };
  if (/Vízilabda/i.test(t)) return { sport: 'waterpolo' };
  // A FIS a Cloudflare-ről jövő kérést 403-mal tiltja (2026-12-13 élő mérés), ezért a sí-szakágak a TV-műsorból jönnek,
  // a hivatalos FIS-sorozat azonosítójával (követés, logó, fejléc így ugyanaz).
  const fis = FIS_TV.find(([re]) => re.test(t));
  if (fis) return { sport: 'winter', tvSeries: fis[1] };
  if (/^Curling(?=[:\s,]|$)/i.test(t)) return { sport: 'winter', series: 'curling' };
  // 12-19 Laachi: túraautó, GT, kamion, Dakar, terepralli, motokrossz saját sorozatba (a hétvége a kézi naptártáblából jön).
  // A kamion előbb, mert a Le Mans-i kamionfutam címe a WEC-szabályra is illene.
  if (/Dakar/i.test(t)) return { sport: 'motorsport', series: 'dakar' };
  if (/Kamion|\bETRC\b|Truck Rac/i.test(t)) return { sport: 'motorsport', series: 'etrc' };
  if (/\bDTM\b|Tourenwagen/i.test(t)) return { sport: 'motorsport', series: 'dtm' };
  if (/\bBTCC\b|Brit túraautó/i.test(t)) return { sport: 'motorsport', series: 'btcc' };
  if (/TCR Europ|Túraautó[-– ]?Európa/i.test(t)) return { sport: 'motorsport', series: 'tcr-europe' };
  if (/TCR World|\bWTCR\b|Túraautó[-– ]?(világ|vk\b)/i.test(t)) return { sport: 'motorsport', series: 'tcr-world' };
  if (/GT World Challenge|\bGTWC\b|Spai 24|Spa 24|24 Hours of Spa/i.test(t)) return { sport: 'motorsport', series: 'gtwc' };
  if (/\bIMSA\b|Daytonai 24|Daytona 24|Rolex 24|Sebringi 12|Sebring 12|Petit Le Mans/i.test(t)) return { sport: 'motorsport', series: 'imsa' };
  if (/Nürburgringi 24|Nürburgring 24|24h Nürburgring/i.test(t)) return { sport: 'motorsport', series: 'n24' };
  if (/Terepralli|Rally[-– ]?Raid|\bW2RC\b|Desert Challenge|Rallye du Maroc/i.test(t)) return { sport: 'motorsport', series: 'w2rc' };
  if (/Supercross|\bSMX\b/i.test(t)) return { sport: 'motorsport', series: 'supercross' };
  if (/\bMXGP\b|Motokrossz[-– ]?(vb|világ)|Motocross of Nations|Nemzetek Motokrossza|Motokrossz-?nemzetek/i.test(t)) return { sport: 'motorsport', series: 'mxgp' };
  if (/Forma[-–]?2\b|Formula[-– ]?2\b|\bF2\b/i.test(t)) return { sport: 'motorsport', series: 'f2' };
  if (/Forma[-–]?3\b|Formula[-– ]?3\b|\bF3\b/i.test(t)) return { sport: 'motorsport', series: 'f3' };
  if (/Forma[-–]1|Formula[-– ]1\b/i.test(t)) return { sport: 'motorsport', series: 'f1' };
  // MotoGP: a hétvége a naptártáblából jön (motogp.ts), a TV-adás ahhoz kapcsolódik.
  if (/MotoGP|Gyorsasági motoros/i.test(t)) return { sport: 'motorsport', series: 'motogp' };
  if (/Superbike|\bWSBK\b/i.test(t)) return { sport: 'motorsport', series: 'worldsbk' };
  if (/\bWEC\b|Le Mans|Hosszútávú autó/i.test(t)) return { sport: 'motorsport', series: 'wec' };
  if (/Formula[-– ]?E\b|Forma[-– ]?E\b/i.test(t)) return { sport: 'motorsport', series: 'formulae' };
  if (/IndyCar|Indy 500/i.test(t)) return { sport: 'motorsport', series: 'indycar' };
  if (/NASCAR/i.test(t)) return { sport: 'motorsport', series: 'nascar' };
  if (/^(WRC|Rali-?vb)\b|Rali[-– ]?világbajnokság/i.test(t)) return { sport: 'motorsport', series: 'wrc' };
  if (/^(Rali|Rally|WRC|Dakar|Autósport|Motorsport|Túraautó|Motokrossz|Motocross|Superstock|Speedway|Salakmotor)(?=[:\s,-]|$)|Rali[-– ]?vb|Rally Raid/i.test(t)) return { sport: 'motorsport', tvSeries: 'motorsport-tv' };
  if (/^Tenisz(?=[:\s,]|$)/i.test(t)) return { sport: 'tennis' };
  if (/^Úszás(?=[:\s,]|$)|Rövidpályás úszó|Úszó-?\s?(Eb|vb|világ|Európa)/i.test(t)) return { sport: 'swimming' };
  if (/^(Szánkó|Bob|Szkeleton)(?=[:\s,]|$)/i.test(t)) return { sport: 'winter', tvSeries: 'winter-tv' };
  // 12-13: a nagy nemzetközi tornák adása a hivatalos sorozatba kerül (Követés: „Bajnokok Ligája”, „EHF”), nem az
  // „Egyéb TV-közvetítések” közé, akkor is, ha a hivatalos forrás az adott meccset még nem adja (CEV BL-csoportkör,
  // Eb-elődöntő ismeretlen párosítással).
  if (/Röplabda/i.test(t) && /Bajnokok Ligája|Champions League/i.test(t)) return { sport: 'volleyball', tvSeries: 'cev-cl' };
  if (/Röplabda/i.test(t) && /CEV[- ]Kupa|Challenge[- ]Kupa/i.test(t)) return { sport: 'volleyball', tvSeries: 'cev-cups' };
  if (/Röplabda/i.test(t)) return { sport: 'volleyball' };
  if (/Kézilabda/i.test(t) && /Európa-bajnokság|világbajnokság|\bEb\b|\bvb\b|Bajnokok Ligája|Európa-liga|\bEHF\b/i.test(t)) return { sport: 'handball', tvSeries: 'ehf' };
  // 12-13: a német bajnokság és kupa adása a hbl sorozatba (Követés: „Német bajnokság”, „Német Kupa, Szuperkupa”) (API-Sports csak ma–holnap adja a meccseket).
  if (/Kézilabda/i.test(t) && !/Női/i.test(t) && /Német (bajnokság|Kupa)|Bundesliga|DHB/i.test(t)) return { sport: 'handball', tvSeries: 'hbl' };
  if (/Kézilabda/i.test(t)) return { sport: 'handball' };
  if (/Kosárlabda/i.test(t)) return { sport: 'basketball' };
  // 12-13: a Spengler-kupa meccsei a kézi táblából jönnek (spengler.ts), az adás ahhoz párosul.
  if (/Spengler/i.test(t)) return { sport: 'hockey', series: 'spengler', tvSeries: 'spengler' };
  if (/Jégkorong/i.test(t)) return { sport: 'hockey' };
  if (/Amerikai futball|^NFL\b/i.test(t)) return { sport: 'americanfootball' };
  if (/^Labdarúgás|^OTP Bank Liga|Labdarúgó|^Futsal/i.test(t)) return { sport: 'soccer' };
  if (/^Rögbi(?=[:\s,]|$)|Six Nations|Hat Nemzet/i.test(t)) return { sport: 'rugby' };
  if (/^Golf(?=[:\s,]|$)/i.test(t)) return { sport: 'golf' };
  if (/Kerékpár|Ciklokrossz|Tour de France|Giro d'Italia|Vuelta/i.test(t)) return { sport: 'cycling' };
  if (/^Vívás(?=[:\s,]|$)/i.test(t)) return { sport: 'fencing' };
  if (/^Öttusa(?=[:\s,]|$)/i.test(t)) return { sport: 'pentathlon' };
  if (/^(Küzdősport|Ökölvívás|Box|UFC|MMA|Cselgáncs)(?=[:\s,]|$)/i.test(t)) return { sport: 'combat' };
  if (/^Darts(?=[:\s,]|$)/i.test(t)) return { sport: 'darts' };
  if (/^Snooker(?=[:\s,]|$)/i.test(t)) return { sport: 'snooker' };
  if (/^(Kajak-?kenu|Kajak|Kenu|Gyorsasági kajak)(?=[:\s,-]|$)/i.test(t)) return { sport: 'canoe' };
  if (/^Asztalitenisz(?=[:\s,]|$)/i.test(t)) return { sport: 'tabletennis' };
  if (/^Evezés(?=[:\s,]|$)/i.test(t)) return { sport: 'rowing' };
  if (/^(Torna|Szertorna|Ritmikus gimnasztika|Tornász)(?=[:\s,-]|$)|Torna[-– ]?(vb|Eb|világ|Európa)/i.test(t)) return { sport: 'gymnastics' };
  if (/^(Sportmászás|Falmászás|Mászás)(?=[:\s,-]|$)/i.test(t)) return { sport: 'climbing' };
  if (/^Szörf(?=[:\s,-]|$)|World Surf League/i.test(t)) return { sport: 'surfing' };
  if (/^Íjászat(?=[:\s,-]|$)/i.test(t)) return { sport: 'archery' };
  if (/^Sportlövészet(?=[:\s,-]|$)/i.test(t)) return { sport: 'shooting' };
  if (/^Súlyemelés(?=[:\s,-]|$)/i.test(t)) return { sport: 'weightlifting' };
  if (/^Triatlon(?=[:\s,-]|$)/i.test(t)) return { sport: 'triathlon' };
  if (/^(Lovassport|Díjugratás|Díjugrató|Díjlovaglás|Lovastusa|Fogathajtás|Fogathajtó)(?=[:\s,-]|$)/i.test(t)) return { sport: 'equestrian' };
  if (/^(Vitorlázás|Vitorlás|SailGP)(?=[:\s,-]|$)|America's Cup|Amerika Kupa/i.test(t)) return { sport: 'sailing' };
  if (/^Tollaslabda(?=[:\s,-]|$)/i.test(t)) return { sport: 'badminton' };
  if (/^Squash(?=[:\s,-]|$)/i.test(t)) return { sport: 'squash' };
  if (/^Taekwondo(?=[:\s,-]|$)/i.test(t)) return { sport: 'taekwondo' };
  if (/^(Baseball|MLB)(?=[:\s,-]|$)/i.test(t)) return { sport: 'baseball' };
  if (/^(Birkózás|Karate|Kick-?box|Muay thai|Szumó|Ökölvívó)(?=[:\s,-]|$)/i.test(t)) return { sport: 'combat' };
  if (/^Strandröplabda(?=[:\s,-]|$)/i.test(t)) return { sport: 'volleyball' };
  if (/^Strandkézilabda(?=[:\s,-]|$)/i.test(t)) return { sport: 'handball' };
  if (/^Softball(?=[:\s,-]|$)/i.test(t)) return { sport: 'baseball' };
  if (/^Padel(?=[:\s,-]|$)|Premier Padel/i.test(t)) return { sport: 'padel' };
  if (/^(Krikett|Cricket)(?=[:\s,-]|$)/i.test(t)) return { sport: 'cricket' };
  if (/^(Gyeplabda|Gyephoki|Teremhoki|Hoki: FIH)(?=[:\s,-]|$)|FIH Pro League/i.test(t)) return { sport: 'fieldhockey' };
  if (/^(Lóverseny|Galopp|Ügető|Ügetőverseny|Galoppverseny)(?=[:\s,-]|$)/i.test(t)) return { sport: 'horseracing' };
  if (/^(Floorball|Bowling|Lacrosse|Sakk|E-?sport|Esport|Biliárd|Pool|Kerekesszékes|Ultrafutás|Hegyi futás|Rodeó|Lovaspóló|Kézi-?labda strand|Teke|Curling-?vb)(?=[:\s,-]|$)/i.test(t)) return { sport: 'othersport' };
  return null;
}

const TV_ONLY: Partial<Record<SportId, string>> = {
  biathlon: 'biathlon-tv',
  figureskating: 'figureskating-tv',
  speedskating: 'speedskating-tv',
  athletics: 'athletics-tv',
  waterpolo: 'waterpolo-tv',
  soccer: 'soccer-tv',
  handball: 'handball-tv',
  basketball: 'basketball-tv',
  volleyball: 'volleyball-tv',
  hockey: 'hockey-tv',
  americanfootball: 'americanfootball-tv',
  rugby: 'rugby-tv',
  golf: 'golf-tv',
  cycling: 'cycling-tv',
  combat: 'combat-tv',
  darts: 'darts-tv',
  snooker: 'snooker-tv',
  fencing: 'fencing-tv',
  pentathlon: 'pentathlon-tv',
  canoe: 'canoe-tv',
  tabletennis: 'tabletennis-tv',
  rowing: 'rowing-tv',
  gymnastics: 'gymnastics-tv',
  climbing: 'climbing-tv',
  surfing: 'surfing-tv',
  archery: 'archery-tv',
  shooting: 'shooting-tv',
  weightlifting: 'weightlifting-tv',
  triathlon: 'triathlon-tv',
  equestrian: 'equestrian-tv',
  sailing: 'sailing-tv',
  badminton: 'badminton-tv',
  squash: 'squash-tv',
  taekwondo: 'taekwondo-tv',
  baseball: 'baseball-tv',
  padel: 'padel-tv',
  cricket: 'cricket-tv',
  fieldhockey: 'fieldhockey-tv',
  horseracing: 'horseracing-tv',
  othersport: 'othersport-tv',
};

/** Sportcsatornák: itt minden „Sportág: …” című élő adás sportközvetítés, akkor is, ha a sportágat nem ismerjük fel. */
const SPORT_CHANNELS = new Set(['M4 Sport', 'M4 Sport+', 'Sport1', 'Sport2', 'Eurosport 1', 'Eurosport 2', 'Arena4', 'Match4', 'Spíler1', 'Spíler2']);
const NOT_SPORT = /összefoglaló|felvezető|beharangozó|magazin|Értékelő|CountDown|Góóól|Sporthíradó|Preview|Weekly|előzetes|Ez történt|Híradó|Talk|Póker|Poker|Kvíz|Lottó|Dokumentum|film\b/i;

/** Ismeretlen sportág a sportcsatornán: „Valami: …” formájú élő cím → Egyéb sportok. */
export function catchAllSport(p: Pick<TvProgram, 'channel' | 'title'>): TvClass | null {
  if (!SPORT_CHANNELS.has(p.channel)) return null;
  const t = p.title.trim();
  if (NOT_SPORT.test(t)) return null;
  return /^[A-ZÁÉÍÓÖŐÚÜŰ][\p{L} .'’-]{2,30}:\s+\S/u.test(t) ? { sport: 'othersport' } : null;
}

function hash(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

/**
 * Azoknál a sportágaknál, ahol nincs használható API, az élő TV-közvetítésekből készül esemény.
 * Csak élő, nem ismételt adás számít; ugyanaz a cím + kezdés több csatornán egy eseményt ad.
 */
export function tvEvents(programs: TvProgram[], now: Date): SportEvent[] {
  const fetchedAt = now.toISOString();
  const byKey = new Map<string, SportEvent>();
  for (const p of programs) {
    if (!p.live || p.repeat) continue;
    const cls = classifyProgram(p.title) ?? catchAllSport(p);
    if (!cls) continue;
    const series = cls.tvSeries ?? TV_ONLY[cls.sport];
    if (!series) continue;
    const name = p.episode ? `${p.title} – ${p.episode}` : p.title;
    const key = `${cls.sport}|${p.start}|${normalizeName(name)}`;
    if (byKey.has(key)) continue;
    const id = `porthu:${hash(key)}`;
    byKey.set(
      key,
      timedEvent(
        {
          id,
          sport: cls.sport,
          series,
          name,
          start: p.start,
          end: p.end,
          // 12-13 Laachi: a címben álló város („Világkupa Val d'Isere férfiak”) a helyszínsávba kerül.
          venue: tvTitlePlace(name)?.place ?? null,
          source: 'porthu',
          sourceUrl: p.url,
          fetchedAt,
          dedupeKey: id,
        },
        now,
      ),
    );
  }
  return [...byKey.values()];
}

const GENDER_WORDS: { re: RegExp; g: 'f' | 'n' }[] = [
  { re: /\b(férfi|férfiak)\b/i, g: 'f' },
  { re: /\b(női|nők)\b/i, g: 'n' },
];

export function genderOf(s: string): 'f' | 'n' | null {
  const hits = new Set(GENDER_WORDS.filter((w) => w.re.test(s)).map((w) => w.g));
  return hits.size === 1 ? [...hits][0]! : null;
}

/** Olyan szavak az esemény nevéből, amelyek a TV-címben is felbukkanhatnak (helyszín, tornanév). */
function distinctiveTokens(ev: SportEvent): string[] {
  const tokens: string[] = [];
  if (ev.venue) tokens.push(normalizeName(ev.venue));
  // 07:49 Laachi: a „világkupa” szó minden téli adásban szerepel, ezért a bob-versenyhez a szánkó- és síadások is bekerültek.
  // Versenytípus, nem és forduló nem megkülönböztető szó.
  const stop = new Set(['open', 'grand', 'prix', 'world', 'cup', 'vk', 'nagydij', 'the', 'of', 'international', 'presented', 'by',
    'vilagkupa', 'vilagbajnoksag', 'europa', 'bajnoksag', 'olimpia', 'teli', 'nyari', 'ferfi', 'ferfiak', 'noi', 'nok', 'egyeni', 'csapat', 'verseny', 'futam', 'szakasz', 'donto', 'szkeleton', 'szanko']);
  const words = normalizeName(ev.name.split(/[–:]/)[0] ?? ev.name)
    .split(' ')
    .filter((w) => w.length >= 4 && !stop.has(w));
  tokens.push(...words);
  return tokens.filter((t) => t.length >= 3);
}

/** Válogatottak: a nemzetközi forrás angolul, a TV-műsor magyarul írja. */
const COUNTRY_HU: Record<string, string> = {
  hungary: 'magyarorszag', romania: 'romania', spain: 'spanyolorszag', montenegro: 'montenegro', denmark: 'dania', norway: 'norvegia',
  sweden: 'svedorszag', france: 'franciaorszag', germany: 'nemetorszag', netherlands: 'hollandia', croatia: 'horvatorszag', poland: 'lengyelorszag',
  serbia: 'szerbia', slovenia: 'szlovenia', slovakia: 'szlovakia', austria: 'ausztria', switzerland: 'svajc', portugal: 'portugalia', italy: 'olaszorszag',
  iceland: 'izland', czechia: 'csehorszag', 'czech republic': 'csehorszag', ukraine: 'ukrajna', greece: 'gorogorszag', turkey: 'torokorszag', turkiye: 'torokorszag',
  england: 'anglia', scotland: 'skocia', wales: 'wales', ireland: 'irorszag', belgium: 'belgium', finland: 'finnorszag', faroe: 'feroer', 'faroe islands': 'feroer',
  'north macedonia': 'eszak macedonia', 'bosnia and herzegovina': 'bosznia', bosnia: 'bosznia', kosovo: 'koszovo', georgia: 'gruzia', israel: 'izrael',
  kazakhstan: 'kazahsztan', liechtenstein: 'liechtenstein', luxembourg: 'luxemburg', malta: 'malta', cyprus: 'ciprus', andorra: 'andorra',
  'san marino': 'san marino', gibraltar: 'gibraltar', latvia: 'lettorszag', lithuania: 'litvania', estonia: 'esztorszag', belarus: 'feheroroszorszag',
  moldova: 'moldova', armenia: 'ormenyorszag', azerbaijan: 'azerbajdzsan', albania: 'albania', bulgaria: 'bulgaria', 'northern ireland': 'eszak irorszag',
  'republic of ireland': 'irorszag', russia: 'oroszorszag',
  usa: 'egyesult allamok', 'united states': 'egyesult allamok', canada: 'kanada', japan: 'japan', brazil: 'brazilia', argentina: 'argentina', egypt: 'egyiptom', tunisia: 'tunezia',
};
const TEAM_STOP = new Set(['club', 'city', 'united', 'real', 'sporting', 'athletic', 'atletico', 'borussia', 'the', 'and', 'del', 'calcio', 'football', 'futbol', 'olympique', 'stade', 'fc', 'cf', 'ac', 'sc', 'kc', 'hc', 'bc', 'ssc', 'afc', 'akademia', 'university']);
/** Egy csapat felismerhető szavai: a teljes (országnál magyar) név és a 4+ betűs, nem általános szavak. */
export function teamTokens(name: string): string[] {
  const n = normalizeName(name);
  const out = new Set<string>([n]);
  if (COUNTRY_HU[n]) out.add(COUNTRY_HU[n]);
  for (const w of n.split(' ')) if (w.length >= 4 && !TEAM_STOP.has(w)) out.add(w);
  return [...out];
}

/**
 * Közvetítések párosítása eseményekhez. Szigorú: sportág + idő + (többnapos eseménynél) helyszín vagy tornanév.
 * Kétes esetben nincs találat, a felület ilyenkor „Közvetítés még nem ismert”-et mutat.
 */
export function matchBroadcasts(events: SportEvent[], programs: TvProgram[], now: Date): Broadcast[] {
  const checkedAt = now.toISOString();
  const out: Broadcast[] = [];
  const classified = programs
    .filter((p) => !p.repeat)
    .map((p) => ({ p, cls: classifyProgram(p.title) }))
    .filter((x): x is { p: TvProgram; cls: TvClass } => x.cls !== null)
    // A műsorszöveg normalizálása és az időpontok egyszer, nem eseményenként (CPU-keret: 13-12 14:07 exceededResources).
    .map(({ p, cls }) => {
      const text = normalizeName(`${p.title} ${p.episode ?? ''}`);
      const pStart = Date.parse(p.start);
      return {
        p, cls, text, padded: ` ${text} `, pg: genderOf(`${p.title} ${p.episode ?? ''}`), pStart,
        pEnd: p.end ? Date.parse(p.end) : pStart + 2 * 3600_000,
        day: budapestDate(p.start),
        normTitle: normalizeName(p.episode ? `${p.title} – ${p.episode}` : p.title),
        disc: undefined as ReturnType<typeof winterDiscipline> | undefined,
      };
    });

  for (const ev of events) {
    if (ev.status === 'cancelled' || ev.status === 'postponed') continue;
    const evGender = genderOf(ev.name);
    const tokens = distinctiveTokens(ev);
    const evDisc = ev.sport === 'winter' ? eventDiscipline(ev.series, ev.name) : null;
    const venue = ev.venue ? normalizeName(ev.venue) : '';
    const evStart = Date.parse(ev.start);
    const evEnd = ev.end ? Date.parse(ev.end) : NaN;
    const evNorm = ev.source === 'porthu' ? normalizeName(ev.name) : '';
    // Egy helyszínes torna (Spengler-kupa): egy időben egy meccs, a sorozat és az idő elég; a TV-cím csapatnevei
    // eltérhetnek (Langnau / SCL Tigers), a kieséses meccseknél pedig a táblában még helyőrző áll.
    const teams = ev.participants.length === 2 && ev.series !== 'spengler' ? ev.participants.map((pt) => teamTokens(pt.name)) : null;
    const combatWords = ev.sport === 'combat' ? normalizeName(ev.name).split(' ').filter((w) => w.length >= 4 || w === 'ufc') : null;
    for (const c of classified) {
      const { p, cls, text, padded, pg, pStart, pEnd } = c;
      if (cls.sport !== ev.sport) continue;
      if (cls.series && cls.series !== ev.series) continue;
      // Téli sportban egyszerre több szakág fut: a műsor szakága (Szánkó, Bob…) egyezzen az eseményével.
      if (evDisc && c.disc === undefined) c.disc = winterDiscipline(p.title);
      const pDisc = evDisc ? c.disc : null;
      if (evDisc && pDisc && pDisc !== evDisc) continue;
      // 12-14 Laachi: a port.hu a női BL Vasas Óbuda–Levallois adását „férfiak”-nak írta, így a hivatalos meccs mellett külön
      // TV-esemény is lett. Percre pontos meccsnél, ha a műsorban mindkét csapat neve szerepel, a név dönt, nem a nem-szó
      // (ugyanaz a két klub férfi- és női csapata nem játszik egy időben). Csapatnév nélküli műsornál a nem továbbra is kizár.
      if (evGender && pg && evGender !== pg && !(teams && !ev.allDay && teams.every((tk) => tk.some((t) => padded.includes(` ${t} `))))) continue;
      let ok: boolean;
      if (ev.source === 'porthu') {
        // A TV-ből készült esemény saját adásai: azonos cím és kezdés.
        ok = p.start === ev.start && c.normTitle === evNorm;
      } else if (ev.allDay) {
        const d = c.day;
        // Több helyszínes téli versenynél a helyszín kötelező (egy időben több világkupa-állomás van).
        const placeOk = ev.sport !== 'winter' || !venue || text.includes(venue);
        // Egy motorsport-sorozatnak egy hétvégén egy versenye van: ha a műsor sorozata egyezik, a magyar cím („Katari Nagydíj”) nem kell egyezzen.
        const seriesOk = ev.sport === 'motorsport' && !!cls.series && cls.series === ev.series;
        // 12-13: időpont nélküli meccsnél (Eb-elődöntő „MR 1. I – MR 2. II”, ki nem írt NB I-kezdés) a nap és a tornanév
        // kevés: az adás mindkét elődöntőhöz (és az 5. helyért vívott meccshez is) kötődött. Itt mindkét csapat neve kell.
        if (teams) ok = d >= ev.startDate && d <= ev.endDate && teams.every((tk) => tk.some((t) => padded.includes(` ${t} `)));
        else ok = d >= ev.startDate && d <= ev.endDate && placeOk && (seriesOk || tokens.some((t) => text.includes(t)));
      } else {
        const s = evStart;
        // Ismert végidőnél átfedés kell; ismeretlennél az adásnak legkésőbb 1 órával a kezdés után el kell indulnia,
        // különben egy későbbi szám (pl. selejtező után a döntő) adását tévesen ide kötnénk.
        const overlaps = ev.end
          ? pStart <= evEnd && pEnd >= s - 30 * 60_000
          : pStart <= s + 60 * 60_000 && pEnd >= s;
        // Egyidejű, több helyszínes versenyeknél (téli sport) a helyszínnek is egyeznie kell.
        const needsToken = ev.sport === 'winter' || ev.sport === 'tennis';
        // 22:44 Laachi: egy ökölvívó-gála adását a UFC-hez kötöttük. Küzdősportnál a műsorban szerepelnie kell
        // a szervezőnek (UFC) vagy valamelyik küzdő nevének, különben az egyidejű másik gála adása ide kerülne.
        if (!overlaps) continue;
        if (combatWords && !combatWords.some((w) => padded.includes(` ${w} `))) continue;
        // Csapatsport: mindkét csapatnak szerepelnie kell a műsor szövegében, különben egy másik, egyidejű meccs adását kötnénk ide.
        const teamOk = !teams || teams.every((tk) => tk.some((t) => padded.includes(` ${t} `)));
        ok = overlaps && teamOk && (!needsToken || tokens.some((t) => text.includes(t)));
      }
      if (!ok) continue;
      out.push({
        eventId: ev.id,
        channel: p.channel,
        kind: 'tv',
        start: p.start,
        end: p.end,
        live: p.live,
        link: p.url,
        programTitle: p.episode ? `${p.title} – ${p.episode}` : p.title,
        source: 'porthu',
        checkedAt,
      });
    }
  }
  return dedupeBroadcasts(out);
}

function dedupeBroadcasts(list: Broadcast[]): Broadcast[] {
  const m = new Map<string, Broadcast>();
  for (const b of list) m.set(`${b.eventId}|${b.channel}|${b.start}`, b);
  return dropSimulcasts([...m.values()]).sort((a, b) => a.start.localeCompare(b.start));
}

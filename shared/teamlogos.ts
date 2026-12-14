import { isLogoUrl, isUnreliableTeamLogo } from './catalog';
import { parseMlszRound } from './adapters/handball-basket-hun';
import type { SportEvent, SportId, TeamLogo } from './types';

/**
 * 22:47 Laachi: a TV-műsorból jövő meccsek klubjaihoz hivatalos logó kell. Az ESPN csapatlistái (a már engedélyezett
 * site.api.espn.com) azokat a ligákat is lefedik, amelyek meccseit nem töltjük le, de a magyar TV közvetíti.
 * Futásonként 2 ligát kérünk le (a Cloudflare 50 lekérés/futás korlátja miatt), óránként váltva.
 */
export const TEAM_LEAGUES: { sport: SportId; path: string; kind?: 'mlsz' | 'hunbasket' | 'dataproject' }[] = [
  // 23:45 Laachi „Oké”: NB II (MLSZ adatbank, egy forduló oldala mind a 16 klub logóját adja) és a kosaras NB I-ek (hunbasket.hu csapatlista).
  { sport: 'soccer', path: 'https://adatbank.mlsz.hu/league/67/0/33587/1.html', kind: 'mlsz' },
  { sport: 'basketball', path: 'https://hunbasket.hu/csapatok', kind: 'hunbasket' },
  // 00:02 Laachi „okés”: röplabda Extraliga (férfi 64, női 68) a szövetség adatszolgáltatójától; a nyitóoldal a legutóbbi és következő
  // meccsek csapatait adja logóval, a katalógus 120 napig gyűjti, így az idény alatt összeáll.
  { sport: 'volleyball', path: 'https://hvf-web.dataproject.com/CompetitionHome.aspx?ID=64', kind: 'dataproject' },
  { sport: 'volleyball', path: 'https://hvf-web.dataproject.com/CompetitionHome.aspx?ID=68', kind: 'dataproject' },
  ...['ger.2', 'esp.2', 'ita.2', 'fra.2', 'eng.2', 'eng.3', 'eng.4', 'ksa.1', 'por.1', 'ned.1', 'tur.1', 'sco.1', 'bel.1', 'aut.1', 'sui.1', 'gre.1', 'esp.copa_del_rey', 'ita.coppa_italia', 'ger.dfb_pokal', 'eng.league_cup', 'eng.fa', 'fra.coupe_de_france'].map(
    (l) => ({ sport: 'soccer' as SportId, path: `soccer/${l}` }),
  ),
];
export const TEAM_LEAGUES_PER_RUN = 2;

interface EspnTeams {
  sports?: { leagues?: { teams?: { team?: { displayName?: string; shortDisplayName?: string; logos?: { href?: string }[] } }[] }[] }[];
}

export function parseEspnTeams(sport: SportId, raw: EspnTeams, seenAt: string): TeamLogo[] {
  const out: TeamLogo[] = [];
  for (const t of raw.sports?.[0]?.leagues?.[0]?.teams ?? []) {
    const logo = t.team?.logos?.[0]?.href;
    const name = t.team?.displayName;
    if (!name || !logo || !isLogoUrl(logo)) continue;
    out.push({ sport, name, logo, seenAt });
    if (t.team?.shortDisplayName && t.team.shortDisplayName !== name) out.push({ sport, name: t.team.shortDisplayName, logo, seenAt });
  }
  return out;
}

const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s–-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase()).replace(/\b(Fc|Se|Sc|Ac|Tc|Lc|Te|Kc|Dvtk|Bvsc|Mtk|Zte|Eto|Kte|Vasas|Hr)\b/g, (w) => (w === 'Vasas' ? w : w.toUpperCase()));

/** NB II: egy forduló oldalán minden klub hazai vagy vendég, logóval (adatbank.mlsz.hu). */
export function parseMlszTeams(html: string, seenAt: string): TeamLogo[] {
  const out = new Map<string, TeamLogo>();
  for (const m of parseMlszRound(html)) {
    for (const [n, l] of [[m.home, m.homeLogo], [m.away, m.awayLogo]] as const) if (l && isLogoUrl(l)) out.set(n, { sport: 'soccer', name: titleCase(n), logo: l, seenAt });
  }
  return [...out.values()];
}

/** hunbasket.hu/csapatok: férfi és női NB I csoportok, csapatonként link + logó + név. */
export function parseHunbasketTeams(html: string, seenAt: string): TeamLogo[] {
  const out = new Map<string, TeamLogo>();
  for (const m of html.matchAll(/<img[^>]*src="(https:\/\/hunbasketimg\.webpont\.com\/art\/logo\/[^"]+)"[^>]*alt="([^"]+)"/g)) {
    const logo = m[1]!;
    const name = m[2]!.replace(/&amp;/g, '&').trim();
    if (isLogoUrl(logo) && name) out.set(name, { sport: 'basketball', name, logo, seenAt });
  }
  return [...out.values()];
}

/** DataProject (hvf-web.dataproject.com) versenyoldal: a meccsek csapatképei (title = csapatnév). */
export function parseDataprojectTeams(sport: SportId, html: string, seenAt: string): TeamLogo[] {
  const out = new Map<string, TeamLogo>();
  for (const m of html.matchAll(/<img[^>]*title="([^"]+)"[^>]*src="(https:\/\/images\.dataproject\.com\/hvf\/TeamLogo\/[^"]+)"/g)) {
    const name = m[1]!.replace(/&amp;/g, '&').trim();
    if (isLogoUrl(m[2]!)) out.set(name, { sport, name, logo: m[2]!, seenAt });
  }
  return [...out.values()];
}

/** A futás eseményeinek résztvevői, amelyeknél a forrás hivatalos logót adott (pl. az EHF klubok, ha épp játszanak). */
export function logosFromEvents(events: SportEvent[], seenAt: string): TeamLogo[] {
  const out: TeamLogo[] = [];
  for (const e of events) for (const p of e.participants) if (p.logo && isLogoUrl(p.logo) && !isUnreliableTeamLogo(p.logo)) out.push({ sport: e.sport, name: p.name, logo: p.logo, seenAt });
  return out;
}

export async function fetchTeamLogos(ctx: { now: Date; fetchText(url: string): Promise<string> }, slot: number): Promise<TeamLogo[]> {
  const n = TEAM_LEAGUES.length;
  const pick = Array.from({ length: Math.min(TEAM_LEAGUES_PER_RUN, n) }, (_, i) => TEAM_LEAGUES[(slot * TEAM_LEAGUES_PER_RUN + i) % n]!);
  const seenAt = ctx.now.toISOString();
  const res = await Promise.all(
    pick.map(async (l) => {
      try {
        if (l.kind === 'mlsz') return parseMlszTeams(await ctx.fetchText(l.path), seenAt);
        if (l.kind === 'dataproject') return parseDataprojectTeams(l.sport, await ctx.fetchText(l.path), seenAt);
        if (l.kind === 'hunbasket') return parseHunbasketTeams(await ctx.fetchText(l.path), seenAt);
        return parseEspnTeams(l.sport, JSON.parse(await ctx.fetchText(`https://site.api.espn.com/apis/site/v2/sports/${l.path}/teams`)) as EspnTeams, seenAt);
      } catch {
        return [];
      }
    }),
  );
  return res.flat();
}

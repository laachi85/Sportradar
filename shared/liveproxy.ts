/**
 * 12-18 Laachi: élő eredmények továbbítója azokhoz a forrásokhoz, amelyek a böngészőt nem engedik (CORS). Csak továbbad:
 * nem bontja a választ, nem ír D1-be; a Cloudflare 20 mp-ig gyorsítótárban tartja, így sok felhasználó is egy lekérés.
 */
export function liveUpstream(url: URL): string | null {
  const src = url.searchParams.get('src');
  if (src === 'ehf') return 'https://www.eurohandball.com/umbraco/api/livescoreapi/GetLiveScoreMatches/1069';
  if (src === 'uefa') {
    const ids = (url.searchParams.get('ids') ?? '').split(',').filter((x) => /^\d{4,10}$/.test(x));
    if (!ids.length || ids.length > 40) return null;
    return `https://match.uefa.com/v5/livescore?matchId=${[...new Set(ids)].sort().join(',')}`;
  }
  return null;
}

/** hunbasket.hu meccsoldal → állás és negyedek (csak a fejléc kis darabját nézzük, nem az egész oldalt). */
export function hunbasketScore(html: string): { score: [number, number] | null; quarters: string | null } {
  const i = html.indexOf('class="main-info-res"');
  const res = i >= 0 ? /^[^>]*>\s*(\d{1,3})\s*-\s*(\d{1,3})\s*</.exec(html.slice(i, i + 200)) : null;
  const j = html.indexOf('class="main-info-quarters"');
  const q = j >= 0 ? /^[^>]*>\s*\(([\d\s,-]+)\)/.exec(html.slice(j, j + 300)) : null;
  return { score: res ? [Number(res[1]), Number(res[2])] : null, quarters: q ? q[1]!.replace(/\s+/g, '') : null };
}

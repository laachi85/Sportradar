"""Ideiglenes: klubok hivatalos honlapjáról logójelöltek (GitHub Actions futón). Csak a nyitóoldal + a logónak jelölt képek."""
import json, re, sys, os, time, urllib.request, urllib.parse
from html.parser import HTMLParser
UA = {'User-Agent': 'Mozilla/5.0 (compatible; SportRadarLogoBot/1.0; +https://github.com/laachi85/sportradar)', 'Accept-Language': 'en,hu;q=0.8'}
def fetch(url, n=2):
    for t in range(n):
        try:
            r = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=25)
            return r.geturl(), r.headers.get('content-type', ''), r.read(3_000_000)
        except Exception as e:
            err = str(e); time.sleep(2)
    return None, None, err
class P(HTMLParser):
    def __init__(s):
        super().__init__(); s.c = []; s.stack = []; s.svg = None; s.depth = 0; s.inlogo = 0
    def handle_starttag(s, tag, a):
        a = dict(a); key = ' '.join(str(a.get(k, '')) for k in ('class', 'id', 'alt', 'src', 'href', 'title', 'aria-label', 'data-src')).lower()
        logo = 'logo' in key or 'brand' in key or 'crest' in key or 'cimer' in key or 'címer' in key or 'wappen' in key or 'emblem' in key
        s.stack.append(logo)
        if s.svg is not None:
            s.svg.append(s.get_starttag_text()); 
            if tag == 'svg': s.depth += 1
            return
        if tag == 'img':
            src = a.get('src') or a.get('data-src') or a.get('data-lazy-src')
            if src and (logo or any(s.stack[-4:])): s.c.append(('img', src))
            for ss in (a.get('srcset') or '').split(','):
                u = ss.strip().split(' ')[0]
                if u and (logo or any(s.stack[-4:])): s.c.append(('img', u))
        elif tag == 'link' and re.search(r'icon', a.get('rel', '') or '', re.I):
            s.c.append(('icon:' + (a.get('sizes') or '') + ':' + (a.get('type') or ''), a.get('href')))
        elif tag == 'meta' and (a.get('property') or a.get('name') or '').lower() in ('og:image', 'twitter:image'):
            s.c.append(('og', a.get('content')))
        elif tag == 'svg' and any(s.stack[-4:]):
            s.svg = [s.get_starttag_text()]; s.depth = 1
    def handle_startendtag(s, tag, a):
        s.handle_starttag(tag, a); s.handle_endtag(tag)
    def handle_endtag(s, tag):
        if s.stack: s.stack.pop()
        if s.svg is not None:
            s.svg.append(f'</{tag}>')
            if tag == 'svg':
                s.depth -= 1
                if s.depth == 0: s.c.append(('inline-svg', ''.join(s.svg))); s.svg = None
    def handle_data(s, d):
        if s.svg is not None: s.svg.append(d)
sites = json.load(open(sys.argv[1])); rest = json.load(open(sys.argv[2])); out = sys.argv[3]; os.makedirs(out, exist_ok=True)
def wd_sites(qids):
    if not qids: return []
    u = 'https://www.wikidata.org/w/api.php?' + urllib.parse.urlencode(dict(action='wbgetentities', ids='|'.join(qids[:40]), props='claims', format='json'))
    _, _, b = fetch(u)
    try: ents = json.loads(b)['entities']
    except Exception: return []
    res = []
    for e in ents.values():
        for c in e.get('claims', {}).get('P856', []):
            v = c.get('mainsnak', {}).get('datavalue', {}).get('value')
            if v: res.append(v)
    return res
report = []
for x in rest:
    rec = {**x, 'pages': [], 'saved': []}
    urls = [f'https://{d}/' for d in sites.get(x['name'], [])] + [f'https://www.{d}/' for d in sites.get(x['name'], []) if not d.startswith('www.')]
    urls += wd_sites(x.get('qids', []))
    seen_u = set(); n = 0
    for u in urls:
        final, ct, body = fetch(u)
        if not final or not isinstance(body, bytes) or 'html' not in (ct or ''):
            rec['pages'].append({'url': u, 'err': str(body)[:120]}); continue
        if final in seen_u: continue
        seen_u.add(final)
        p = P()
        try: p.feed(body.decode('utf-8', 'replace'))
        except Exception as e: pass
        rec['pages'].append({'url': u, 'final': final, 'n': len(p.c)})
        for kind, v in p.c[:40]:
            if n >= 8: break
            if kind == 'inline-svg':
                fn = f"{x['file'][:-4]}__{n}.svg"; open(os.path.join(out, fn), 'w').write(v); rec['saved'].append({'fn': fn, 'kind': kind, 'page': final}); n += 1; continue
            if not v or v.startswith('data:'): continue
            iu = urllib.parse.urljoin(final, v)
            if iu in seen_u: continue
            seen_u.add(iu)
            if kind.startswith('icon') and not ('svg' in kind or 'svg' in iu or re.search(r'1[5-9]\d|[2-9]\d\d', kind) or 'apple' in iu): continue
            fu, ct2, b2 = fetch(iu, 1)
            if not fu or not isinstance(b2, bytes): continue
            ext = 'svg' if ('svg' in (ct2 or '') or iu.lower().split('?')[0].endswith('.svg')) else 'png' if 'png' in (ct2 or '') else 'webp' if 'webp' in (ct2 or '') else None
            if not ext: continue
            fn = f"{x['file'][:-4]}__{n}.{ext}"; open(os.path.join(out, fn), 'wb').write(b2)
            rec['saved'].append({'fn': fn, 'kind': kind, 'url': iu, 'page': final}); n += 1
        if n >= 8: break
    report.append(rec); print(x['name'], len(rec['saved']), flush=True)
    json.dump(report, open(os.path.join(out, 'report.json'), 'w'), ensure_ascii=False, indent=1)

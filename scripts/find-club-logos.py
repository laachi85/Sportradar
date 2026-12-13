"""Ideiglenes: klublogók keresése a Wikidatán (P154) és a Wikipédiákon, GitHub Actions futón (a konténer IP-jét a Wikimedia korlátozza)."""
import json, re, sys, time, urllib.parse, urllib.request, os
UA = {'User-Agent': 'SportRadarLogoBot/1.0 (https://github.com/laachi85/sportradar; personal sports calendar)'}
SPORT_Q = {'handball': 'Q8418', 'volley': 'Q1734', 'basketball': 'Q5372', 'hockey': 'Q41466'}
WORD = {
 'handball': {'en':'handball','hu':'kézilabda','de':'Handball','fr':'handball','pl':'piłka ręczna','it':'pallamano','es':'balonmano','hr':'rukomet','ro':'handbal','cs':'házená','da':'håndbold','no':'håndball','sv':'handboll','pt':'andebol','sr':'рукомет','mk':'ракомет','sl':'rokomet'},
 'volley': {'en':'volleyball','hu':'röplabda','de':'Volleyball','fr':'volley-ball','pl':'siatkówka','it':'pallavolo','es':'voleibol','hr':'odbojka','ro':'volei','cs':'volejbal','pt':'voleibol','sr':'одбојка','mk':'одбојка','nl':'volleybal','tr':'voleybol'},
 'basketball': {'en':'basketball','hu':'kosárlabda','de':'Basketball','tr':'basketbol','fr':'basket-ball'},
 'hockey': {'en':'ice hockey','hu':'jégkorong','de':'Eishockey','cs':'hokej','ro':'hochei','sv':'ishockey'},
}
LOGO = re.compile(r'logo|crest|emblem|grb|herb|címer|cimer|wappen|emblema|escudo|stemma|znak|sigla', re.I)
NOT = re.compile(r'adidas|puma|jako|erima|kempa|errea|joma|umbro|nike|hummel|select|mikasa|molten|kappa|macron|kit_|flag|icon|commons-logo|wiki|edit|sponsor|league|liga|federation|szövetség', re.I)
def get(url, js=True, tries=5):
    for t in range(tries):
        try:
            r = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30).read()
            return json.loads(r) if js else r
        except Exception as e:
            time.sleep(3 + 5 * t)
    return None
def api(lang, **p):
    host = 'www.wikidata.org' if lang == 'wd' else ('commons.wikimedia.org' if lang == 'c' else f'{lang}.wikipedia.org')
    return get(f'https://{host}/w/api.php?' + urllib.parse.urlencode(dict(action='query', format='json', **p))) or {}
def wd_entities(ids):
    r = get('https://www.wikidata.org/w/api.php?' + urllib.parse.urlencode(dict(action='wbgetentities', ids='|'.join(ids), props='claims|labels|descriptions', languages='en|hu', format='json'))) or {}
    return r.get('entities', {})
def claim_vals(e, p):
    out = []
    for c in e.get('claims', {}).get(p, []):
        v = c.get('mainsnak', {}).get('datavalue', {}).get('value')
        if isinstance(v, dict) and 'id' in v: out.append(v['id'])
        elif isinstance(v, str): out.append(v)
    return out
SPORT_Q['volleyball'] = SPORT_Q['volley']; WORD['volleyball'] = WORD['volley']
need = json.load(open(sys.argv[1])); outdir = sys.argv[2]; os.makedirs(outdir, exist_ok=True)
report = []
for x in need:
    sp = x['sport']; rec = {**x, 'cands': []}
    items = {}  # qid -> (lang,title)
    pages = []
    for lang, w in WORD[sp].items():
        r = api(lang, list='search', srsearch=f"{x['name']} {w}", srlimit=2)
        for h in r.get('query', {}).get('search', [])[:2]:
            pages.append((lang, h['title']))
        time.sleep(0.3)
    # wikidata ids of pages
    for lang, t in pages:
        r = api(lang, titles=t, prop='pageprops', ppprop='wikibase_item', redirects=1)
        for p in r.get('query', {}).get('pages', {}).values():
            q = p.get('pageprops', {}).get('wikibase_item')
            if q and q not in items: items[q] = (lang, p.get('title'))
    ents = wd_entities(list(items)[:50]) if items else {}
    good = []
    for q, e in ents.items():
        sports = claim_vals(e, 'P641'); inst = claim_vals(e, 'P31')
        if SPORT_Q[sp] in sports or any(i in ('Q12973014','Q847017','Q476028','Q13393265','Q1478437') for i in inst) and SPORT_Q[sp] in sports + []:
            good.append(q)
        elif SPORT_Q[sp] in sports: good.append(q)
    for q in good:
        e = ents[q]; label = e.get('labels', {}).get('en', e.get('labels', {}).get('hu', {})).get('value')
        for f in claim_vals(e, 'P154'):
            rec['cands'].append({'src': 'wikidata', 'qid': q, 'label': label, 'file': 'File:' + f, 'repo': 'c'})
        # local non-free logos on the pages linked to this item
        lang, t = items[q]
        r = api(lang, titles=t, prop='images', imlimit=60)
        for p in r.get('query', {}).get('pages', {}).values():
            for i in p.get('images', []):
                if LOGO.search(i['title']) and not NOT.search(i['title']):
                    rec['cands'].append({'src': f'{lang}wiki', 'qid': q, 'label': label, 'file': i['title'], 'repo': lang})
    # download: prefer svg, then png
    def info(c):
        r = api(c['repo'], titles=c['file'], prop='imageinfo', iiprop='url|mime|size')
        for p in r.get('query', {}).get('pages', {}).values():
            ii = (p.get('imageinfo') or [{}])[0]; return ii
        return {}
    got = 0
    seen = set()
    for c in rec['cands']:
        if c['file'] in seen: continue
        seen.add(c['file'])
        ii = info(c); c.update({'url': ii.get('url'), 'mime': ii.get('mime'), 'w': ii.get('width'), 'h': ii.get('height')})
        if ii.get('mime') not in ('image/svg+xml', 'image/png'): continue
        b = get(ii['url'], js=False)
        if not b: continue
        ext = 'svg' if ii['mime'] == 'image/svg+xml' else 'png'
        fn = f"{x['file'][:-4]}__{got}.{ext}"; open(os.path.join(outdir, fn), 'wb').write(b); c['saved'] = fn; got += 1
        time.sleep(1)
        if got >= 3: break
    report.append(rec); print(x['name'], got, flush=True)
    json.dump(report, open(os.path.join(outdir, 'report.json'), 'w'), ensure_ascii=False, indent=1)
json.dump(report, open(os.path.join(outdir, 'report.json'), 'w'), ensure_ascii=False, indent=1)

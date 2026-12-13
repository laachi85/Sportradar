#!/usr/bin/env python3
"""
08:44 Laachi: a hiányzó csapatlogók pótlása két gyűjteményből (csak ahol a saját forrásainkban nincs logó):
- sportsdataverse/sdv-assets manifest/marks.csv: foci + európai kosár- és hokiligák. A hivatalos forrás URL-jét
  használjuk (ESPN), ha a host engedett; különben a gyűjtemény archív másolatát (DigitalOcean Spaces).
- JoseArroyave/football-logos (MIT): a magyar klubok SVG-i 128 px-es PNG-re raszterezve a public/logos/teams/hu mappába (ki kell vágni, 1,7 MB SVG helyett 0,4 MB).
Futtatás: python3 -I scripts/build-extra-teams.py <marks.csv> → public/data/teams-extra.json
"""
import csv, json, sys, os
LEAGUES = {
    'soccer': 'soccer',
    'euroleague': 'basketball', 'acb': 'basketball', 'bbl': 'basketball', 'lba': 'basketball', 'bnxt': 'basketball', 'aba': 'basketball', 'lkl': 'basketball',
    'shl': 'hockey', 'elh': 'hockey', 'magnus': 'hockey',
}
DIRECT = {'a.espncdn.com'}
rows = list(csv.DictReader(open(sys.argv[1], encoding='utf-8')))
best = {}
for r in rows:
    sport = LEAGUES.get(r['league'])
    if not sport or r['mark_type'] != 'logo' or r['valid_to']:
        continue
    host = r['url'].split('/')[2] if r['url'].startswith('https://') else ''
    logo = r['url'] if host in DIRECT else r['archive_url']
    if not logo.startswith('https://'):
        continue
    key = (sport, r['entity_name'])
    rank = 0 if r['variant'] == 'default' else 1
    if key not in best or rank < best[key][0]:
        best[key] = (rank, logo)
out = [{'sport': s, 'name': n, 'logo': l} for (s, n), (_, l) in sorted(best.items())]
# Kétes név kimarad: ha a src/lib/merge.ts clubKey-e szerint két különböző logójú csapat ugyanaz (pl. Barcelona: spanyol és ecuadori),
# az app nem tudná, melyik az igazi — inkább nincs logó, mint rossz.
import unicodedata, re, collections
CLUB = set('fc cf sc ac afc sk fk kc hc se tc club de the kk cd ssc vfb vfl tsg sv calcio rc ud sd ca bc csm'.split())
def ck(n):
    n = unicodedata.normalize('NFD', n); n = ''.join(c for c in n if not unicodedata.combining(c)).lower()
    return ' '.join(w for w in re.split('[^a-z0-9]+', n) if w and w not in CLUB)
logos = collections.defaultdict(set)
for t in out: logos[(t['sport'], ck(t['name']))].add(t['logo'])
amb = {k for k, v in logos.items() if len(v) > 1}
out = [t for t in out if (t['sport'], ck(t['name'])) not in amb]
print('kétes, kihagyva:', len(amb))
hu = os.path.join(os.path.dirname(__file__), '..', 'public', 'logos', 'teams', 'hu')
if os.path.isdir(hu):
    for f in sorted(os.listdir(hu)):
        if f.endswith('.png'):
            out.append({'sport': 'soccer', 'name': f[:-4].replace('_', ' '), 'logo': f'/logos/teams/hu/{f}'})
dst = os.path.join(os.path.dirname(__file__), '..', 'public', 'data', 'teams-extra.json')
os.makedirs(os.path.dirname(dst), exist_ok=True)
json.dump(out, open(dst, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(out), os.path.getsize(dst))

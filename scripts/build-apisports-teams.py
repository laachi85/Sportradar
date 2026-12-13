#!/usr/bin/env python3
"""
09:20 Laachi: logók gyűjteményből, hostonkénti engedélyezés nélkül. A kézi-, röplabda-, hoki- és kosárklubok logói az API-Sports
csapatlistáiból (v1.handball / volleyball / hockey / basketball.api-sports.io, ingyenes csomag: 2024-es vagy 2023-2024-es idény),
a képek a media.api-sports.io-ról a Workeren át jönnek (LOGO_HOSTS). Ligánként 1 lekérés, a napi 100-as keretből.
Lekérés: curl -H "x-apisports-key: $APISPORTS_KEY" "https://v1.<sport>.api-sports.io/teams?league=<id>&season=2024" -o <dir>/<sport>-<id>.json
Futtatás: python3 -I scripts/build-apisports-teams.py <dir> → public/data/teams-apisports.json
"""
import json, os, re, sys
src = sys.argv[1]
out, seen = [], set()
for f in sorted(os.listdir(src)):
    m = re.match(r'(handball|volleyball|hockey|basketball)-(\d+)\.json$', f)
    if not m:
        continue
    for t in json.load(open(os.path.join(src, f), encoding='utf-8')).get('response', []):
        logo = t.get('logo') or ''
        if not re.match(r'^https://media\.api-sports\.io/(handball|volley|hockey|basketball)/teams/\d+\.png$', logo) or t.get('national'):
            continue
        # A női csapatok neve „… W”: a TV-cím nem jelöli így, a klub logója ugyanaz.
        name = re.sub(r'\s+W$', '', t['name']).strip()
        key = (m.group(1), name.lower())
        if key in seen:
            continue
        seen.add(key)
        out.append({'sport': m.group(1), 'name': name, 'logo': logo})
# A magyar TV-címek teljes klubnevei, amelyek az API-Sports rövid nevéből nem ismerhetők fel (azonos logó).
ALIASES = {('basketball', 'Szolnoki Olaj'): ['Szolnoki Olajbányász'], ('hockey', 'Ferencvaros'): ['FTC'], ('handball', 'Ferencvaros'): ['FTC']}
for t in list(out):
    for a in ALIASES.get((t['sport'], t['name']), []):
        out.append({**t, 'name': a})
dst = os.path.join(os.path.dirname(__file__), '..', 'public', 'data', 'teams-apisports.json')
json.dump(out, open(dst, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'csapat →', dst)

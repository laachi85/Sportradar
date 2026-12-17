# SportiCal logó

- Forrás: `public/icons/logo.svg` (kézzel összerakott vektor: vastag, kerek végű vonalak + átlós színátmenet).
- Az eredeti (Laachi által adott) bitképhez illesztve: pixelegyezés 98,2% (IoU), átlagos színeltérés 1,5/255.
- Színátmenet: #00E0FE → #02EEE8 → #33F6B2 → #63F97C → #90FA48 → #B8FB17, háttér #000413.
- `build.py` állítja elő az összes ikont (`params4.json` a mért méretekkel); `fit2.py`/`fit3.py` az illesztés.
  Futtatás: `python3 build.py <kimeneti mappa>` (cairosvg kell).

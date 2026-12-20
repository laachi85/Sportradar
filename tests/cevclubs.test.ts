import { describe, expect, it } from 'vitest';
import { CEV_COMPETITIONS, CEV_RETRIES, cevclubs, cevClubEvents, cevStage, cevTeamName, isApiSportsCevDuplicate, isCevStageCovered, parseCevMatches, zonedLocalToUtc } from '../shared/adapters/cevclubs';
import type { SportEvent } from '../shared/types';
import { CEV_TEAM_LOGO } from '../shared/adapters/cevTeams';
import { existsSync } from 'node:fs';

/** A www-old.cev.eu CompetitionView-lap szerkezete (2026-12-17, ID=1947), két csoport, csoportonként egy meccs. */
const row = (cid: number, leg: number, m: number, f: Record<string, string>, team: [number, number], mid: number) => {
  const p = `ctl00_Content_Left_${cid}_userControl_RADLIST_Legs_ctrl${leg}_RADLIST_Matches_ctrl${m}`;
  return `<div id="${p}_div_match"><span id="${p}_LB_FederationMatchNumber" style="x">${f.code}</span>
  <span id="${p}_LB_DataOra" ><font color="#464646">${f.when}</font></span><span id="${p}_LB_GMT">Local Time</span>
  <span id="${p}_LB_Palasport" style="x">${f.venue}</span>
  <img id="${p}_Image2" src="../Modules/TeamLogos/Teams_WebLogo_32_32.aspx?ID=${team[0]}" align="middle" />
  <span id="${p}_Label2" style="x"><b>${f.home}</b></span><span id="${p}_LB_SetCasa"><b><font color="Red">${f.sh}</font></b></span><span id="${p}_LB_SetOspiti"><b><font color="Red">${f.sa}</font></b></span>
  <img id="${p}_Image3" src="../Modules/TeamLogos/Teams_WebLogo_32_32.aspx?ID=${team[1]}" align="middle" />
  <span id="${p}_Label4" style="x">${f.away}</span><a href='MatchPage.aspx?mID=${mid}&ID=1947&CID=${cid}&PID=1929'>x</a></div>`;
};
const HTML = `<input type="hidden" name="ctl00$Content_Left$HF_ChampionshipTextTotal" id="Content_Left_HF_ChampionshipTextTotal" value="Pool APool B" />
<span id="ctl00_Content_Left_13330_userControl_RADLIST_Legs_ctrl2_LB_LegName" ><b>Leg 2</b></span>
${row(13330, 2, 0, { code: 'CLVM 23', when: '06/01/2027 19:00', venue: 'National Athletic Center Makis Liougas GLYFADA', home: 'Panathinaikos ATHENS', away: 'BERLIN Recycling Volleys', sh: '0', sa: '0' }, [14531, 14478], 87367)}
<span id="ctl00_Content_Left_13333_userControl_RADLIST_Legs_ctrl0_LB_LegName" style="font-size:12px;">Leg 1</span>
${row(13333, 0, 0, { code: 'CLVM 7', when: '10/12/2026 20:30', venue: 'UTE Volleyball Sporthall BUDAPEST', home: 'UTE BUDAPEST', away: 'Galatasaray Madeş ISTANBUL', sh: '1', sa: '3' }, [99999, 14632], 87300)}`;

describe('CEV klubkupák (www-old.cev.eu)', () => {
  it('meccsek, csoport és forduló, helyi idő → UTC', () => {
    const ms = parseCevMatches(HTML);
    expect(ms).toHaveLength(2);
    const ev = cevClubEvents(CEV_COMPETITIONS[0]!, ms, new Date('2026-12-17T07:00:00Z'));
    const pao = ev.find((e) => e.name.includes('Panathinaikos'))!;
    // Görög csapat otthon: athéni idő (UTC+2).
    expect(pao.start).toBe('2027-01-06T17:00:00.000Z');
    expect(pao.country).toBe('GRE');
    expect(pao.name).toBe('Bajnokok Ligája · Csoportkör, A csoport, 2. forduló: Panathinaikos Athens – Berlin Recycling Volleys');
    expect(pao.id).toBe('cevclubs:1947:87367');
    expect(pao.series).toBe('cev-cl');
    const ute = ev.find((e) => e.name.includes('UTE'))!;
    // Ismeretlen csapat: közép-európai idő; 3 nyert szett: vége.
    expect(ute.start).toBe('2026-12-10T19:30:00.000Z');
    expect(ute.status).toBe('finished');
    expect(ute.name).toContain('B csoport, 1. forduló: UTE Budapest – Galatasaray Madeş Istanbul');
  });

  it('kupakörök és nevek', () => {
    expect(cevStage('16th Finals', 'Home Matches')).toBe('1/16-os döntő, 1. mérkőzés');
    expect(cevStage('8th Finals', 'Away Matches')).toBe('Nyolcaddöntő, visszavágó');
    expect(cevStage('4th Finals', 'Golden Set')).toBe('Negyeddöntő, aranyszett');
    expect(cevTeamName('Maccabi Yeadim TEL-AVIV')).toBe('Maccabi Yeadim Tel-Aviv');
    expect(cevTeamName('KHG KNRC KAPOSVAR')).toBe('KHG KNRC Kaposvar');
    expect(cevTeamName('Virtus LE Cannet')).toBe('Virtus Le Cannet');
    expect(zonedLocalToUtc('2027-07-01', '20:00', 'Europe/Lisbon')).toBe('2027-07-01T19:00:00.000Z');
  });

  it('az API-Sports BL-meccse és a CEV-naptár lefedett szakasza kiesik', () => {
    const off = cevClubEvents(CEV_COMPETITIONS[0]!, parseCevMatches(HTML), new Date('2026-12-17T07:00:00Z'));
    const api = { source: 'apisports', series: 'cev-cl' } as SportEvent;
    expect(isApiSportsCevDuplicate(api, off)).toBe(true);
    expect(isApiSportsCevDuplicate({ ...api, series: 'hun-vb-men' }, off)).toBe(false);
    const stage = { source: 'cev', allDay: true, series: 'cev-cl', name: 'Röplabda Bajnokok Ligája (férfi, Final Four)', start: '2027-01-05T23:00:00.000Z', end: '2027-01-07T23:00:00.000Z' } as SportEvent;
    expect(isCevStageCovered(stage, off)).toBe(true);
    expect(isCevStageCovered({ ...stage, name: 'Röplabda Bajnokok Ligája (női, Final Four)' }, off)).toBe(false);
    expect(isCevStageCovered({ ...stage, start: '2027-05-14T22:00:00.000Z', end: '2027-05-15T22:00:00.000Z' }, off)).toBe(false);
  });

  it('minden csapatlogó-fájl létezik, a Berlin logót kap', () => {
    for (const f of Object.values(CEV_TEAM_LOGO)) expect(existsSync(`public${f}`), f).toBe(true);
    const ev = cevClubEvents(CEV_COMPETITIONS[0]!, parseCevMatches(HTML), new Date('2026-12-17T07:00:00Z'));
    expect(ev.find((e) => e.name.includes('Panathinaikos'))!.participants[1]!.logo).toBe(CEV_TEAM_LOGO['14478']);
  });
});

describe('CEV klubkupák: 503 (12-19 óta a kérések kb. fele)', () => {
  it('a 503-as lapot újrapróbálja, a végleg sikertelen verseny kimarad, a többi megjön', async () => {
    const html = HTML;
    const seen = new Map<string, number>();
    const ctx = {
      now: new Date('2026-12-17T10:00:00Z'),
      async fetchText(url: string) {
        const n = (seen.get(url) ?? 0) + 1;
        seen.set(url, n);
        if (/ID=1948/.test(url)) throw new Error('HTTP 503: www-old.cev.eu'); // ez a verseny végig hibás
        if (n === 1) throw new Error('HTTP 503: www-old.cev.eu'); // a többi elsőre hibás, másodikra jó
        return html;
      },
      async fetchBytes(): Promise<ArrayBuffer> {
        throw new Error('nem kell');
      },
    };
    const evs = await cevclubs.run(ctx);
    expect(evs.length).toBeGreaterThan(0);
    const total = [...seen.values()].reduce((a, b) => a + b, 0);
    expect(total).toBe(6 + CEV_RETRIES); // keret: 6 lap + legfeljebb CEV_RETRIES újrapróba
  });
});

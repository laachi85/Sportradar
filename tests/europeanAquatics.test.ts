import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import {
  clubSeasonCode,
  eaCalendarEvents,
  eaChampName,
  EA_LOCAL_LOGO,
  eaLogo,
  eaCity,
  eaMatchEvents,
  eaStage,
  eaStart,
  eaTeam,
  europeanAquatics,
  type EaCalendarRow,
  type EaMatch,
} from '../shared/adapters/europeanAquatics';

const NOW = new Date('2026-12-13T21:00:00Z');

const match = (o: Partial<EaMatch>): EaMatch => ({
  OraCatCode: 'ASM',
  OraGaraCode: '1',
  OraTurCode: 'A06',
  OraTeamCodeA: 'FTC',
  OraTeamNameA: 'FTC TELEKOM WATERPOLO',
  OraTeamCodeB: 'CNM',
  OraTeamNameB: 'CN MARSEILLE',
  OraStatus: 0,
  OraMatchDate: '16/12/2026',
  OraVenue: 'Budapest, HUN',
  OraMatchDescrEng: 'Group Stage Group D ',
  TimeZone: '+01:00:00.00',
  OraTime: null,
  OraDescr: '16/12 - 20:30',
  ...o,
});

const cal = (o: Partial<EaCalendarRow>): EaCalendarRow => ({
  ID: 1,
  Nome: 'European Short Course Swimming Championships 2027',
  StartDate: '2027-12-07',
  EndDate: '2027-12-12',
  Disciplina: 'SWIMMING',
  Citta: 'Basel',
  ISO: 'SUI',
  CodTipoCalendario: 'LEN',
  IDTipoCompetizone: 0,
  TBDVanue: -1,
  TBDData: 0,
  ...o,
});

describe('European Aquatics', () => {
  it('idénykód júliustól vált', () => {
    expect(clubSeasonCode(NOW)).toBe('EACLUB27');
    expect(clubSeasonCode(new Date('2027-03-01T00:00:00Z'))).toBe('EACLUB27');
    expect(clubSeasonCode(new Date('2027-07-01T00:00:00Z'))).toBe('EACLUB28');
  });

  it('szakasznevek magyarul', () => {
    expect(eaStage('Group Stage Group D ')).toBe('Csoportkör, D csoport');
    expect(eaStage('Group Stage')).toBe('Csoportkör');
    expect(eaStage('Quarter Finals - 1st match')).toBe('Negyeddöntő, 1. mérkőzés');
    expect(eaStage('Qualification 2')).toBe('Selejtező, 2. kör');
    expect(eaStage(null)).toBe('');
  });

  it('kezdés a helyszín időzónájából UTC-be', () => {
    expect(eaStart(match({}))).toEqual({ date: '2026-12-16', start: '2026-12-16T19:30:00.000Z' });
    expect(eaStart(match({ OraDescr: '16/12', OraTime: null }))).toEqual({ date: '2026-12-16', start: null });
    expect(eaStart(match({ OraMatchDate: 'x' }))).toBeNull();
  });

  it('csapatnév: rövidítések nagybetűvel', () => {
    expect(eaTeam('FTC TELEKOM WATERPOLO')).toBe('FTC Telekom Waterpolo');
    expect(eaTeam('CSA STEAUA BUCHAREST')).toBe('CSA Steaua Bucharest');
    expect(eaTeam('PRO RECCO-GENOVA')).toBe('Pro Recco-Genova');
  });

  it('FTC–Marseille BL-meccs', () => {
    const [e, ...rest] = eaMatchEvents([match({}), match({ OraMatchDate: '01/10/2026', OraDescr: '01/10 - 18:00' })], 'EACLUB27', NOW);
    expect(rest).toHaveLength(0); // a 3 napnál régebbi kimarad
    expect(e).toMatchObject({
      id: 'ea:EACLUB27:ASM:1:A06:FTC-CNM',
      sport: 'waterpolo',
      series: 'ea-wp-cl',
      start: '2026-12-16T19:30:00.000Z',
      venue: 'Budapest',
      country: 'HUN',
      featured: true,
    });
    expect(e!.name).toContain('Férfi vízilabda BL');
    expect(e!.name).toContain('FTC Telekom Waterpolo – CN Marseille');
    // 12-16: a klublogó a klub saját, nagyobb hivatalos logója, ha megvan; különben az időmérő 53 px-es képe.
    expect(e!.participants.map((p) => p.logo)).toEqual([
      '/logos/teams/wp/ftc.png',
      'https://ea.microplustimingservices.com/EAWPClubs2027/assets/img/flags_club/ASM/CNM.png',
    ]);
  });

  it('saját klublogók: minden fájl létezik, a BVSC női csapata (ZUG) is megkapja', () => {
    for (const f of Object.values(EA_LOCAL_LOGO)) expect(existsSync(`public/logos/teams/wp/${f}`), f).toBe(true);
    expect(eaLogo('EACLUB27', 'ASF', 'ZUG')).toBe('/logos/teams/wp/bvsc.svg');
    expect(eaLogo('EACLUB27', 'ASF', 'RAP')).toBe('/logos/teams/wp/rap.png');
  });

  it('bajnokságnevek', () => {
    expect(eaChampName({ Nome: 'Junior Diving Championships 2027', Disciplina: 'DIVING' })).toBe('Junior műugró-Eb');
    expect(eaChampName({ Nome: 'European Water Polo Championship U18 Women Division 1', Disciplina: 'WATER POLO' })).toBe('U18-as női vízilabda-Eb, 1. divízió');
    expect(eaChampName({ Nome: 'European Short Course Swimming Championships 2027', Disciplina: 'SWIMMING' })).toBe('Rövidpályás úszó-Eb');
    expect(eaChampName({ Nome: 'x', Disciplina: 'MASTERS' })).toBeNull();
  });

  it('város: irányítószám le, nagybetűs → kisbetűs, országnév = még nincs város', () => {
    expect(eaCity('00185 ROMA')).toBe('Roma');
    expect(eaCity('Puerto de la Cruz')).toBe('Puerto de la Cruz');
    expect(eaCity('Greece')).toBeNull();
    expect(eaCity('')).toBeNull();
  });

  it('naptár: saját Eb-k igen, klubtorna/masters/helykitöltős kupaforduló nem', () => {
    const ev = eaCalendarEvents(
      [
        cal({}),
        cal({ ID: 2, Nome: 'Champions League Men 2026/2027 – Group Stage - 6th', Disciplina: 'WATER POLO' }),
        cal({ ID: 3, Nome: 'European Aquatics Masters Championships 2027', Disciplina: 'SWIMMING' }),
        cal({ ID: 4, Nome: 'Open Water Swimming Cup Leg 1 2027', Disciplina: 'OPEN WATER SWIMMING', StartDate: '2027-04-18', EndDate: '2027-04-18', TBDData: -1 }),
        cal({ ID: 5, Nome: 'Open Water Swimming Cup Leg 2 2027', Disciplina: 'OPEN WATER SWIMMING', StartDate: '2027-09-05', EndDate: '2027-09-06', Citta: 'Tenero' }),
        cal({ ID: 6, Nome: 'Diving Championships 2025', Disciplina: 'DIVING', StartDate: '2025-06-01', EndDate: '2025-06-05' }),
        cal({ ID: 7, Nome: 'European Water Polo Championship U16 Women', Disciplina: 'WATER POLO', Citta: 'Greece', ISO: 'GRE' }),
        cal({ ID: 8, Nome: 'Diving Championships 2027', CodTipoCalendario: 'FED' }),
      ],
      NOW,
    );
    expect(ev.map((e) => [e.id, e.series, e.name, e.venue, e.featured])).toEqual([
      ['ea:cal:1', 'ea-swimming', 'Rövidpályás úszó-Eb', 'Basel', true],
      ['ea:cal:5', 'ea-openwater', 'Nyílt vízi Európa-kupa, 2. forduló', 'Tenero', false],
      ['ea:cal:7', 'ea-wp-youth', 'U16-os női vízilabda-Eb', null, false],
    ]);
  });

  it('bármely lekérés hibája az egész futást hibássá teszi', async () => {
    const ok = (url: string) =>
      url.endsWith('/site/token')
        ? JSON.stringify({ data: { token: 't' } })
        : url.includes('/get/schedule/')
          ? JSON.stringify({ Schedule: [match({})] })
          : JSON.stringify({ WsEventiAll: [cal({})] });
    const good = await europeanAquatics.run({ now: NOW, fetchText: async (u) => ok(u) });
    expect(good.map((e) => e.id).sort()).toEqual(['ea:EACLUB27:ASM:1:A06:FTC-CNM', 'ea:cal:1']);
    await expect(
      europeanAquatics.run({
        now: NOW,
        fetchText: async (u) => {
          if (u.includes('AnnoStr=2027')) throw new Error('503');
          return ok(u);
        },
      }),
    ).rejects.toThrow(/naptár 2027/);
  });
});

/** Téli sport szakága. A TV-cím első szava és a hivatalos sorozat ugyanarra a kulcsra képeződik. */
export type WinterDiscipline = 'alpine' | 'crosscountry' | 'skijump' | 'nordic' | 'luge' | 'bob' | 'snowboard' | 'freestyle';

const BY_TITLE: [RegExp, WinterDiscipline][] = [
  [/^Alpesi sí/i, 'alpine'],
  [/^Sífutás/i, 'crosscountry'],
  [/^Síugrás/i, 'skijump'],
  [/^Északi összetett/i, 'nordic'],
  [/^Szánkó/i, 'luge'],
  [/^(Bob|Szkeleton)(?=[:\s,]|$)/i, 'bob'],
  [/^Snowboard/i, 'snowboard'],
  [/^(Síakrobatika|Freestyle)/i, 'freestyle'],
];

const BY_SERIES: Record<string, WinterDiscipline> = {
  'fis-al': 'alpine', 'fis-cc': 'crosscountry', 'fis-jp': 'skijump', 'fis-nk': 'nordic', 'fis-sb': 'snowboard', 'fis-fs': 'freestyle', fil: 'luge', ibsf: 'bob', 'ibsf-ec': 'bob',
};

/** A cím elejéből a szakág („Szánkó: Világkupa…” → luge), vagy null, ha nem egyértelmű. */
export function winterDiscipline(title: string): WinterDiscipline | null {
  const t = title.trim();
  for (const [re, d] of BY_TITLE) if (re.test(t)) return d;
  return null;
}

/** Egy esemény szakága: a sorozat a pontosabb, különben a név. */
export function eventDiscipline(series: string | null | undefined, name: string): WinterDiscipline | null {
  return (series && BY_SERIES[series]) || winterDiscipline(name);
}

/** Bobon belül: szkeleton vagy bob (név vagy TV-cím alapján), null, ha nem derül ki. */
export function sledKind(name: string): 'skeleton' | 'bob' | null {
  const sk = /szkeleton|skeleton/i.test(name);
  const bob = /\bbob|monobob|kettesbob|négyesbob/i.test(name);
  return sk === bob ? null : sk ? 'skeleton' : 'bob';
}

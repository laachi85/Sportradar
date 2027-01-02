import { bridge } from './mode';

/**
 * Az Otthon launcherbe bekötött csatornák: a SportiCal csatornaneve → a csatorna jele ott (ui/Live.kt, `logo`).
 * Az M4 és a Duna a launcherben játszik le, a többinél a launcher átvált a boxra.
 */
const OTTHON: Record<string, string> = {
  'M4 Sport': 'm4',
  'M4 Sport+': 'm4plus',
  Duna: 'duna',
  'Duna World': 'dunaworld',
  'Eurosport 1': 'eurosport1',
  'Eurosport 2': 'eurosport2',
  Sport1: 'sport1',
  Sport2: 'sport2',
  'Spíler1 TV': 'spiler1',
  'Spíler2 TV': 'spiler2',
  Arena4: 'arena4',
  Match4: 'match4',
};

export const otthonId = (channel: string): string | null => (Object.hasOwn(OTTHON, channel) ? OTTHON[channel]! : null);

/** Meg tudja-e nyitni ez a tévé a csatornákat: kell hozzá az új SportiCal APK és az új Otthon. */
export function canWatch(): boolean {
  const b = bridge();
  return typeof b?.canWatch === 'function' && typeof b.watch === 'function' && b.canWatch();
}

export function watch(channel: string): void {
  const id = otthonId(channel);
  if (id) bridge()?.watch?.(id);
}

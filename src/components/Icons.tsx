import type { SportId } from '../../shared/types';

/** Egyvonalas ikonok 24×24-es rácson. A sportág így színe nélkül is felismerhető (nem csak színnel jelölünk). */
const SPORT_PATHS: Record<SportId, string> = {
  motorsport: 'M5 21V4m0 0h12l-2 4 2 4H5M9 4v8m4-8v8',
  tennis: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-6.4 2.6a9 9 0 0 1 0 12.8m12.8-12.8a9 9 0 0 0 0 12.8',
  athletics: 'M14 4.5a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0ZM7 21l3-6 3 2v5m-6-11 4-3 3 2 2 3h3M10 15l1-5',
  swimming: 'M2 18c2 0 2-1.5 4-1.5S8 18 10 18s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5M6 13l4-3 3 2 3-3m-1-4a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0Z',
  waterpolo: 'M12 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12Zm-6 6h12M12 3c2 2 2 10 0 12M2 20c2 0 2-1.5 4-1.5S8 20 10 20s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5',
  winter: 'M12 2v20M4.5 6.5l15 11m0-11-15 11M9 4l3 2 3-2M9 20l3-2 3 2',
  biathlon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm0 4a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z',
  figureskating: 'M4 17h14a2 2 0 0 0 2-2v-1l-6-2V5H8v9l-4 1v2Zm-1 3h17',
  speedskating: 'M15 4.5a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0ZM4 12l5-3 4 1 3 3h4M9 9l-1 5 4 2-1 4M3 21h18',
  multisport: 'M7 8a3 3 0 1 0 0 .01M17 8a3 3 0 1 0 0 .01M12 14a3 3 0 1 0 0 .01',
};

export function SportIcon({ sport, size = 20 }: { sport: SportId; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={SPORT_PATHS[sport]} />
    </svg>
  );
}

const UI_PATHS = {
  home: 'M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1v-9Z',
  calendar: 'M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6Zm0 4h16M8 2v4m8-4v4',
  sports: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-9 9h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18',
  star: 'm12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9L12 3Z',
  settings: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm7.4 3a7.4 7.4 0 0 0-.1-1.3l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2.2-1.3L14.4 2h-4l-.4 2.4a7.6 7.6 0 0 0-2.2 1.3l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.6l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2.2 1.3l.4 2.4h4l.4-2.4a7.6 7.6 0 0 0 2.2-1.3l2.4 1 2-3.4-2-1.6c.1-.4.1-.9.1-1.3Z',
  tv: 'M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Zm5 15h8M9 2l3 3 3-3',
  pin: 'M12 21s-7-6.1-7-11.5A7 7 0 0 1 19 9.5C19 14.9 12 21 12 21Zm0-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  chevronLeft: 'm15 18-6-6 6-6',
  chevronRight: 'm9 18 6-6-6-6',
  close: 'M6 6l12 12M18 6 6 18',
  external: 'M14 4h6v6m0-6L10 14M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5',
  refresh: 'M20 11a8 8 0 0 0-14.9-3.5M4 4v4h4m-4 5a8 8 0 0 0 14.9 3.5M20 20v-4h-4',
  offline: 'M2 2l20 20M8.5 16.5a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 4.2-2.6M19 12.9a10 10 0 0 0-2.4-1.7M2 8.8a15 15 0 0 1 4.3-2.7M22 8.8a15 15 0 0 0-10-3.8M12 20h.01',
  warning: 'M12 4 2.5 20h19L12 4Zm0 6v4m0 3h.01',
} as const;

export type UiIconName = keyof typeof UI_PATHS;

export function UiIcon({ name, size = 22, filled = false }: { name: UiIconName; size?: number; filled?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={UI_PATHS[name]} />
    </svg>
  );
}

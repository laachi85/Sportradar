import { type WinterDiscipline, sledKind, winterDiscipline } from '../../shared/winter';
/** Sportág-ikonok: Tabler Icons (MIT) és saját rajz ugyanabban a stílusban (24-es rács, 2-es vonal, kerek végek). */
/** 12-13 15:00 Laachi: a saját rajzok Tabler-stílusban újrarajzolva; motorsport (helmet), krikett (cricket) és öttusa (pentagon-number-5) azóta Tabler-ikon. */
export const OWN_DRAWN = ["alpine", "badminton", "biathlon", "climbing", "combat", "crosscountry", "diving", "hockey", "rowing", "rugby", "sled", "speedskating", "squash", "surfing", "taekwondo", "triathlon", "padel", "fieldhockey"] as const;
export const SPORT_ICONS: Record<string, string[]> = {
 "surfing": [
  "M13 4a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
  "M14 7l-2 5l3 2l-1 3",
  "M12 12l-3 2.5",
  "M8 9l5 -2l3 3l2.5 -1",
  "M3 17.5c6 1.5 12 1 17 -2",
  "M3 21c1.5 -1 3 -1 4.5 0s3 1 4.5 0s3 -1 4.5 0s3 1 4.5 0"
 ],
 "motorsport": [
  "M12 4a9 9 0 0 1 5.656 16h-11.312a9 9 0 0 1 5.656 -16",
  "M20 9h-8.8a1 1 0 0 0 -.968 1.246c.507 2 1.596 3.418 3.268 4.254c2 1 4.333 1.5 7 1.5"
 ],
 "motogp": [
  "M2 16a3 3 0 1 0 6 0a3 3 0 1 0 -6 0",
  "M16 16a3 3 0 1 0 6 0a3 3 0 1 0 -6 0",
  "M7.5 14h5l4 -4h-10.5m1.5 4l4 -4",
  "M13 6h2l1.5 3l2 4"
 ],
 "tennis": [
  "M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0",
  "M6 5.3a9 9 0 0 1 0 13.4",
  "M18 5.3a9 9 0 0 0 0 13.4"
 ],
 "athletics": [
  "M11.007 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
  "M4 17l5 1l.75 -1.5",
  "M15 21v-4l-4 -3l1 -6",
  "M7 12v-3l5 -1l3 3l3 1"
 ],
 "swimming": [
  "M14 8a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
  "M6 11l4 -2l3.5 3l-1.5 2",
  "M3 16.75a2.4 2.4 0 0 0 1 .25a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1a2.4 2.4 0 0 0 1 -.25"
 ],
 "waterpolo": [
  "M5 8l3 4l5 1l7 -1",
  "M3 18.75a2.4 2.4 0 0 0 1 .25a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1a2.4 2.4 0 0 0 1 -.25",
  "M12 16l1 -3",
  "M11.007 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
  "M5.007 3.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0"
 ],
 "snowboard": [
  "M15 4a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
  "M7 19l4 -2.5l-.5 -1.5",
  "M16 21l-1 -6l-4.5 -3l3.5 -6",
  "M7 9l1.5 -3h5.5l2 4l3 1",
  "M3 17c.399 1.154 .899 1.805 1.5 1.951c6 1.464 10.772 2.262 13.5 2.927c1.333 .325 2.333 0 3 -.976"
 ],
 "skijump": [
  "M17 17.5l-5 -4.5v-6l5 4",
  "M7 17.5l5 -4.5",
  "M15.103 21.58l6.762 -14.502a2 2 0 0 0 -.968 -2.657",
  "M8.897 21.58l-6.762 -14.503a2 2 0 0 1 .968 -2.657",
  "M7 11l5 -4",
  "M10.007 4a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"
 ],
 "biathlon": [
  "M10 4a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
  "M11.5 7l-2 5l3 3v3",
  "M9.5 12l-2.5 3l-3 3",
  "M6 9l5.5 -2l2.5 3l2 1",
  "M16 11l-.5 7",
  "M6 9l-2.5 9",
  "M2 20h15a2 2 0 0 0 2 -2",
  "M19.5 5.5m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0",
  "M19.5 5.5h.01"
 ],
 "figureskating": [
  "M5.905 5h3.418a1 1 0 0 1 .928 .629l1.143 2.856a3 3 0 0 0 2.207 1.83l4.717 .926a2.084 2.084 0 0 1 1.682 2.045v.714a1 1 0 0 1 -1 1h-13.895a1 1 0 0 1 -1 -1.1l.8 -8a1 1 0 0 1 1 -.9",
  "M3 19h17a1 1 0 0 0 1 -1",
  "M9 15v4",
  "M15 15v4"
 ],
 "soccer": [
  "M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0",
  "M12 7l4.76 3.45l-1.76 5.55h-6l-1.76 -5.55l4.76 -3.45",
  "M12 7v-4m3 13l2.5 3m-.74 -8.55l3.74 -1.45m-11.44 7.05l-2.56 2.95m.74 -8.55l-3.74 -1.45"
 ],
 "handball": [
  "M13 21l3.5 -2l-4.5 -4l2 -4.5",
  "M5 7l4 3l5 .5l4 2.5l2.5 3",
  "M4 20l5 -1l1.5 -2",
  "M13.007 8a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
  "M6.007 3.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0"
 ],
 "basketball": [
  "M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0",
  "M5.65 5.65l12.7 12.7",
  "M5.65 18.35l12.7 -12.7",
  "M12 3a9 9 0 0 0 9 9",
  "M3 12a9 9 0 0 1 9 9"
 ],
 "volleyball": [
  "M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0",
  "M12 12a8 8 0 0 0 8 4",
  "M7.5 13.5a12 12 0 0 0 8.5 6.5",
  "M12 12a8 8 0 0 0 -7.464 4.928",
  "M12.951 7.353a12 12 0 0 0 -9.88 4.111",
  "M12 12a8 8 0 0 0 -.536 -8.928",
  "M15.549 15.147a12 12 0 0 0 1.38 -10.611"
 ],
 "americanfootball": [
  "M15 9l-6 6",
  "M10 12l2 2",
  "M12 10l2 2",
  "M8 21a5 5 0 0 0 -5 -5",
  "M16 3c-7.18 0 -13 5.82 -13 13a5 5 0 0 0 5 5c7.18 0 13 -5.82 13 -13a5 5 0 0 0 -5 -5",
  "M16 3a5 5 0 0 0 5 5"
 ],
 "rugby": [
  "M6 21v-12",
  "M18 21v-12",
  "M6 14h12",
  "M8.5 10.5c0 -3.5 2.5 -7 7 -7c0 3.5 -2.5 7 -7 7z",
  "M10.5 8.5l3 -3"
 ],
 "baseball": [
  "M5.636 18.364a9 9 0 1 0 12.728 -12.728a9 9 0 0 0 -12.728 12.728",
  "M12.495 3.02a9 9 0 0 1 -9.475 9.475",
  "M20.98 11.505a9 9 0 0 0 -9.475 9.475",
  "M9 9l2 2",
  "M13 13l2 2",
  "M11 7l2 1",
  "M7 11l1 2",
  "M16 11l1 2",
  "M11 16l2 1"
 ],
 "golf": [
  "M12 18v-15l7 4l-7 4",
  "M9 17.67c-.62 .36 -1 .82 -1 1.33c0 1.1 1.8 2 4 2s4 -.9 4 -2c0 -.5 -.38 -.97 -1 -1.33"
 ],
 "cycling": [
  "M2 18a3 3 0 1 0 6 0a3 3 0 0 0 -6 0",
  "M16 18a3 3 0 1 0 6 0a3 3 0 0 0 -6 0",
  "M12 19v-4l-3 -3l5 -4l2 3h3",
  "M13.007 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"
 ],
 "judo": [
  "M3 9l4.5 1l3 2.5",
  "M13 21v-8l3 -5.5",
  "M8 4.5l4 2l4 1l4 3.5l-2 3.5",
  "M15.007 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"
 ],
 "fencing": [
  "M21 3v5l-11 9l-4 4l-3 -3l4 -4l9 -11l5 0",
  "M5 13l6 6",
  "M14.32 17.32l3.68 3.68l3 -3l-3.365 -3.365",
  "M10 5.5l-2 -2.5h-5v5l3 2.5"
 ],
 "darts": [
  "M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0",
  "M12 7a5 5 0 1 0 5 5",
  "M13 3.055a9 9 0 1 0 7.941 7.945",
  "M15 6v3h3l3 -3h-3v-3l-3 3",
  "M15 9l-3 3"
 ],
 "snooker": [
  "M10 10a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
  "M10 14a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
  "M4 12a8 8 0 1 0 16 0a8 8 0 1 0 -16 0"
 ],
 "gymnastics": [
  "M5 7a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
  "M13 21l1 -9l7 -6",
  "M3 11h6l5 1",
  "M11.5 8.5l4.5 -3.5"
 ],
 "canoe": [
  "M6.414 6.414a2 2 0 0 0 0 -2.828l-1.414 -1.414l-2.828 2.828l1.414 1.414a2 2 0 0 0 2.828 0",
  "M17.586 17.586a2 2 0 0 0 0 2.828l1.414 1.414l2.828 -2.828l-1.414 -1.414a2 2 0 0 0 -2.828 0",
  "M6.5 6.5l11 11",
  "M22 2.5c-9.983 2.601 -17.627 7.952 -20 19.5c9.983 -2.601 17.627 -7.952 20 -19.5",
  "M6.5 12.5l5 5",
  "M12.5 6.5l5 5"
 ],
 "tabletennis": [
  "M12.718 20.713a7.64 7.64 0 0 1 -7.48 -12.755l.72 -.72a7.643 7.643 0 0 1 9.105 -1.283l2.387 -2.345a2.08 2.08 0 0 1 3.057 2.815l-.116 .126l-2.346 2.387a7.644 7.644 0 0 1 -1.052 8.864",
  "M11 18a3 3 0 1 0 6 0a3 3 0 1 0 -6 0",
  "M9.3 5.3l9.4 9.4"
 ],
 "weightlifting": [
  "M2 12h1",
  "M6 8h-2a1 1 0 0 0 -1 1v6a1 1 0 0 0 1 1h2",
  "M6 7v10a1 1 0 0 0 1 1h1a1 1 0 0 0 1 -1v-10a1 1 0 0 0 -1 -1h-1a1 1 0 0 0 -1 1",
  "M9 12h6",
  "M15 7v10a1 1 0 0 0 1 1h1a1 1 0 0 0 1 -1v-10a1 1 0 0 0 -1 -1h-1a1 1 0 0 0 -1 1",
  "M18 8h2a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-2",
  "M22 12h-1"
 ],
 "equestrian": [
  "M7 10l-.85 8.507a1.357 1.357 0 0 0 1.35 1.493h.146a2 2 0 0 0 1.857 -1.257l.994 -2.486a2 2 0 0 1 1.857 -1.257h1.292a2 2 0 0 1 1.857 1.257l.994 2.486a2 2 0 0 0 1.857 1.257h.146a1.37 1.37 0 0 0 1.364 -1.494l-.864 -9.506h-8c0 -3 -3 -5 -6 -5l-3 6l2 2l3 -2",
  "M22 14v-2a3 3 0 0 0 -3 -3"
 ],
 "archery": [
  "M14 7v3h3l3 -3h-3v-3l-3 3",
  "M14 10l-9 9",
  "M5 15v4h4"
 ],
 "triathlon": [
  "M5 15m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0",
  "M19 15m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0",
  "M12 16v-4l-3 -3l5 -4l2 3h3",
  "M15 4a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
  "M3 21c1.5 -1 3 -1 4.5 0s3 1 4.5 0s3 -1 4.5 0s3 1 4.5 0"
 ],
 "squash": [
  "M8 8m-4.5 0a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0",
  "M6.5 4.5v7",
  "M9.5 4.5v7",
  "M10 12l4 9",
  "M21 3v18",
  "M17 9m-1.5 0a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0"
 ],
 "taekwondo": [
  "M6 4a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
  "M8 8l1.5 5.5l-2.5 7.5",
  "M9.5 13.5l11 -4",
  "M4 12l4 -4l4 2"
 ],
 "padel": [
  "M10 2.5a6 6 0 0 1 6 6v2.5a6 6 0 0 1 -12 0v-2.5a6 6 0 0 1 6 -6z",
  "M10 17v4.5",
  "M8 7h.01",
  "M12 7h.01",
  "M10 10h.01",
  "M8 13h.01",
  "M12 13h.01",
  "M19 18.5m-1.75 0a1.75 1.75 0 1 0 3.5 0a1.75 1.75 0 1 0 -3.5 0"
 ],
 "cricket": [
  "M11.105 18.79l-1 .992a4.159 4.159 0 0 1 -6.038 -5.715l.157 -.166l8.282 -8.401l1.5 1.5l3.45 -3.391a2.08 2.08 0 0 1 3.057 2.815l-.116 .126l-3.391 3.45l1.5 1.5l-3.668 3.617",
  "M10.5 7.5l6 6",
  "M11 18a3 3 0 1 0 6 0a3 3 0 1 0 -6 0"
 ],
 "fieldhockey": [
  "M18 3l-8 12.5a3 3 0 0 1 -5 -.5a2.5 2.5 0 0 1 1 -3",
  "M16 18m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"
 ],
 "shooting": [
  "M12 12m-.5 0a.5 .5 0 1 0 1 0a.5 .5 0 1 0 -1 0",
  "M12 12m-7 0a7 7 0 1 0 14 0a7 7 0 1 0 -14 0",
  "M12 3l0 2",
  "M3 12l2 0",
  "M12 19l0 2",
  "M19 12l2 0"
 ],
 "sailing": [
  "M2 20a2.4 2.4 0 0 0 2 1a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1a2.4 2.4 0 0 0 2 -1",
  "M4 18l-1 -3h18l-1 3",
  "M11 12h7l-7 -9v9",
  "M8 7l-2 5"
 ],
 "curling": [
  "M4 13a4 4 0 0 1 4 -4h8a4 4 0 0 1 4 4v2a4 4 0 0 1 -4 4h-8a4 4 0 0 1 -4 -4l0 -2",
  "M4 14h16",
  "M8 5h6a2 2 0 0 1 2 2v2"
 ],
 "esports": [
  "M2 8a2 2 0 0 1 2 -2h16a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-16a2 2 0 0 1 -2 -2l0 -8",
  "M6 12h4m-2 -2v4",
  "M15 11l0 .01",
  "M18 13l0 .01"
 ],
 "climbing": [
  "M19 3v18",
  "M10 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
  "M12 8l-1 5l2.5 3v4",
  "M11 13l-3 1.5l-1 3.5",
  "M11.5 9.5l3.5 -1.5l2 -3",
  "M11.5 9.5l-3.5 -1l-1 -3",
  "M19 8h-1.5",
  "M19 15h-1.5"
 ],
 "multisport": [
  "M8 21l8 0",
  "M12 17l0 4",
  "M7 4l10 0",
  "M17 4v8a5 5 0 0 1 -10 0v-8",
  "M3 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
  "M17 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"
 ],
 "alpine": [
  "M15.5 8a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
  "M15 10.5h-7l4.5 3.5l-2.5 4",
  "M15 10.5l2 3",
  "M17.5 13.5l-13.5 -9.5",
  "M2 16.5l17 4.5a1.5 1.5 0 0 0 1.8 -1.2"
 ],
 "crosscountry": [
  "M12 4a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
  "M13.5 7l-2 5l3 3v3",
  "M11.5 12l-2.5 3l-3 3",
  "M8 9l5.5 -2l2.5 3l2.5 1",
  "M18.5 11l-.5 7",
  "M8 9l-2.5 9",
  "M3 20h16a2 2 0 0 0 2 -2"
 ],
 "sled": [
  "M6.38 5.65 L19.13 11.6",
  "M9.57 7.14 L6.6 13.51",
  "M15.94 10.11 L12.97 16.48",
  "M2.5 11.6 L16.15 17.97 A4.02 4.02 0 0 0 21.5 16.03"
 ],
 "hockey": [
  "M16 2.5l-5.5 15h-5a1.75 1.75 0 0 1 0 -3.5h4",
  "M14 18a3 1.5 0 1 0 6 0a3 1.5 0 1 0 -6 0",
  "M14 18v1.5a3 1.5 0 0 0 6 0v-1.5"
 ],
 "combat": [
  "M6 11a3 3 0 0 1 3 -3v-1.5a3.5 3.5 0 0 1 3.5 -3.5h2.5a4 4 0 0 1 4 4v6a5 5 0 0 1 -3 4.5v3.5h-8v-3.5a5 5 0 0 1 -2 -4z",
  "M9 8v2.5a2 2 0 0 0 2 2h3",
  "M8 17.5h8"
 ],
 "badminton": [
  "M5.43 14.26 L9.74 3.49 L12.97 3.85 L13.32 7.09 L17.28 6.72 L16.91 10.68 L20.15 11.03 L20.51 14.26 L9.74 18.57",
  "M6.5 15.34 L13.32 7.09",
  "M8.66 17.5 L16.91 10.68",
  "M5.43 14.26 L9.74 18.57",
  "M5.43 14.26 L4.35 15.34 A3.05 3.05 0 0 0 8.66 19.65 L9.74 18.57"
 ],
 "diving": [
  "M17.5 4.5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
  "M17.25 6.3 L11.4 8.1 L13.2 10.8 L11.85 13.5",
  "M17.25 6.3 L8.7 3.15",
  "M2 17h9.5",
  "M3 21c1.5 -1 3 -1 4.5 0s3 1 4.5 0s3 -1 4.5 0s3 1 4.5 0"
 ],
 "speedskating": [
  "M16 4a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
  "M5 9.5l5 -2l4.5 1.5l3 3",
  "M14.5 9l-2.5 4l3 2.5v3",
  "M12 13l-5 1",
  "M12 19h7",
  "M3 14h3"
 ],
 "pentathlon": [
  "M13.163 2.168l8.021 5.828c.694 .504 .984 1.397 .719 2.212l-3.064 9.43a1.978 1.978 0 0 1 -1.881 1.367h-9.916a1.978 1.978 0 0 1 -1.881 -1.367l-3.064 -9.43a1.978 1.978 0 0 1 .719 -2.212l8.021 -5.828a1.978 1.978 0 0 1 2.326 0",
  "M10 15a1 1 0 0 0 1 1h2a1 1 0 0 0 1 -1v-2a1 1 0 0 0 -1 -1h-3v-4h4"
 ],
 "rowing": [
  "M8 4.5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
  "M16 13l-2.8 -4.5a2 2 0 0 0 -2.5 -.8l-6.2 2.3",
  "M4.5 9l8 8",
  "M13.35 16.15L16.53 19.33A1.2 1.2 0 0 1 14.83 21.03L11.65 17.85A1.2 1.2 0 0 1 13.35 16.15",
  "M3 13h18"
 ]
};

/**
 * 12-19 Laachi: új, az illusztrációkhoz illő ikonkészlet (Laachi generált ívei, potrace-szel vektorrá, public/glyphs.svg szimbólumai).
 * Ami itt szerepel, a szimbólumot kapja; a többi a régi SPORT_ICONS vonalrajzot.
 */
export const GLYPHS = new Set<string>(['alpine', 'crosscountry', 'skijump', 'freestyle', 'snowboard', 'biathlon', 'luge', 'bobsleigh', 'skeleton', 'curling', 'figureskating', 'speedskating', 'hockey', 'soccer', 'handball', 'basketball', 'volleyball', 'waterpolo', 'americanfootball', 'rugby', 'baseball', 'cricket', 'fieldhockey', 'tennis', 'tabletennis', 'badminton', 'squash', 'padel', 'golf', 'snooker', 'darts', 'athletics', 'swimming', 'diving', 'triathlon', 'pentathlon', 'cycling', 'motorsport', 'motogp', 'rowing', 'canoe', 'sailing', 'surfing', 'climbing', 'gymnastics', 'judo', 'combat', 'taekwondo', 'fencing', 'weightlifting', 'archery', 'shooting', 'equestrian', 'horseracing', 'multisport', 'esports', 'othersport', 'rhythmic', 'bmx', 'beachvolley']);

/** Melyik rajz illik az eseményhez: a sorozat pontosabb (FIS-szakág, szánkó, curling, cselgáncs), különben a sportágé. */
const BY_SERIES: Record<string, string> = {
  // 12-19 Laachi („motornál autó ikon van”): a motokrossz és a supercross is motoros ikont kap
  motogp: 'motogp', worldsbk: 'motogp', mxgp: 'motogp', supercross: 'motogp', 'fis-al': 'alpine', 'fis-cc': 'crosscountry', 'fis-jp': 'skijump', 'fis-nk': 'skijump', 'fis-sb': 'snowboard', 'fis-fs': 'freestyle',
  fil: 'luge', curling: 'curling', ijf: 'judo', 'wa-diving': 'diving', 'ea-diving': 'diving', 'ice-hockey': 'hockey',
  'fig-rhythmic': 'rhythmic', 'uci-bmx': 'bmx', 'cev-beach': 'beachvolley',
};
const BY_SPORT: Record<string, string> = { horseracing: 'horseracing', winter: 'alpine', speedskating: 'speedskating', canoe: 'canoe', tabletennis: 'tabletennis', othersport: 'othersport' };
/** 07:49 Laachi: a TV-ből jött téli adás (szánkó, sífutás…) a címe szerinti szakág ikonját kapja, nem az alpesi síelőt. */
const BY_DISCIPLINE: Record<WinterDiscipline, string> = {
  alpine: 'alpine', crosscountry: 'crosscountry', skijump: 'skijump', nordic: 'skijump', luge: 'luge', bob: 'bobsleigh', snowboard: 'snowboard', freestyle: 'freestyle',
};
const MOTO_TV = /Motokrossz|Motocross|Superstock|Speedway|Salakmotor|Supercross|Enduro|Trial|Motoros/i;
export function sportIconKey(sport: string, series?: string, name?: string): string {
  const disc = sport === 'winter' && name ? winterDiscipline(name) : null;
  let k = (series && BY_SERIES[series]) || (disc && BY_DISCIPLINE[disc]) || '';
  // A TV-ből jött motoros adás (motokrossz, salakmotor, superstock) se autót mutasson
  if (!k && series === 'motorsport-tv' && name && MOTO_TV.test(name)) k = 'motogp';
  if (series === 'ibsf' || series === 'ibsf-ec' || k === 'bobsleigh') k = name && sledKind(name) === 'skeleton' ? 'skeleton' : 'bobsleigh';
  k ||= BY_SPORT[sport] || sport;
  if (GLYPHS.has(k)) return k;
  if (k === 'luge' || k === 'bobsleigh' || k === 'skeleton') k = 'sled';
  return SPORT_ICONS[k] ? k : 'multisport';
}

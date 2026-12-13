import { Icon } from './ui';

/**
 * 22:52 Laachi: üres állapot vonalrajzzal, címmel, rövid szöveggel és legfeljebb egy lépéssel, középre igazítva.
 * `full`: a teljes tartalmi terület közepén (ha a képernyőn más nincs). A rajz díszítés, a felolvasó nem látja.
 */
const ART = {
  // Üres nap: naptárlap, rajta pihenő labda.
  day: `<path d="M30 30h100v70H30Z"/><path d="M30 46h100M52 22v16M108 22v16"/><path d="M46 60h10M64 60h10M82 60h10M100 60h10M46 74h10M64 74h10" opacity=".5"/><circle cx="104" cy="84" r="12"/><path d="m104 72 4 7-4 5-4-5Zm-11 8 7 1M115 80l-7 1M98 94l2-10M110 94l-2-10" stroke-width="1.1"/>`,
  // Kereső találat nélkül: nagyító, benne kérdőjel.
  search: `<circle cx="70" cy="54" r="30"/><path d="m92 76 26 26" stroke-width="3"/><path d="M62 46a8 8 0 1 1 11 7c-2 1-3 3-3 5v2M70 67v.01" stroke-width="2"/>`,
  // Kapcsolati hiba: felhő, áthúzott hullám.
  offline: `<path d="M48 84h66a18 18 0 0 0 0-36 26 26 0 0 0-50-6 20 20 0 0 0-16 42Z"/><path d="M66 62a20 20 0 0 1 28 0M73 70a10 10 0 0 1 14 0M80 77v.01" stroke-width="1.8"/><path d="M54 40l52 52" stroke-width="2"/>`,
  // Nincs követett sportág: üres lelátó, csúszkák.
  follow: `<path d="M24 92h112M36 92V70h88v22M48 70V56h64v14M60 56V44h40v12"/><path d="M42 30h20M98 30h20M52 26v8M108 22v16" stroke-width="1.8"/><circle cx="52" cy="30" r="4"/><circle cx="108" cy="30" r="4"/>`,
} as const;

export function Empty({ art, title, text, action, full }: { art: keyof typeof ART; title: string; text: string; action?: { label: string; onClick: () => void }; full?: boolean }) {
  return (
    <div className={`empty${full ? ' full' : ''}`} role="status">
      <span
        className="empty-art"
        aria-hidden="true"
        dangerouslySetInnerHTML={{
          __html: `<svg viewBox="0 0 160 120" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${ART[art]}</svg>`,
        }}
      />
      <h2>{title}</h2>
      <p>{text}</p>
      {action && (
        <button type="button" className="a-over-btn" onClick={action.onClick}>
          {action.label}
          <Icon name="caret" />
        </button>
      )}
    </div>
  );
}

export type EmptyArt = keyof typeof ART;

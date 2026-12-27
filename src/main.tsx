import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import './styles.css';
import './tv/tv.css';

/**
 * 12-27 Laachi: az új rész nem látszott a telefonon. A háttérből előhozott app nem tölt újra, így frissítést sem keresett;
 * mostantól előhozáskor is keres (legfeljebb 10 percenként), és ha van új változat, magától átvált.
 */
const UPDATE_MS = 10 * 60_000;
registerSW({
  immediate: true,
  onRegisteredSW(_url, reg) {
    if (!reg) return;
    let last = Date.now();
    // Csak előhozáskor, használat közben nem: az átváltás újratölti az oldalt.
    const check = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < UPDATE_MS) return;
      last = Date.now();
      // Hálózat nélkül a következő előhozáskor próbálja újra.
      reg.update().catch(() => (last = 0));
    };
    document.addEventListener('visibilitychange', check);
  },
});

async function start() {
  // Csak az előnézetben: a csapatlogók egy közös fájlból (az 512 fájlos keret miatt). Élesben nincs ilyen fájl.
  if (import.meta.env.VITE_LOGO_MAP) {
    try {
      (window as unknown as { __LOGOS?: Record<string, string> }).__LOGOS = await (await fetch(import.meta.env.VITE_LOGO_MAP)).json();
    } catch {
      /* logó nélkül is működik */
    }
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
void start();

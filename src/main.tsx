// IDEIGLENES (12-18, élő pontszám stílusváltozatai, merge előtt törlendő): sr.scv=a|b|c
document.documentElement.dataset.scv = localStorage.getItem('sr.scv') ?? 'a';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import './styles.css';

registerSW({ immediate: true });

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

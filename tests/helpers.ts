import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { FetchContext } from '../shared/adapters/common';

const dir = fileURLToPath(new URL('../fixtures/', import.meta.url));

export function fixture(name: string): string {
  return readFileSync(dir + name, 'utf8');
}

/** Mentett mintaválaszokból dolgozó lekérő: URL-minta → fájl. Ismeretlen URL = hálózati hiba. */
export function fixtureCtx(now: string, routes: [RegExp, string][]): FetchContext & { calls: string[] } {
  const calls: string[] = [];
  return {
    now: new Date(now),
    calls,
    async fetchText(url: string) {
      calls.push(url);
      for (const [re, file] of routes) if (re.test(url)) return fixture(file);
      throw new Error(`HTTP 503: ${url}`);
    },
    async fetchBytes(url: string) {
      calls.push(url);
      for (const [re, file] of routes) if (re.test(url)) return new Uint8Array(readFileSync(dir + file)).buffer;
      throw new Error(`HTTP 503: ${url}`);
    },
  };
}

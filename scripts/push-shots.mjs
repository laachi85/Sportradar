// Értesítések képernyőképei: Beállítások blokk (be, ki, iPhone kezdőképernyő nélkül), 320/390, világos/sötét. wrangler dev: 8787.
import { chromium } from 'playwright';
const out = process.argv[2] ?? '/tmp/nt';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const FOLLOW = { items: ['soccer', 'handball', 'tennis'], leagues: {} };
const errors = [];
for (const theme of ['dark', 'light']) for (const w of [320, 390]) for (const mode of ['on', 'off', 'ios-install']) {
  const ctx = await b.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, colorScheme: theme, serviceWorkers: 'block', userAgent: mode === 'ios-install' ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1' : undefined });
  await ctx.addInitScript((m) => {
    if (m === 'ios-install') { delete window.PushManager; return; }
    const sub = m === 'on' ? { endpoint: 'https://fcm.googleapis.com/x', toJSON: () => ({}) } : null;
    Object.defineProperty(Notification, 'permission', { get: () => (m === 'on' ? 'granted' : 'default') });
    navigator.serviceWorker.getRegistration = async () => ({ pushManager: { getSubscription: async () => sub } });
  }, mode);
  await ctx.route('**/api/push', (r) => r.fulfill({ json: { ok: true } }));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${theme}/${w}/${mode}: ${e.message}`));
  await p.goto('http://localhost:8787/#/beallitasok');
  await p.evaluate((f) => { localStorage.clear(); localStorage.setItem('sr.follow.v2', JSON.stringify(f)); }, FOLLOW);
  await p.reload(); await p.waitForSelector('#set-push'); await p.waitForTimeout(600);
  const r = await p.evaluate(() => ({ ov: document.documentElement.scrollWidth > innerWidth, small: [...document.querySelectorAll('section[aria-labelledby=set-push] button')].filter((e) => e.getBoundingClientRect().height < 44).length }));
  if (r.ov || r.small) errors.push(`${theme}/${w}/${mode}: ${JSON.stringify(r)}`);
  const box = await p.locator('section[aria-labelledby=set-push]').boundingBox();
  await p.screenshot({ path: `${out}/${mode}-${w}-${theme}.png`, clip: { x: 0, y: Math.max(0, box.y - 70), width: w, height: Math.min(box.height + 90, 1400) }, fullPage: true });
  await ctx.close();
}
await b.close();
console.log(errors.length ? errors.join('\n') : 'nincs hiba');

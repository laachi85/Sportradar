// Böngészős füstpróba valódi (helyi) adattal: navigáció, szűrő, részlet, kedvenc újratöltés után.
import { chromium } from 'playwright';
const base = process.argv[2] ?? 'http://localhost:8787';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const check = (cond, msg) => { if (!cond) { console.error('HIBA:', msg); process.exitCode = 1; } else console.log('ok  ', msg); };

await p.goto(`${base}/#/attekintes`);
await p.waitForSelector('.card');
check((await p.locator('.card').count()) > 0, 'Áttekintés: vannak eseménykártyák');

await p.goto(`${base}/#/naptar`);
await p.waitForSelector('.day');
const firstName = await p.locator('.card__title').first().innerText();
await p.getByRole('button', { name: 'Téli' }).click();
const allWinter = await p.locator('.card').evaluateAll((els) => els.every((e) => e.className.includes('sport-winter')));
check(allWinter, 'Szűrő: csak téli sport kártyák látszanak');
await p.getByRole('button', { name: 'Mind' }).click();

await p.locator('.card__main').first().click();
await p.waitForSelector('dialog.sheet[open]');
check(await p.locator('dialog.sheet h2').innerText() === firstName, 'Részlet: a megnyitott esemény címe egyezik');
check((await p.locator('dialog.sheet').innerText()).includes('magyar idő szerint'), 'Részlet: magyar időzóna jelölve');
await p.locator('dialog.sheet').getByRole('button', { name: 'Kedvencekhez', exact: true }).click();
await p.getByRole('button', { name: 'Bezárás' }).click();

await p.reload();
await p.goto(`${base}/#/kedvencek`);
await p.waitForSelector('.view h1');
check((await p.locator('.card__title').allInnerTexts()).includes(firstName), 'Kedvenc: újratöltés után is megvan');

await p.goto(`${base}/#/naptar`);
await p.getByRole('tab', { name: 'Hónap' }).click();
await p.locator('.month__cell').nth(10).click();
check(await p.locator('#picked-day').count() === 1, 'Havi nézet: napválasztás működik');

await p.goto(`${base}/#/beallitasok`);
await p.getByRole('radio', { name: 'Sötét' }).click();
check(await p.evaluate(() => document.documentElement.dataset.theme) === 'dark', 'Téma: sötétre vált');
await p.reload();
check(await p.evaluate(() => document.documentElement.dataset.theme) === 'dark', 'Téma: újratöltés után is sötét');

check(errors.length === 0, `Nincs konzolhiba${errors.length ? ': ' + errors.join(' | ') : ''}`);
await b.close();

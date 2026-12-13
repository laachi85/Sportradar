import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const FOLLOW = { items: ['soccer','handball','tennis'], leagues: {} };
for (const theme of ['dark','light']) for (const w of [320,390]) for (const mode of ['on','off','ios-install']) {
  const ctx = await b.newContext({ viewport:{width:w,height:844}, deviceScaleFactor:2, colorScheme:theme, serviceWorkers:'block' });
  await ctx.addInitScript((m)=>{window.__pushMock=m}, mode);
  await ctx.route('**/api/**', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ generatedAt: new Date().toISOString(), events: [], broadcasts: [], sources: [], teams: [] }) }));
  const p = await ctx.newPage();
  await p.goto('http://localhost:5173/#/beallitasok');
  await p.evaluate((f)=>{localStorage.clear();localStorage.setItem('sr.follow.v2',JSON.stringify(f));},FOLLOW);
  await p.reload(); await p.waitForSelector('#set-push'); await p.waitForTimeout(400);
  const r = await p.evaluate(()=>({ov:document.documentElement.scrollWidth>innerWidth, small:[...document.querySelectorAll('section[aria-labelledby=set-push] button')].filter(e=>{const b=e.getBoundingClientRect();return b.height<44}).length}));
  console.log(theme,w,mode,JSON.stringify(r));
  const sec = p.locator('section[aria-labelledby=set-push]');
  const box = await sec.boundingBox();
  await p.screenshot({path:`/tmp/nt/${mode}-${w}-${theme}.png`, clip:{x:0,y:Math.max(0,box.y-70),width:w,height:Math.min(box.height+90, 1400)}, fullPage:true});
  await ctx.close();
}
await b.close();

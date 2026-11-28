import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium, devices } = require('playwright');
const [base, out] = [process.argv[2], process.argv[3]];
const b = await chromium.launch(); const res = {};
for (const [nom, dev] of [['iphoneSE', devices['iPhone SE']], ['pixel7', devices['Pixel 7']], ['bureau', { viewport: { width: 1366, height: 800 } }]]) {
  const c = await b.newContext({ ...dev, locale: 'fr-BE', geolocation: { latitude: 50.8605, longitude: 4.3538 }, permissions: ['geolocation'] });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(base, { waitUntil: 'networkidle' }); await p.waitForTimeout(4000);
  const r = {};
  for (const q of ['chocolat', 'boucherie']) {
    await p.fill('#q', q); await p.keyboard.press('Enter'); await p.waitForSelector('#out .rhead, #out .note', { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(2500);
    await p.evaluate(() => document.getElementById('out').scrollIntoView());
    await p.waitForTimeout(4000);
    r[q] = await p.evaluate(() => { const tiles = [...document.querySelectorAll('#out .tile')]; const vh = innerHeight;
      const vis = tiles.filter(t => { const b = t.getBoundingClientRect(); return b.top >= 0 && b.bottom <= vh }).length;
      const first = tiles[0]; const empty = first ? !first.querySelector('.ph img, .ph svg') : null;
      const pl = document.querySelector('#out .rplaces'); return { tuiles: tiles.length, visibles: vis, premiere_vide: empty,
        commerces: pl ? [...pl.querySelectorAll('a.rpl')].map(a => a.textContent).slice(0, 3) : null, bouton: pl ? pl.querySelector('.btn')?.textContent : null } });
    await p.screenshot({ path: `${out}-${nom}-${q}.png` });
  }
  r.erreurs = errs; res[nom] = r; await c.close();
}
console.log(JSON.stringify(res, null, 1)); await b.close();

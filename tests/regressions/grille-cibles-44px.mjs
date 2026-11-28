import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium, devices } = require('playwright');
const base = process.argv[2]; const b = await chromium.launch();
const c = await b.newContext({ ...devices['iPhone SE'], locale: 'fr-BE', geolocation: { latitude: 50.8605, longitude: 4.3538 }, permissions: ['geolocation'] });
const p = await c.newPage(); await p.goto(base, { waitUntil: 'networkidle' }); await p.waitForTimeout(5000);
const r = await p.evaluate(() => {
  const vis = e => { const s = getComputedStyle(e); const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' };
  const tgt = [...document.querySelectorAll('a,button,select,input,[role=button],summary')].filter(vis);
  const small = tgt.filter(e => { const b = e.getBoundingClientRect(); return b.height < 44 || b.width < 44 });
  const sig = e => (e.tagName + '.' + (e.className && e.className.baseVal === undefined ? String(e.className).split(' ')[0] : '') + (e.id ? '#' + e.id : ''));
  const byk = {}; small.forEach(e => { const k = sig(e); const b = e.getBoundingClientRect(); byk[k] = byk[k] || { n: 0, ex: Math.round(b.width) + 'x' + Math.round(b.height) }; byk[k].n++ });
  const txt = [...document.querySelectorAll('body *')].filter(e => vis(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12);
  const tk = {}; txt.forEach(e => { const k = sig(e) + ' ' + getComputedStyle(e).fontSize; tk[k] = (tk[k] || 0) + 1 });
  const lang = document.getElementById('lang').getBoundingClientRect(); const chip = document.querySelector('#pfilt .chip')?.getBoundingClientRect();
  return { cibles: tgt.length, petites: small.length, par_type: Object.entries(byk).sort((a, b) => b[1].n - a[1].n).slice(0, 15), textes_lt12: txt.length, textes: Object.entries(tk).sort((a, b) => b[1] - a[1]).slice(0, 10), lang: [Math.round(lang.width), Math.round(lang.height)], chip: chip ? [Math.round(chip.width), Math.round(chip.height)] : null };
});
console.log(JSON.stringify(r)); await b.close();

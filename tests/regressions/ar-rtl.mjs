// Régression : l'écran en arabe s'affiche de droite à gauche, sans débordement horizontal, recherche visible (fiche HS-RTL-TEST, 30/11/2026).
// Usage : node tests/regressions/ar-rtl.mjs <adresse>  → affiche VERT ou ROUGE et sort en code 1 si ROUGE.
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium, devices } = require('playwright');
const base = process.argv[2] || 'https://halal.shopping/'; const b = await chromium.launch(); let rouge = 0; const res = {};
for (const [nom, dev] of [['iphone-se', devices['iPhone SE']], ['pixel7', devices['Pixel 7']], ['bureau', { viewport: { width: 1366, height: 800 } }]]) {
  const c = await b.newContext({ ...dev, locale: 'ar' }); const p = await c.newPage();
  await p.goto(base, { waitUntil: 'networkidle' }); await p.waitForTimeout(3000);
  const r = await p.evaluate(() => { const q = document.getElementById('q'); const qb = q && q.getBoundingClientRect(); const d = document.documentElement;
    return { lang: d.lang, dir: d.dir, deborde: Math.max(d.scrollWidth, document.body.scrollWidth) - innerWidth, recherche: !!q && qb.width > 0 && qb.top < innerHeight } });
  r.ok = r.lang === 'ar' && r.dir === 'rtl' && r.deborde <= 0 && r.recherche; if (!r.ok) rouge++; res[nom] = r; await c.close();
}
await b.close(); console.log(JSON.stringify(res)); console.log(rouge ? 'ROUGE' : 'VERT'); process.exit(rouge ? 1 : 0);

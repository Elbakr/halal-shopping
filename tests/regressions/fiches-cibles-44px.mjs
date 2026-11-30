// Régression : cibles tactiles >= 44 px et textes >= 12 px dans les résultats, la fiche produit et la fiche lieu (iPhone SE), 30/11/2026.
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium, devices } = require('playwright');
const base = process.argv[2]; const b = await chromium.launch();
const c = await b.newContext({ ...devices['iPhone SE'], locale: 'fr-BE', geolocation: { latitude: 50.8605, longitude: 4.3538 }, permissions: ['geolocation'] });
const p = await c.newPage(); await p.goto(base, { waitUntil: 'networkidle' }); await p.waitForTimeout(4000);
const audit = (root) => p.evaluate((root) => {
  const R = document.querySelector(root); if (!R) return 'absent ' + root;
  const vis = e => { const s = getComputedStyle(e); const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' };
  const sig = e => e.tagName + '.' + (typeof e.className === 'string' ? e.className.split(' ')[0] : '') + (e.id ? '#' + e.id : '');
  const small = [...R.querySelectorAll('a,button,select,input,textarea,[role=button],summary,label')].filter(vis).filter(e => { const b = e.getBoundingClientRect(); return b.height < 44 || b.width < 44 });
  const byk = {}; small.forEach(e => { const k = sig(e); const b = e.getBoundingClientRect(); byk[k] = byk[k] || { n: 0, ex: Math.round(b.width) + 'x' + Math.round(b.height), txt: (e.innerText || e.value || '').slice(0, 20) }; byk[k].n++ });
  const txt = [...R.querySelectorAll('*')].filter(e => vis(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12);
  const tk = {}; txt.forEach(e => { const k = sig(e) + ' ' + getComputedStyle(e).fontSize; tk[k] = (tk[k] || 0) + 1 });
  return { petites: small.length, par_type: byk, textes_lt12: tk };
}, root);
await p.fill('#q', 'nutella'); await p.press('#q', 'Enter'); await p.waitForTimeout(6000);
console.log('RESULTATS', JSON.stringify(await audit('#out')));
const tile = await p.$('#out .tile'); if (tile) { await tile.click(); await p.waitForTimeout(4000); console.log('FICHE_PRODUIT', JSON.stringify(await audit('#out')));  }
const id = await p.evaluate(()=>{const e=document.querySelector('[data-id]');return e&&e.getAttribute('data-id')});
console.log('id', id); if (id) { await p.evaluate(i=>{location.hash='#l'+i}, id); await p.waitForTimeout(5000); console.log('FICHE_LIEU', JSON.stringify(await audit('#pp:not([hidden])'))); console.log('NAV', await p.evaluate(()=>{const n=document.querySelector('#pp .pnav');const x=document.getElementById('ppx2').getBoundingClientRect();return n.scrollWidth+'/'+n.clientWidth+' xr='+Math.round(x.right)+' vw='+innerWidth}));  }
await b.close();

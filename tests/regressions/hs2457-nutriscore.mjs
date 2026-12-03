// Régression : Nutri-Score en couleur (fiche 2457, 03/12/2026).
// Données FICTIVES : la réponse d'Open Food Facts est remplacée par un produit inventé (note B), puis par un produit sans note.
// Usage : node tests/regressions/hs2457-nutriscore.mjs <adresse>  → VERT ou ROUGE (code 1).
import { createRequire } from 'module'; const { chromium, devices } = createRequire(import.meta.url)('playwright');
const base = (process.argv[2] || 'https://halal.shopping/').replace(/\/?$/, '/'); const b = await chromium.launch();
async function essai(note) {
  const c = await b.newContext({ ...devices['iPhone SE'], locale: 'fr-BE' }); const p = await c.newPage();
  await p.route(/openfoodfacts\.(org|net)\/api\/v2\/product\/0000000000017/, r => r.fulfill({ contentType: 'application/json',
    body: JSON.stringify({ status: 1, product: { code: '0000000000017', product_name: 'Produit fictif', brands: 'Marque fictive',
      ingredients_text: 'eau, sel', labels_tags: [], additives_tags: [], ...(note ? { nutriscore_grade: note } : {}) } }) }));
  await p.goto(base + '#p0000000000017', { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('#out .answer', { timeout: 30000 });
  const r = await p.evaluate(() => { const ns = document.querySelector('#out .ns'); if (!ns) return { present: false };
    const on = ns.querySelector('i.on'); return { present: true, segments: ns.querySelectorAll('i').length, actif: on && on.textContent,
      label: ns.getAttribute('aria-label'), taille: on && parseFloat(getComputedStyle(on).fontSize),
      deborde: document.documentElement.scrollWidth > innerWidth }; });
  await c.close(); return r;
}
const avec = await essai('b'), sans = await essai(null); await b.close();
const ok = avec.present && avec.segments === 5 && avec.actif === 'B' && avec.label === 'Nutri-Score B' && avec.taille >= 12 && !avec.deborde && !sans.present;
console.log(JSON.stringify({ avec, sans })); console.log(ok ? 'VERT' : 'ROUGE'); process.exit(ok ? 0 : 1);

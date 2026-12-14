// ROBOT UNIVERSEL (socle uxlab, 18/11/2026) : parcourt un site comme un humain, en LECTURE SEULE garantie.
// Il lit les vrais boutons de chaque ecran (role + texte visibles), clique chacun, et controle le resultat.
// Aucun texte fixe : les tests ne vieillissent pas quand un bouton change de nom. build by Uxlab.ai
// Usage : node robot-universel.mjs <url-de-base> <dossier-sortie> [max-ecrans=40] [max-clics-par-ecran=25] [appareil=iPhone 13]
// Sortie : <dossier>/rapport.json (+ captures) ; derniere ligne : FIN ... ; code 0 = vert, 1 = rouge, 2 = NON VALABLE (serveur malade)
// Copie du socle uxlab pour halal.shopping : server/robot/ (lancé chaque nuit par hs-robot.timer, voir robot.sh).
import { createRequire } from 'module'
import fs from 'fs'
import os from 'os'
import { execFileSync } from 'child_process'
const require = createRequire(process.env.PW_PACKAGE || import.meta.url)
const { chromium, devices } = require('playwright')
const [BASE0, OUT, MAXE = '40', MAXC = '25', APP = 'iPhone 13'] = process.argv.slice(2)
if (!BASE0 || !OUT) { console.log('usage : node robot-universel.mjs <url> <sortie> [maxEcrans] [maxClics] [appareil]'); process.exit(2) }
const BASE = BASE0.replace(/\/$/, ''), ORIG = new URL(BASE).origin
fs.mkdirSync(OUT, { recursive: true })
const DANGER = /supprim|effac|retir|delete|remove|d[ée]connex|logout|sign ?out|payer|acheter|commander|envoyer|send|valider|confirmer|publier|r[ée]server|s'inscrire|inscription|soumettre|submit|annuler|cancel|ban|bloquer/i
const t0 = Date.now()
// Charge de la machine au moment de chaque écran (fiche halal 13/12, bus #9895) : sert à séparer « le site est lent »
// de « la machine du robot rame ». Lecture seule, rien n'est modifié.
function charge() {
  const c = { loadavg: os.loadavg().map(x => +x.toFixed(2)) }
  try {
    const mi = Object.fromEntries(fs.readFileSync('/proc/meminfo', 'utf8').split('\n').filter(Boolean).map(l => { const [k, v] = l.split(':'); return [k, parseInt(v)] }))
    c.memLibreMo = Math.round((mi.MemAvailable || 0) / 1024); c.swapUtiliseMo = Math.round(((mi.SwapTotal || 0) - (mi.SwapFree || 0)) / 1024)
  } catch (e) { c.memLibreMo = Math.round(os.freemem() / 1048576) }
  try {
    c.top5 = execFileSync('ps', ['-eo', 'comm,%cpu,rss', '--sort=-%cpu'], { encoding: 'utf8', timeout: 3000 }).trim().split('\n').slice(1, 6)
      .map(l => { const a = l.trim().split(/\s+/); return { cmd: a[0], cpu: +a[1], rssMo: Math.round(+a[2] / 1024) } })
  } catch (e) { c.top5 = [] }
  return c
}
const sante = []
for (let i = 0; i < 3; i++) {
  const s = Date.now()
  try { const r = await fetch(BASE + '/', { redirect: 'follow' }); sante.push({ statut: r.status, ms: Date.now() - s }) }
  catch (e) { sante.push({ statut: 0, ms: Date.now() - s, erreur: String(e).slice(0, 80) }) }
}
const santeOK = sante.every(x => x.statut >= 200 && x.statut < 400) && Math.max(...sante.map(x => x.ms)) < 5000
if (!santeOK) {
  fs.writeFileSync(`${OUT}/rapport.json`, JSON.stringify({ base: BASE, valable: false, sante }, null, 1))
  console.log(`FIN NON VALABLE : serveur malade avant le test ${JSON.stringify(sante)}`); process.exit(2)
}
const b = await chromium.launch()
const ctx = await b.newContext({ ...(devices[APP] || devices['iPhone 13']), locale: 'fr-BE' })
const ecrituresBloquees = []
await ctx.route('**/*', r => {
  const m = r.request().method()
  if (['GET', 'HEAD', 'OPTIONS'].includes(m)) return r.continue()
  ecrituresBloquees.push(m + ' ' + r.request().url().replace(ORIG, '').split('?')[0]); return r.abort()
})
const p = await ctx.newPage()
p.on('dialog', d => d.dismiss().catch(() => {}))
// Écrans de départ (halal.shopping, 21/11) : une application d'une seule page n'a pas de liens à suivre ; ROBOT_DEPART="/?lang=fr,/?lang=ar" en donne plusieurs.
const vus = new Set(), formes = new Map(), file = (process.env.ROBOT_DEPART || '/').split(',').map(x => x.trim()).filter(Boolean), ecrans = [], rouges = []
const cle = u => u.split('#')[0]
const SEL = 'a[href],button,[role=button],[role=tab],[role=link],input,select,textarea,summary,[onclick]'
while (file.length && ecrans.length < +MAXE) {
  const u = cle(file.shift()); if (vus.has(u)) continue; vus.add(u)
  const forme = u.split('?')[0].split('/').map((s, i, a) => (i === a.length - 1 && (i > 1 || /[-0-9_]/.test(s))) ? '*' : s).join('/') + (u.includes('lang=') ? '?lang' : '')
  if ((formes.get(forme) || 0) >= 2) continue; formes.set(forme, (formes.get(forme) || 0) + 1)
  const err = [], req = []
  const onC = m => { if (m.type() === 'error' && !/net::ERR_FAILED|net::ERR_BLOCKED|ERR_ABORTED/.test(m.text())) err.push(m.text().slice(0, 140)) }
  const onP = e => err.push('erreur de script ' + e.message.slice(0, 120))
  const onR = r => { const s = r.status(); if ((s >= 500 || (s >= 400 && r.request().resourceType() !== 'document')) && r.url().startsWith(ORIG)) req.push(s + ' ' + r.url().replace(ORIG, '').split('?')[0]) }
  p.on('console', onC); p.on('pageerror', onP); p.on('response', onR)
  // Ouverture mesurée en deux temps (page lisible = DOM ; réseau calme), avec la liste des requêtes encore en vol à la fin.
  const ouvrir = async () => {
    // Temps « page utile » (fiche 9941) : DOM + dernières réponses de NOTRE domaine (halal.shopping, api.halal.shopping).
    // Les requêtes tierces encore en vol (CDN d'images Open Food Facts, géocodage…) sont relevées à part, sans rendre l'écran rouge.
    const NOUS = /^https?:\/\/([a-z0-9-]+\.)*halal\.shopping(\/|:|$)|^https?:\/\/(127\.0\.0\.1|localhost)(:|\/)/
    let dernierNous = 0
    const vol = new Map(); const onQ = q => vol.set(q, Date.now()); const onF = q => { vol.delete(q); if (NOUS.test(q.url())) dernierNous = Date.now() }
    p.on('request', onQ); p.on('requestfinished', onF); p.on('requestfailed', onF)
    const s0 = Date.now(); let st = 0, dom = 0
    try { const r = await p.goto(BASE + u, { waitUntil: 'domcontentloaded', timeout: 30000 }); st = r ? r.status() : 0; dom = Date.now() - s0; await p.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {}) }
    catch (e) { err.push('ouverture ' + e.message.slice(0, 80)) }
    const ms = Date.now() - s0
    const tous = [...vol.entries()]
    const nousEnVol = tous.some(([q]) => NOUS.test(q.url()))
    const utile = nousEnVol ? ms : Math.max(dom, dernierNous ? dernierNous - s0 : 0)
    const enVol = tous.map(([q, t]) => ({ url: q.url().replace(ORIG, '').slice(0, 90), depuisMs: Date.now() - t })).slice(0, 5)
    const tiersEnVol = tous.filter(([q]) => !NOUS.test(q.url())).map(([q, t]) => ({ hote: (q.url().match(/^https?:\/\/([^/]+)/) || [])[1] || '?', depuisMs: Date.now() - t }))
    p.off('request', onQ); p.off('requestfinished', onF); p.off('requestfailed', onF)
    return { st, dom, ms, utile, enVol, tiersEnVol: tiersEnVol.slice(0, 8), charge: charge() }
  }
  const o1 = await ouvrir()
  let st = o1.st, ms = o1.ms
  // Garde-fou « 2 essais lents de suite » : le 1er temps reste enregistré tel quel (o1), rien n'est masqué.
  let o2 = null
  if (o1.utile > 3000) { o2 = await ouvrir(); st = o2.st || st; ms = o2.ms }
  const m = await p.evaluate((SEL) => {
    const vis = e => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 4 && r.height > 4 && cs.visibility !== 'hidden' && cs.display !== 'none' }
    const nom = e => (e.getAttribute('aria-label') || e.innerText || e.value || e.getAttribute('title') || e.getAttribute('name') || '').trim().replace(/\s+/g, ' ').slice(0, 60)
    const el = [...document.querySelectorAll(SEL)].filter(vis)
    return {
      largeur: document.documentElement.scrollWidth, fenetre: innerWidth, titre: document.title,
      vide: document.body.innerText.trim().length < 40,
      imgKO: [...document.images].filter(i => i.complete && i.naturalWidth === 0 && i.offsetParent).length,
      liens: [...document.querySelectorAll('a[href]')].map(a => a.href).filter(h => h.startsWith(location.origin)).map(h => h.slice(location.origin.length)).filter(h => !/\.(pdf|ics|xml|png|jpe?g|webp|zip)(\?|$)|\/api\//.test(h)),
      elements: el.map((e, i) => ({ i, tag: e.tagName.toLowerCase(), role: e.getAttribute('role') || '', type: e.getAttribute('type') || '', nom: nom(e) }))
    }
  }, SEL).catch(() => ({ largeur: 0, fenetre: 0, titre: '', vide: true, imgKO: 0, liens: [], elements: [] }))
  const n = String(ecrans.length + 1).padStart(2, '0')
  await p.screenshot({ path: `${OUT}/${n}.png` }).catch(() => {})
  const cliquables = m.elements.filter(e => (e.tag === 'button' || e.role === 'button' || e.role === 'tab' || e.tag === 'summary') && e.type !== 'submit' && !DANGER.test(e.nom))
  const clics = []
  const occ = new Map()
  for (const e of cliquables.slice(0, +MAXC)) {
    const avant = err.length
    // Le bouton est retrouvé par son NOM et son rang parmi les boutons du même nom : une page qui se remplit
    // en arrière-plan (lieux, votes) ne décale plus la cible (halal.shopping, 21/11).
    const k = occ.get(e.nom) || 0; occ.set(e.nom, k + 1)
    const cible = e.nom ? p.locator(SEL).filter({ visible: true }).filter({ hasText: e.nom }).nth(k) : p.locator(SEL).filter({ visible: true }).nth(e.i)
    try {
      await (await cible.count() ? cible : p.locator(SEL).filter({ visible: true }).nth(e.i)).click({ timeout: 4000 })
      await p.waitForTimeout(400)
      clics.push({ nom: e.nom || '(sans nom)', ok: err.length === avant })
    } catch (x) { clics.push({ nom: e.nom || '(sans nom)', ok: false, raison: 'ne repond pas : ' + x.message.split('\n')[0].slice(0, 70) }) }
    // Après chaque clic, l'écran est rechargé : la liste des boutons ne bouge pas sous le robot (sinon le n-ième bouton n'est plus le même).
    await p.goto(BASE + u, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {}); await p.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {})
  }
  p.off('console', onC); p.off('pageerror', onP); p.off('response', onR)
  const sansNom = m.elements.filter(e => !e.nom && e.tag !== 'input').length
  const pb = []
  if (!(st >= 200 && st < 400) && !/introuvable|nexiste|404/.test(u)) pb.push('statut ' + st)
  if (m.largeur > m.fenetre + 2) pb.push('debordement ' + m.largeur + ' > ' + m.fenetre)
  if (m.vide) pb.push('ecran vide')
  if (o2 && o2.utile > 3000) pb.push('lent ' + o2.utile + ' ms')   // même libellé qu'avant : la tâche du registre garde sa clé ; le 1er essai est dans essai1
  if (m.imgKO) pb.push('images cassees ' + m.imgKO)
  if (err.length) pb.push('console : ' + [...new Set(err)].slice(0, 2).join(' / '))
  if (req.length) pb.push('requetes en echec : ' + [...new Set(req)].slice(0, 3).join(', '))
  const muets = clics.filter(c => !c.ok)
  if (muets.length) pb.push('boutons en echec : ' + muets.slice(0, 4).map(c => '« ' + c.nom + ' »' + (c.raison ? ' (' + c.raison + ')' : '')).join(' ; '))
  if (sansNom) pb.push(sansNom + ' element(s) sans nom (accessibilite)')
  ecrans.push({ n, url: u, statut: st, ms, essai1: o1, essai2: o2, lentUneFois: !!(o2 && o2.utile <= 3000), utile: (o2 || o1).utile, tiersLents: (o2 || o1).tiersEnVol, elements: m.elements.length, boutonsCliques: clics.length, titre: m.titre, problemes: pb })
  if (pb.length) rouges.push({ n, url: u, problemes: pb })
  console.log(`${n} ${pb.length ? 'ROUGE' : 'vert '} ${u} | ${st} | ${o1.ms}${o2 ? '/' + o2.ms : ''} ms (DOM ${o1.dom}, utile ${(o2 || o1).utile}${(o2 || o1).tiersEnVol.length ? ', tiers en vol : ' + [...new Set((o2 || o1).tiersEnVol.map(x => x.hote))].join(',') : ''}) | charge ${o1.charge.loadavg[0]}, mém. libre ${o1.charge.memLibreMo} Mo, swap ${o1.charge.swapUtiliseMo} Mo | ${m.elements.length} elements, ${clics.length} cliques${pb.length ? ' | ' + pb.join(' ; ') : ''}`)
  for (const l of m.liens) { const c = cle(l); if (!vus.has(c) && !file.includes(c)) file.push(c) }
}
await b.close()
const total = { ecrans: ecrans.length, elements: ecrans.reduce((s, x) => s + x.elements, 0), cliques: ecrans.reduce((s, x) => s + x.boutonsCliques, 0), rouges: rouges.length, ecrituresBloquees: ecrituresBloquees.length, secondes: Math.round((Date.now() - t0) / 1000) }
fs.writeFileSync(`${OUT}/rapport.json`, JSON.stringify({ base: BASE, appareil: APP, valable: true, sante, total, ecrans, rouges, ecrituresBloquees: [...new Set(ecrituresBloquees)] }, null, 1))
console.log(`FIN ${rouges.length ? 'ROUGE' : 'VERT'} : ${total.ecrans} ecrans, ${total.elements} elements lus, ${total.cliques} boutons cliques, ${total.rouges} ecran(s) rouge(s), ${total.ecrituresBloquees} ecriture(s) bloquee(s), ${total.secondes} s`)
process.exit(rouges.length ? 1 : 0)

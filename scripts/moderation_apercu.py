#!/usr/bin/env python3
"""Aperçu de modération des entrées visiteurs, en lecture seule (fiche HS-MODERATION-LECTURE, 03/12/2026).

Lit le JSON de l'état des entrées ({total, non_envoyes, lignes:[{ref, sujet, envoye, essais, erreur, texte}]})
depuis un fichier, sans aucun appel réseau ni jeton, et écrit une page HTML autonome :
nouvelles entrées en tête, entrées historiques et de test grisées en bas.
Usage : python3 scripts/moderation_apercu.py entrees.json [sortie.html]   (sortie par défaut : moderation.html)
"""
import html, json, sys


def genre(l):
    ref, sujet = str(l.get("ref") or ""), str(l.get("sujet") or "")
    if sujet.startswith("[historique]"):
        return "historique"
    if ref.startswith("test/"):
        return "test"
    return "nouvelle"


def page(d):
    lignes = list(d.get("lignes") or [])
    ordre = {"nouvelle": 0, "test": 1, "historique": 2}
    lignes.sort(key=lambda l: (ordre[genre(l)], str(l.get("envoye") or "")), reverse=False)
    n_nouv = sum(1 for l in lignes if genre(l) == "nouvelle")
    rangs = []
    for l in lignes:
        g = genre(l)
        e = html.escape
        envoi = e(str(l.get("envoye") or "")) or "non envoyée"
        rangs.append(
            f'<tr class="{g}"><td>{e(g)}</td><td>{e(str(l.get("ref") or ""))}</td>'
            f'<td>{e(str(l.get("sujet") or ""))}</td><td>{envoi}</td>'
            f'<td>{e(str(l.get("essais") or 0))}</td><td>{e(str(l.get("erreur") or ""))}</td></tr>')
    titre = f"{n_nouv} nouvelle{'s' if n_nouv > 1 else ''} entrée{'s' if n_nouv > 1 else ''} sur {len(lignes)}" if n_nouv else f"Aucune nouvelle entrée sur {len(lignes)}"
    return f"""<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Entrées visiteurs — lecture seule</title><style>
body{{font:15px/1.4 system-ui,sans-serif;margin:16px;color:#1b1b1b;background:#fff}}h1{{font-size:20px}}
table{{border-collapse:collapse;width:100%}}th,td{{padding:8px;border-bottom:1px solid #ddd;text-align:left;vertical-align:top;font-size:14px}}
tr.historique td,tr.test td{{color:#888}}tr.nouvelle td:first-child{{font-weight:700;color:#0a6b3d}}
td:nth-child(3){{overflow-wrap:anywhere}}td:first-child{{white-space:nowrap}}
@media (max-width:560px){{th:nth-child(2),td:nth-child(2),th:nth-child(5),td:nth-child(5),th:nth-child(6),td:nth-child(6){{display:none}}}}
</style></head><body><h1>{html.escape(titre)}</h1>
<p>Lecture seule : cette page ne modifie rien. Non envoyées au fondateur : {html.escape(str(d.get("non_envoyes", 0)))}.</p>
<table><thead><tr><th>Type</th><th>Référence</th><th>Sujet</th><th>Envoyée</th><th>Essais</th><th>Erreur</th></tr></thead>
<tbody>{''.join(rangs)}</tbody></table></body></html>
"""


def main(argv):
    if len(argv) < 2:
        sys.exit(__doc__)
    d = json.load(open(argv[1], encoding="utf-8"))
    sortie = argv[2] if len(argv) > 2 else "moderation.html"
    open(sortie, "w", encoding="utf-8").write(page(d))
    print(sortie)


if __name__ == "__main__":
    main(sys.argv)

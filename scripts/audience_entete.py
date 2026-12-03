#!/usr/bin/env python3
"""En-tête d'audience en français pour les rapports (fiche HS-AUDIENCE-RAPPORT, 03/12/2026).

Lit le JSON de /api/hs/audience (clé « jours » : day, visiteurs, recherches, contributions)
depuis un fichier ou l'entrée standard, sans aucun appel réseau, et écrit 3 lignes :
  1. hier ; 2. les 7 derniers jours complets ; 3. le cumul depuis le premier jour mesuré.
Usage : python3 scripts/audience_entete.py fichier.json  (ou : ... | python3 scripts/audience_entete.py -)
"""
import json, sys
from datetime import date, timedelta

MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août",
        "septembre", "octobre", "novembre", "décembre"]


def nombre(n, singulier, pluriel=None):
    """« zéro visiteur », « 1 visiteur », « 2 visiteurs » (zéro en toutes lettres, singulier)."""
    pluriel = pluriel or singulier + "s"
    if n == 0:
        return "zéro " + singulier
    return f"{n} {singulier if n == 1 else pluriel}"


def jour_fr(d):
    return f"{'1er' if d.day == 1 else d.day} {MOIS[d.month - 1]}"


def trio(v, r, c):
    return f"{nombre(v, 'visiteur')}, {nombre(r, 'recherche')}, {nombre(c, 'contribution')}"


def entete(donnees, aujourd_hui=None):
    jours = {}
    for j in donnees.get("jours", []):
        try:
            d = date.fromisoformat(j["day"])
        except (KeyError, ValueError):
            continue
        jours[d] = (int(j.get("visiteurs") or 0), int(j.get("recherches") or 0), int(j.get("contributions") or 0))
    if not jours:
        return ["Audience : aucune donnée reçue."]
    auj = aujourd_hui or max(jours)
    hier = auj - timedelta(days=1)
    semaine = [hier - timedelta(days=i) for i in range(7)]

    def somme(liste):
        t = [jours.get(d, (0, 0, 0)) for d in liste]
        return tuple(sum(x[i] for x in t) for i in range(3))

    debut = min(jours)
    cumul = somme([d for d in jours if d < auj])
    return [
        f"Hier ({jour_fr(hier)}) : {trio(*jours.get(hier, (0, 0, 0)))}.",
        f"7 derniers jours ({jour_fr(semaine[-1])} au {jour_fr(hier)}) : {trio(*somme(semaine))}.",
        f"Depuis le {jour_fr(debut)} {debut.year} : {trio(*cumul)}.",
    ]


def main(argv):
    src = argv[1] if len(argv) > 1 else "-"
    texte = sys.stdin.read() if src == "-" else open(src, encoding="utf-8").read()
    print("\n".join(entete(json.loads(texte))))


if __name__ == "__main__":
    main(sys.argv)

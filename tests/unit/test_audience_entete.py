import json, os, sys, unittest
from datetime import date
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "scripts"))
from audience_entete import entete, nombre

FIX = os.path.join(os.path.dirname(__file__), "..", "fixtures", "audience-fictive.json")


class T(unittest.TestCase):
    def test_pluriels(self):
        self.assertEqual(nombre(0, "visiteur"), "zéro visiteur")
        self.assertEqual(nombre(1, "visiteur"), "1 visiteur")
        self.assertEqual(nombre(2, "visiteur"), "2 visiteurs")

    def test_trois_lignes(self):
        l = entete(json.load(open(FIX, encoding="utf-8")))
        self.assertEqual(len(l), 3)
        self.assertEqual(l[0], "Hier (9 janvier) : 1 visiteur, zéro recherche, 1 contribution.")
        self.assertEqual(l[1], "7 derniers jours (3 janvier au 9 janvier) : 3 visiteurs, 4 recherches, 3 contributions.")
        self.assertEqual(l[2], "Depuis le 1er janvier 2030 : 8 visiteurs, 6 recherches, 3 contributions.")

    def test_vide(self):
        self.assertEqual(entete({"jours": []}), ["Audience : aucune donnée reçue."])

    def test_jour_absent_compte_zero(self):
        l = entete({"jours": [{"day": "2030-02-10", "visiteurs": 1}]}, aujourd_hui=date(2030, 2, 12))
        self.assertTrue(l[0].startswith("Hier (11 février) : zéro visiteur"))


if __name__ == "__main__":
    unittest.main()

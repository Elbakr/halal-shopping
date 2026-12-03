import json, os, subprocess, sys, tempfile, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "scripts"))
from moderation_apercu import page, genre

FIX = os.path.join(os.path.dirname(__file__), "..", "fixtures", "entrees-fictives.json")


class T(unittest.TestCase):
    def test_cinq_lignes_nouvelles_en_tete(self):
        h = page(json.load(open(FIX, encoding="utf-8")))
        self.assertEqual(h.count("<tr class="), 5)
        self.assertIn("2 nouvelles entrées sur 5", h)
        self.assertLess(h.index('class="nouvelle"'), h.index('class="test"'))
        self.assertLess(h.index('class="test"'), h.index('class="historique"'))

    def test_echappement(self):
        h = page(json.load(open(FIX, encoding="utf-8")))
        self.assertIn("&lt;b&gt;B&lt;/b&gt;", h)
        self.assertNotIn("<b>B</b>", h)

    def test_aucune_nouvelle(self):
        self.assertIn("Aucune nouvelle entrée sur 0", page({"lignes": []}))

    def test_cli(self):
        with tempfile.TemporaryDirectory() as t:
            out = os.path.join(t, "m.html")
            subprocess.run([sys.executable, os.path.join(os.path.dirname(__file__), "..", "..", "scripts", "moderation_apercu.py"), FIX, out], check=True, capture_output=True)
            self.assertTrue(os.path.getsize(out) > 500)


if __name__ == "__main__":
    unittest.main()

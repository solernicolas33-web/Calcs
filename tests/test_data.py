"""Valida la estructura SEO/UX de data/calculadoras.json (CLAUDE.md)."""
import json
import re
import unittest
from pathlib import Path

DATA = json.loads((Path(__file__).resolve().parent.parent / "data" / "calculadoras.json").read_text(encoding="utf-8"))
ENGINES = set(re.findall(r"^\s*'?([\w-]+)'?:", (Path(__file__).resolve().parent.parent / "src/lib/engines.js").read_text(encoding="utf-8").split("export const engines")[1], re.M))

LOTE_3 = {"plazo-fijo-uva-vs-tradicional", "interes-compuesto-aportes", "cuotas-sin-interes-vs-contado",
          "pago-minimo-tarjeta-credito", "rendimiento-ahorro-dolares", "punto-de-equilibrio-negocio"}


class TestDatos(unittest.TestCase):
    def test_slugs_unicos(self):
        slugs = [c["slug"] for c in DATA]
        self.assertEqual(len(slugs), len(set(slugs)))
        for s in slugs:
            self.assertRegex(s, r"^[a-z0-9]+(-[a-z0-9]+)*$")

    def test_titulos_y_descripciones_unicos(self):
        for k in ("titulo", "descripcion", "nombre"):
            vals = [c[k] for c in DATA]
            self.assertEqual(len(vals), len(set(vals)), k)
        for c in DATA:
            self.assertLessEqual(len(c["titulo"]), 75, c["slug"])
            self.assertTrue(110 <= len(c["descripcion"]) <= 165, (c["slug"], len(c["descripcion"])))

    def test_contenido_educativo(self):
        for c in DATA:
            self.assertIn(c["engine"], ENGINES, c["slug"])
            self.assertGreaterEqual(len(c["faq"]), 4 if c["slug"] in LOTE_3 else 3, c["slug"])
            self.assertTrue(c["comoFunciona"] and c["ejemplo"] and c["formula"]["texto"], c["slug"])

    def test_inputs_validos(self):
        for c in DATA:
            ids = [i["id"] for i in c["inputs"]]
            self.assertEqual(len(ids), len(set(ids)))
            for i in c["inputs"]:
                self.assertLessEqual(i["min"], i["default"], (c["slug"], i["id"]))
                self.assertLessEqual(i["default"], i["max"], (c["slug"], i["id"]))
                self.assertGreater(i["step"], 0)


if __name__ == "__main__":
    unittest.main()

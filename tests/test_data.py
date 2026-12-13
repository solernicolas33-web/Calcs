"""Valida la estructura SEO/UX de data/calculadoras.json (CLAUDE.md)."""
import json
import re
import subprocess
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


class TestEnlazado(unittest.TestCase):
    """Enlazado interno: se ejecuta la función real de src/lib/calculadoras.js con Node."""

    @classmethod
    def setUpClass(cls):
        js = ("import { calculadoras, relacionadas } from './src/lib/calculadoras.js';"
              "console.log(JSON.stringify(Object.fromEntries(calculadoras.map((c) => [c.slug, relacionadas(c).map((r) => r.slug)]))))")
        out = subprocess.run(["node", "--input-type=module", "-e", js], capture_output=True, text=True,
                             encoding="utf-8", check=True, cwd=Path(__file__).resolve().parent.parent).stdout
        cls.enlaces = json.loads(out)

    def test_relacionadas_de_la_misma_categoria(self):
        cat = {c["slug"]: c["categoria"] for c in DATA}
        for slug, rel in self.enlaces.items():
            self.assertEqual(len(rel), len(set(rel)), slug)
            self.assertNotIn(slug, rel)
            self.assertGreaterEqual(sum(cat[r] == cat[slug] for r in rel), 4, slug)

    def test_ninguna_calculadora_huerfana(self):
        enlazadas = {r for rel in self.enlaces.values() for r in rel}
        self.assertEqual(enlazadas, {c["slug"] for c in DATA})

    def test_principales_enlazan_a_recientes(self):
        recientes = {c["slug"] for c in DATA[-6:]}
        for c in DATA[:10]:
            self.assertTrue(recientes & set(self.enlaces[c["slug"]]), c["slug"])


if __name__ == "__main__":
    unittest.main()

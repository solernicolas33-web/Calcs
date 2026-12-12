"""Tests de validación matemática de las fórmulas de data/calculadoras.json.

Cada fórmula tiene (1) valores calculados a mano / forma cerrada independiente
de la implementación y (2) un cruce contra los motores JS reales
(src/lib/engines.js) ejecutados con Node.
"""
import json
import math
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


# ---------- Referencias independientes (forma cerrada) ----------
def ref_interes_compuesto(capital, aporte, tasa, anios):
    m = tasa / 100 / 12
    n = anios * 12
    if m == 0:
        saldo = capital + aporte * n
    else:
        saldo = capital * (1 + m) ** n + aporte * ((1 + m) ** n - 1) / m
    aportado = capital + aporte * n
    return saldo, aportado, saldo - aportado


def ref_inflacion(monto, inflacion, anios):
    f = (1 + inflacion / 100) ** anios
    return (f - 1) * 100, monto / f, (1 - 1 / f) * 100, monto * f


def ref_plazo_vs_dolar(monto, tna, dolar, devaluacion, meses):
    pf = monto * (1 + tna / 100 / 12) ** meses
    dol = monto / dolar * dolar * (1 + devaluacion / 100) ** (meses / 12)
    return pf, dol


def ref_cuota_francesa(monto, tna, cuotas):
    i = tna / 100 / 12
    if i == 0:
        return monto / cuotas
    return monto * i / (1 - (1 + i) ** -cuotas)


def ref_roi(inversion, final, ingresos, anios):
    ret = final + ingresos
    return (ret - inversion) / inversion * 100, (ret / inversion) ** (1 / anios) * 100 - 100


def run_js(casos):
    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8") as f:
        json.dump(casos, f)
        ruta = f.name
    try:
        out = subprocess.run(
            ["node", str(ROOT / "scripts" / "eval-engines.mjs"), ruta],
            capture_output=True, text=True, check=True, cwd=ROOT,
        ).stdout
    finally:
        Path(ruta).unlink(missing_ok=True)
    return json.loads(out)


class TestValoresConocidos(unittest.TestCase):
    """Valores verificables a mano."""

    def test_interes_compuesto_sin_aportes_anual(self):
        # 12% anual capitalizado mensualmente 1 año: 1000 * 1.01^12 = 1126.8250...
        saldo, aportado, interes = ref_interes_compuesto(1000, 0, 12, 1)
        self.assertAlmostEqual(saldo, 1126.8250301, places=4)
        self.assertEqual(aportado, 1000)

    def test_interes_compuesto_tasa_cero(self):
        saldo, aportado, interes = ref_interes_compuesto(1000, 100, 0, 2)
        self.assertEqual(saldo, 3400)
        self.assertEqual(interes, 0)

    def test_interes_compuesto_solo_aportes(self):
        # 100/mes, 12% anual, 1 año: 100 * (1.01^12 - 1)/0.01 = 1268.25030...
        saldo, _, _ = ref_interes_compuesto(0, 100, 12, 1)
        self.assertAlmostEqual(saldo, 1268.2503013, places=4)

    def test_inflacion(self):
        acum, poder, perdida, necesario = ref_inflacion(100000, 100, 3)
        self.assertAlmostEqual(acum, 700.0)  # 2^3 - 1
        self.assertAlmostEqual(poder, 12500.0)
        self.assertAlmostEqual(perdida, 87.5)
        self.assertAlmostEqual(necesario, 800000.0)

    def test_plazo_fijo_vs_dolar(self):
        pf, dol = ref_plazo_vs_dolar(1200, 12, 1000, 20, 12)
        self.assertAlmostEqual(pf, 1200 * 1.01 ** 12, places=6)  # 1352.19...
        self.assertAlmostEqual(dol, 1440.0, places=6)

    def test_cuota_francesa(self):
        # Ejemplo clásico: 100.000 al 12% TNA (1% mensual) en 12 cuotas = 8884.8788...
        self.assertAlmostEqual(ref_cuota_francesa(100000, 12, 12), 8884.8788, places=3)
        self.assertAlmostEqual(ref_cuota_francesa(1200, 0, 12), 100.0)

    def test_roi(self):
        roi, cagr = ref_roi(10000, 15000, 0, 3)
        self.assertAlmostEqual(roi, 50.0)
        self.assertAlmostEqual(cagr, 14.4714243, places=5)  # 1.5^(1/3) - 1
        roi2, _ = ref_roi(1000, 800, 50, 2)
        self.assertAlmostEqual(roi2, -15.0)


class TestMotoresJS(unittest.TestCase):
    """Cruza los motores JS reales contra las referencias de arriba."""

    def test_cruce_js_python(self):
        casos = [
            {"engine": "interes-compuesto", "values": dict(capital=10000, aporte=500, tasa=8, anios=20)},
            {"engine": "interes-compuesto", "values": dict(capital=0, aporte=100, tasa=0, anios=5)},
            {"engine": "inflacion-acumulada", "values": dict(monto=100000, inflacion=25, anios=5)},
            {"engine": "plazo-fijo-vs-dolar", "values": dict(monto=1000000, tna=40, dolar=1000, devaluacion=30, meses=12)},
            {"engine": "prestamo-frances", "values": dict(monto=1000000, tna=60, cuotas=24)},
            {"engine": "prestamo-frances", "values": dict(monto=120000, tna=0, cuotas=12)},
            {"engine": "roi", "values": dict(inversion=10000, final=15000, ingresos=0, anios=3)},
            {"engine": "roi", "values": dict(inversion=5000, final=7000, ingresos=800, anios=2.5)},
        ]
        res = run_js(casos)
        tol = dict(rel_tol=1e-9, abs_tol=1e-6)

        v = casos[0]["values"]
        s = res[0]["summary"]
        exp = ref_interes_compuesto(**v)
        for got, want in zip(s[:3], exp):
            self.assertTrue(math.isclose(got, want, **tol), (got, want))
        # último año de la tabla = saldo final
        self.assertTrue(math.isclose(res[0]["rows"][-1]["saldo"], exp[0], **tol))
        self.assertEqual(len(res[0]["rows"]), 20)

        exp = ref_interes_compuesto(**casos[1]["values"])
        self.assertTrue(math.isclose(res[1]["summary"][0], exp[0], **tol))
        self.assertEqual(res[1]["summary"][2], 0)

        exp = ref_inflacion(**casos[2]["values"])
        for got, want in zip(res[2]["summary"], exp):
            self.assertTrue(math.isclose(got, want, **tol), (got, want))

        v = casos[3]["values"]
        pf, dol = ref_plazo_vs_dolar(**v)
        s = res[3]["summary"]
        self.assertTrue(math.isclose(s[0], pf, **tol))
        self.assertTrue(math.isclose(s[1], dol, **tol))
        self.assertTrue(math.isclose(s[2], abs(pf - dol), **tol))
        self.assertEqual(s[3], "Plazo fijo" if pf > dol else "Dólar")
        self.assertTrue(math.isclose(s[6], ((1 + 0.4 / 12) ** 12 - 1) * 100, **tol))
        self.assertEqual(len(res[3]["rows"]), 12)

        for idx in (4, 5):
            v = casos[idx]["values"]
            cuota = ref_cuota_francesa(**v)
            s = res[idx]["summary"]
            rows = res[idx]["rows"]
            self.assertTrue(math.isclose(s[0], cuota, **tol))
            self.assertTrue(math.isclose(s[1], cuota * v["cuotas"], **tol))
            self.assertTrue(math.isclose(s[2], cuota * v["cuotas"] - v["monto"], **tol))
            # amortización: capital suma el monto, saldo final 0, primer interés = monto * i
            self.assertTrue(math.isclose(sum(r["capital"] for r in rows), v["monto"], rel_tol=1e-9))
            self.assertAlmostEqual(rows[-1]["saldo"], 0, places=6)
            self.assertTrue(math.isclose(rows[0]["interes"], v["monto"] * v["tna"] / 100 / 12, **tol))
            for r in rows:
                self.assertTrue(math.isclose(r["interes"] + r["capital"], cuota, **tol))

        for idx in (6, 7):
            v = casos[idx]["values"]
            roi, cagr = ref_roi(**v)
            s = res[idx]["summary"]
            self.assertTrue(math.isclose(s[0], roi, **tol))
            self.assertTrue(math.isclose(s[2], cagr, **tol))
            self.assertTrue(math.isclose(s[1], v["final"] + v["ingresos"] - v["inversion"], **tol))
            # el valor implícito final coincide con el retorno total
            self.assertTrue(math.isclose(res[idx]["rows"][-1]["valor"], v["final"] + v["ingresos"], rel_tol=1e-9))

    def test_defaults_del_json_calculan(self):
        """Los valores por defecto de cada calculadora producen resultados finitos."""
        data = json.loads((ROOT / "data" / "calculadoras.json").read_text(encoding="utf-8"))
        casos = [{"engine": c["engine"], "values": {i["id"]: i["default"] for i in c["inputs"]}} for c in data]
        for res in run_js(casos):
            for x in res["summary"]:
                if isinstance(x, (int, float)):
                    self.assertTrue(math.isfinite(x))


if __name__ == "__main__":
    unittest.main()

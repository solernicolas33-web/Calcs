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
            capture_output=True, text=True, encoding="utf-8", check=True, cwd=ROOT,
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


# =====================================================================
# LOTE 1 — Argentina, México, España, salud y utilidad diaria
# Cada motor tiene (1) valores calculados a mano / forma cerrada y (2) un cruce
# contra una referencia independiente escrita en Python.
# =====================================================================
import datetime as _dt
import calendar as _cal

TOL = dict(rel_tol=1e-9, abs_tol=1e-6)


def close(a, b, **kw):
    return math.isclose(a, b, **(kw or TOL))


def lote(casos):
    """Corre una lista [(engine, values), ...] en Node y devuelve [{summary, rows}, ...]."""
    return run_js([{"engine": e, "values": v} for e, v in casos])


# ---------- Referencias independientes ----------
GAN_PAGAN = [0, 108424.59, 303588.86, 563807.89, 1051718.57, 2905779.13, 5150168.23, 9102244.70, 15908598.62]
GAN_DESDE = [0, 2168491.89, 4336983.77, 6505475.65, 9758213.49, 19516426.99, 29274640.48, 43911960.73, 65867941.10]
GAN_ALIC = [.05, .09, .12, .15, .19, .23, .27, .31, .35]


def ref_ganancias(bruto, hijos, conyuge, act=0.0):
    f = 1 + act / 100
    neta = bruto * 6 * (1 - 0.17) - (5585736.93 + 19550079.27 + conyuge * 5260643.86 + hijos * 2652961.90) * f
    if neta <= 0:
        return 0.0, 0.0
    k = max(i for i in range(9) if neta > GAN_DESDE[i] * f)
    imp = GAN_PAGAN[k] * f + (neta - GAN_DESDE[k] * f) * GAN_ALIC[k]
    return neta, imp


def ref_pmt(cap, tasa_anual_pct, n):
    i = tasa_anual_pct / 100 / 12
    return cap / n if i == 0 else cap * i / (1 - (1 + i) ** -n)


def ref_vac_mx(n):
    if n <= 5:
        return {1: 12, 2: 14, 3: 16, 4: 18, 5: 20}[max(n, 1)]
    return 22 + 2 * ((n - 6) // 5)


def ref_irpf(bruto, hijos=0, ajuste=0.0):
    ss = min(bruto, 5101.20 * 12) * 0.065
    rn = max(0, bruto - ss - 2000)
    if rn <= 14852:
        red = 7302
    elif rn <= 17673.52:
        red = 7302 - 1.75 * (rn - 14852)
    elif rn <= 19747.5:
        red = 2364.34 - 1.14 * (rn - 17673.52)
    else:
        red = 0
    base = max(0, rn - red)
    minimo = 5550 + sum([2400, 2700, 4000, 4500, 4500][:hijos])
    lim = [12450, 20200, 35200, 60000, 300000, 1e18]
    tipos = [max(0, t + ajuste / 100) for t in (.19, .24, .30, .37, .45, .47)]

    def escala(x):
        tot, ant = 0.0, 0
        for l, t in zip(lim, tipos):
            tot += max(0, min(x, l) - ant) * t
            ant = l
        return tot

    irpf = max(0, escala(base) - escala(minimo))
    return ss, irpf, bruto - ss - irpf


AUT = [(670, 653.59), (900, 718.95), (1166.7, 849.67), (1300, 950.98), (1500, 960.78), (1700, 960.78), (1850, 1143.79),
       (2030, 1209.15), (2330, 1274.51), (2760, 1356.21), (3190, 1437.91), (3620, 1519.61), (4050, 1601.31),
       (6000, 1732.03), (1e18, 1928.10)]


def ref_hipoteca_var(cap, anios, euribor, dif, var):
    saldo, tot = cap, 0.0
    for y in range(1, anios + 1):
        t = max(0, euribor + var * (y - 1)) + dif
        i = t / 100 / 12
        cuota = ref_pmt(saldo, t, (anios - y + 1) * 12)
        for _ in range(12):
            inte = saldo * i
            tot += inte
            saldo -= cuota - inte
    return tot


def ref_edad(nac, hoy):
    """Años/meses/días con 'fecha de nacimiento + n meses' recortando al fin de mes."""
    def add_months(d, n):
        ym = d.year * 12 + d.month - 1 + n
        y, m = divmod(ym, 12)
        return _dt.date(y, m + 1, min(d.day, _cal.monthrange(y, m + 1)[1]))
    n = (hoy.year - nac.year) * 12 + hoy.month - nac.month
    if add_months(nac, n) > hoy:
        n -= 1
    return n // 12, n % 12, (hoy - add_months(nac, n)).days


class TestLote1ValoresConocidos(unittest.TestCase):
    """Valores verificables a mano."""

    @classmethod
    def setUpClass(cls):
        cls.casos = {
            "sac": ("aguinaldo-sac", dict(mejorSueldo=1800000, dias=92, semestre=184, descuentos=17)),
            "sac_completo": ("aguinaldo-sac", dict(mejorSueldo=1200000, dias=184, semestre=184, descuentos=17)),
            "sac_excede": ("aguinaldo-sac", dict(mejorSueldo=1200000, dias=300, semestre=181, descuentos=0)),
            "liq": ("liquidacion-despido", dict(mejorSueldo=1800000, anios=4, meses=7, diaDespido=12, diasMes=30, preaviso=1, diasSemestre=72, diasAnio=163)),
            "liq_con_preaviso": ("liquidacion-despido", dict(mejorSueldo=1800000, anios=4, meses=7, diaDespido=12, diasMes=30, preaviso=0, diasSemestre=72, diasAnio=163)),
            "liq_6anios": ("liquidacion-despido", dict(mejorSueldo=1000000, anios=6, meses=0, diaDespido=30, diasMes=30, preaviso=1, diasSemestre=0, diasAnio=0)),
            "liq_3meses": ("liquidacion-despido", dict(mejorSueldo=1000000, anios=2, meses=3, diaDespido=30, diasMes=30, preaviso=0, diasSemestre=0, diasAnio=0)),
            "gan0": ("ganancias-cuarta-categoria", dict(bruto=1000000, hijos=0, conyuge=0, actualizacion=0)),
            "gan": ("ganancias-cuarta-categoria", dict(bruto=8000000, hijos=1, conyuge=0, actualizacion=0)),
            "gan_alto": ("ganancias-cuarta-categoria", dict(bruto=40000000, hijos=2, conyuge=1, actualizacion=0)),
            "gan_act": ("ganancias-cuarta-categoria", dict(bruto=10000000, hijos=0, conyuge=0, actualizacion=12.5)),
            "uva": ("plazo-fijo-uva", dict(monto=1000000, dias=90, inflacion=2, tasaUva=1, tnaTradicional=30)),
            "uva0": ("plazo-fijo-uva", dict(monto=500000, dias=180, inflacion=0, tasaUva=0, tnaTradicional=0)),
            "icl": ("alquiler-icl", dict(alquiler=400000, iclInicial=10, iclActual=14, meses=24, frecuencia=6, variacionIcl=0)),
            "icl_g": ("alquiler-icl", dict(alquiler=400000, iclInicial=10, iclActual=14, meses=24, frecuencia=12, variacionIcl=2)),
            "fin": ("finiquito-mexico", dict(salario=15000, diasPendientes=10, anios=3, diasAnio=150, diasDesdeAniv=120, vacTomadas=0, diasAguinaldo=15, primaVac=25)),
            "fin_tomadas": ("finiquito-mexico", dict(salario=15000, diasPendientes=0, anios=0, diasAnio=0, diasDesdeAniv=100, vacTomadas=10, diasAguinaldo=15, primaVac=25)),
            "agmx": ("aguinaldo-mexico", dict(salario=30000, diasAguinaldo=30, diasTrabajados=365, uma=117.31, tasaIsr=20)),
            "agmx_chico": ("aguinaldo-mexico", dict(salario=6000, diasAguinaldo=15, diasTrabajados=182.5, uma=117.31, tasaIsr=20)),
            "es30": ("salario-neto-espana", dict(bruto=30000, pagas=14, hijos=0, ajuste=0)),
            "es15": ("salario-neto-espana", dict(bruto=15000, pagas=12, hijos=0, ajuste=0)),
            "es_hijos": ("salario-neto-espana", dict(bruto=30000, pagas=14, hijos=2, ajuste=0)),
            "es120": ("salario-neto-espana", dict(bruto=120000, pagas=12, hijos=0, ajuste=0)),
            "aut": ("cuota-autonomos", dict(ingresos=3000, gastos=700, basePct=0)),
            "aut_bajo": ("cuota-autonomos", dict(ingresos=800, gastos=200, basePct=0)),
            "aut_alto": ("cuota-autonomos", dict(ingresos=9000, gastos=1000, basePct=100)),
            "aut_cero": ("cuota-autonomos", dict(ingresos=500, gastos=900, basePct=0)),
            "hip1": ("hipoteca-fijo-vs-variable", dict(capital=100000, anios=1, tipoFijo=12, euribor=11, diferencial=1, variacion=0)),
            "tdee_h": ("tdee-macros", dict(sexo=1, edad=30, peso=75, altura=175, actividad=1.55, objetivo=0, proteina=1.8, grasaPct=25)),
            "tdee_m": ("tdee-macros", dict(sexo=0, edad=30, peso=75, altura=175, actividad=1.55, objetivo=-20, proteina=1.8, grasaPct=25)),
            "imc": ("imc", dict(peso=70, altura=170)),
            "imc_bajo": ("imc", dict(peso=45, altura=170)),
            "imc_ob": ("imc", dict(peso=120, altura=170)),
            "elec": ("consumo-electrico", dict(potencia=1500, cantidad=1, horas=4, dias=30, precio=80, aumento=0)),
            "elec_aum": ("consumo-electrico", dict(potencia=100, cantidad=2, horas=10, dias=30, precio=50, aumento=12)),
            "r3_dir": ("regla-de-tres", dict(tipo=1, a=8, resultado=120, b=20, a2=1, b2=1)),
            "r3_inv": ("regla-de-tres", dict(tipo=2, a=6, resultado=10, b=12, a2=1, b2=1)),
            "r3_dd": ("regla-de-tres", dict(tipo=3, a=3, resultado=120, b=5, a2=4, b2=6)),
            "r3_di": ("regla-de-tres", dict(tipo=4, a=90, resultado=6, b=160, a2=5, b2=8)),
            "r3_ii": ("regla-de-tres", dict(tipo=5, a=12, resultado=10, b=15, a2=8, b2=6)),
            "iva2": ("descuento-iva", dict(precio=12100, descuento=15, iva=21, modo=2)),
            "iva1": ("descuento-iva", dict(precio=10000, descuento=10, iva=21, modo=1)),
            "iva0": ("descuento-iva", dict(precio=500, descuento=0, iva=0, modo=1)),
            "tea12": ("tna-a-tea", dict(tna=40, frecuencia=12)),
            "tea1": ("tna-a-tea", dict(tna=25, frecuencia=1)),
            "tea0": ("tna-a-tea", dict(tna=0, frecuencia=12)),
            "ahorro": ("ahorro-meta", dict(meta=1200000, inicial=0, tna=0, meses=12)),
            "ahorro_i": ("ahorro-meta", dict(meta=5000000, inicial=500000, tna=24, meses=36)),
            "ahorro_cubre": ("ahorro-meta", dict(meta=100000, inicial=200000, tna=12, meses=24)),
            "edad1": ("edad-exacta", dict(dia=1, mes=1, anio=2000, hoy="2000-03-01")),
            "edad2": ("edad-exacta", dict(dia=15, mes=6, anio=1990, hoy="2026-12-11")),
            "edad3": ("edad-exacta", dict(dia=31, mes=1, anio=2000, hoy="2026-03-01")),
            "edad4": ("edad-exacta", dict(dia=29, mes=2, anio=2000, hoy="2026-02-28")),
            "edad5": ("edad-exacta", dict(dia=11, mes=12, anio=2000, hoy="2026-12-11")),
            "desc1": ("tiempo-descarga", dict(tamano=1, unidad=1024, velocidad=100, eficiencia=100)),
            "desc2": ("tiempo-descarga", dict(tamano=1, unidad=1, velocidad=8, eficiencia=100)),
            "desc3": ("tiempo-descarga", dict(tamano=3600, unidad=1, velocidad=8, eficiencia=100)),
            "desc4": ("tiempo-descarga", dict(tamano=1, unidad=1048576, velocidad=1, eficiencia=100)),
            "au1": ("proporcion-aurea", dict(medida=100, tipo=1, escala=1)),
            "au2": ("proporcion-aurea", dict(medida=100, tipo=2, escala=10)),
            "au3": ("proporcion-aurea", dict(medida=100, tipo=3, escala=1)),
        }
        claves = list(cls.casos)
        res = lote([cls.casos[k] for k in claves])
        cls.r = dict(zip(claves, res))

    # ---- 1. Aguinaldo SAC ----
    def test_sac(self):
        s = self.r["sac"]["summary"]
        self.assertAlmostEqual(s[0], 450000.0)  # 1.800.000 / 2 × 92/184
        self.assertAlmostEqual(s[1], 76500.0)   # 17 %
        self.assertAlmostEqual(s[2], 373500.0)
        self.assertAlmostEqual(s[3], 900000.0)
        self.assertAlmostEqual(s[4], 3.0)       # meses proporcionales
        self.assertAlmostEqual(self.r["sac"]["rows"][-1]["acumulado"], 450000.0)
        self.assertAlmostEqual(self.r["sac_completo"]["summary"][0], 600000.0)
        self.assertAlmostEqual(self.r["sac_completo"]["rows"][-1]["acumulado"], 600000.0)
        # los días no pueden superar el semestre
        self.assertAlmostEqual(self.r["sac_excede"]["summary"][0], 600000.0)

    # ---- 2. Liquidación por despido ----
    def test_liquidacion_valores(self):
        s = self.r["liq"]["summary"]
        haberes, indem, pre, integ = 720000, 9000000, 1800000, 1080000
        vac = 14 * 163 / 365 * (1800000 / 25)
        sac = 1800000 / 2 * 72 / 180 + (pre + integ + vac) / 12
        self.assertAlmostEqual(s[1], indem)
        self.assertAlmostEqual(s[2], pre + integ)
        self.assertAlmostEqual(s[3], vac, places=4)
        self.assertAlmostEqual(s[4], sac, places=4)
        self.assertAlmostEqual(s[0], haberes + indem + pre + integ + vac + sac, places=4)
        self.assertAlmostEqual(s[0], sum(r["importe"] for r in self.r["liq"]["rows"]), places=4)
        self.assertEqual(s[5], 14)

    def test_liquidacion_preaviso_otorgado(self):
        s = self.r["liq_con_preaviso"]["summary"]
        self.assertEqual(s[2], 0)  # sin preaviso ni integración
        self.assertAlmostEqual(s[1], 9000000)

    def test_liquidacion_antiguedad(self):
        s = self.r["liq_6anios"]["summary"]
        self.assertAlmostEqual(s[1], 6000000)       # 6 años
        self.assertAlmostEqual(s[2], 2000000)       # preaviso de 2 meses; despido a fin de mes: sin integración
        self.assertEqual(s[5], 21)                  # 6 años → 21 días de vacaciones
        # 2 años y 3 meses: la fracción NO supera 3 meses → 2 años de indemnización
        self.assertAlmostEqual(self.r["liq_3meses"]["summary"][1], 2000000)

    # ---- 3. Ganancias ----
    def test_ganancias(self):
        s0 = self.r["gan0"]["summary"]
        self.assertEqual(s0[0], 0)
        self.assertEqual(s0[2], 0)
        for clave, v in (("gan", (8000000, 1, 0)), ("gan_alto", (40000000, 2, 1))):
            neta, imp = ref_ganancias(*v)
            s = self.r[clave]["summary"]
            self.assertTrue(math.isclose(s[2], neta, abs_tol=0.01), (s[2], neta))
            self.assertTrue(math.isclose(s[1], imp, abs_tol=1.0), (s[1], imp))
            self.assertTrue(math.isclose(s[0], imp / 6, abs_tol=1.0))
            self.assertAlmostEqual(sum(r["base"] for r in self.r[clave]["rows"]), neta, places=4)
        # 8.000.000 con un hijo: neta 12.051.222 → tramo del 19 %
        self.assertEqual(self.r["gan"]["summary"][3], 19)
        self.assertEqual(self.r["gan_alto"]["summary"][3], 35)

    def test_ganancias_actualizacion(self):
        neta, imp = ref_ganancias(10000000, 0, 0, 12.5)
        s = self.r["gan_act"]["summary"]
        self.assertTrue(math.isclose(s[2], neta, abs_tol=0.01))
        self.assertTrue(math.isclose(s[1], imp, abs_tol=1.0))

    # ---- 4. Plazo fijo UVA ----
    def test_uva(self):
        final = 1000000 * 1.02 ** 3 * (1 + 0.01 * 90 / 365)
        s = self.r["uva"]["summary"]
        self.assertTrue(close(s[0], final))
        self.assertTrue(close(s[1], final - 1000000))
        self.assertTrue(close(s[3], (1.02 ** 3 - 1) * 100))
        self.assertTrue(close(s[4], 1000000 * (1 + 0.30 * 90 / 365)))
        self.assertTrue(close(self.r["uva"]["rows"][-1]["uva"], final))
        self.assertEqual(len(self.r["uva"]["rows"]), 3)
        # sin inflación ni tasas: el capital no cambia
        self.assertAlmostEqual(self.r["uva0"]["summary"][0], 500000.0)

    # ---- 5. Alquileres ICL ----
    def test_icl(self):
        s = self.r["icl"]["summary"]
        self.assertAlmostEqual(s[0], 560000.0)
        self.assertAlmostEqual(s[1], 40.0)
        self.assertAlmostEqual(s[2], 160000.0)
        self.assertAlmostEqual(s[4], 400000.0 * 24)  # variación 0: total = alquiler × meses
        self.assertEqual(len(self.r["icl"]["rows"]), 4)
        g = self.r["icl_g"]
        total = 400000 * 12 + 400000 * 1.02 ** 12 * 12
        self.assertTrue(close(g["summary"][4], total))
        self.assertTrue(close(g["summary"][3], 400000 * 1.02 ** 12))
        self.assertTrue(close(g["summary"][5], total / 24))

    # ---- 6. Finiquito México ----
    def test_finiquito(self):
        s = self.r["fin"]["summary"]
        diario = 500.0
        ag = diario * 15 * 150 / 365
        dias_vac = 18  # 4.º año de servicio
        vac = dias_vac * 120 / 365 * diario
        total = diario * 10 + ag + vac * 1.25
        self.assertTrue(close(s[1], ag))
        self.assertTrue(close(s[2], vac * 1.25))
        self.assertTrue(close(s[0], total))
        self.assertEqual(s[4], 18)
        self.assertTrue(close(s[3], 500.0))
        # vacaciones ya tomadas reducen lo pendiente; nunca baja de cero
        t = self.r["fin_tomadas"]["summary"]
        self.assertEqual(t[4], 12)
        self.assertEqual(t[5], 0)  # 12 × 100/365 = 3,29 días < 10 tomados
        self.assertEqual(t[0], 0)

    def test_vacaciones_lft(self):
        casos = [("finiquito-mexico", dict(salario=3000, diasPendientes=0, anios=a - 1, diasAnio=0, diasDesdeAniv=0, vacTomadas=0, diasAguinaldo=15, primaVac=25)) for a in range(1, 41)]
        res = lote(casos)
        for a, r in zip(range(1, 41), res):
            self.assertEqual(r["summary"][4], ref_vac_mx(a), a)
        self.assertEqual([ref_vac_mx(a) for a in (1, 5, 6, 10, 11, 16, 21)], [12, 20, 22, 22, 24, 26, 28])

    # ---- 7. Aguinaldo México ----
    def test_aguinaldo_mexico(self):
        s = self.r["agmx"]["summary"]
        self.assertAlmostEqual(s[0], 30000.0)
        self.assertAlmostEqual(s[1], 30 * 117.31)
        self.assertAlmostEqual(s[2], 30000 - 30 * 117.31)
        self.assertAlmostEqual(s[3], (30000 - 30 * 117.31) * 0.2)
        self.assertAlmostEqual(s[4], 30000 - (30000 - 30 * 117.31) * 0.2)
        self.assertAlmostEqual(self.r["agmx"]["rows"][-1]["acumulado"], 30000.0)
        # aguinaldo menor a 30 UMA: todo exento
        c = self.r["agmx_chico"]["summary"]
        self.assertAlmostEqual(c[0], 200 * 15 * 0.5)
        self.assertAlmostEqual(c[2], 0.0)
        self.assertAlmostEqual(c[3], 0.0)

    # ---- 8. Salario neto España ----
    def test_salario_espana_valores(self):
        s = self.r["es30"]["summary"]
        self.assertAlmostEqual(s[3], 1950.0)       # 6,5 % de 30.000
        self.assertAlmostEqual(s[2], 4926.0, places=6)  # 2365,5 + 1860 + 1755 − 1054,5
        self.assertAlmostEqual(s[1], 23124.0, places=6)
        self.assertAlmostEqual(s[0], 23124.0 / 14, places=6)
        # sueldo bajo: la reducción por trabajo deja el IRPF en cero
        b = self.r["es15"]["summary"]
        self.assertAlmostEqual(b[2], 0.0)
        self.assertAlmostEqual(b[1], 15000 - 975)
        # dos hijos: mínimo 10.650 → resta 2.023,5 en lugar de 1.054,5
        self.assertAlmostEqual(self.r["es_hijos"]["summary"][2], 5980.5 - 2023.5, places=6)
        # sueldo alto: base máxima de cotización y tramo del 45 %
        a = self.r["es120"]["summary"]
        ss = 5101.2 * 12 * 0.065
        rn = 120000 - ss - 2000
        irpf = 2365.5 + 1860 + 4500 + 9176 + (rn - 60000) * 0.45 - 1054.5
        self.assertAlmostEqual(a[3], ss, places=6)
        self.assertAlmostEqual(a[2], irpf, places=6)

    def test_salario_espana_cruce(self):
        casos = [(b, h, aj, p) for b in (12000, 18500, 19000, 24999, 45000, 65000, 250000) for h in (0, 3) for aj in (0, -2.5) for p in (12, 14)]
        res = lote([("salario-neto-espana", dict(bruto=b, pagas=p, hijos=h, ajuste=aj)) for b, h, aj, p in casos])
        for (b, h, aj, p), r in zip(casos, res):
            ss, irpf, neto = ref_irpf(b, h, aj)
            s = r["summary"]
            self.assertTrue(close(s[3], ss), (b, h, aj))
            self.assertTrue(close(s[2], irpf), (b, h, aj, s[2], irpf))
            self.assertTrue(close(s[1], neto), (b, h, aj))
            self.assertTrue(close(s[0], neto / p))

    # ---- 9. Cuota de autónomos ----
    def test_autonomos(self):
        s = self.r["aut"]["summary"]
        self.assertAlmostEqual(s[3], 2139.0)
        self.assertEqual(s[2], 9)
        self.assertAlmostEqual(s[0], 1274.51 * 0.315, places=6)
        self.assertEqual(round(s[0], 2), 401.47)  # coincide con la tabla oficial
        self.assertAlmostEqual(s[1], s[0] * 12)
        self.assertEqual(self.r["aut_bajo"]["summary"][2], 1)
        self.assertEqual(round(self.r["aut_bajo"]["summary"][0], 2), 205.88)
        alto = self.r["aut_alto"]["summary"]
        self.assertEqual(alto[2], 15)
        self.assertAlmostEqual(alto[0], 5101.2 * 0.315, places=6)
        self.assertEqual(round(alto[0], 2), 1606.88)
        # sin rendimientos: tramo 1
        self.assertEqual(self.r["aut_cero"]["summary"][2], 1)
        self.assertEqual(len(self.r["aut"]["rows"]), 15)

    def test_autonomos_tramos(self):
        # cada rendimiento cae en el tramo esperado (límites inclusivos por arriba)
        casos = []
        for k, (hasta, base) in enumerate(AUT[:-1]):
            casos.append((hasta - 0.01, k + 1))
            casos.append((hasta + 0.01, k + 2))
        res = lote([("cuota-autonomos", dict(ingresos=r / 0.93, gastos=0, basePct=0)) for r, _ in casos])
        for (rend, tramo), out in zip(casos, res):
            self.assertEqual(out["summary"][2], tramo, rend)
            self.assertEqual(round(out["summary"][0], 2), round(AUT[tramo - 1][1] * 0.315, 2))

    # ---- 10. Hipoteca ----
    def test_hipoteca(self):
        s = self.r["hip1"]["summary"]
        self.assertAlmostEqual(s[0], 8884.8788, places=3)  # 100.000 al 12 % en 12 meses
        self.assertAlmostEqual(s[1], ref_pmt(100000, 12, 12), places=6)  # Euríbor 11 + 1 = 12 %
        self.assertAlmostEqual(s[2], s[3], places=6)
        self.assertEqual(s[5], "Empate")

    def test_hipoteca_cruce(self):
        casos = [dict(capital=200000, anios=25, tipoFijo=2.9, euribor=2.3, diferencial=0.7, variacion=v) for v in (-0.1, 0, 0.1, 0.5)]
        casos.append(dict(capital=150000, anios=30, tipoFijo=0, euribor=0, diferencial=0, variacion=0))
        res = lote([("hipoteca-fijo-vs-variable", c) for c in casos])
        for c, r in zip(casos, res):
            n = c["anios"] * 12
            cuota = ref_pmt(c["capital"], c["tipoFijo"], n)
            s = r["summary"]
            self.assertTrue(close(s[0], cuota))
            self.assertTrue(close(s[2], cuota * n - c["capital"]))
            self.assertTrue(close(s[3], ref_hipoteca_var(c["capital"], c["anios"], c["euribor"], c["diferencial"], c["variacion"]), rel_tol=1e-9, abs_tol=1e-4))
            self.assertEqual(len(r["rows"]), c["anios"])
        # sin intereses: se devuelve exactamente el capital
        self.assertAlmostEqual(res[-1]["summary"][2], 0.0, places=6)

    # ---- 11. TDEE y macros ----
    def test_tdee(self):
        s = self.r["tdee_h"]["summary"]
        self.assertAlmostEqual(s[2], 1698.75)
        self.assertAlmostEqual(s[1], 1698.75 * 1.55)
        self.assertAlmostEqual(s[0], s[1])
        self.assertAlmostEqual(s[3], 135.0)
        self.assertAlmostEqual(s[4], s[0] * 0.25 / 9)
        # las calorías de los macros suman el objetivo
        self.assertAlmostEqual(s[3] * 4 + s[4] * 9 + s[5] * 4, s[0], places=6)
        m = self.r["tdee_m"]["summary"]
        self.assertAlmostEqual(m[2], 1532.75)  # mujer: −161 en vez de +5
        self.assertAlmostEqual(m[0], 1532.75 * 1.55 * 0.8)
        self.assertAlmostEqual(m[3] * 4 + m[4] * 9 + m[5] * 4, m[0], places=6)

    # ---- 12. IMC ----
    def test_imc(self):
        s = self.r["imc"]["summary"]
        self.assertAlmostEqual(s[0], 70 / 1.7 ** 2)
        self.assertEqual(s[1], "Peso normal")
        self.assertAlmostEqual(s[2], 18.5 * 1.7 ** 2)
        self.assertAlmostEqual(s[3], 24.9 * 1.7 ** 2)
        self.assertEqual(s[4], 0)
        self.assertEqual(self.r["imc_bajo"]["summary"][1], "Delgadez severa")  # IMC 15,57
        self.assertAlmostEqual(self.r["imc_bajo"]["summary"][4], 18.5 * 1.7 ** 2 - 45)
        self.assertEqual(self.r["imc_ob"]["summary"][1], "Obesidad grado III")  # IMC 41,5

    def test_imc_categorias(self):
        h = 1.6
        casos = [(15.9, "Delgadez severa"), (16.001, "Delgadez moderada"), (17.001, "Delgadez leve"), (18.501, "Peso normal"), (24.99, "Peso normal"),
                 (25.001, "Sobrepeso"), (30.001, "Obesidad grado I"), (35.001, "Obesidad grado II"), (40.001, "Obesidad grado III"), (55, "Obesidad grado III")]
        res = lote([("imc", dict(peso=b * h * h, altura=160)) for b, _ in casos])
        for (b, cat), r in zip(casos, res):
            self.assertEqual(r["summary"][1], cat, b)
            self.assertTrue(close(r["summary"][0], b))

    # ---- 13. Consumo eléctrico ----
    def test_consumo(self):
        s = self.r["elec"]["summary"]
        self.assertAlmostEqual(s[0], 180.0)
        self.assertAlmostEqual(s[1], 14400.0)
        self.assertAlmostEqual(s[2], 480.0)
        self.assertAlmostEqual(s[3], 120.0)
        self.assertAlmostEqual(s[4], 2160.0)
        self.assertAlmostEqual(s[5], 172800.0)
        a = self.r["elec_aum"]
        kwh = 100 * 2 * 10 * 30 / 1000
        g = 1.12 ** (1 / 12)
        total = sum(kwh * 50 * g ** k for k in range(12))
        self.assertAlmostEqual(a["summary"][0], 60.0)
        self.assertTrue(close(a["summary"][5], total))
        self.assertTrue(close(a["rows"][-1]["acumulado"], total))

    # ---- 14. Regla de tres ----
    def test_regla_de_tres(self):
        self.assertAlmostEqual(self.r["r3_dir"]["summary"][0], 300.0)
        self.assertAlmostEqual(self.r["r3_dir"]["summary"][1], 2.5)
        self.assertAlmostEqual(self.r["r3_inv"]["summary"][0], 5.0)       # el doble de obreros, la mitad de días
        self.assertAlmostEqual(self.r["r3_dd"]["summary"][0], 300.0)      # 120 × 5/3 × 6/4
        self.assertAlmostEqual(self.r["r3_di"]["summary"][0], 6 * 160 / 90 * 5 / 8)
        self.assertAlmostEqual(self.r["r3_ii"]["summary"][0], 10 * 12 / 15 * 8 / 6)
        self.assertAlmostEqual(self.r["r3_dir"]["summary"][2], 150.0)     # +150 %
        # el último paso de la tabla es el resultado
        self.assertAlmostEqual(self.r["r3_dir"]["rows"][-1]["valor"], 300.0)
        self.assertAlmostEqual(self.r["r3_dd"]["rows"][-1]["valor"], 300.0)
        self.assertEqual(len(self.r["r3_dir"]["rows"]), 5)
        self.assertEqual(len(self.r["r3_dd"]["rows"]), 6)

    # ---- 15. Descuento e IVA ----
    def test_descuento_iva(self):
        s = self.r["iva2"]["summary"]
        self.assertAlmostEqual(s[0], 10285.0)           # 12.100 × 0,85
        self.assertAlmostEqual(s[1], 1815.0)
        self.assertAlmostEqual(s[2], 8500.0)            # 10.285 / 1,21
        self.assertAlmostEqual(s[3], 1785.0)
        self.assertAlmostEqual(s[4], 12100.0)
        n = self.r["iva1"]["summary"]
        self.assertAlmostEqual(n[2], 9000.0)
        self.assertAlmostEqual(n[0], 10890.0)           # 9.000 × 1,21
        self.assertAlmostEqual(n[3], 1890.0)
        self.assertAlmostEqual(n[4], 12100.0)
        self.assertAlmostEqual(n[1], 1210.0)
        z = self.r["iva0"]["summary"]
        self.assertAlmostEqual(z[0], 500.0)
        self.assertAlmostEqual(z[1], 0.0)
        self.assertAlmostEqual(self.r["iva2"]["rows"][-1]["importe"], 10285.0)

    # ---- 16. TNA a TEA ----
    def test_tna_tea(self):
        s = self.r["tea12"]["summary"]
        self.assertAlmostEqual(s[0], ((1 + 0.4 / 12) ** 12 - 1) * 100, places=9)
        self.assertAlmostEqual(s[0], 48.2131, places=3)
        self.assertAlmostEqual(s[1], 40 / 12, places=9)       # TEM = TNA/12 con capitalización mensual
        self.assertAlmostEqual(s[5], 40.0, places=9)
        a = self.r["tea1"]["summary"]
        self.assertAlmostEqual(a[0], 25.0, places=9)           # capitalización anual: TEA = TNA
        self.assertAlmostEqual(a[4], 0.0, places=9)
        z = self.r["tea0"]["summary"]
        self.assertEqual(z[0], 0)
        rows = self.r["tea12"]["rows"]
        self.assertEqual(len(rows), 7)
        self.assertAlmostEqual(rows[-1]["tea"], (math.exp(0.4) - 1) * 100, places=9)  # continua
        teas = [r["tea"] for r in rows[:6]]
        self.assertEqual(teas, sorted(teas, reverse=True))      # más capitalizaciones → mayor TEA
        self.assertGreater(rows[-1]["tea"], teas[0])            # la continua es el límite

    # ---- 17. Ahorro programado ----
    def test_ahorro(self):
        a = self.r["ahorro"]["summary"]
        self.assertAlmostEqual(a[0], 100000.0)   # sin tasa: 1.200.000 / 12
        self.assertAlmostEqual(a[2], 0.0)
        s = self.r["ahorro_i"]
        i = 0.24 / 12
        g = (1 + i) ** 36
        aporte = (5000000 - 500000 * g) * i / (g - 1)
        self.assertTrue(close(s["summary"][0], aporte))
        self.assertAlmostEqual(s["summary"][0], 76548, delta=1)
        self.assertTrue(close(s["rows"][-1]["saldo"], 5000000))  # llega exactamente a la meta
        self.assertTrue(close(s["summary"][3], 4500000 / 36))
        self.assertEqual([r["mes"] for r in s["rows"]], [12, 24, 36])
        # el ahorro inicial ya cubre la meta
        self.assertEqual(self.r["ahorro_cubre"]["summary"][0], 0)

    # ---- 18. Edad exacta ----
    def test_edad(self):
        e1 = self.r["edad1"]["summary"]
        self.assertEqual(e1[0], 60)                    # enero (31) + febrero 2000 (29)
        self.assertEqual(e1[1], "0 años, 2 meses y 0 días")
        e2 = self.r["edad2"]["summary"]
        self.assertEqual(e2[0], (_dt.date(2026, 12, 11) - _dt.date(1990, 6, 15)).days)
        self.assertEqual(e2[1], "36 años, 5 meses y 26 días")
        self.assertEqual(e2[2], e2[0] // 7)
        self.assertEqual(e2[3], e2[0] * 24)
        self.assertEqual(e2[4], e2[0] * 1440)
        self.assertEqual(e2[5], (_dt.date(2027, 6, 15) - _dt.date(2026, 12, 11)).days)
        self.assertEqual(e2[6], "viernes")             # 15/06/1990 fue viernes
        # hito de 10.000 días
        f = _dt.date(1990, 6, 15) + _dt.timedelta(days=10000)
        self.assertEqual(self.r["edad2"]["rows"][2]["fecha"], f.strftime("%d/%m/%Y"))
        # cumpleaños hoy
        e5 = self.r["edad5"]["summary"]
        self.assertEqual(e5[1], "26 años, 0 meses y 0 días")
        self.assertEqual(e5[5], 0)

    def test_edad_bordes_de_mes(self):
        e3 = self.r["edad3"]["summary"]  # nacido un 31/01: 31/01 + 1 mes = 28/02 (recorte)
        self.assertEqual(e3[1], "26 años, 1 mes y 1 día")
        e4 = self.r["edad4"]["summary"]  # nacido un 29/02 de un bisiesto
        self.assertEqual(e4[1], "26 años, 0 meses y 0 días")

    def test_edad_cruce(self):
        hoy = _dt.date(2026, 12, 11)
        casos = []
        for y in (1950, 1984, 1999, 2000, 2012, 2024, 2026):
            for m in range(1, 13):
                for d in (1, 15, 28, 29, 30, 31):
                    try:
                        nac = _dt.date(y, m, min(d, _cal.monthrange(y, m)[1]))
                    except ValueError:
                        continue
                    if nac <= hoy:
                        casos.append((d, m, y))
        res = lote([("edad-exacta", dict(dia=d, mes=m, anio=y, hoy="2026-12-11")) for d, m, y in casos])
        for (d, m, y), r in zip(casos, res):
            nac = _dt.date(y, m, min(d, _cal.monthrange(y, m)[1]))
            años, meses, dias = ref_edad(nac, hoy)
            esperado = "%d %s, %d %s y %d %s" % (años, "año" if años == 1 else "años", meses, "mes" if meses == 1 else "meses", dias, "día" if dias == 1 else "días")
            self.assertEqual(r["summary"][0], (hoy - nac).days, (d, m, y))
            self.assertEqual(r["summary"][1], esperado, (d, m, y))

    # ---- 19. Tiempo de descarga ----
    def test_descarga(self):
        d1 = self.r["desc1"]["summary"]
        self.assertAlmostEqual(d1[1], 81.92)            # 1.024 MB × 8 / 100 Mbps
        self.assertEqual(d1[0], "1 min 22 s")
        self.assertAlmostEqual(d1[3], 12.5)             # 100 Mbps = 12,5 MB/s
        self.assertEqual(self.r["desc2"]["summary"][0], "1 s")
        self.assertEqual(self.r["desc3"]["summary"][0], "1 h")  # 3.600 MB a 1 MB/s = 3.600 s
        self.assertEqual(self.r["desc4"]["summary"][0], "97 d 2 h 10 min")

    def test_descarga_eficiencia(self):
        res = lote([("tiempo-descarga", dict(tamano=100, unidad=1, velocidad=80, eficiencia=e)) for e in (100, 80, 50)])
        self.assertAlmostEqual(res[0]["summary"][1], 10.0)
        self.assertAlmostEqual(res[1]["summary"][1], 12.5)
        self.assertAlmostEqual(res[2]["summary"][1], 20.0)
        self.assertEqual(len(res[0]["rows"]), 6)

    # ---- 20. Proporción áurea ----
    def test_proporcion_aurea(self):
        phi = (1 + 5 ** 0.5) / 2
        a1 = self.r["au1"]["summary"]
        self.assertAlmostEqual(a1[0], 100.0)
        self.assertAlmostEqual(a1[1], 100 / phi)
        self.assertAlmostEqual(a1[2], 100 * phi)
        self.assertAlmostEqual(a1[0] / a1[1], phi)
        self.assertAlmostEqual(a1[2] / a1[0], phi)
        self.assertAlmostEqual(a1[6], 1.6180339887, places=9)
        a2 = self.r["au2"]["summary"]  # se conoce el lado menor
        self.assertAlmostEqual(a2[1], 100.0)
        self.assertAlmostEqual(a2[0], 100 * phi)
        self.assertAlmostEqual(a2[3], 10 * phi)  # escala 1:10
        self.assertAlmostEqual(a2[4], 10.0)
        a3 = self.r["au3"]["summary"]  # se conoce la suma
        self.assertAlmostEqual(a3[2], 100.0)
        self.assertAlmostEqual(a3[0], 100 / phi)
        self.assertAlmostEqual(a3[5], a3[0] * a3[2])
        largos = [r["largo"] for r in self.r["au1"]["rows"]]
        for x, y in zip(largos, largos[1:]):
            self.assertAlmostEqual(x / y, phi)


class TestLote1Cruce(unittest.TestCase):
    """Barrido de parámetros: motor JS contra referencia Python en muchos puntos."""

    def test_sac_barrido(self):
        casos = [dict(mejorSueldo=s, dias=d, semestre=sem, descuentos=desc) for s in (250000, 1234567.89) for d in (1, 45, 90, 181, 184) for sem in (181, 184) for desc in (0, 17)]
        for c, r in zip(casos, lote([("aguinaldo-sac", c) for c in casos])):
            bruto = c["mejorSueldo"] / 2 * min(c["dias"], c["semestre"]) / c["semestre"]
            self.assertTrue(close(r["summary"][0], bruto))
            self.assertTrue(close(r["summary"][2], bruto * (1 - c["descuentos"] / 100)))
            self.assertTrue(close(r["rows"][-1]["acumulado"], bruto))

    def test_ganancias_barrido(self):
        casos = [dict(bruto=b, hijos=h, conyuge=c, actualizacion=a) for b in (1500000, 5000000, 9000000, 14000000, 22000000, 35000000, 60000000) for h in (0, 2) for c in (0, 1) for a in (0, 7.5)]
        for c, r in zip(casos, lote([("ganancias-cuarta-categoria", c) for c in casos])):
            neta, imp = ref_ganancias(c["bruto"], c["hijos"], c["conyuge"], c["actualizacion"])
            self.assertTrue(math.isclose(r["summary"][2], neta, abs_tol=0.01), c)
            self.assertTrue(math.isclose(r["summary"][1], imp, abs_tol=2.0), (c, r["summary"][1], imp))

    def test_uva_barrido(self):
        casos = [dict(monto=m, dias=d, inflacion=i, tasaUva=t, tnaTradicional=30) for m in (100000, 2500000) for d in (90, 120, 360) for i in (0, 1.5, 4) for t in (0, 1, 3)]
        for c, r in zip(casos, lote([("plazo-fijo-uva", c) for c in casos])):
            final = c["monto"] * (1 + c["inflacion"] / 100) ** (c["dias"] / 30) * (1 + c["tasaUva"] / 100 * c["dias"] / 365)
            self.assertTrue(close(r["summary"][0], final))
            self.assertTrue(close(r["rows"][-1]["uva"], final))

    def test_icl_barrido(self):
        casos = [dict(alquiler=a, iclInicial=i, iclActual=f, meses=m, frecuencia=fr, variacionIcl=g) for a in (300000, 900000) for i, f in ((10, 10), (10, 16.25)) for m in (12, 36) for fr in (3, 4, 6, 12) for g in (0, 3.2)]
        for c, r in zip(casos, lote([("alquiler-icl", c) for c in casos])):
            self.assertTrue(close(r["summary"][0], c["alquiler"] * c["iclActual"] / c["iclInicial"]))
            total = sum(c["alquiler"] * (1 + c["variacionIcl"] / 100) ** (k * c["frecuencia"]) * c["frecuencia"] for k in range(c["meses"] // c["frecuencia"]))
            self.assertTrue(close(r["summary"][4], total), c)
            self.assertEqual(len(r["rows"]), c["meses"] // c["frecuencia"])

    def test_finiquito_aguinaldo_mx_barrido(self):
        casos = [dict(salario=s, diasPendientes=dp, anios=a, diasAnio=da, diasDesdeAniv=dv, vacTomadas=vt, diasAguinaldo=ag, primaVac=pv)
                 for s in (8000, 42000) for dp in (0, 12) for a in (0, 4, 9, 14) for da in (30, 365) for dv in (60, 300) for vt in (0, 3) for ag in (15, 30) for pv in (25, 50)]
        for c, r in zip(casos, lote([("finiquito-mexico", c) for c in casos])):
            d = c["salario"] / 30
            vac = max(0, ref_vac_mx(c["anios"] + 1) * c["diasDesdeAniv"] / 365 - c["vacTomadas"]) * d
            total = d * c["diasPendientes"] + d * c["diasAguinaldo"] * c["diasAnio"] / 365 + vac * (1 + c["primaVac"] / 100)
            self.assertTrue(close(r["summary"][0], total), c)
        casos2 = [dict(salario=s, diasAguinaldo=ag, diasTrabajados=dt, uma=117.31, tasaIsr=t) for s in (5000, 20000, 90000) for ag in (15, 40) for dt in (90, 365) for t in (0, 25)]
        for c, r in zip(casos2, lote([("aguinaldo-mexico", c) for c in casos2])):
            bruto = c["salario"] / 30 * c["diasAguinaldo"] * c["diasTrabajados"] / 365
            exento = min(bruto, 30 * c["uma"])
            isr = (bruto - exento) * c["tasaIsr"] / 100
            self.assertTrue(close(r["summary"][0], bruto))
            self.assertTrue(close(r["summary"][3], isr))
            self.assertTrue(close(r["summary"][4], bruto - isr))

    def test_descuento_iva_barrido(self):
        casos = [dict(precio=p, descuento=d, iva=i, modo=m) for p in (99.99, 12100, 250000) for d in (0, 12.5, 50, 100) for i in (0, 10.5, 16, 21) for m in (1, 2)]
        for c, r in zip(casos, lote([("descuento-iva", c) for c in casos])):
            t = 1 + c["iva"] / 100
            base = c["precio"] * (1 - c["descuento"] / 100) / (1 if c["modo"] == 1 else t)
            self.assertTrue(close(r["summary"][2], base), c)
            self.assertTrue(close(r["summary"][0], base * t))
            self.assertTrue(close(r["summary"][3], base * (t - 1)))

    def test_tna_tea_barrido(self):
        casos = [(t, n) for t in (0, 5, 40, 120, 300) for n in (365, 52, 12, 4, 2, 1)]
        for (t, n), r in zip(casos, lote([("tna-a-tea", dict(tna=t, frecuencia=n)) for t, n in casos])):
            tea = (1 + t / 100 / n) ** n - 1
            self.assertTrue(close(r["summary"][0], tea * 100))
            self.assertTrue(close(r["summary"][1], ((1 + tea) ** (1 / 12) - 1) * 100))
            self.assertTrue(close(r["summary"][2], ((1 + tea) ** (1 / 365) - 1) * 100))

    def test_ahorro_barrido(self):
        casos = [dict(meta=m, inicial=i, tna=t, meses=n) for m in (800000, 6000000) for i in (0, 150000) for t in (0, 12, 60) for n in (6, 12, 30, 60)]
        for c, r in zip(casos, lote([("ahorro-meta", c) for c in casos])):
            i = c["tna"] / 100 / 12
            n = c["meses"]
            aporte = (c["meta"] - c["inicial"]) / n if i == 0 else (c["meta"] - c["inicial"] * (1 + i) ** n) * i / ((1 + i) ** n - 1)
            self.assertTrue(close(r["summary"][0], max(0, aporte)), c)
            if aporte > 0:
                self.assertTrue(close(r["rows"][-1]["saldo"], c["meta"]), c)

    def test_tdee_barrido(self):
        casos = [dict(sexo=s, edad=e, peso=p, altura=h, actividad=a, objetivo=o, proteina=2, grasaPct=30) for s in (0, 1) for e in (18, 45, 70) for p in (50, 95) for h in (155, 190) for a in (1.2, 1.9) for o in (-20, 0, 10)]
        for c, r in zip(casos, lote([("tdee-macros", c) for c in casos])):
            tmb = 10 * c["peso"] + 6.25 * c["altura"] - 5 * c["edad"] + (5 if c["sexo"] == 1 else -161)
            kcal = tmb * c["actividad"] * (1 + c["objetivo"] / 100)
            self.assertTrue(close(r["summary"][2], tmb))
            self.assertTrue(close(r["summary"][0], kcal))
            self.assertTrue(close(r["summary"][3], 2 * c["peso"]))
            self.assertTrue(close(r["summary"][4], kcal * 0.30 / 9))
            self.assertTrue(close(r["summary"][3] * 4 + r["summary"][4] * 9 + r["summary"][5] * 4, kcal))

    def test_regla_de_tres_barrido(self):
        vals = [(2.5, 7, 13.2, 3, 9), (40, 1.5, 0.3, 12, 0.75)]
        for a, res_, b, a2, b2 in vals:
            casos = [dict(tipo=t, a=a, resultado=res_, b=b, a2=a2, b2=b2) for t in (1, 2, 3, 4, 5)]
            r = lote([("regla-de-tres", c) for c in casos])
            esperado = [res_ * b / a, res_ * a / b, res_ * b / a * b2 / a2, res_ * b / a * a2 / b2, res_ * a / b * a2 / b2]
            for got, want in zip(r, esperado):
                self.assertTrue(close(got["summary"][0], want))

    def test_consumo_y_descarga_barrido(self):
        for p, q, h, d, pr in ((60, 3, 5.5, 28, 123.4), (2200, 1, 0.5, 31, 0), (4500, 2, 24, 30, 15.75)):
            r = lote([("consumo-electrico", dict(potencia=p, cantidad=q, horas=h, dias=d, precio=pr, aumento=0))])[0]
            kwh = p * q * h * d / 1000
            self.assertTrue(close(r["summary"][0], kwh))
            self.assertTrue(close(r["summary"][1], kwh * pr))
            self.assertTrue(close(r["summary"][5], kwh * pr * 12))
        for t, u, v, e in ((50, 1024, 300, 90), (700, 1, 20, 75), (2, 1048576, 1000, 100)):
            r = lote([("tiempo-descarga", dict(tamano=t, unidad=u, velocidad=v, eficiencia=e))])[0]
            self.assertTrue(close(r["summary"][1], t * u * 8 / (v * e / 100)))

    def test_aurea_barrido(self):
        phi = (1 + 5 ** 0.5) / 2
        for tipo in (1, 2, 3):
            for m in (0.5, 17.3, 5000):
                r = lote([("proporcion-aurea", dict(medida=m, tipo=tipo, escala=4))])[0]["summary"]
                a, b, tot = r[0], r[1], r[2]
                self.assertTrue(close(a / b, phi))
                self.assertTrue(close(tot, a + b))
                self.assertTrue(close(r[3], a / 4))
                self.assertTrue(close({1: a, 2: b, 3: tot}[tipo], m))

    def test_hipoteca_diferencial_y_fijo(self):
        # Si el tipo variable inicial es menor y el Euríbor no sube, el variable es más barato
        r = lote([("hipoteca-fijo-vs-variable", dict(capital=180000, anios=20, tipoFijo=3.5, euribor=2.0, diferencial=0.5, variacion=0))])[0]["summary"]
        self.assertEqual(r[5], "Tipo variable")
        self.assertGreater(r[2], r[3])
        r = lote([("hipoteca-fijo-vs-variable", dict(capital=180000, anios=20, tipoFijo=2.0, euribor=2.0, diferencial=0.5, variacion=0))])[0]["summary"]
        self.assertEqual(r[5], "Tipo fijo")

    def test_liquidacion_barrido(self):
        casos = [dict(mejorSueldo=s_, anios=a, meses=m, diaDespido=dd, diasMes=dm, preaviso=p, diasSemestre=ds, diasAnio=da)
                 for s_ in (900000, 2750000) for a in (0, 3, 5, 8, 15, 25) for m in (0, 3, 4, 11) for dd, dm in ((1, 31), (15, 30), (28, 28), (30, 30)) for p in (0, 1) for ds, da in ((0, 0), (100, 200))]
        res = lote([("liquidacion-despido", c) for c in casos])
        for c, r in zip(casos, res):
            tm = c["anios"] * 12 + c["meses"]
            sueldo = c["mejorSueldo"]
            indem = sueldo * max(1, c["anios"] + (1 if c["meses"] > 3 else 0))
            pre = (0.5 if tm < 3 else 1 if tm <= 60 else 2) * sueldo if c["preaviso"] == 1 else 0
            integ = sueldo / c["diasMes"] * (c["diasMes"] - c["diaDespido"]) if c["preaviso"] == 1 and c["diaDespido"] < c["diasMes"] else 0
            antig = c["anios"] + c["meses"] / 12
            dias_vac = 14 if antig <= 5 else 21 if antig <= 10 else 28 if antig <= 20 else 35
            vac = dias_vac * c["diasAnio"] / 365 * sueldo / 25
            sac = sueldo / 2 * c["diasSemestre"] / 180 + (pre + integ + vac) / 12
            haberes = sueldo / 30 * c["diaDespido"]
            total = haberes + indem + pre + integ + vac + sac
            self.assertTrue(close(r["summary"][0], total), c)
            self.assertTrue(close(r["summary"][1], indem))
            self.assertTrue(close(sum(x["importe"] for x in r["rows"]), total))


# =====================================================================
# LOTE 2 — referencias independientes en Python
# =====================================================================
def hms_py(seg):
    t = math.floor(seg + 0.5)
    h, m, s = t // 3600, t % 3600 // 60, t % 60
    return f"{h}:{m:02d}:{s:02d}" if h else f"{m}:{s:02d}"


def ref_amort(saldo, tna, n, pago, modo):
    """Intereses totales (sin y con pago anticipado) y cuotas restantes, por fórmula cerrada del saldo."""
    i = tna / 1200
    cuota = ref_pmt(saldo, tna, n)
    base = cuota * n - saldo
    s2 = saldo - min(pago, saldo)
    if modo == 2:
        if s2 <= 0:
            return base, 0, 0, 0
        c2 = ref_pmt(s2, tna, n)
        return base, c2 * n - s2, n, c2
    if s2 <= 0:
        return base, 0, 0, cuota
    if i == 0:
        k = math.ceil(s2 / cuota - 1e-9)
        pagado = cuota * (k - 1) + (s2 - cuota * (k - 1))
    else:
        k = math.ceil(math.log(cuota / (cuota - s2 * i)) / math.log(1 + i) - 1e-9)
        b_prev = s2 * (1 + i) ** (k - 1) - cuota * ((1 + i) ** (k - 1) - 1) / i
        pagado = cuota * (k - 1) + b_prev * (1 + i)
    return base, pagado - s2, k, cuota


ISR_MX = [(0.01, 0, 1.92), (844.6, 16.21, 6.4), (7168.52, 420.95, 10.88), (12598.03, 1011.68, 16), (14644.65, 1339.14, 17.92),
          (17533.65, 1856.84, 21.36), (35362.84, 5665.16, 23.52), (55736.69, 10457.09, 30), (106410.51, 25659.23, 32),
          (141880.67, 37009.69, 34), (425642.0, 133488.54, 35)]


def ref_isr(ingreso, act=0.0):
    f = 1 + act / 100
    fila = [t for t in ISR_MX if ingreso >= t[0] * f]
    if not fila:
        return 0.0
    lim, cuota, tasa = fila[-1]
    return cuota * f + (ingreso - lim * f) * tasa / 100


IMSS_TABLA = [(1.0, 80.0, 0.563), (1.25, 77.11, 0.814), (1.5, 58.18, 1.178), (1.75, 49.23, 1.43), (2.0, 42.67, 1.615), (2.25, 37.65, 1.756),
              (2.5, 33.68, 1.868), (2.75, 30.48, 1.958), (3.0, 27.83, 2.033), (3.25, 25.6, 2.096), (3.5, 23.7, 2.149), (3.75, 22.07, 2.195),
              (4.0, 20.65, 2.235), (4.25, 19.39, 2.271), (4.5, 18.29, 2.302), (4.75, 17.3, 2.33), (5.0, 16.41, 2.355), (5.25, 15.61, 2.377),
              (5.5, 14.88, 2.398), (5.75, 14.22, 2.417), (6.0, 13.62, 2.434), (math.inf, 13.0, 2.45)]


def ref_imss(edad, semanas, salario, uma, conyuge=0, hijos=0):
    sal = min(salario, 25 * uma)
    _, basica, inc = next(g for g in IMSS_TABLA if sal / uma <= g[0])
    exceso = max(0, semanas - 500)
    anios = exceso // 52 + (1 if exceso % 52 >= 27 else 0.5 if exceso % 52 >= 13 else 0)
    factor = {60: 75, 61: 80, 62: 85, 63: 90, 64: 95, 65: 100}[edad]
    base = sal * 30.4 * (basica + inc * anios) / 100 * factor / 100 if semanas >= 500 else 0
    return base, base * (conyuge * 0.15 + hijos * 0.1), anios


MONO_BASE = [10277988.13, 15058447.71, 21113696.52, 26212853.42, 30833964.37, 38642048.36, 46211109.37, 70113407.33, 78479211.62, 89872640.3, 108357084.05]


class TestLote2ValoresConocidos(unittest.TestCase):
    """Valores verificables a mano para las 25 calculadoras del lote 2."""

    def test_interes_simple_vs_compuesto(self):
        r = lote([("interes-simple-vs-compuesto", dict(capital=1000, tasa=10, anios=2, frecuencia=1))])[0]["summary"]
        self.assertAlmostEqual(r[1], 1200)
        self.assertAlmostEqual(r[2], 1210)
        self.assertAlmostEqual(r[0], 10)
        self.assertAlmostEqual(r[5], 10)
        # tasa efectiva con capitalización mensual
        r = lote([("interes-simple-vs-compuesto", dict(capital=1000, tasa=12, anios=1, frecuencia=12))])[0]["summary"]
        self.assertAlmostEqual(r[2], 1126.8250301, places=4)
        self.assertAlmostEqual(r[5], 12.6825030, places=4)

    def test_amortizacion_tasa_cero(self):
        r = lote([("amortizacion-anticipada", dict(saldo=1200, tna=0, cuotas=12, pago=300, modo=1))])[0]["summary"]
        self.assertAlmostEqual(r[1], 100)
        self.assertEqual(r[3], 9)  # misma cuota de 100, saldo 900
        self.assertAlmostEqual(r[0], 0)
        r = lote([("amortizacion-anticipada", dict(saldo=1200, tna=0, cuotas=12, pago=300, modo=2))])[0]["summary"]
        self.assertAlmostEqual(r[2], 75)
        self.assertEqual(r[3], 12)

    def test_amortizacion_total_y_cero(self):
        r = lote([("amortizacion-anticipada", dict(saldo=50000, tna=12, cuotas=60, pago=0, modo=1))])[0]["summary"]
        self.assertAlmostEqual(r[0], 0, places=4)
        self.assertEqual(r[3], 60)
        r = lote([("amortizacion-anticipada", dict(saldo=50000, tna=12, cuotas=60, pago=50000, modo=1))])[0]["summary"]
        self.assertAlmostEqual(r[6], 0)
        self.assertEqual(r[3], 0)
        self.assertAlmostEqual(r[0], r[5])  # se ahorran todos los intereses

    def test_dca_precio_constante(self):
        r = lote([("simulador-dca", dict(aporte=100, anios=1, precio=50, crecimiento=0, oscilacion=0))])[0]["summary"]
        self.assertAlmostEqual(r[1], 1200)
        self.assertAlmostEqual(r[0], 1200)  # 24 unidades × 50
        self.assertAlmostEqual(r[4], 50)
        self.assertAlmostEqual(r[7], 0)

    def test_dca_precio_creciente(self):
        # Sin oscilación: precio final = P0 × (1+g)^años; DCA rinde menos que la inversión única
        r = lote([("simulador-dca", dict(aporte=100, anios=2, precio=100, crecimiento=10, oscilacion=0))])[0]["summary"]
        self.assertAlmostEqual(r[5], 121.0)
        self.assertLess(r[0], r[6])
        self.assertAlmostEqual(r[6], 2400 / 100 * 121.0)

    def test_dividendos(self):
        r = lote([("dividendos-yield", dict(acciones=100, precio=50, dividendo=2, crecDiv=0, crecPrecio=0, retencion=0, anios=1, reinvertir=0))])[0]["summary"]
        self.assertAlmostEqual(r[0], 4.0)
        self.assertAlmostEqual(r[1], 200)
        self.assertAlmostEqual(r[3], 200 / 12)
        self.assertAlmostEqual(r[6], 5000)
        # reinversión a precio constante: 100 → 100 + 170/50 acciones
        r = lote([("dividendos-yield", dict(acciones=100, precio=50, dividendo=2, crecDiv=0, crecPrecio=0, retencion=15, anios=1, reinvertir=1))])[0]["summary"]
        self.assertAlmostEqual(r[2], 170)
        self.assertAlmostEqual(r[5], 103.4)

    def test_punto_equilibrio(self):
        r = lote([("punto-equilibrio", dict(costosFijos=5000, precio=50, costoVariable=30, unidades=400, utilidadObjetivo=2000))])[0]["summary"]
        self.assertAlmostEqual(r[0], 250)
        self.assertAlmostEqual(r[1], 12500)
        self.assertAlmostEqual(r[2], 20)
        self.assertAlmostEqual(r[3], 40)
        self.assertAlmostEqual(r[4], 3000)
        self.assertAlmostEqual(r[5], 37.5)
        self.assertAlmostEqual(r[6], 350)

    def test_punto_equilibrio_inviable(self):
        r = lote([("punto-equilibrio", dict(costosFijos=5000, precio=30, costoVariable=30, unidades=400, utilidadObjetivo=0))])[0]["summary"]
        self.assertIsNone(r[0])  # NaN → null en JSON
        self.assertIsNone(r[6])
        self.assertAlmostEqual(r[4], -5000)

    def test_monotributo_categorias(self):
        base = dict(tipo=2, categoriaActual=1, topeK=MONO_BASE[10], crecimiento=0, cuotaActual=0, cuotaNueva=0)
        res = lote([("recategorizacion-monotributo", dict(base, facturacion=f)) for f in (10000000, MONO_BASE[0], MONO_BASE[0] + 0.01, MONO_BASE[7], MONO_BASE[10], MONO_BASE[10] + 1)])
        self.assertEqual([r["summary"][0] for r in res], ["Categoría A", "Categoría A", "Categoría B", "Categoría H", "Categoría K", "Régimen general"])
        self.assertAlmostEqual(res[0]["summary"][3], MONO_BASE[0] - 10000000, places=2)

    def test_monotributo_servicios_tope_h(self):
        base = dict(categoriaActual=1, topeK=MONO_BASE[10], crecimiento=0, cuotaActual=0, cuotaNueva=0)
        s = lote([("recategorizacion-monotributo", dict(base, tipo=1, facturacion=80000000))])[0]["summary"]
        b = lote([("recategorizacion-monotributo", dict(base, tipo=2, facturacion=80000000))])[0]["summary"]
        self.assertEqual(s[0], "Régimen general")
        self.assertEqual(b[0], "Categoría J")

    def test_monotributo_reescala_y_proyeccion(self):
        # Con tope K duplicado, todos los topes se duplican
        r = lote([("recategorizacion-monotributo", dict(facturacion=MONO_BASE[0] * 2, tipo=2, categoriaActual=1, topeK=MONO_BASE[10] * 2, crecimiento=0, cuotaActual=100, cuotaNueva=250))])[0]["summary"]
        self.assertEqual(r[0], "Categoría A")
        self.assertAlmostEqual(r[2], MONO_BASE[0] * 2, places=2)
        self.assertAlmostEqual(r[6], 150 * 12)
        # proyección: sin crecimiento = facturación
        self.assertAlmostEqual(r[4], MONO_BASE[0] * 2)
        g = lote([("recategorizacion-monotributo", dict(facturacion=1200, tipo=2, categoriaActual=1, topeK=MONO_BASE[10], crecimiento=10, cuotaActual=0, cuotaNueva=0))])[0]["summary"]
        self.assertAlmostEqual(g[4], 100 * sum(1.1 ** k for k in range(1, 13)))

    def test_cuotas_vs_contado(self):
        r = lote([("cuotas-vs-contado", dict(precio=1200, cuotas=2, descuento=0, tasaMensual=100, primerPago=0))])[0]["summary"]
        self.assertAlmostEqual(r[1], 900)  # 600 + 600/2
        self.assertEqual(r[0], "Pagar en cuotas")
        self.assertAlmostEqual(r[4], 25)
        r = lote([("cuotas-vs-contado", dict(precio=1000, cuotas=6, descuento=10, tasaMensual=0, primerPago=1))])[0]["summary"]
        self.assertEqual(r[0], "Pagar de contado")
        self.assertAlmostEqual(r[3], -100)
        r = lote([("cuotas-vs-contado", dict(precio=1000, cuotas=6, descuento=0, tasaMensual=0, primerPago=0))])[0]["summary"]
        self.assertEqual(r[0], "Es indiferente")

    def test_vacaciones(self):
        r = lote([("vacaciones-proporcionales", dict(sueldo=25000, antiguedad=4, diasTrabajados=365, gozados=0, modo=1))])[0]["summary"]
        self.assertAlmostEqual(r[1], 14)
        self.assertAlmostEqual(r[3], 1000)
        self.assertAlmostEqual(r[0], 14000)
        self.assertAlmostEqual(r[5], 14000 / 12)
        r = lote([("vacaciones-proporcionales", dict(sueldo=25000, antiguedad=4, diasTrabajados=100, gozados=2, modo=2))])[0]["summary"]
        self.assertAlmostEqual(r[1], 5)  # 1 día cada 20 trabajados
        self.assertAlmostEqual(r[2], 3)
        r = lote([("vacaciones-proporcionales", dict(sueldo=25000, antiguedad=4, diasTrabajados=183, gozados=20, modo=2))])[0]["summary"]
        self.assertAlmostEqual(r[1], 14)
        self.assertAlmostEqual(r[2], 0)  # los gozados superan lo que corresponde
        self.assertAlmostEqual(r[0], 0)

    def test_vacaciones_tramos_de_antiguedad(self):
        res = lote([("vacaciones-proporcionales", dict(sueldo=25000, antiguedad=a, diasTrabajados=365, gozados=0, modo=1)) for a in (0, 5, 5.5, 10, 10.5, 20, 21)])
        self.assertEqual([r["summary"][4] for r in res], [14, 14, 21, 21, 28, 28, 35])

    def test_art245(self):
        base = dict(mejorSueldo=1000000, meses=0, promedioConvenio=200000, multiplicador=3, aplicarTope=1, pisoPct=67)
        r = lote([("indemnizacion-art-245", dict(base, anios=3))])[0]["summary"]
        self.assertAlmostEqual(r[2], 600000)
        self.assertAlmostEqual(r[1], 670000)  # el piso del 67 % supera al tope
        self.assertAlmostEqual(r[0], 2010000)
        self.assertAlmostEqual(r[5], 3000000 - 2010000)
        r = lote([("indemnizacion-art-245", dict(base, anios=3, aplicarTope=0))])[0]["summary"]
        self.assertAlmostEqual(r[0], 3000000)
        self.assertAlmostEqual(r[4], 100)
        r = lote([("indemnizacion-art-245", dict(base, anios=3, promedioConvenio=500000))])[0]["summary"]
        self.assertAlmostEqual(r[1], 1000000)  # el tope (1,5 M) no limita

    def test_art245_fraccion_y_minimo(self):
        base = dict(mejorSueldo=100000, promedioConvenio=1000000, multiplicador=3, aplicarTope=1, pisoPct=67)
        res = lote([("indemnizacion-art-245", dict(base, anios=a, meses=m)) for a, m in ((2, 3), (2, 4), (0, 2), (0, 0))])
        self.assertEqual([r["summary"][3] for r in res], [2, 3, 1, 1])
        self.assertAlmostEqual(res[2]["summary"][0], 100000)

    def test_dolar_tarjeta(self):
        r = lote([("dolar-tarjeta", dict(usd=100, cotizacion=1000, iva=21, percGanancias=30, otros=0))])[0]["summary"]
        self.assertAlmostEqual(r[0], 151000)
        self.assertAlmostEqual(r[1], 1510)
        self.assertAlmostEqual(r[2], 51)
        self.assertAlmostEqual(r[3], 51000)
        self.assertAlmostEqual(r[4], 30000)
        self.assertAlmostEqual(r[5], 121000)

    def test_isr_mensual(self):
        base = dict(actualizacion=0, subsidioMonto=536.22, subsidioLimite=11492.66, aplicarSubsidio=1)
        res = lote([("isr-mensual-mexico", dict(base, ingreso=i)) for i in (5000, 25000, 11492.66, 11492.67)])
        # 5.000: 16,21 + (5.000 − 844,60) × 6,4 % = 282,1 → el subsidio lo supera
        self.assertAlmostEqual(res[0]["summary"][1], 16.21 + (5000 - 844.6) * 0.064, places=6)
        self.assertAlmostEqual(res[0]["summary"][0], 0)
        self.assertAlmostEqual(res[0]["summary"][3], 536.22 - res[0]["summary"][1], places=6)
        self.assertAlmostEqual(res[1]["summary"][1], 1856.84 + (25000 - 17533.65) * 0.2136, places=6)
        self.assertAlmostEqual(res[1]["summary"][2], 0)
        self.assertGreater(res[2]["summary"][2], 0)  # en el límite todavía aplica
        self.assertEqual(res[3]["summary"][2], 0)

    def test_isr_borde_de_tramo(self):
        r = lote([("isr-mensual-mexico", dict(ingreso=844.59, actualizacion=0, subsidioMonto=0, subsidioLimite=0, aplicarSubsidio=0))])[0]["summary"]
        self.assertAlmostEqual(r[1], (844.59 - 0.01) * 0.0192, places=6)  # excedente sobre el límite inferior
        r = lote([("isr-mensual-mexico", dict(ingreso=844.6, actualizacion=0, subsidioMonto=0, subsidioLimite=0, aplicarSubsidio=0))])[0]["summary"]
        self.assertAlmostEqual(r[1], 16.21)
        self.assertAlmostEqual(r[6], 6.4)
        r = lote([("isr-mensual-mexico", dict(ingreso=0, actualizacion=0, subsidioMonto=0, subsidioLimite=0, aplicarSubsidio=0))])[0]["summary"]
        self.assertEqual(r[0], 0)

    def test_pension_imss(self):
        # 1 UMA de salario → 80 % de cuantía; 500 semanas → sin incrementos; 65 años → 100 %
        r = lote([("pension-imss", dict(edad=65, semanas=500, salario=100, uma=100, conyuge=0, hijos=0))])[0]["summary"]
        self.assertAlmostEqual(r[1], 100 * 30.4 * 0.8)
        self.assertEqual(r[6], "Sí")
        r = lote([("pension-imss", dict(edad=65, semanas=499, salario=100, uma=100, conyuge=1, hijos=2))])[0]["summary"]
        self.assertEqual(r[0], 0)
        self.assertEqual(r[6], "No")
        r = lote([("pension-imss", dict(edad=60, semanas=500, salario=100, uma=100, conyuge=1, hijos=2))])[0]["summary"]
        self.assertAlmostEqual(r[1], 100 * 30.4 * 0.8 * 0.75)
        self.assertAlmostEqual(r[2], r[1] * 0.35)
        self.assertAlmostEqual(r[0], r[1] * 1.35)

    def test_pension_imss_fracciones_y_grupos(self):
        res = lote([("pension-imss", dict(edad=65, semanas=500 + e, salario=100, uma=100, conyuge=0, hijos=0)) for e in (12, 13, 26, 27, 51, 52, 65)])
        self.assertEqual([r["summary"][5] for r in res], [0, 0.5, 0.5, 1, 1, 1, 1.5])
        res = lote([("pension-imss", dict(edad=65, semanas=500, salario=s, uma=100, conyuge=0, hijos=0)) for s in (125, 125.01, 600.01, 2500, 9999)])
        self.assertAlmostEqual(res[0]["summary"][1], 125 * 30.4 * 0.7711)
        self.assertAlmostEqual(res[1]["summary"][1], 125.01 * 30.4 * 0.5818)
        self.assertAlmostEqual(res[2]["summary"][1], 600.01 * 30.4 * 0.13)  # más de 6 UMA
        self.assertAlmostEqual(res[4]["summary"][1], res[3]["summary"][1])  # tope de 25 UMA

    def test_pagas_extras(self):
        r = lote([("pagas-extras-espana", dict(brutoAnual=28000, pagas=14, irpf=15, ss=6.5))])[0]
        s = r["summary"]
        self.assertAlmostEqual(s[0], 28000 / 12)
        self.assertAlmostEqual(s[1], 2000)
        self.assertAlmostEqual(s[2], 2000)
        self.assertAlmostEqual(s[3], 28000 / 12 * 0.785)
        self.assertAlmostEqual(s[4], 2000 * 0.785)
        self.assertAlmostEqual(s[5], 4000 * 0.785)
        meses = {x["mes"]: x["sin"] for x in r["rows"]}
        self.assertAlmostEqual(meses["Jun"], 4000 * 0.785)
        self.assertAlmostEqual(meses["Dic"], 4000 * 0.785)
        self.assertAlmostEqual(meses["Mar"], 2000 * 0.785)

    def test_pagas_extras_otras_modalidades(self):
        for pagas in (12, 13, 14, 15):
            r = lote([("pagas-extras-espana", dict(brutoAnual=30000, pagas=pagas, irpf=10, ss=5))])[0]
            self.assertAlmostEqual(sum(x["sin"] for x in r["rows"]), 30000 * 0.85)
            self.assertAlmostEqual(sum(x["con"] for x in r["rows"]), 30000 * 0.85)
        r = lote([("pagas-extras-espana", dict(brutoAnual=30000, pagas=12, irpf=10, ss=5))])[0]["summary"]
        self.assertAlmostEqual(r[0], r[1])
        self.assertEqual(r[2], 0)

    def test_hipoteca_carencia(self):
        r = lote([("hipoteca-carencia", dict(capital=120000, anios=10, tipo=12, carencia=12))])[0]["summary"]
        self.assertAlmostEqual(r[0], 1200)
        self.assertAlmostEqual(r[1], ref_pmt(120000, 12, 108))
        self.assertAlmostEqual(r[2], ref_pmt(120000, 12, 120))
        self.assertAlmostEqual(r[4], 1200 * 12 + ref_pmt(120000, 12, 108) * 108 - 120000)
        self.assertGreater(r[6], 0)
        r = lote([("hipoteca-carencia", dict(capital=120000, anios=10, tipo=12, carencia=0))])[0]
        self.assertAlmostEqual(r["summary"][6], 0, places=4)
        self.assertAlmostEqual(r["rows"][-1]["saldo"], 0, places=4)

    def test_hipoteca_carencia_tipo_cero(self):
        r = lote([("hipoteca-carencia", dict(capital=120000, anios=10, tipo=0, carencia=24))])[0]["summary"]
        self.assertEqual(r[0], 0)
        self.assertAlmostEqual(r[1], 120000 / 96)
        self.assertAlmostEqual(r[6], 0)

    def test_rentabilidad_alquiler(self):
        r = lote([("rentabilidad-alquiler", dict(precio=100000, gastosCompra=10, reforma=0, alquiler=500, mesesVacio=0, gastosAnuales=0, impuesto=0))])[0]["summary"]
        self.assertAlmostEqual(r[1], 6.0)
        self.assertAlmostEqual(r[3], 110000)
        self.assertAlmostEqual(r[0], 6000 / 110000 * 100)
        self.assertAlmostEqual(r[2], r[0])
        self.assertAlmostEqual(r[5], 110000 / 6000)
        r = lote([("rentabilidad-alquiler", dict(precio=100000, gastosCompra=0, reforma=0, alquiler=500, mesesVacio=12, gastosAnuales=1000, impuesto=20))])[0]["summary"]
        self.assertAlmostEqual(r[4], -1000)
        self.assertIsNone(r[5])
        self.assertAlmostEqual(r[2], r[0])  # sin impuesto sobre pérdidas

    def test_materiales(self):
        # Sin junta, ladrillo 20 × 10 × 10: 50 por m² y no queda mortero
        r = lote([("materiales-muro", dict(area=10, largo=20, alto=10, espesor=10, junta=0, arena=3, desperdicio=0))])[0]["summary"]
        self.assertAlmostEqual(r[5], 50)
        self.assertEqual(r[0], 500)
        self.assertAlmostEqual(r[3], 0, places=9)
        self.assertEqual(r[1], 0)
        # desperdicio: 500 × 1,1 = 550 ladrillos
        r = lote([("materiales-muro", dict(area=10, largo=20, alto=10, espesor=10, junta=0, arena=3, desperdicio=10))])[0]["summary"]
        self.assertEqual(r[0], 550)

    def test_materiales_mezcla(self):
        # Con junta de 1 cm: referencia a mano
        n = 1 / (0.21 * 0.11)
        mortero = 0.10 - n * (0.20 * 0.10 * 0.10)
        seco = mortero * 1.3
        r = lote([("materiales-muro", dict(area=1, largo=20, alto=10, espesor=10, junta=1, arena=3, desperdicio=0))])[0]["summary"]
        self.assertAlmostEqual(r[3], mortero)
        self.assertAlmostEqual(r[2], seco * 3 / 4)
        self.assertAlmostEqual(r[4], seco / 4 * 1440)
        self.assertEqual(r[1], math.ceil(seco / 4 * 1440 / 50 - 1e-9))

    def test_pintura(self):
        r = lote([("litros-pintura", dict(largo=4, ancho=3, alto=2.5, aberturas=5, techo=1, manos=2, rendimiento=10, desperdicio=0, lata=4, precio=100))])[0]["summary"]
        self.assertAlmostEqual(r[2], 42)  # 35 − 5 + 12
        self.assertAlmostEqual(r[0], 8.4)
        self.assertAlmostEqual(r[3], 4.2)
        self.assertEqual(r[1], 3)
        self.assertAlmostEqual(r[4], 3.6)
        self.assertAlmostEqual(r[5], 1200)
        r = lote([("litros-pintura", dict(largo=4, ancho=3, alto=2.5, aberturas=5, techo=0, manos=1, rendimiento=10, desperdicio=10, lata=1, precio=0))])[0]["summary"]
        self.assertAlmostEqual(r[0], 3.3)
        self.assertEqual(r[1], 4)

    def test_pintura_latas_exactas(self):
        # 8 litros exactos con latas de 4 → 2 latas (no 3)
        r = lote([("litros-pintura", dict(largo=4, ancho=4, alto=2.5, aberturas=0, techo=0, manos=2, rendimiento=10, desperdicio=0, lata=4, precio=0))])[0]["summary"]
        self.assertAlmostEqual(r[0], 8.0)
        self.assertEqual(r[1], 2)

    def test_frigorias(self):
        r = lote([("frigorias-btu", dict(largo=4, ancho=3, alto=2.5, clima=50, sol=1, personas=2, equipos=0))])[0]["summary"]
        self.assertAlmostEqual(r[0], 1500)
        self.assertAlmostEqual(r[1], 1500 * 3.968)
        self.assertAlmostEqual(r[2], 1500 * 0.001163)
        self.assertEqual(r[3], 1500)
        r = lote([("frigorias-btu", dict(largo=4, ancho=3, alto=2.5, clima=50, sol=1, personas=4, equipos=500))])[0]["summary"]
        self.assertAlmostEqual(r[0], 1500 + 250 + 430)
        self.assertEqual(r[3], 2250)
        r = lote([("frigorias-btu", dict(largo=30, ancho=30, alto=6, clima=60, sol=1.2, personas=1, equipos=0))])[0]["summary"]
        self.assertEqual(r[3], 389000)  # supera el catálogo: se redondea al millar

    def test_combustible(self):
        r = lote([("combustible-viaje", dict(distancia=100, tramos=1, consumo=8, precio=100, peajes=50, personas=2, viajes=3))])[0]["summary"]
        self.assertAlmostEqual(r[1], 8)
        self.assertAlmostEqual(r[2], 800)
        self.assertAlmostEqual(r[0], 850)
        self.assertAlmostEqual(r[3], 425)
        self.assertAlmostEqual(r[4], 8.5)
        self.assertAlmostEqual(r[5], 2550)
        r = lote([("combustible-viaje", dict(distancia=100, tramos=2, consumo=8, precio=100, peajes=50, personas=1, viajes=1))])[0]["summary"]
        self.assertAlmostEqual(r[0], 2 * 850)

    def test_solar(self):
        r = lote([("dimensionador-solar", dict(consumoMensual=300, hsp=5, rendimiento=80, panelW=500, autonomia=1, dod=50, bateriaKwh=5, picoKw=3.2))])[0]["summary"]
        self.assertEqual(r[0], 5)  # 2,5 kWp exactos → 5 paneles
        self.assertAlmostEqual(r[1], 2.5)
        self.assertAlmostEqual(r[2], 300)
        self.assertAlmostEqual(r[3], 100)
        self.assertAlmostEqual(r[5], 20)
        self.assertEqual(r[4], 4)
        self.assertAlmostEqual(r[6], 4.0)

    def test_karvonen(self):
        r = lote([("karvonen-zonas", dict(edad=40, reposo=60, formula=1, fcMaxMedida=0))])[0]
        self.assertEqual(r["summary"][0], 180)
        self.assertEqual(r["summary"][1], 120)
        z = r["rows"]
        self.assertEqual((z[0]["min"], z[0]["max"]), (120, 132))
        self.assertEqual((z[4]["min"], z[4]["max"]), (168, 180))
        t = lote([("karvonen-zonas", dict(edad=40, reposo=60, formula=2, fcMaxMedida=0))])[0]["summary"]
        self.assertAlmostEqual(t[0], 180)
        m = lote([("karvonen-zonas", dict(edad=40, reposo=60, formula=1, fcMaxMedida=190))])[0]["summary"]
        self.assertEqual(m[0], 190)
        self.assertEqual(m[1], 130)

    def test_hidratacion(self):
        r = lote([("hidratacion-diaria", dict(peso=70, minutos=0, clima=1))])[0]["summary"]
        self.assertAlmostEqual(r[0], 2.45)
        self.assertAlmostEqual(r[3], 9.8)
        self.assertAlmostEqual(r[4], 4.9)
        r = lote([("hidratacion-diaria", dict(peso=70, minutos=60, clima=1.2))])[0]
        self.assertAlmostEqual(r["summary"][0], 2.45 * 1.2 + 0.72)
        self.assertAlmostEqual(sum(x["litros"] for x in r["rows"]), r["summary"][0])

    def test_ritmo_carrera(self):
        r = lote([("ritmo-carrera", dict(distancia=10, horas=0, minutos=50, segundos=0))])[0]
        self.assertEqual(r["summary"][0], "5:00")
        self.assertAlmostEqual(r["summary"][1], 12.0)
        self.assertEqual(r["summary"][2], "50:00")
        self.assertEqual(r["summary"][3], "25:00")
        self.assertEqual(r["summary"][4], "50:00")
        r5, r10, rm, rM = r["rows"]
        self.assertAlmostEqual(r10["segRiegel"], 3000)  # misma distancia: sin fatiga extra
        self.assertAlmostEqual(rm["segRiegel"], 3000 * (21.0975 / 10) ** 1.06)
        self.assertAlmostEqual(rM["segConstante"], 300 * 42.195)
        r = lote([("ritmo-carrera", dict(distancia=5, horas=0, minutos=40, segundos=0))])[0]["summary"]
        self.assertEqual(r[0], "8:00")
        self.assertEqual(r[4], "1:20:00")

    def test_horas_extra(self):
        r = lote([("horas-extra", dict(sueldo=200000, divisor=200, dias=22, horasDia=8, he50=10, he100=5, rec50=50, rec100=100))])[0]["summary"]
        self.assertAlmostEqual(r[1], 1000)
        self.assertAlmostEqual(r[2], 1500)
        self.assertAlmostEqual(r[3], 2000)
        self.assertAlmostEqual(r[4], 25000)
        self.assertAlmostEqual(r[0], 225000)
        self.assertAlmostEqual(r[5], 22 * 8 + 15)

    def test_nota_necesaria(self):
        base = dict(n2=6, p2=30, n3=0, p3=0, aprobar=6, maxNota=10)
        r = lote([("nota-necesaria", dict(base, n1=8, p1=50))])[0]
        self.assertAlmostEqual(r["summary"][4], 5.8)
        self.assertAlmostEqual(r["summary"][3], 20)
        self.assertAlmostEqual(r["summary"][0], 1.0)
        self.assertEqual(r["summary"][1], "Es posible aprobar")
        self.assertAlmostEqual(r["summary"][2], 5.8 / 0.8)
        self.assertAlmostEqual(r["rows"][6]["necesaria"], (7 - 5.8) / 0.2)  # objetivo 7
        r = lote([("nota-necesaria", dict(base, n1=0, p1=90, n2=0, p2=0))])[0]["summary"]
        self.assertEqual(r[1], "No alcanzable")
        self.assertAlmostEqual(r[0], 6 / 0.1)
        r = lote([("nota-necesaria", dict(base, n1=10, p1=80, n2=10, p2=0))])[0]["summary"]
        self.assertEqual(r[1], "Ya aprobaste")
        self.assertEqual(r[0], 0)

    def test_nota_sin_peso_restante(self):
        base = dict(n2=6, p2=50, n3=0, p3=0, aprobar=6, maxNota=10)
        r = lote([("nota-necesaria", dict(base, n1=6, p1=50))])[0]["summary"]
        self.assertEqual(r[1], "Aprobado")
        self.assertIsNone(r[0])
        r = lote([("nota-necesaria", dict(base, n1=5.9, p1=50))])[0]["summary"]
        self.assertEqual(r[1], "Desaprobado")


class TestLote2Cruce(unittest.TestCase):
    """Barridos: motor JS contra referencias independientes en Python."""

    def test_interes_barrido(self):
        casos = [dict(capital=c, tasa=t, anios=a, frecuencia=f) for c in (0, 1500.5, 250000) for t in (0, 3.3, 45) for a in (1, 7, 30) for f in (1, 2, 4, 12, 365)]
        for c, r in zip(casos, lote([("interes-simple-vs-compuesto", c) for c in casos])):
            simple = c["capital"] * (1 + c["tasa"] / 100 * c["anios"])
            comp = c["capital"] * (1 + c["tasa"] / 100 / c["frecuencia"]) ** (c["frecuencia"] * c["anios"])
            self.assertTrue(close(r["summary"][1], simple), c)
            self.assertTrue(close(r["summary"][2], comp), c)
            self.assertTrue(close(r["summary"][0], comp - simple), c)
            self.assertTrue(close(r["rows"][-1]["diferencia"], comp - simple))
            self.assertGreaterEqual(comp + 1e-9, simple)

    def test_amortizacion_barrido(self):
        casos = [dict(saldo=s, tna=t, cuotas=n, pago=p, modo=m) for s in (80000, 1250000) for t in (0, 9.5, 48) for n in (12, 60, 240) for p in (0.1, 0.25, 0.6, 1.5) for m in (1, 2)]
        casos = [dict(c, pago=c["saldo"] * c["pago"] if c["pago"] < 1 else c["saldo"] * 1.5) for c in casos]
        for c, r in zip(casos, lote([("amortizacion-anticipada", c) for c in casos])):
            sin, con, k, cuota2 = ref_amort(c["saldo"], c["tna"], c["cuotas"], c["pago"], c["modo"])
            s = r["summary"]
            self.assertTrue(math.isclose(s[5], sin, rel_tol=1e-6, abs_tol=0.01), c)
            self.assertTrue(math.isclose(s[6], con, rel_tol=1e-6, abs_tol=0.01), (c, s[6], con))
            self.assertEqual(s[3], k, c)
            self.assertTrue(math.isclose(s[2], cuota2, rel_tol=1e-9, abs_tol=1e-6), c)
            self.assertGreaterEqual(s[0], -0.01)

    def test_amortizacion_saldos_terminan_en_cero(self):
        r = lote([("amortizacion-anticipada", dict(saldo=100000, tna=12, cuotas=120, pago=20000, modo=1))])[0]
        self.assertAlmostEqual(r["rows"][-1]["con"], 0)
        self.assertAlmostEqual(r["rows"][-1]["sin"], 0)
        self.assertAlmostEqual(r["rows"][0]["sin"], 100000)
        self.assertAlmostEqual(r["rows"][0]["con"], 80000)

    def test_dca_barrido(self):
        casos = [dict(aporte=a, anios=y, precio=p, crecimiento=g, oscilacion=o) for a in (50, 1234.5) for y in (1, 5, 12) for p in (10, 87.3) for g in (-20, 0, 9) for o in (0, 25, 60)]
        for c, r in zip(casos, lote([("simulador-dca", c) for c in casos])):
            px = lambda t: c["precio"] * (1 + c["crecimiento"] / 100) ** (t / 12) * (1 + c["oscilacion"] / 100 * math.sin(2 * math.pi * t / 12))
            N = c["anios"] * 12
            unidades = sum(c["aporte"] / px(t) for t in range(N))
            invertido = c["aporte"] * N
            valor = unidades * px(N)
            s = r["summary"]
            self.assertTrue(close(s[0], valor), c)
            self.assertTrue(close(s[1], invertido), c)
            self.assertTrue(close(s[4], invertido / unidades), c)
            self.assertTrue(close(s[6], invertido / px(0) * px(N)), c)
            self.assertTrue(close(s[7], valor - invertido / px(0) * px(N)), c)
            self.assertEqual(len(r["rows"]), c["anios"])

    def test_dividendos_barrido(self):
        casos = [dict(acciones=a, precio=p, dividendo=d, crecDiv=cd, crecPrecio=cp, retencion=ret, anios=n, reinvertir=ri)
                 for a in (10, 500) for p in (25, 130.5) for d in (0, 1.8) for cd in (-5, 7) for cp in (0, 6) for ret in (0, 21) for n in (1, 15) for ri in (0, 1)]
        for c, r in zip(casos, lote([("dividendos-yield", c) for c in casos])):
            s_ = c["acciones"]
            acum = 0.0
            for y in range(1, c["anios"] + 1):
                d = c["dividendo"] * (1 + c["crecDiv"] / 100) ** (y - 1)
                p = c["precio"] * (1 + c["crecPrecio"] / 100) ** (y - 1)
                neto = s_ * d * (1 - c["retencion"] / 100)
                acum += neto
                if c["reinvertir"]:
                    s_ += neto / p
            s = r["summary"]
            self.assertTrue(close(s[4], acum), c)
            self.assertTrue(close(s[5], s_), c)
            self.assertTrue(close(s[6], s_ * c["precio"] * (1 + c["crecPrecio"] / 100) ** c["anios"]), c)
            self.assertTrue(close(s[0], c["dividendo"] / c["precio"] * 100), c)

    def test_punto_equilibrio_barrido(self):
        casos = [dict(costosFijos=cf, precio=p, costoVariable=cv, unidades=u, utilidadObjetivo=uo) for cf in (0, 1200, 90000) for p in (10, 49.9) for cv in (0, 4.5, 9.99) for u in (1, 300) for uo in (0, 777)]
        for c, r in zip(casos, lote([("punto-equilibrio", c) for c in casos])):
            mc = c["precio"] - c["costoVariable"]
            be = c["costosFijos"] / mc
            s = r["summary"]
            self.assertTrue(close(s[0], be), c)
            self.assertTrue(close(s[1], be * c["precio"]), c)
            self.assertTrue(close(s[4], c["unidades"] * mc - c["costosFijos"]), c)
            self.assertTrue(close(s[6], (c["costosFijos"] + c["utilidadObjetivo"]) / mc), c)
            # en el punto de equilibrio los ingresos igualan a los costos totales
            self.assertTrue(close(be * c["precio"], c["costosFijos"] + be * c["costoVariable"]), c)

    def test_monotributo_barrido(self):
        for tipo, maxi in ((1, 7), (2, 10)):
            for tope_k in (MONO_BASE[10], 126610838.75):
                f = tope_k / MONO_BASE[10]
                topes = [t * f for t in MONO_BASE]
                montos = [0, 1, topes[0], topes[0] + 0.01, topes[3], topes[maxi], topes[maxi] + 0.01, topes[10] * 1.5]
                casos = [dict(facturacion=m, tipo=tipo, categoriaActual=3, topeK=tope_k, crecimiento=1.5, cuotaActual=0, cuotaNueva=0) for m in montos]
                for c, r in zip(casos, lote([("recategorizacion-monotributo", c) for c in casos])):
                    idx = next((k for k, t in enumerate(topes) if c["facturacion"] <= t), None)
                    esperado = "Régimen general" if idx is None or idx > maxi else f"Categoría {'ABCDEFGHIJK'[idx]}"
                    self.assertEqual(r["summary"][0], esperado, c)
                    self.assertEqual(len(r["rows"]), 11)

    def test_cuotas_barrido(self):
        casos = [dict(precio=p, cuotas=n, descuento=d, tasaMensual=t, primerPago=pp) for p in (50000, 1250000) for n in (1, 3, 12, 48) for d in (0, 12.5, 40) for t in (0, 2.5, 25) for pp in (0, 1)]
        for c, r in zip(casos, lote([("cuotas-vs-contado", c) for c in casos])):
            vp = sum(c["precio"] / c["cuotas"] / (1 + c["tasaMensual"] / 100) ** (k + c["primerPago"]) for k in range(c["cuotas"]))
            contado = c["precio"] * (1 - c["descuento"] / 100)
            s = r["summary"]
            self.assertTrue(close(s[1], vp), c)
            self.assertTrue(close(s[3], contado - vp), c)
            self.assertTrue(close(s[4], (1 - vp / c["precio"]) * 100), c)
            self.assertTrue(close(r["rows"][-1]["acumulado"], vp))

    def test_vacaciones_barrido(self):
        casos = [dict(sueldo=s, antiguedad=a, diasTrabajados=d, gozados=g, modo=m) for s in (480000, 1750000.5) for a in (0.5, 5, 8, 15, 30) for d in (10, 100, 182, 183, 365) for g in (0, 3.5, 40) for m in (1, 2)]
        for c, r in zip(casos, lote([("vacaciones-proporcionales", c) for c in casos])):
            base = 14 if c["antiguedad"] <= 5 else 21 if c["antiguedad"] <= 10 else 28 if c["antiguedad"] <= 20 else 35
            dias = base * c["diasTrabajados"] / 365 if c["modo"] == 1 else (base if c["diasTrabajados"] >= 182.5 else c["diasTrabajados"] // 20)
            pend = max(0, dias - c["gozados"])
            self.assertTrue(close(r["summary"][1], dias), c)
            self.assertTrue(close(r["summary"][0], pend * c["sueldo"] / 25), c)
            self.assertTrue(close(r["summary"][6], pend * c["sueldo"] / 25 * (1 + 1 / 12)), c)

    def test_art245_barrido(self):
        casos = [dict(mejorSueldo=ms, anios=a, meses=m, promedioConvenio=pc, multiplicador=mu, aplicarTope=ap, pisoPct=pp)
                 for ms in (700000, 4200000) for a in (0, 4, 22) for m in (0, 3, 6) for pc in (500000, 2000000) for mu in (2, 3) for ap in (0, 1) for pp in (0, 67)]
        for c, r in zip(casos, lote([("indemnizacion-art-245", c) for c in casos])):
            anios = max(1, c["anios"] + (1 if c["meses"] > 3 else 0))
            tope = c["promedioConvenio"] * c["multiplicador"]
            base = max(min(c["mejorSueldo"], tope), c["mejorSueldo"] * c["pisoPct"] / 100) if c["aplicarTope"] else c["mejorSueldo"]
            self.assertTrue(close(r["summary"][0], base * anios), c)
            self.assertTrue(close(r["summary"][5], c["mejorSueldo"] * anios - base * anios), c)
            self.assertLessEqual(r["summary"][0], c["mejorSueldo"] * anios + 1e-6)

    def test_dolar_barrido(self):
        casos = [dict(usd=u, cotizacion=c_, iva=i, percGanancias=p, otros=o) for u in (1, 83.5) for c_ in (900, 1450.25) for i in (0, 21) for p in (0, 30) for o in (0, 2.5)]
        for c, r in zip(casos, lote([("dolar-tarjeta", c) for c in casos])):
            total = c["usd"] * c["cotizacion"] * (1 + (c["iva"] + c["percGanancias"] + c["otros"]) / 100)
            self.assertTrue(close(r["summary"][0], total), c)
            self.assertTrue(close(r["summary"][1], total / c["usd"]), c)
            self.assertTrue(close(r["rows"][-1]["importe"], total), c)

    def test_isr_barrido(self):
        ingresos = [0, 0.01, 500, 844.59, 844.6, 3000, 7168.51, 7168.52, 12598.03, 17533.65, 35362.84, 55736.69, 106410.51, 141880.67, 425641.99, 425642, 900000]
        casos = [dict(ingreso=i, actualizacion=a, subsidioMonto=536.22, subsidioLimite=11492.66, aplicarSubsidio=s) for i in ingresos for a in (0, 4.5, -3) for s in (0, 1)]
        for c, r in zip(casos, lote([("isr-mensual-mexico", c) for c in casos])):
            isr = ref_isr(c["ingreso"], c["actualizacion"])
            sub = 536.22 if c["aplicarSubsidio"] and c["ingreso"] <= 11492.66 else 0
            s = r["summary"]
            self.assertTrue(close(s[1], isr), c)
            self.assertTrue(close(s[0], max(0, isr - sub)), c)
            self.assertTrue(close(s[3], max(0, sub - isr)), c)
            self.assertTrue(close(s[4], c["ingreso"] - max(0, isr - sub) + max(0, sub - isr)), c)

    def test_isr_continuidad_de_la_tarifa(self):
        # La cuota fija de cada tramo es el ISR acumulado del anterior (continuidad de la tarifa)
        for (l0, c0, t0), (l1, c1, _) in zip(ISR_MX, ISR_MX[1:]):
            self.assertAlmostEqual(c0 + (l1 - 0.01 - l0) * t0 / 100, c1, delta=0.02)  # la tarifa oficial está redondeada

    def test_imss_barrido(self):
        casos = [dict(edad=e, semanas=s, salario=sal, uma=100, conyuge=cy, hijos=h) for e in (60, 63, 65) for s in (499, 500, 512, 540, 1000, 1999) for sal in (80, 100, 137, 255, 480, 999, 5000) for cy in (0, 1) for h in (0, 3)]
        for c, r in zip(casos, lote([("pension-imss", c) for c in casos])):
            base, asig, anios = ref_imss(c["edad"], c["semanas"], c["salario"], c["uma"], c["conyuge"], c["hijos"])
            self.assertTrue(close(r["summary"][1], base), c)
            self.assertTrue(close(r["summary"][2], asig), c)
            self.assertTrue(close(r["summary"][0], base + asig), c)
            self.assertEqual(r["summary"][5], anios)

    def test_imss_tabla_decrece_en_cuantia(self):
        cuantias = [g[1] for g in IMSS_TABLA]
        self.assertEqual(cuantias, sorted(cuantias, reverse=True))
        incrementos = [g[2] for g in IMSS_TABLA]
        self.assertEqual(incrementos, sorted(incrementos))

    def test_pagas_barrido(self):
        casos = [dict(brutoAnual=b, pagas=p, irpf=i, ss=s) for b in (14000, 36500.5, 120000) for p in (12, 13, 14, 15) for i in (0, 12, 30) for s in (0, 6.5)]
        for c, r in zip(casos, lote([("pagas-extras-espana", c) for c in casos])):
            k = 1 - (c["irpf"] + c["ss"]) / 100
            self.assertTrue(close(r["summary"][0], c["brutoAnual"] / 12), c)
            self.assertTrue(close(r["summary"][1], c["brutoAnual"] / c["pagas"]), c)
            self.assertTrue(close(r["summary"][6], c["brutoAnual"] * k), c)
            self.assertTrue(close(sum(x["sin"] for x in r["rows"]), c["brutoAnual"] * k), c)

    def test_hipoteca_carencia_barrido(self):
        casos = [dict(capital=cap, anios=a, tipo=t, carencia=c_) for cap in (90000, 410000) for a in (10, 30) for t in (0, 2.4, 6.1) for c_ in (0, 6, 36, 200)]
        for c, r in zip(casos, lote([("hipoteca-carencia", c) for c in casos])):
            n = c["anios"] * 12
            car = min(c["carencia"], n - 1)
            i = c["tipo"] / 1200
            cuota = ref_pmt(c["capital"], c["tipo"], n - car)
            total = c["capital"] * i * car + cuota * (n - car)
            sin = ref_pmt(c["capital"], c["tipo"], n) * n
            s = r["summary"]
            self.assertTrue(close(s[0], c["capital"] * i), c)
            self.assertTrue(close(s[1], cuota), c)
            self.assertTrue(close(s[4], total - c["capital"]), c)
            self.assertTrue(close(s[6], total - sin), c)
            self.assertTrue(math.isclose(r["rows"][-1]["saldo"], 0, abs_tol=1e-4), c)
            self.assertGreaterEqual(s[6], -1e-6)

    def test_rentabilidad_barrido(self):
        casos = [dict(precio=p, gastosCompra=g, reforma=rf, alquiler=a, mesesVacio=v, gastosAnuales=ga, impuesto=im)
                 for p in (90000, 350000) for g in (0, 11) for rf in (0, 25000) for a in (400, 1500) for v in (0, 2.5, 12) for ga in (0, 2400) for im in (0, 24)]
        for c, r in zip(casos, lote([("rentabilidad-alquiler", c) for c in casos])):
            inv = c["precio"] * (1 + c["gastosCompra"] / 100) + c["reforma"]
            neto = c["alquiler"] * (12 - c["mesesVacio"]) - c["gastosAnuales"]
            imp = max(0, neto) * c["impuesto"] / 100
            s = r["summary"]
            self.assertTrue(close(s[0], neto / inv * 100), c)
            self.assertTrue(close(s[1], c["alquiler"] * 12 / c["precio"] * 100), c)
            self.assertTrue(close(s[2], (neto - imp) / inv * 100), c)
            self.assertTrue(close(s[3], inv), c)
            self.assertLessEqual(s[0], s[1] + 1e-9 if c["gastosCompra"] == 0 and c["reforma"] == 0 else 1e9)

    def test_materiales_barrido(self):
        casos = [dict(area=a, largo=l, alto=h, espesor=e, junta=j, arena=ar, desperdicio=d) for a in (7.5, 120) for (l, h, e) in ((25, 5.5, 12), (33, 18, 18), (18, 18, 8)) for j in (1, 2) for ar in (3, 4.5) for d in (0, 8)]
        for c, r in zip(casos, lote([("materiales-muro", c) for c in casos])):
            w = 1 + c["desperdicio"] / 100
            n = 1 / ((c["largo"] + c["junta"]) / 100 * (c["alto"] + c["junta"]) / 100)
            mortero = c["espesor"] / 100 - n * c["largo"] * c["alto"] * c["espesor"] / 1e6
            seco = mortero * 1.3
            cem_kg = seco / (1 + c["arena"]) * 1440 * c["area"] * w
            s = r["summary"]
            self.assertEqual(s[0], math.ceil(c["area"] * n * w - 1e-9), c)
            self.assertTrue(close(s[2], seco * c["arena"] / (1 + c["arena"]) * c["area"] * w), c)
            self.assertTrue(close(s[4], cem_kg), c)
            self.assertEqual(s[1], math.ceil(cem_kg / 50 - 1e-9), c)
            self.assertGreater(mortero, 0)

    def test_pintura_barrido(self):
        casos = [dict(largo=l, ancho=a, alto=h, aberturas=ab, techo=t, manos=m, rendimiento=rd, desperdicio=d, lata=la, precio=pr)
                 for l in (3, 5.5) for a in (2.5, 4) for h in (2.4, 3) for ab in (0, 6) for t in (0, 1) for m in (1, 3) for rd in (8, 12.5) for d in (0, 15) for la in (1, 4, 20) for pr in (0, 7500)]
        for c, r in zip(casos, lote([("litros-pintura", c) for c in casos])):
            area = 2 * (c["largo"] + c["ancho"]) * c["alto"] - c["aberturas"] + (c["largo"] * c["ancho"] if c["techo"] else 0)
            litros = area * c["manos"] / c["rendimiento"] * (1 + c["desperdicio"] / 100)
            latas = math.ceil(litros / c["lata"] - 1e-9)
            s = r["summary"]
            self.assertTrue(close(s[0], litros), c)
            self.assertEqual(s[1], latas, c)
            self.assertTrue(close(s[4], latas * c["lata"] - litros), c)
            self.assertTrue(close(s[5], latas * c["lata"] * c["precio"]), c)
            self.assertGreaterEqual(s[4], -1e-9)

    def test_frigorias_barrido(self):
        caps = [1500, 2250, 3000, 4500, 6000, 9000, 12000, 18000, 24000]
        casos = [dict(largo=l, ancho=a, alto=h, clima=cl, sol=so, personas=p, equipos=e) for l in (2.5, 4, 9) for a in (3, 6) for h in (2.4, 3.2) for cl in (40, 50, 60) for so in (1, 1.1, 1.2) for p in (1, 2, 5) for e in (0, 450, 3000)]
        for c, r in zip(casos, lote([("frigorias-btu", c) for c in casos])):
            total = c["largo"] * c["ancho"] * c["alto"] * c["clima"] * c["sol"] + max(0, c["personas"] - 2) * 125 + c["equipos"] * 0.86
            sug = next((x for x in caps if x >= total), math.ceil(total / 1000) * 1000)
            s = r["summary"]
            self.assertTrue(close(s[0], total), c)
            self.assertTrue(close(s[1], total * 3.968), c)
            self.assertTrue(close(s[2], total * 0.001163), c)
            self.assertEqual(s[3], sug, c)
            self.assertGreaterEqual(s[3], s[0])

    def test_combustible_barrido(self):
        casos = [dict(distancia=d, tramos=t, consumo=cn, precio=pr, peajes=pe, personas=pn, viajes=v) for d in (12, 480) for t in (1, 2) for cn in (4.5, 11.3) for pr in (900, 1500.5) for pe in (0, 7800) for pn in (1, 4) for v in (1, 8)]
        for c, r in zip(casos, lote([("combustible-viaje", c) for c in casos])):
            km = c["distancia"] * c["tramos"]
            litros = km * c["consumo"] / 100
            total = litros * c["precio"] + c["peajes"] * c["tramos"]
            s = r["summary"]
            self.assertTrue(close(s[1], litros), c)
            self.assertTrue(close(s[0], total), c)
            self.assertTrue(close(s[3], total / c["personas"]), c)
            self.assertTrue(close(s[4], total / km), c)
            self.assertTrue(close(s[5], total * c["viajes"]), c)

    def test_solar_barrido(self):
        casos = [dict(consumoMensual=cm, hsp=h, rendimiento=rd, panelW=pw, autonomia=au, dod=dd, bateriaKwh=bk, picoKw=pk)
                 for cm in (90, 450, 1800) for h in (3.2, 5.8) for rd in (65, 82) for pw in (330, 600) for au in (0.5, 2) for dd in (50, 90) for bk in (2.5, 10) for pk in (1, 7.5)]
        for c, r in zip(casos, lote([("dimensionador-solar", c) for c in casos])):
            diario = c["consumoMensual"] / 30
            kwp = diario / (c["hsp"] * c["rendimiento"] / 100)
            paneles = math.ceil(kwp * 1000 / c["panelW"] - 1e-9)
            gen = paneles * c["panelW"] / 1000 * c["hsp"] * c["rendimiento"] / 100 * 30
            banco = diario * c["autonomia"] / (c["dod"] / 100)
            s = r["summary"]
            self.assertEqual(s[0], paneles, c)
            self.assertTrue(close(s[2], gen), c)
            self.assertTrue(close(s[3], min(100, gen / c["consumoMensual"] * 100)), c)
            self.assertTrue(close(s[5], banco), c)
            self.assertEqual(s[4], math.ceil(banco / c["bateriaKwh"] - 1e-9), c)
            self.assertTrue(close(s[6], c["picoKw"] * 1.25), c)
            self.assertGreaterEqual(gen + 1e-9, c["consumoMensual"] * 0.999)

    def test_karvonen_barrido(self):
        casos = [dict(edad=e, reposo=rp, formula=f, fcMaxMedida=fm) for e in (18, 35, 52, 70) for rp in (45, 62, 85) for f in (1, 2) for fm in (0, 195)]
        zonas = [(50, 60), (60, 70), (70, 80), (80, 90), (90, 100)]
        for c, r in zip(casos, lote([("karvonen-zonas", c) for c in casos])):
            fmax = c["fcMaxMedida"] or (220 - c["edad"] if c["formula"] == 1 else 208 - 0.7 * c["edad"])
            res = fmax - c["reposo"]
            self.assertTrue(close(r["summary"][0], fmax), c)
            for z, (a, b) in zip(r["rows"], zonas):
                self.assertEqual(z["min"], math.floor(res * a / 100 + c["reposo"] + 0.5), c)
                self.assertEqual(z["max"], math.floor(res * b / 100 + c["reposo"] + 0.5), c)
            self.assertEqual(r["rows"][4]["max"], round(fmax) if fmax % 1 != 0.5 else math.floor(fmax + 0.5))

    def test_hidratacion_barrido(self):
        casos = [dict(peso=p, minutos=m, clima=cl) for p in (45, 70.5, 120) for m in (0, 30, 150) for cl in (1, 1.1, 1.2)]
        for c, r in zip(casos, lote([("hidratacion-diaria", c) for c in casos])):
            total = c["peso"] * 0.035 * c["clima"] + c["minutos"] * 0.012
            self.assertTrue(close(r["summary"][0], total), c)
            self.assertTrue(close(r["summary"][3], total * 4), c)
            self.assertTrue(close(r["summary"][5], total * 1000 / 16), c)

    def test_ritmo_barrido(self):
        casos = [dict(distancia=d, horas=h, minutos=m, segundos=s) for d in (3, 5, 10, 21.0975, 42.195) for h, m, s in ((0, 14, 59), (0, 27, 30), (1, 5, 5), (3, 41, 12))]
        for c, r in zip(casos, lote([("ritmo-carrera", c) for c in casos])):
            total = c["horas"] * 3600 + c["minutos"] * 60 + c["segundos"]
            ritmo = total / c["distancia"]
            self.assertEqual(r["summary"][0], hms_py(ritmo), c)
            self.assertEqual(r["summary"][2], hms_py(total), c)
            self.assertTrue(close(r["summary"][1], c["distancia"] / total * 3600), c)
            for row, d in zip(r["rows"], (5, 10, 21.0975, 42.195)):
                self.assertTrue(close(row["segConstante"], ritmo * d), c)
                self.assertTrue(close(row["segRiegel"], total * (d / c["distancia"]) ** 1.06), c)
                self.assertEqual(row["constante"], hms_py(ritmo * d), c)
                self.assertEqual(row["riegel"], hms_py(total * (d / c["distancia"]) ** 1.06), c)

    def test_horas_extra_barrido(self):
        casos = [dict(sueldo=s, divisor=dv, dias=di, horasDia=hd, he50=a, he100=b, rec50=r50, rec100=r100) for s in (350000, 2100000.5) for dv in (173.33, 200) for di in (20, 26) for hd in (6, 8) for a in (0, 7.5) for b in (0, 12) for r50, r100 in ((50, 100), (25, 75))]
        for c, r in zip(casos, lote([("horas-extra", c) for c in casos])):
            vh = c["sueldo"] / c["divisor"]
            extra = c["he50"] * vh * (1 + c["rec50"] / 100) + c["he100"] * vh * (1 + c["rec100"] / 100)
            self.assertTrue(close(r["summary"][4], extra), c)
            self.assertTrue(close(r["summary"][0], c["sueldo"] + extra), c)
            self.assertTrue(close(r["summary"][5], c["dias"] * c["horasDia"] + c["he50"] + c["he100"]), c)

    def test_nota_barrido(self):
        casos = [dict(n1=a, p1=pa, n2=b, p2=pb, n3=c_, p3=pc, aprobar=ap, maxNota=mx)
                 for a in (3, 8.5) for pa in (0, 20, 40) for b in (4.5, 9) for pb in (0, 25) for c_ in (6,) for pc in (0, 15) for ap, mx in ((6, 10), (60, 100), (10, 20))]
        for c, r in zip(casos, lote([("nota-necesaria", c) for c in casos])):
            usado = c["p1"] + c["p2"] + c["p3"]
            resto = 100 - usado
            puntos = (c["n1"] * c["p1"] + c["n2"] * c["p2"] + c["n3"] * c["p3"]) / 100
            self.assertTrue(close(r["summary"][4], puntos), c)
            self.assertTrue(close(r["summary"][3], resto), c)
            need = (c["aprobar"] - puntos) / (resto / 100)
            self.assertTrue(close(r["summary"][0], max(0, need)), c)
            # si sacás exactamente lo necesario, el promedio final es la nota de aprobación
            if need > 0:
                self.assertTrue(close(puntos + need * resto / 100, c["aprobar"]), c)
            estado = "Ya aprobaste" if need <= 0 else "Es posible aprobar" if need <= c["maxNota"] else "No alcanzable"
            self.assertEqual(r["summary"][1], estado, c)


class TestLote3(unittest.TestCase):
    """Lote 3: valores a mano y referencias independientes contra los motores JS."""

    def test_uva_vs_tradicional(self):
        casos = [dict(monto=m, dias=d, inflacion=i, tasaUva=u, tna=t) for m in (10000, 1000000) for d in (90, 180) for i in (0, 1.2, 2, 7.5) for u in (0, 1) for t in (0, 22, 60)]
        for c, r in zip(casos, lote([("uva-vs-tradicional", c) for c in casos])):
            meses = c["dias"] // 30
            trad = c["monto"]
            uva = c["monto"]
            for _ in range(meses):
                trad += trad * c["tna"] / 100 * 30 / 365
                uva *= 1 + c["inflacion"] / 100
            factor = uva / c["monto"]
            uva *= 1 + c["tasaUva"] / 100 * c["dias"] / 365
            self.assertTrue(close(r["summary"][2], uva), c)
            self.assertTrue(close(r["summary"][3], trad), c)
            self.assertTrue(close(r["summary"][1], uva - trad), c)
            self.assertTrue(close(r["summary"][4], uva / factor - c["monto"]), c)
            self.assertTrue(close(r["summary"][5], trad / factor - c["monto"]), c)
            # con la inflación de empate, ambos plazos fijos terminan igual
            empate = 1 + r["summary"][6] / 100
            self.assertTrue(close(c["monto"] * empate ** meses * (1 + c["tasaUva"] / 100 * c["dias"] / 365), trad), c)

    def test_interes_aportes(self):
        casos = [dict(capital=C, aporte=a, tasa=t, anios=y, frecuencia=f, momento=mo) for C in (0, 5000) for a in (0, 200) for t in (0, 7, 40) for y in (1, 25) for f in (1, 2, 4, 12, 365) for mo in (0, 1)]
        for c, r in zip(casos, lote([("interes-aportes", c) for c in casos])):
            i = (1 + c["tasa"] / 100 / c["frecuencia"]) ** (c["frecuencia"] / 12) - 1
            n = c["anios"] * 12
            anualidad = n if i == 0 else ((1 + i) ** n - 1) / i
            saldo = c["capital"] * (1 + i) ** n + c["aporte"] * anualidad * ((1 + i) if c["momento"] == 1 else 1)
            aportado = c["capital"] + c["aporte"] * n
            self.assertTrue(close(r["summary"][0], saldo), c)
            self.assertTrue(close(r["summary"][1], aportado), c)
            self.assertTrue(close(r["summary"][2], saldo - aportado), c)
            self.assertEqual(len(r["rows"]), c["anios"])
        # con capitalización mensual y aporte a fin de mes coincide con la calculadora clásica
        r = lote([("interes-aportes", dict(capital=10000, aporte=500, tasa=8, anios=20, frecuencia=12, momento=0))])[0]
        self.assertTrue(close(r["summary"][0], ref_interes_compuesto(10000, 500, 8, 20)[0]))

    def test_cuotas_comparador(self):
        casos = [dict(precio=600000, descuento=d, inflacion=i, recargo3=0, recargo6=5, recargo12=r12, recargo18=35, primerPago=p) for d in (0, 15, 30) for i in (0, 2, 9) for r12 in (0, 15) for p in (0, 1)]
        for c, r in zip(casos, lote([("cuotas-comparador", c) for c in casos])):
            contado = c["precio"] * (1 - c["descuento"] / 100)
            vps = {"Pagar de contado": contado}
            for n, fila in zip((3, 6, 12, 18), r["rows"][1:]):
                total = c["precio"] * (1 + c[f"recargo{n}"] / 100)
                vp = sum(total / n / (1 + c["inflacion"] / 100) ** (k + c["primerPago"]) for k in range(n))
                vps[f"Pagar en {n} cuotas"] = vp
                self.assertTrue(close(fila["presente"], vp), c)
                if fila["empate"] is not None and fila["empate"] > 0:
                    t = fila["empate"] / 100
                    self.assertTrue(close(sum(total / n / (1 + t) ** (k + c["primerPago"]) for k in range(n)), contado), c)
            self.assertTrue(close(r["summary"][1], min(vps.values())), c)
            self.assertTrue(close(vps[r["summary"][0]], min(vps.values())), c)

    def test_pago_minimo_a_mano(self):
        base = dict(modo=3, deuda=1000, tna=12, iva=0, pctMin=5, piso=0, limite=1000, pagoFijo=510, cargos=0)
        r = lote([("pago-minimo-tarjeta", base)])[0]
        # mes 1: 1000 + 10 - 510 = 500; mes 2: 500 + 5 = 505
        self.assertEqual(r["summary"][0], "2 meses")
        self.assertTrue(close(r["summary"][2], 15))
        self.assertTrue(close(r["summary"][4], 1015))

    def test_pago_minimo_banxico_y_porcentaje(self):
        mx = dict(modo=2, deuda=20000, tna=60, iva=16, pctMin=5, piso=0, limite=30000, pagoFijo=100, cargos=0)
        ar = dict(mx, modo=1, iva=21, piso=1000)
        rm, ra = lote([("pago-minimo-tarjeta", mx), ("pago-minimo-tarjeta", ar)])
        self.assertTrue(close(rm["summary"][1], max(0.015 * 20000 + 1000 * 1.16, 0.0125 * 30000)))
        self.assertTrue(close(ra["summary"][1], 0.05 * 20000 + 1000 * 1.21))
        for r in (rm, ra):
            self.assertTrue(close(r["summary"][4], 20000 + r["summary"][2] + r["summary"][3]))
            self.assertTrue(close(sum(f["capital"] for f in r["rows"]), 20000))
            self.assertEqual(r["rows"][-1]["saldo"], 0)

    def test_pago_minimo_cuota_12_y_nunca(self):
        c = dict(modo=3, deuda=500000, tna=80, iva=21, pctMin=5, piso=0, limite=1000, pagoFijo=100, cargos=0)
        r = lote([("pago-minimo-tarjeta", c)])[0]
        self.assertEqual(r["summary"][0], "No se salda con ese pago")
        self.assertIsNone(r["summary"][4])
        cuota = r["summary"][7]
        r2 = lote([("pago-minimo-tarjeta", dict(c, pagoFijo=cuota + 0.001))])[0]
        self.assertEqual(r2["summary"][0], "1 año")

    def test_ahorro_dolares(self):
        casos = [dict(inicial=i, aporte=a, apyCuenta=c1, apyStaking=c2, anios=y, inflacionUsd=f) for i in (0, 3000) for a in (0, 100) for c1 in (0, 3.5) for c2 in (6, 12) for y in (1, 10) for f in (0, 3)]
        for c, r in zip(casos, lote([("ahorro-dolares", c) for c in casos])):
            n = c["anios"] * 12

            def vf(apy):
                i = (1 + apy / 100) ** (1 / 12) - 1
                return c["inicial"] * (1 + apy / 100) ** c["anios"] + c["aporte"] * (n if i == 0 else ((1 + i) ** n - 1) / i)

            quieto = c["inicial"] + c["aporte"] * n
            self.assertTrue(close(r["summary"][0], vf(c["apyStaking"])), c)
            self.assertTrue(close(r["summary"][1], vf(c["apyCuenta"])), c)
            self.assertTrue(close(r["summary"][2], quieto), c)
            self.assertTrue(close(r["summary"][5], quieto / (1 + c["inflacionUsd"] / 100) ** c["anios"]), c)

    def test_equilibrio_negocio(self):
        casos = [dict(alquiler=a, sueldos=900000, servicios=150000, otros=0, precio=p, costoVariable=3200, comision=co, dias=26, ganancia=g) for a in (0, 400000) for p in (4000, 8000) for co in (0, 8) for g in (0, 800000)]
        for c, r in zip(casos, lote([("equilibrio-negocio", c) for c in casos])):
            fijos = c["alquiler"] + c["sueldos"] + c["servicios"] + c["otros"]
            mc = c["precio"] * (1 - c["comision"] / 100) - c["costoVariable"]
            be = math.ceil(fijos / mc - 1e-9)
            self.assertEqual(r["summary"][0], be, c)
            self.assertTrue(close(r["summary"][1], be * c["precio"]), c)
            self.assertEqual(r["summary"][6], math.ceil((fijos + c["ganancia"]) / mc - 1e-9), c)
            self.assertGreaterEqual(be * mc, fijos - 1e-6)
            self.assertLess((be - 1) * mc, fijos)

    def test_equilibrio_sin_margen(self):
        c = dict(alquiler=1000, sueldos=0, servicios=0, otros=0, precio=100, costoVariable=100, comision=8, dias=26, ganancia=0)
        r = lote([("equilibrio-negocio", c)])[0]
        self.assertEqual(r["summary"][0], "No hay punto de equilibrio")
        self.assertIsNone(r["summary"][1])


if __name__ == "__main__":
    unittest.main()

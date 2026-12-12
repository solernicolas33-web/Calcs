// Motores de cálculo. Cada motor recibe los valores de los inputs y devuelve
// { summary, columns, rows, chart }. Son funciones puras (sin DOM) para poder
// testearlas desde Python (ver tests/test_formulas.py).

const r2 = (n) => Math.round(n * 100) / 100;

/** Interés compuesto con capitalización mensual y aportes mensuales (fin de mes). */
export function interesCompuesto({ capital, aporte, tasa, anios }) {
  const m = tasa / 100 / 12;
  let saldo = capital;
  let aportado = capital;
  const rows = [];
  for (let y = 1; y <= anios; y++) {
    for (let k = 0; k < 12; k++) {
      saldo = saldo * (1 + m) + aporte;
      aportado += aporte;
    }
    rows.push({ anio: y, aportado, intereses: saldo - aportado, saldo });
  }
  const intereses = saldo - aportado;
  return {
    summary: [
      { label: 'Capital final', value: saldo, fmt: 'money', highlight: true },
      { label: 'Total aportado', value: aportado, fmt: 'money' },
      { label: 'Intereses ganados', value: intereses, fmt: 'money' },
      { label: 'Rentabilidad total', value: aportado > 0 ? (intereses / aportado) * 100 : 0, fmt: 'pct' },
    ],
    columns: [
      { key: 'anio', label: 'Año', fmt: 'int' },
      { key: 'aportado', label: 'Aportado acumulado', fmt: 'money' },
      { key: 'intereses', label: 'Intereses acumulados', fmt: 'money' },
      { key: 'saldo', label: 'Saldo', fmt: 'money' },
    ],
    rows,
    chart: {
      labels: rows.map((r) => `Año ${r.anio}`),
      stacked: true,
      datasets: [
        { label: 'Aportado', data: rows.map((r) => r2(r.aportado)), kind: 'bar', stack: 's' },
        { label: 'Intereses', data: rows.map((r) => r2(r.intereses)), kind: 'bar', stack: 's' },
      ],
    },
  };
}

/** Inflación acumulada: (1+i)^n - 1, poder adquisitivo y monto equivalente. */
export function inflacionAcumulada({ monto, inflacion, anios }) {
  const i = inflacion / 100;
  const factor = Math.pow(1 + i, anios);
  const rows = [];
  for (let y = 1; y <= anios; y++) {
    const f = Math.pow(1 + i, y);
    rows.push({ anio: y, acumulada: (f - 1) * 100, necesario: monto * f, poder: monto / f });
  }
  return {
    summary: [
      { label: 'Inflación acumulada', value: (factor - 1) * 100, fmt: 'pct', highlight: true },
      { label: 'Poder adquisitivo de tu monto', value: monto / factor, fmt: 'money' },
      { label: 'Pérdida de poder adquisitivo', value: (1 - 1 / factor) * 100, fmt: 'pct' },
      { label: 'Monto necesario para comprar lo mismo', value: monto * factor, fmt: 'money' },
    ],
    columns: [
      { key: 'anio', label: 'Año', fmt: 'int' },
      { key: 'acumulada', label: 'Inflación acumulada', fmt: 'pct' },
      { key: 'necesario', label: 'Monto equivalente', fmt: 'money' },
      { key: 'poder', label: 'Poder adquisitivo', fmt: 'money' },
    ],
    rows,
    chart: {
      labels: rows.map((r) => `Año ${r.anio}`),
      datasets: [
        { label: 'Monto necesario', data: rows.map((r) => r2(r.necesario)), kind: 'line' },
        { label: 'Poder adquisitivo de tu monto', data: rows.map((r) => r2(r.poder)), kind: 'line' },
      ],
    },
  };
}

/** Plazo fijo (reinversión mensual a TNA/12) vs. comprar dólares con devaluación anual esperada. */
export function plazoFijoVsDolar({ monto, tna, dolar, devaluacion, meses }) {
  const mPF = tna / 100 / 12;
  const usd = monto / dolar;
  const rows = [];
  for (let k = 1; k <= meses; k++) {
    const pf = monto * Math.pow(1 + mPF, k);
    const cot = dolar * Math.pow(1 + devaluacion / 100, k / 12);
    const dol = usd * cot;
    rows.push({ mes: k, cotizacion: cot, plazo: pf, dolar: dol, diferencia: pf - dol });
  }
  const last = rows[rows.length - 1];
  const pfFinal = last.plazo;
  const dolFinal = last.dolar;
  const dif = pfFinal - dolFinal;
  const tea = (Math.pow(1 + mPF, 12) - 1) * 100;
  return {
    summary: [
      { label: 'Plazo fijo al final', value: pfFinal, fmt: 'money', highlight: dif >= 0 },
      { label: 'Dólares al final (en pesos)', value: dolFinal, fmt: 'money', highlight: dif < 0 },
      { label: 'Diferencia a favor', value: Math.abs(dif), fmt: 'money' },
      { label: 'Mejor opción', value: dif > 0 ? 'Plazo fijo' : dif < 0 ? 'Dólar' : 'Empate', fmt: 'text' },
      { label: 'Rendimiento plazo fijo', value: (pfFinal / monto - 1) * 100, fmt: 'pct' },
      { label: 'Rendimiento dólar', value: (dolFinal / monto - 1) * 100, fmt: 'pct' },
      { label: 'Devaluación anual de equilibrio (TEA)', value: tea, fmt: 'pct' },
      { label: 'Dólares que comprarías hoy', value: usd, fmt: 'usd' },
    ],
    columns: [
      { key: 'mes', label: 'Mes', fmt: 'int' },
      { key: 'cotizacion', label: 'Dólar estimado', fmt: 'money' },
      { key: 'plazo', label: 'Plazo fijo', fmt: 'money' },
      { key: 'dolar', label: 'Dólares (en $)', fmt: 'money' },
      { key: 'diferencia', label: 'Plazo fijo − Dólar', fmt: 'money' },
    ],
    rows,
    chart: {
      labels: rows.map((r) => `Mes ${r.mes}`),
      datasets: [
        { label: 'Plazo fijo', data: rows.map((r) => r2(r.plazo)), kind: 'line' },
        { label: 'Dólares (en pesos)', data: rows.map((r) => r2(r.dolar)), kind: 'line' },
      ],
    },
  };
}

/** Cuota del sistema francés (cuota constante). */
export function prestamoFrances({ monto, tna, cuotas }) {
  const i = tna / 100 / 12;
  const cuota = i === 0 ? monto / cuotas : (monto * i) / (1 - Math.pow(1 + i, -cuotas));
  let saldo = monto;
  const rows = [];
  for (let k = 1; k <= cuotas; k++) {
    const interes = saldo * i;
    const capital = cuota - interes;
    saldo = k === cuotas ? 0 : saldo - capital;
    rows.push({ cuota: k, pago: cuota, interes, capital, saldo: Math.max(saldo, 0) });
  }
  const total = cuota * cuotas;
  return {
    summary: [
      { label: 'Cuota mensual', value: cuota, fmt: 'money2', highlight: true },
      { label: 'Total a pagar', value: total, fmt: 'money' },
      { label: 'Intereses totales', value: total - monto, fmt: 'money' },
      { label: 'Costo financiero sobre el capital', value: (total / monto - 1) * 100, fmt: 'pct' },
    ],
    columns: [
      { key: 'cuota', label: 'Cuota Nº', fmt: 'int' },
      { key: 'pago', label: 'Pago', fmt: 'money2' },
      { key: 'interes', label: 'Interés', fmt: 'money2' },
      { key: 'capital', label: 'Capital', fmt: 'money2' },
      { key: 'saldo', label: 'Saldo', fmt: 'money2' },
    ],
    rows,
    chart: {
      labels: rows.map((r) => `${r.cuota}`),
      stacked: true,
      datasets: [
        { label: 'Capital', data: rows.map((r) => r2(r.capital)), kind: 'bar', stack: 's' },
        { label: 'Interés', data: rows.map((r) => r2(r.interes)), kind: 'bar', stack: 's' },
        { label: 'Saldo adeudado', data: rows.map((r) => r2(r.saldo)), kind: 'line', axis: 'y1' },
      ],
    },
  };
}

/** ROI simple y anualizado (CAGR). */
export function roi({ inversion, final, ingresos, anios }) {
  const retorno = final + ingresos;
  const ganancia = retorno - inversion;
  const roiPct = (ganancia / inversion) * 100;
  const cagr = retorno > 0 ? (Math.pow(retorno / inversion, 1 / anios) - 1) * 100 : -100;
  const rows = [];
  const puntos = [];
  for (let t = 1; t < anios; t++) puntos.push(t);
  puntos.push(anios);
  for (const t of puntos) {
    const valor = inversion * Math.pow(1 + cagr / 100, t);
    rows.push({ anio: t, valor, ganancia: valor - inversion, roi: (valor / inversion - 1) * 100 });
  }
  return {
    summary: [
      { label: 'ROI total', value: roiPct, fmt: 'pct', highlight: true },
      { label: 'Ganancia neta', value: ganancia, fmt: 'money' },
      { label: 'ROI anualizado', value: cagr, fmt: 'pct' },
      { label: 'Retorno total recibido', value: retorno, fmt: 'money' },
    ],
    columns: [
      { key: 'anio', label: 'Año', fmt: 'num' },
      { key: 'valor', label: 'Valor implícito', fmt: 'money' },
      { key: 'ganancia', label: 'Ganancia acumulada', fmt: 'money' },
      { key: 'roi', label: 'ROI acumulado', fmt: 'pct' },
    ],
    rows,
    chart: {
      labels: ['Inicio', ...rows.map((r) => `Año ${r.anio}`)],
      datasets: [
        { label: 'Valor de la inversión', data: [r2(inversion), ...rows.map((r) => r2(r.valor))], kind: 'line' },
      ],
    },
  };
}

// =====================================================================
// LOTE 1 — Argentina, México, España, salud y utilidad diaria
// =====================================================================

const sumBy = (arr, f) => arr.reduce((a, x) => a + f(x), 0);

/** Impuesto progresivo por tramos [[limiteSuperior, alicuota], ...]. Devuelve filas con el detalle. */
function escalaProgresiva(base, tramos) {
  let desde = 0;
  return tramos.map(([hasta, alic], i) => {
    const enTramo = Math.max(0, Math.min(base, hasta) - desde);
    const fila = { tramo: i + 1, desde, hasta, alicuota: alic * 100, base: enTramo, impuesto: enTramo * alic };
    desde = hasta;
    return fila;
  });
}

/** Cuota del sistema francés para saldo, tasa por período y n períodos. */
const pmt = (saldo, i, n) => (n <= 0 ? 0 : i === 0 ? saldo / n : (saldo * i) / (1 - Math.pow(1 + i, -n)));

/** Duración en texto: "2 h 5 min 3 s". */
function fmtDur(seg) {
  const t = Math.round(seg);
  if (t < 1) return 'menos de 1 s';
  const d = Math.floor(t / 86400);
  const h = Math.floor((t % 86400) / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const p = [];
  if (d) p.push(`${d} d`);
  if (h) p.push(`${h} h`);
  if (m) p.push(`${m} min`);
  if (s && !d) p.push(`${s} s`);
  return p.join(' ');
}

// ---------- 1. Aguinaldo SAC (Argentina) ----------
/** SAC = mejor remuneración mensual del semestre / 2, proporcional a los días trabajados. */
export function aguinaldoSac({ mejorSueldo, dias, semestre, descuentos }) {
  const d = Math.min(dias, semestre);
  const bruto = (mejorSueldo / 2) * (d / semestre);
  const mesesProp = (6 * d) / semestre;
  const desc = (bruto * descuentos) / 100;
  const rows = [];
  let acum = 0;
  for (let k = 1; k <= 6; k++) {
    const dev = (mejorSueldo / 12) * Math.min(1, Math.max(0, mesesProp - (k - 1)));
    acum += dev;
    rows.push({ mes: k, devengado: dev, acumulado: acum });
  }
  return {
    summary: [
      { label: 'Aguinaldo bruto (SAC)', value: bruto, fmt: 'money', highlight: true },
      { label: 'Descuentos de ley', value: desc, fmt: 'money' },
      { label: 'Aguinaldo neto estimado', value: bruto - desc, fmt: 'money' },
      { label: 'SAC completo (semestre entero)', value: mejorSueldo / 2, fmt: 'money' },
      { label: 'Meses proporcionales trabajados', value: mesesProp, fmt: 'num' },
    ],
    columns: [
      { key: 'mes', label: 'Mes del semestre', fmt: 'int' },
      { key: 'devengado', label: 'SAC devengado en el mes', fmt: 'money' },
      { key: 'acumulado', label: 'SAC acumulado', fmt: 'money' },
    ],
    rows,
    chart: {
      labels: rows.map((r) => `Mes ${r.mes}`),
      datasets: [
        { label: 'SAC devengado', data: rows.map((r) => r2(r.devengado)), kind: 'bar' },
        { label: 'SAC acumulado', data: rows.map((r) => r2(r.acumulado)), kind: 'line' },
      ],
    },
  };
}

// ---------- 2. Liquidación final por despido sin causa (Argentina) ----------
/** Base 30 días. Art. 245 (antigüedad), 231/232 (preaviso), 233 (integración), 150 (vacaciones), SAC proporcional. */
export function liquidacionDespido({ mejorSueldo, anios, meses, diaDespido, diasMes, preaviso, diasSemestre, diasAnio }) {
  const totalMeses = anios * 12 + meses;
  const aniosIndem = Math.max(1, anios + (meses > 3 ? 1 : 0));
  const indemnizacion = mejorSueldo * aniosIndem;
  const mesesPreaviso = totalMeses < 3 ? 0.5 : totalMeses <= 60 ? 1 : 2;
  const preavisoImp = preaviso === 1 ? mejorSueldo * mesesPreaviso : 0;
  const dd = Math.min(diaDespido, diasMes);
  const integracion = preaviso === 1 && dd < diasMes ? (mejorSueldo / diasMes) * (diasMes - dd) : 0;
  const haberes = (mejorSueldo / 30) * Math.min(dd, 30);
  const sacProp = (mejorSueldo / 2) * Math.min(diasSemestre / 180, 1);
  const antig = anios + meses / 12;
  const diasVac = antig <= 5 ? 14 : antig <= 10 ? 21 : antig <= 20 ? 28 : 35;
  const vacaciones = ((diasVac * diasAnio) / 365) * (mejorSueldo / 25);
  const sacSobre = (preavisoImp + integracion + vacaciones) / 12;
  const conceptos = [
    ['Haberes del mes del despido', haberes],
    ['Indemnización por antigüedad (art. 245)', indemnizacion],
    ['Preaviso omitido', preavisoImp],
    ['Integración del mes de despido', integracion],
    ['Vacaciones no gozadas proporcionales', vacaciones],
    ['SAC proporcional y SAC sobre rubros', sacProp + sacSobre],
  ];
  const total = sumBy(conceptos, (c) => c[1]);
  const rows = conceptos.map(([concepto, importe]) => ({ concepto, importe, pct: total > 0 ? (importe / total) * 100 : 0 }));
  return {
    summary: [
      { label: 'Liquidación final total', value: total, fmt: 'money', highlight: true },
      { label: 'Indemnización por antigüedad', value: indemnizacion, fmt: 'money' },
      { label: 'Preaviso + integración', value: preavisoImp + integracion, fmt: 'money' },
      { label: 'Vacaciones no gozadas', value: vacaciones, fmt: 'money' },
      { label: 'SAC (proporcional y sobre rubros)', value: sacProp + sacSobre, fmt: 'money' },
      { label: 'Días de vacaciones que te corresponden por año', value: diasVac, fmt: 'int' },
    ],
    columns: [
      { key: 'concepto', label: 'Concepto', fmt: 'text' },
      { key: 'importe', label: 'Importe', fmt: 'money' },
      { key: 'pct', label: '% del total', fmt: 'pct' },
    ],
    rows,
    chart: {
      labels: ['Haberes', 'Antigüedad', 'Preaviso', 'Integración', 'Vacaciones', 'SAC'],
      datasets: [{ label: 'Importe', data: conceptos.map((c) => r2(c[1])), kind: 'bar' }],
    },
  };
}

// ---------- 3. Ganancias cuarta categoría (Argentina) ----------
// Valores ARCA para el período julio-diciembre 2026 (acumulados del semestre). El input "actualizacion"
// permite escalar escala y deducciones para otros semestres.
const GAN_DEDUCCIONES = { gni: 5585736.93, especial: 19550079.27, conyuge: 5260643.86, hijo: 2652961.9 };
const GAN_ESCALA = [
  [2168491.89, 0.05], [4336983.77, 0.09], [6505475.65, 0.12], [9758213.49, 0.15], [19516426.99, 0.19],
  [29274640.48, 0.23], [43911960.73, 0.27], [65867941.1, 0.31], [Infinity, 0.35],
];
const GAN_APORTES = 0.17; // 11% jubilación + 3% INSSJP + 3% obra social

/** Retención de Ganancias de un empleado en relación de dependencia (semestre de 6 meses). */
export function gananciasCuartaCategoria({ bruto, hijos, conyuge, actualizacion }) {
  const f = 1 + actualizacion / 100;
  const brutoSem = bruto * 6;
  const aportes = brutoSem * GAN_APORTES;
  const d = GAN_DEDUCCIONES;
  const deducciones = (d.gni + d.especial + conyuge * d.conyuge + hijos * d.hijo) * f;
  const neta = Math.max(0, brutoSem - aportes - deducciones);
  const tramos = GAN_ESCALA.map(([h, a]) => [h * f, a]);
  const rows = escalaProgresiva(neta, tramos);
  const impuesto = sumBy(rows, (r) => r.impuesto);
  const mensual = impuesto / 6;
  const marginal = neta <= 0 ? 0 : rows.filter((r) => r.base > 0).pop().alicuota;
  return {
    summary: [
      { label: 'Retención mensual de Ganancias', value: mensual, fmt: 'money', highlight: true },
      { label: 'Impuesto determinado del semestre', value: impuesto, fmt: 'money' },
      { label: 'Ganancia neta imponible (semestre)', value: neta, fmt: 'money' },
      { label: 'Alícuota marginal', value: marginal, fmt: 'pct' },
      { label: 'Retención sobre el sueldo bruto', value: (mensual / bruto) * 100, fmt: 'pct' },
      { label: 'Sueldo neto estimado (sin otros descuentos)', value: bruto - bruto * GAN_APORTES - mensual, fmt: 'money' },
    ],
    columns: [
      { key: 'tramo', label: 'Tramo', fmt: 'int' },
      { key: 'desde', label: 'Desde', fmt: 'money' },
      { key: 'hasta', label: 'Hasta', fmt: 'money' },
      { key: 'alicuota', label: 'Alícuota', fmt: 'pct' },
      { key: 'base', label: 'Base en el tramo', fmt: 'money' },
      { key: 'impuesto', label: 'Impuesto', fmt: 'money' },
    ],
    rows,
    chart: {
      labels: rows.map((r) => `${r.alicuota} %`),
      datasets: [{ label: 'Impuesto del semestre por tramo', data: rows.map((r) => r2(r.impuesto)), kind: 'bar' }],
    },
  };
}

// ---------- 4. Plazo fijo UVA (Argentina) ----------
/** Capital ajustado por inflación (CER) mensual compuesta + tasa real TNA sobre el capital ajustado. */
export function plazoFijoUva({ monto, dias, inflacion, tasaUva, tnaTradicional }) {
  const meses = dias / 30;
  const pi = inflacion / 100;
  const rows = [];
  for (let k = 1; k <= meses; k++) {
    const ajustado = monto * Math.pow(1 + pi, k);
    const valor = ajustado * (1 + (tasaUva / 100) * ((30 * k) / 365));
    const trad = monto * (1 + (tnaTradicional / 100) * ((30 * k) / 365));
    rows.push({ mes: k, ajustado, uva: valor, trad, dif: valor - trad });
  }
  const final = monto * Math.pow(1 + pi, meses) * (1 + (tasaUva / 100) * (dias / 365));
  const tradFinal = monto * (1 + (tnaTradicional / 100) * (dias / 365));
  const inflAcum = Math.pow(1 + pi, meses) - 1;
  return {
    summary: [
      { label: 'Monto final plazo fijo UVA', value: final, fmt: 'money', highlight: true },
      { label: 'Ganancia nominal', value: final - monto, fmt: 'money' },
      { label: 'Rendimiento nominal del período', value: (final / monto - 1) * 100, fmt: 'pct' },
      { label: 'Inflación acumulada supuesta', value: inflAcum * 100, fmt: 'pct' },
      { label: 'Monto final plazo fijo tradicional', value: tradFinal, fmt: 'money' },
      { label: 'Diferencia UVA − tradicional', value: final - tradFinal, fmt: 'money' },
    ],
    columns: [
      { key: 'mes', label: 'Mes', fmt: 'int' },
      { key: 'ajustado', label: 'Capital ajustado (UVA)', fmt: 'money' },
      { key: 'uva', label: 'Valor plazo fijo UVA', fmt: 'money' },
      { key: 'trad', label: 'Plazo fijo tradicional', fmt: 'money' },
      { key: 'dif', label: 'UVA − tradicional', fmt: 'money' },
    ],
    rows,
    chart: {
      labels: rows.map((r) => `Mes ${r.mes}`),
      datasets: [
        { label: 'Plazo fijo UVA', data: rows.map((r) => r2(r.uva)), kind: 'line' },
        { label: 'Plazo fijo tradicional', data: rows.map((r) => r2(r.trad)), kind: 'line' },
      ],
    },
  };
}

// ---------- 5. Alquileres con ICL (Argentina) ----------
/** Ajuste por ICL = alquiler × ICL actual / ICL inicial, y proyección con ajustes periódicos. */
export function alquilerIcl({ alquiler, iclInicial, iclActual, meses, frecuencia, variacionIcl }) {
  const nuevo = (alquiler * iclActual) / iclInicial;
  const g = variacionIcl / 100;
  const periodos = Math.ceil(meses / frecuencia);
  const rows = [];
  let total = 0;
  for (let k = 0; k < periodos; k++) {
    const mesesPeriodo = Math.min(frecuencia, meses - k * frecuencia);
    const valor = alquiler * Math.pow(1 + g, k * frecuencia);
    total += valor * mesesPeriodo;
    rows.push({ periodo: k + 1, desde: k * frecuencia + 1, valor, subtotal: valor * mesesPeriodo, acumulado: total });
  }
  return {
    summary: [
      { label: 'Alquiler actualizado por ICL', value: nuevo, fmt: 'money', highlight: true },
      { label: 'Aumento acumulado según ICL', value: (iclActual / iclInicial - 1) * 100, fmt: 'pct' },
      { label: 'Aumento mensual en pesos', value: nuevo - alquiler, fmt: 'money' },
      { label: 'Alquiler del último período (proyección)', value: rows[rows.length - 1].valor, fmt: 'money' },
      { label: 'Total estimado del contrato', value: total, fmt: 'money' },
      { label: 'Promedio mensual del contrato', value: total / meses, fmt: 'money' },
    ],
    columns: [
      { key: 'periodo', label: 'Período', fmt: 'int' },
      { key: 'desde', label: 'Desde el mes', fmt: 'int' },
      { key: 'valor', label: 'Alquiler mensual', fmt: 'money' },
      { key: 'subtotal', label: 'Total del período', fmt: 'money' },
      { key: 'acumulado', label: 'Acumulado', fmt: 'money' },
    ],
    rows,
    chart: {
      labels: rows.map((r) => `P${r.periodo}`),
      datasets: [{ label: 'Alquiler mensual proyectado', data: rows.map((r) => r2(r.valor)), kind: 'line' }],
    },
  };
}

// ---------- 6. Finiquito (México) ----------
/** Días de vacaciones LFT (reforma 2023) para el año de servicio n. */
export function diasVacacionesMx(n) {
  if (n <= 5) return [0, 12, 14, 16, 18, 20][Math.max(1, n)];
  if (n <= 10) return 22;
  return 24 + 2 * Math.floor((Math.min(n, 1000) - 11) / 5);
}

export function finiquitoMexico({ salario, diasPendientes, anios, diasAnio, diasDesdeAniv, vacTomadas, diasAguinaldo, primaVac }) {
  const diario = salario / 30;
  const pendiente = diario * diasPendientes;
  const aguinaldo = diario * diasAguinaldo * (diasAnio / 365);
  const diasVac = diasVacacionesMx(anios + 1);
  const diasVacProp = Math.max(0, (diasVac * diasDesdeAniv) / 365 - vacTomadas);
  const vacaciones = diasVacProp * diario;
  const prima = (vacaciones * primaVac) / 100;
  const conceptos = [
    ['Salario pendiente de pago', pendiente],
    ['Aguinaldo proporcional', aguinaldo],
    ['Vacaciones proporcionales', vacaciones],
    ['Prima vacacional', prima],
  ];
  const total = sumBy(conceptos, (c) => c[1]);
  const rows = conceptos.map(([concepto, importe]) => ({ concepto, importe, pct: total > 0 ? (importe / total) * 100 : 0 }));
  return {
    summary: [
      { label: 'Finiquito total (antes de ISR)', value: total, fmt: 'money', highlight: true },
      { label: 'Aguinaldo proporcional', value: aguinaldo, fmt: 'money' },
      { label: 'Vacaciones + prima vacacional', value: vacaciones + prima, fmt: 'money' },
      { label: 'Salario diario', value: diario, fmt: 'money2' },
      { label: 'Días de vacaciones del año de servicio en curso', value: diasVac, fmt: 'int' },
      { label: 'Días de vacaciones proporcionales pendientes', value: diasVacProp, fmt: 'num' },
    ],
    columns: [
      { key: 'concepto', label: 'Concepto', fmt: 'text' },
      { key: 'importe', label: 'Importe', fmt: 'money' },
      { key: 'pct', label: '% del total', fmt: 'pct' },
    ],
    rows,
    chart: {
      labels: ['Salario pendiente', 'Aguinaldo', 'Vacaciones', 'Prima vacacional'],
      datasets: [{ label: 'Importe', data: conceptos.map((c) => r2(c[1])), kind: 'bar' }],
    },
  };
}

// ---------- 7. Aguinaldo (México) ----------
/** Aguinaldo = salario diario × días de aguinaldo × (días trabajados / 365). Exento hasta 30 UMA. */
export function aguinaldoMexico({ salario, diasAguinaldo, diasTrabajados, uma, tasaIsr }) {
  const diario = salario / 30;
  const bruto = diario * diasAguinaldo * (diasTrabajados / 365);
  const exento = Math.min(bruto, 30 * uma);
  const gravado = bruto - exento;
  const isr = (gravado * tasaIsr) / 100;
  const rows = [];
  for (let k = 1; k <= 12; k++) {
    const dev = diario * diasAguinaldo * (Math.min(diasTrabajados, (365 * k) / 12) / 365);
    rows.push({ mes: k, acumulado: dev });
  }
  return {
    summary: [
      { label: 'Aguinaldo bruto', value: bruto, fmt: 'money', highlight: true },
      { label: 'Parte exenta (hasta 30 UMA)', value: exento, fmt: 'money' },
      { label: 'Parte gravada', value: gravado, fmt: 'money' },
      { label: 'ISR estimado sobre lo gravado', value: isr, fmt: 'money' },
      { label: 'Aguinaldo neto estimado', value: bruto - isr, fmt: 'money' },
      { label: 'Salario diario', value: diario, fmt: 'money2' },
    ],
    columns: [
      { key: 'mes', label: 'Mes del año', fmt: 'int' },
      { key: 'acumulado', label: 'Aguinaldo devengado acumulado', fmt: 'money' },
    ],
    rows,
    chart: {
      labels: rows.map((r) => `Mes ${r.mes}`),
      datasets: [{ label: 'Aguinaldo acumulado', data: rows.map((r) => r2(r.acumulado)), kind: 'bar' }],
    },
  };
}

// ---------- 8. Salario neto España (IRPF) ----------
// Escala combinada estatal + autonómica supletoria (9,5/12/15/18,5/22,5/24,5 % por cada una).
const ES_ESCALA = [[12450, 0.19], [20200, 0.24], [35200, 0.3], [60000, 0.37], [300000, 0.45], [Infinity, 0.47]];
const ES_MIN_HIJOS = [2400, 2700, 4000, 4500, 4500];
const ES_SS = 0.065; // 4,70 % contingencias comunes + 1,55 % desempleo + 0,10 % FP + 0,15 % MEI
const ES_BASE_MAX_ANUAL = 5101.2 * 12;

function calcEs(bruto, hijos, ajuste) {
  const esc = ES_ESCALA.map(([h, a]) => [h, Math.max(0, a + ajuste / 100)]);
  const ss = Math.min(bruto, ES_BASE_MAX_ANUAL) * ES_SS;
  const rn = Math.max(0, bruto - ss - 2000);
  const red = rn <= 14852 ? 7302 : rn <= 17673.52 ? 7302 - 1.75 * (rn - 14852) : rn <= 19747.5 ? 2364.34 - 1.14 * (rn - 17673.52) : 0;
  const base = Math.max(0, rn - Math.min(red, rn));
  const minimo = 5550 + sumBy(ES_MIN_HIJOS.slice(0, hijos), (x) => x);
  const filas = escalaProgresiva(base, esc);
  const cuotaMin = sumBy(escalaProgresiva(minimo, esc), (r) => r.impuesto);
  const irpf = Math.max(0, sumBy(filas, (r) => r.impuesto) - cuotaMin);
  return { ss, rn, red, base, minimo, filas, cuotaMin, irpf, neto: bruto - ss - irpf };
}

export function salarioNetoEspana({ bruto, pagas, hijos, ajuste }) {
  const c = calcEs(bruto, hijos, ajuste);
  const niveles = [0.5, 0.75, 1, 1.25, 1.5, 2].map((m) => bruto * m);
  const sim = niveles.map((b) => calcEs(b, hijos, ajuste));
  return {
    summary: [
      { label: `Salario neto por paga (${pagas} pagas)`, value: c.neto / pagas, fmt: 'eur2', highlight: true },
      { label: 'Salario neto anual', value: c.neto, fmt: 'eur' },
      { label: 'IRPF anual estimado', value: c.irpf, fmt: 'eur' },
      { label: 'Seguridad Social anual (6,50 %)', value: c.ss, fmt: 'eur' },
      { label: 'Tipo efectivo de IRPF', value: (c.irpf / bruto) * 100, fmt: 'pct' },
      { label: 'Total retenido sobre el bruto', value: ((c.irpf + c.ss) / bruto) * 100, fmt: 'pct' },
    ],
    columns: [
      { key: 'tramo', label: 'Tramo', fmt: 'int' },
      { key: 'desde', label: 'Desde', fmt: 'eur' },
      { key: 'hasta', label: 'Hasta', fmt: 'eur' },
      { key: 'alicuota', label: 'Tipo', fmt: 'pct' },
      { key: 'base', label: 'Base en el tramo', fmt: 'eur' },
      { key: 'impuesto', label: 'Cuota', fmt: 'eur2' },
    ],
    rows: c.filas,
    chart: {
      labels: niveles.map((b) => `${Math.round(b / 1000)} mil €`),
      stacked: true,
      fmt: 'eur',
      datasets: [
        { label: 'Neto', data: sim.map((s) => r2(s.neto)), kind: 'bar', stack: 's' },
        { label: 'IRPF', data: sim.map((s) => r2(s.irpf)), kind: 'bar', stack: 's' },
        { label: 'Seguridad Social', data: sim.map((s) => r2(s.ss)), kind: 'bar', stack: 's' },
      ],
    },
  };
}

// ---------- 9. Cuota de autónomos (España) ----------
// [hasta rendimiento neto mensual, base mínima, base máxima] — Orden PJC/297/2026. Tipo total 31,5 %.
const AUT_TRAMOS = [
  [670, 653.59, 718.94], [900, 718.95, 900], [1166.7, 849.67, 1166.7], [1300, 950.98, 1300], [1500, 960.78, 1500],
  [1700, 960.78, 1700], [1850, 1143.79, 1850], [2030, 1209.15, 2030], [2330, 1274.51, 2330], [2760, 1356.21, 2760],
  [3190, 1437.91, 3190], [3620, 1519.61, 3620], [4050, 1601.31, 4050], [6000, 1732.03, 5101.2], [Infinity, 1928.1, 5101.2],
];
const AUT_TIPO = 0.315;

export function cuotaAutonomos({ ingresos, gastos, basePct }) {
  const rend = Math.max(0, ingresos - gastos) * 0.93; // 7 % de gastos de difícil justificación
  const idx = AUT_TRAMOS.findIndex(([hasta]) => rend <= hasta);
  const [, bmin, bmax] = AUT_TRAMOS[idx];
  const base = bmin + ((bmax - bmin) * basePct) / 100;
  const cuota = base * AUT_TIPO;
  const rows = AUT_TRAMOS.map(([hasta, a, b], i) => ({ tramo: i + 1, hasta, bmin: a, bmax: b, cmin: a * AUT_TIPO, cmax: b * AUT_TIPO }));
  return {
    summary: [
      { label: 'Cuota mensual de autónomo', value: cuota, fmt: 'eur2', highlight: true },
      { label: 'Cuota anual', value: cuota * 12, fmt: 'eur' },
      { label: 'Tramo que te corresponde', value: idx + 1, fmt: 'int' },
      { label: 'Rendimiento neto computable mensual', value: rend, fmt: 'eur2' },
      { label: 'Base de cotización elegida', value: base, fmt: 'eur2' },
      { label: 'Cuota sobre el rendimiento', value: rend > 0 ? (cuota / rend) * 100 : 0, fmt: 'pct' },
    ],
    columns: [
      { key: 'tramo', label: 'Tramo', fmt: 'int' },
      { key: 'hasta', label: 'Rendimiento hasta', fmt: 'eur2' },
      { key: 'bmin', label: 'Base mínima', fmt: 'eur2' },
      { key: 'bmax', label: 'Base máxima', fmt: 'eur2' },
      { key: 'cmin', label: 'Cuota mínima', fmt: 'eur2' },
      { key: 'cmax', label: 'Cuota máxima', fmt: 'eur2' },
    ],
    rows,
    chart: {
      labels: rows.map((r) => `T${r.tramo}`),
      fmt: 'eur',
      datasets: [
        { label: 'Cuota mínima', data: rows.map((r) => r2(r.cmin)), kind: 'bar' },
        { label: 'Cuota máxima', data: rows.map((r) => r2(r.cmax)), kind: 'line' },
      ],
    },
  };
}

// ---------- 10. Hipoteca tipo fijo vs variable (España) ----------
/** Variable: Euribor + diferencial revisado cada año; la cuota se recalcula sobre el saldo y los meses restantes. */
export function hipotecaFijoVsVariable({ capital, anios, tipoFijo, euribor, diferencial, variacion }) {
  const n = anios * 12;
  const iF = tipoFijo / 100 / 12;
  const cuotaF = pmt(capital, iF, n);
  let sF = capital;
  let sV = capital;
  let intF = 0;
  let intV = 0;
  const rows = [];
  let cuotaV1 = 0;
  for (let y = 1; y <= anios; y++) {
    const tasaV = Math.max(0, euribor + variacion * (y - 1)) + diferencial;
    const iV = tasaV / 100 / 12;
    const cuotaV = pmt(sV, iV, (anios - y + 1) * 12);
    if (y === 1) cuotaV1 = cuotaV;
    for (let m = 0; m < 12; m++) {
      const a = sF * iF;
      intF += a;
      sF -= cuotaF - a;
      const b = sV * iV;
      intV += b;
      sV -= cuotaV - b;
    }
    rows.push({ anio: y, tasaV, cuotaF, cuotaV, intF, intV });
  }
  const dif = intV - intF;
  return {
    summary: [
      { label: 'Cuota mensual tipo fijo', value: cuotaF, fmt: 'eur2', highlight: dif >= 0 },
      { label: 'Cuota mensual variable (año 1)', value: cuotaV1, fmt: 'eur2', highlight: dif < 0 },
      { label: 'Intereses totales a tipo fijo', value: intF, fmt: 'eur' },
      { label: 'Intereses totales a tipo variable', value: intV, fmt: 'eur' },
      { label: 'Diferencia a favor', value: Math.abs(dif), fmt: 'eur' },
      { label: 'Opción más barata', value: dif > 0 ? 'Tipo fijo' : dif < 0 ? 'Tipo variable' : 'Empate', fmt: 'text' },
    ],
    columns: [
      { key: 'anio', label: 'Año', fmt: 'int' },
      { key: 'tasaV', label: 'Tipo variable', fmt: 'pct' },
      { key: 'cuotaF', label: 'Cuota fija', fmt: 'eur2' },
      { key: 'cuotaV', label: 'Cuota variable', fmt: 'eur2' },
      { key: 'intF', label: 'Intereses fijo acum.', fmt: 'eur' },
      { key: 'intV', label: 'Intereses variable acum.', fmt: 'eur' },
    ],
    rows,
    chart: {
      labels: rows.map((r) => `Año ${r.anio}`),
      fmt: 'eur',
      datasets: [
        { label: 'Intereses acumulados — fijo', data: rows.map((r) => r2(r.intF)), kind: 'line' },
        { label: 'Intereses acumulados — variable', data: rows.map((r) => r2(r.intV)), kind: 'line' },
      ],
    },
  };
}

// ---------- 11. TDEE, calorías y macros ----------
/** Mifflin-St Jeor × factor de actividad, ajustado por objetivo; macros por g/kg de proteína y % de grasa. */
export function tdeeMacros({ sexo, edad, peso, altura, actividad, objetivo, proteina, grasaPct }) {
  const tmb = 10 * peso + 6.25 * altura - 5 * edad + (sexo === 1 ? 5 : -161);
  const tdee = tmb * actividad;
  const kcal = tdee * (1 + objetivo / 100);
  const prot = proteina * peso;
  const grasaKcal = (kcal * grasaPct) / 100;
  const grasa = grasaKcal / 9;
  const carbKcal = Math.max(0, kcal - prot * 4 - grasaKcal);
  const carb = carbKcal / 4;
  const macros = [
    { macro: 'Proteínas', gramos: prot, kcal: prot * 4 },
    { macro: 'Grasas', gramos: grasa, kcal: grasaKcal },
    { macro: 'Carbohidratos', gramos: carb, kcal: carbKcal },
  ];
  const tot = sumBy(macros, (m) => m.kcal);
  const rows = macros.map((m) => ({ ...m, pct: tot > 0 ? (m.kcal / tot) * 100 : 0 }));
  return {
    summary: [
      { label: 'Calorías diarias objetivo', value: kcal, fmt: 'kcal', highlight: true },
      { label: 'Gasto energético total (TDEE)', value: tdee, fmt: 'kcal' },
      { label: 'Metabolismo basal (TMB)', value: tmb, fmt: 'kcal' },
      { label: 'Proteínas', value: prot, fmt: 'g' },
      { label: 'Grasas', value: grasa, fmt: 'g' },
      { label: 'Carbohidratos', value: carb, fmt: 'g' },
    ],
    columns: [
      { key: 'macro', label: 'Macronutriente', fmt: 'text' },
      { key: 'gramos', label: 'Gramos por día', fmt: 'g' },
      { key: 'kcal', label: 'Calorías', fmt: 'kcal' },
      { key: 'pct', label: '% de las calorías', fmt: 'pct' },
    ],
    rows,
    chart: {
      labels: rows.map((r) => r.macro),
      fmt: 'kcal',
      datasets: [{ label: 'Calorías por macronutriente', data: rows.map((r) => r2(r.kcal)), kind: 'bar' }],
    },
  };
}

// ---------- 12. IMC ----------
const IMC_CATS = [
  ['Delgadez severa', 0, 16], ['Delgadez moderada', 16, 17], ['Delgadez leve', 17, 18.5], ['Peso normal', 18.5, 25],
  ['Sobrepeso', 25, 30], ['Obesidad grado I', 30, 35], ['Obesidad grado II', 35, 40], ['Obesidad grado III', 40, Infinity],
];

export function imc({ peso, altura }) {
  const h = altura / 100;
  const valor = peso / (h * h);
  const cat = IMC_CATS.find(([, lo, hi]) => valor >= lo && valor < hi)[0];
  const pMin = 18.5 * h * h;
  const pMax = 24.9 * h * h;
  const ajuste = peso < pMin ? pMin - peso : peso > pMax ? pMax - peso : 0;
  const rows = IMC_CATS.map(([categoria, lo, hi]) => ({
    categoria,
    rango: Number.isFinite(hi) ? `${lo} – ${hi}`.replace(/\./g, ',') : `≥ ${lo}`,
    desde: lo * h * h,
    hasta: hi * h * h,
  }));
  const umbrales = [16, 17, 18.5, 25, 30, 35, 40];
  return {
    summary: [
      { label: 'Tu IMC', value: valor, fmt: 'num', highlight: true },
      { label: 'Clasificación OMS', value: cat, fmt: 'text' },
      { label: 'Peso saludable mínimo (IMC 18,5)', value: pMin, fmt: 'kg' },
      { label: 'Peso saludable máximo (IMC 24,9)', value: pMax, fmt: 'kg' },
      { label: ajuste > 0 ? 'Te faltan para el rango saludable' : ajuste < 0 ? 'Te sobran para el rango saludable' : 'Diferencia con el rango saludable', value: Math.abs(ajuste), fmt: 'kg' },
    ],
    columns: [
      { key: 'categoria', label: 'Categoría', fmt: 'text' },
      { key: 'rango', label: 'Rango de IMC', fmt: 'text' },
      { key: 'desde', label: 'Peso desde', fmt: 'kg' },
      { key: 'hasta', label: 'Peso hasta', fmt: 'kg' },
    ],
    rows,
    chart: {
      labels: umbrales.map((u) => `IMC ${String(u).replace('.', ',')}`),
      fmt: 'kg',
      datasets: [
        { label: 'Peso en cada umbral de IMC', data: umbrales.map((u) => r2(u * h * h)), kind: 'bar' },
        { label: 'Tu peso', data: umbrales.map(() => peso), kind: 'line' },
      ],
    },
  };
}

// ---------- 13. Consumo eléctrico ----------
export function consumoElectrico({ potencia, cantidad, horas, dias, precio, aumento }) {
  const kwhMes = (potencia * cantidad * horas * dias) / 1000;
  const g = Math.pow(1 + aumento / 100, 1 / 12);
  const rows = [];
  let acum = 0;
  for (let k = 1; k <= 12; k++) {
    const tarifa = precio * Math.pow(g, k - 1);
    const costo = kwhMes * tarifa;
    acum += costo;
    rows.push({ mes: k, tarifa, kwh: kwhMes * k, costo, acumulado: acum });
  }
  return {
    summary: [
      { label: 'Consumo mensual', value: kwhMes, fmt: 'kwh', highlight: true },
      { label: 'Costo del primer mes', value: kwhMes * precio, fmt: 'money2' },
      { label: 'Costo por día de uso', value: (kwhMes * precio) / dias, fmt: 'money2' },
      { label: 'Costo por hora de uso', value: ((potencia * cantidad) / 1000) * precio, fmt: 'money2' },
      { label: 'Consumo anual', value: kwhMes * 12, fmt: 'kwh' },
      { label: 'Costo anual estimado', value: acum, fmt: 'money' },
    ],
    columns: [
      { key: 'mes', label: 'Mes', fmt: 'int' },
      { key: 'tarifa', label: 'Precio del kWh', fmt: 'money2' },
      { key: 'kwh', label: 'kWh acumulados', fmt: 'kwh' },
      { key: 'costo', label: 'Costo del mes', fmt: 'money2' },
      { key: 'acumulado', label: 'Costo acumulado', fmt: 'money2' },
    ],
    rows,
    chart: {
      labels: rows.map((r) => `Mes ${r.mes}`),
      datasets: [
        { label: 'Costo mensual', data: rows.map((r) => r2(r.costo)), kind: 'bar' },
        { label: 'Costo acumulado', data: rows.map((r) => r2(r.acumulado)), kind: 'line', axis: 'y1' },
      ],
    },
  };
}

// ---------- 14. Regla de tres simple y compuesta ----------
/** tipo: 1 simple directa, 2 simple inversa, 3 compuesta directa-directa, 4 compuesta directa-inversa, 5 compuesta inversa-inversa. */
export function reglaDeTres({ tipo, a, resultado, b, a2, b2 }) {
  const inv1 = tipo === 2 || tipo === 5;
  const fa = inv1 ? a / b : b / a; // factor de la 1.ª magnitud (a → b)
  const fb = tipo === 3 ? b2 / a2 : tipo === 4 || tipo === 5 ? a2 / b2 : 1; // factor de la 2.ª magnitud
  const compuesta = tipo >= 3;
  const f = (v) => resultado * (inv1 ? a / v : v / a) * fb;
  const x = resultado * fa * fb;
  const rows = [
    { paso: 1, descripcion: 'Dato conocido: la 1.ª magnitud vale', valor: a },
    { paso: 2, descripcion: 'y le corresponde el resultado', valor: resultado },
    { paso: 3, descripcion: 'Nuevo valor de la 1.ª magnitud', valor: b },
    { paso: 4, descripcion: `Factor de la 1.ª magnitud (${inv1 ? 'inverso' : 'directo'})`, valor: fa },
  ];
  if (compuesta) {
    rows.push({ paso: 5, descripcion: `Factor de la 2.ª magnitud (${tipo === 3 ? 'directo' : 'inverso'})`, valor: fb });
  }
  rows.push({ paso: rows.length + 1, descripcion: compuesta ? 'Resultado = dato × factor 1 × factor 2' : 'Resultado = dato × factor', valor: x });
  const pts = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((m) => b * m);
  return {
    summary: [
      { label: 'Resultado (X)', value: x, fmt: 'num', highlight: true },
      { label: 'Factor total aplicado', value: x / resultado, fmt: 'num4' },
      { label: 'Variación respecto al dato conocido', value: (x / resultado - 1) * 100, fmt: 'pct' },
    ],
    columns: [
      { key: 'paso', label: 'Paso', fmt: 'int' },
      { key: 'descripcion', label: 'Descripción', fmt: 'text' },
      { key: 'valor', label: 'Valor', fmt: 'num4' },
    ],
    rows,
    chart: {
      labels: pts.map((p) => String(r2(p)).replace('.', ',')),
      fmt: 'num',
      datasets: [{ label: 'Resultado según el valor de la 1.ª magnitud', data: pts.map((p) => r2(f(p))), kind: 'line' }],
    },
  };
}

// ---------- 15. Descuento e IVA ----------
/** modo 1: el precio ingresado es neto (sin IVA). modo 2: el precio ingresado ya incluye IVA. */
export function descuentoIva({ precio, descuento, iva, modo }) {
  const d = descuento / 100;
  const t = iva / 100;
  const originalBase = modo === 1 ? precio : precio / (1 + t);
  const finalBase = modo === 1 ? precio * (1 - d) : (precio * (1 - d)) / (1 + t);
  const originalFinal = originalBase * (1 + t);
  const finalFinal = finalBase * (1 + t);
  const rows = [
    { paso: 1, concepto: modo === 1 ? 'Precio ingresado (sin IVA)' : 'Precio ingresado (con IVA)', importe: precio },
    { paso: 2, concepto: `Descuento (${descuento} %)`, importe: -(precio * d) },
    { paso: 3, concepto: 'Precio con descuento (tal como lo ingresaste)', importe: precio * (1 - d) },
    { paso: 4, concepto: 'Base imponible (sin IVA)', importe: finalBase },
    { paso: 5, concepto: `IVA (${iva} %)`, importe: finalFinal - finalBase },
    { paso: 6, concepto: 'Precio final a pagar', importe: finalFinal },
  ];
  return {
    summary: [
      { label: 'Precio final a pagar', value: finalFinal, fmt: 'money2', highlight: true },
      { label: 'Ahorro por el descuento (con IVA)', value: originalFinal - finalFinal, fmt: 'money2' },
      { label: 'Base imponible (sin IVA)', value: finalBase, fmt: 'money2' },
      { label: 'IVA incluido', value: finalFinal - finalBase, fmt: 'money2' },
      { label: 'Precio original con IVA', value: originalFinal, fmt: 'money2' },
    ],
    columns: [
      { key: 'paso', label: 'Paso', fmt: 'int' },
      { key: 'concepto', label: 'Concepto', fmt: 'text' },
      { key: 'importe', label: 'Importe', fmt: 'money2' },
    ],
    rows,
    chart: {
      labels: ['Sin descuento', 'Con descuento'],
      stacked: true,
      fmt: 'money',
      datasets: [
        { label: 'Base imponible', data: [r2(originalBase), r2(finalBase)], kind: 'bar', stack: 's' },
        { label: 'IVA', data: [r2(originalFinal - originalBase), r2(finalFinal - finalBase)], kind: 'bar', stack: 's' },
      ],
    },
  };
}

// ---------- 16. Conversor TNA a TEA ----------
const FREC = [['Diaria (365)', 365], ['Semanal (52)', 52], ['Mensual (12)', 12], ['Trimestral (4)', 4], ['Semestral (2)', 2], ['Anual (1)', 1]];

export function tnaATea({ tna, frecuencia }) {
  const j = tna / 100;
  const tea = Math.pow(1 + j / frecuencia, frecuencia) - 1;
  const tem = Math.pow(1 + tea, 1 / 12) - 1;
  const ted = Math.pow(1 + tea, 1 / 365) - 1;
  const rows = [
    ...FREC.map(([nombre, n]) => ({ frecuencia: nombre, porPeriodo: (j / n) * 100, tea: (Math.pow(1 + j / n, n) - 1) * 100 })),
    { frecuencia: 'Continua', porPeriodo: 0, tea: (Math.exp(j) - 1) * 100 },
  ];
  return {
    summary: [
      { label: 'TEA (tasa efectiva anual)', value: tea * 100, fmt: 'pct', highlight: true },
      { label: 'TEM (tasa efectiva mensual)', value: tem * 100, fmt: 'pct' },
      { label: 'Tasa efectiva diaria', value: ted * 100, fmt: 'num4' },
      { label: 'Tasa por período de capitalización', value: (j / frecuencia) * 100, fmt: 'num4' },
      { label: 'Diferencia TEA − TNA', value: (tea - j) * 100, fmt: 'pct' },
      { label: 'TNA equivalente con capitalización mensual', value: 12 * tem * 100, fmt: 'pct' },
    ],
    columns: [
      { key: 'frecuencia', label: 'Capitalización', fmt: 'text' },
      { key: 'porPeriodo', label: 'Tasa por período', fmt: 'num4' },
      { key: 'tea', label: 'TEA resultante', fmt: 'pct' },
    ],
    rows,
    chart: {
      labels: rows.map((r) => r.frecuencia),
      fmt: 'pct',
      datasets: [{ label: 'TEA según la capitalización', data: rows.map((r) => r2(r.tea)), kind: 'bar' }],
    },
  };
}

// ---------- 17. Ahorro programado para una meta ----------
export function ahorroMeta({ meta, inicial, tna, meses }) {
  const i = tna / 100 / 12;
  const g = Math.pow(1 + i, meses);
  const aporte = Math.max(0, i === 0 ? (meta - inicial) / meses : ((meta - inicial * g) * i) / (g - 1));
  const saldoEn = (t) => (i === 0 ? inicial + aporte * t : inicial * Math.pow(1 + i, t) + (aporte * (Math.pow(1 + i, t) - 1)) / i);
  const puntos = [];
  for (let t = 12; t < meses; t += 12) puntos.push(t);
  puntos.push(meses);
  const rows = puntos.map((t) => {
    const saldo = saldoEn(t);
    const aportado = inicial + aporte * t;
    return { mes: t, aportado, intereses: saldo - aportado, saldo };
  });
  const fin = rows[rows.length - 1];
  const sinInteres = Math.max(0, (meta - inicial) / meses);
  return {
    summary: [
      { label: 'Ahorro mensual necesario', value: aporte, fmt: 'money', highlight: true },
      { label: 'Total aportado (incluye ahorro inicial)', value: fin.aportado, fmt: 'money' },
      { label: 'Intereses ganados', value: fin.intereses, fmt: 'money' },
      { label: 'Ahorro mensual sin intereses', value: sinInteres, fmt: 'money' },
      { label: 'Menos esfuerzo mensual gracias a la tasa', value: sinInteres - aporte, fmt: 'money' },
    ],
    columns: [
      { key: 'mes', label: 'Mes', fmt: 'int' },
      { key: 'aportado', label: 'Aportado acumulado', fmt: 'money' },
      { key: 'intereses', label: 'Intereses acumulados', fmt: 'money' },
      { key: 'saldo', label: 'Saldo', fmt: 'money' },
    ],
    rows,
    chart: {
      labels: rows.map((r) => `Mes ${r.mes}`),
      stacked: true,
      datasets: [
        { label: 'Aportado', data: rows.map((r) => r2(r.aportado)), kind: 'bar', stack: 's' },
        { label: 'Intereses', data: rows.map((r) => r2(r.intereses)), kind: 'bar', stack: 's' },
      ],
    },
  };
}

// ---------- 18. Edad exacta en días ----------
const DIAS_SEM = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const diasDelMes = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m = 1..12
const fechaTxt = (t) => {
  const d = new Date(t);
  return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
};

/** `hoy` (ISO "AAAA-MM-DD") es opcional: si no se pasa se usa la fecha actual del dispositivo. */
export function edadExacta({ dia, mes, anio, hoy }) {
  const now = new Date();
  const t = hoy ? Date.parse(hoy) : Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const T = new Date(t);
  const ty = T.getUTCFullYear();
  const tm = T.getUTCMonth() + 1;
  const nd = Math.min(dia, diasDelMes(anio, mes));
  const nac = Date.UTC(anio, mes - 1, nd);
  const dias = Math.max(0, Math.floor((t - nac) / 864e5));
  // Meses completos: mayor n tal que (nacimiento + n meses, recortando al fin de mes) <= hoy.
  const sumaMeses = (n) => {
    const ym = anio * 12 + (mes - 1) + n;
    const yy = Math.floor(ym / 12);
    const mm = (ym % 12) + 1;
    return Date.UTC(yy, mm - 1, Math.min(nd, diasDelMes(yy, mm)));
  };
  let totalMeses = (ty - anio) * 12 + (tm - mes);
  if (sumaMeses(totalMeses) > t) totalMeses -= 1;
  let y = Math.floor(totalMeses / 12);
  let m = totalMeses % 12;
  let d = Math.round((t - sumaMeses(totalMeses)) / 864e5);
  if (t < nac) { y = 0; m = 0; d = 0; }
  let prox = Date.UTC(ty, mes - 1, Math.min(dia, diasDelMes(ty, mes)));
  if (prox < t) prox = Date.UTC(ty + 1, mes - 1, Math.min(dia, diasDelMes(ty + 1, mes)));
  const hitos = [1000, 5000, 10000, 15000, 20000, 25000, 30000, 35000];
  const rows = hitos.map((h) => {
    const f = nac + h * 864e5;
    const falta = Math.round((f - t) / 864e5);
    return { hito: h, fecha: fechaTxt(f), edad: h / 365.25, estado: falta <= 0 ? 'Cumplido' : `Faltan ${falta} días` };
  });
  return {
    summary: [
      { label: 'Días vividos', value: dias, fmt: 'int', highlight: true },
      { label: 'Edad exacta', value: `${y} ${y === 1 ? 'año' : 'años'}, ${m} ${m === 1 ? 'mes' : 'meses'} y ${d} ${d === 1 ? 'día' : 'días'}`, fmt: 'text' },
      { label: 'Semanas vividas', value: Math.floor(dias / 7), fmt: 'int' },
      { label: 'Horas vividas', value: dias * 24, fmt: 'int' },
      { label: 'Minutos vividos', value: dias * 1440, fmt: 'int' },
      { label: 'Días hasta tu próximo cumpleaños', value: Math.round((prox - t) / 864e5), fmt: 'int' },
      { label: 'Día de la semana en que naciste', value: DIAS_SEM[new Date(nac).getUTCDay()], fmt: 'text' },
    ],
    columns: [
      { key: 'hito', label: 'Hito (días de vida)', fmt: 'int' },
      { key: 'fecha', label: 'Fecha', fmt: 'text' },
      { key: 'edad', label: 'Edad aprox. (años)', fmt: 'num' },
      { key: 'estado', label: 'Estado', fmt: 'text' },
    ],
    rows,
    chart: {
      labels: rows.map((r) => `${r.hito} días`),
      fmt: 'num',
      datasets: [{ label: 'Edad aproximada en cada hito (años)', data: rows.map((r) => r2(r.edad)), kind: 'bar' }],
    },
  };
}

// ---------- 19. Tiempo de descarga ----------
/** Tiempo = tamaño (MB) × 8 / (velocidad en Mbps × eficiencia). Tamaños en base 1024. */
export function tiempoDescarga({ tamano, unidad, velocidad, eficiencia }) {
  const mb = tamano * unidad;
  const efectiva = (velocidad * eficiencia) / 100; // Mbps reales
  const seg = (mb * 8) / efectiva;
  const items = [
    ['Tu archivo', mb], ['Canción MP3 (5 MB)', 5], ['Aplicación móvil (150 MB)', 150], ['Película HD (4 GB)', 4096],
    ['Videojuego (50 GB)', 51200], ['Videojuego grande (150 GB)', 153600],
  ];
  const rows = items.map(([archivo, size]) => {
    const s = (size * 8) / efectiva;
    return { archivo, mb: size, tiempo: fmtDur(s), minutos: s / 60 };
  });
  return {
    summary: [
      { label: 'Tiempo de descarga', value: fmtDur(seg), fmt: 'text', highlight: true },
      { label: 'Tiempo en segundos', value: seg, fmt: 'num' },
      { label: 'Velocidad real estimada', value: efectiva, fmt: 'mbps' },
      { label: 'Velocidad de descarga en MB/s', value: efectiva / 8, fmt: 'num' },
      { label: 'Tamaño total en MB', value: mb, fmt: 'num' },
    ],
    columns: [
      { key: 'archivo', label: 'Archivo', fmt: 'text' },
      { key: 'mb', label: 'Tamaño (MB)', fmt: 'num' },
      { key: 'tiempo', label: 'Tiempo', fmt: 'text' },
    ],
    rows,
    chart: {
      labels: rows.map((r) => r.archivo.replace(/ \(.*\)/, '')),
      fmt: 'num',
      datasets: [{ label: 'Minutos de descarga', data: rows.map((r) => r2(r.minutos)), kind: 'bar' }],
    },
  };
}

// ---------- 20. Proporción áurea y escalas ----------
const PHI = (1 + Math.sqrt(5)) / 2;

/** tipo: 1 = conocés el lado mayor, 2 = el menor, 3 = la suma de ambos. Escala 1:N sobre las medidas reales. */
export function proporcionAurea({ medida, tipo, escala }) {
  const a = tipo === 1 ? medida : tipo === 2 ? medida * PHI : medida / PHI;
  const b = a / PHI;
  const total = a + b;
  const rows = [];
  for (let k = 0; k < 8; k++) {
    const largo = total / Math.pow(PHI, k);
    rows.push({ paso: k + 1, largo, escalado: largo / escala, razon: k === 0 ? 1 : 1 / PHI });
  }
  return {
    summary: [
      { label: 'Lado mayor (a)', value: a, fmt: 'num4', highlight: true },
      { label: 'Lado menor (b)', value: b, fmt: 'num4' },
      { label: 'Total (a + b)', value: total, fmt: 'num4' },
      { label: 'Lado mayor a escala 1:N', value: a / escala, fmt: 'num4' },
      { label: 'Lado menor a escala 1:N', value: b / escala, fmt: 'num4' },
      { label: 'Área del rectángulo áureo (a × total)', value: a * total, fmt: 'num' },
      { label: 'Número áureo φ', value: PHI, fmt: 'num4' },
    ],
    columns: [
      { key: 'paso', label: 'Paso', fmt: 'int' },
      { key: 'largo', label: 'Longitud', fmt: 'num4' },
      { key: 'escalado', label: 'A escala 1:N', fmt: 'num4' },
      { key: 'razon', label: 'Razón con el paso anterior', fmt: 'num4' },
    ],
    rows,
    chart: {
      labels: rows.map((r) => `Paso ${r.paso}`),
      fmt: 'num',
      datasets: [{ label: 'Longitud en cada división áurea', data: rows.map((r) => r2(r.largo)), kind: 'bar' }],
    },
  };
}

export const engines = {
  'interes-compuesto': interesCompuesto,
  'inflacion-acumulada': inflacionAcumulada,
  'plazo-fijo-vs-dolar': plazoFijoVsDolar,
  'prestamo-frances': prestamoFrances,
  'roi': roi,
  'aguinaldo-sac': aguinaldoSac,
  'liquidacion-despido': liquidacionDespido,
  'ganancias-cuarta-categoria': gananciasCuartaCategoria,
  'plazo-fijo-uva': plazoFijoUva,
  'alquiler-icl': alquilerIcl,
  'finiquito-mexico': finiquitoMexico,
  'aguinaldo-mexico': aguinaldoMexico,
  'salario-neto-espana': salarioNetoEspana,
  'cuota-autonomos': cuotaAutonomos,
  'hipoteca-fijo-vs-variable': hipotecaFijoVsVariable,
  'tdee-macros': tdeeMacros,
  'imc': imc,
  'consumo-electrico': consumoElectrico,
  'regla-de-tres': reglaDeTres,
  'descuento-iva': descuentoIva,
  'tna-a-tea': tnaATea,
  'ahorro-meta': ahorroMeta,
  'edad-exacta': edadExacta,
  'tiempo-descarga': tiempoDescarga,
  'proporcion-aurea': proporcionAurea,
};

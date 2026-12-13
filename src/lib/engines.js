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

// =====================================================================
// LOTE 2 — Finanzas, Argentina, México/España, Hogar y movilidad, Salud y utilidad
// =====================================================================

const hms = (seg) => {
  const t = Math.round(seg);
  const p = (n) => String(n).padStart(2, '0');
  const h = Math.floor(t / 3600);
  return h ? `${h}:${p(Math.floor((t % 3600) / 60))}:${p(t % 60)}` : `${Math.floor(t / 60)}:${p(t % 60)}`;
};

// ---------- 26. Interés simple vs compuesto ----------
export function interesSimpleVsCompuesto({ capital, tasa, anios, frecuencia }) {
  const r = tasa / 100;
  const rows = [];
  for (let y = 1; y <= anios; y++) {
    const simple = capital * (1 + r * y);
    const compuesto = capital * Math.pow(1 + r / frecuencia, frecuencia * y);
    rows.push({ anio: y, simple, compuesto, diferencia: compuesto - simple });
  }
  const last = rows[rows.length - 1];
  return {
    summary: [
      { label: 'Ventaja del interés compuesto', value: last.diferencia, fmt: 'money', highlight: true },
      { label: 'Monto final con interés simple', value: last.simple, fmt: 'money' },
      { label: 'Monto final con interés compuesto', value: last.compuesto, fmt: 'money' },
      { label: 'Interés ganado (simple)', value: last.simple - capital, fmt: 'money' },
      { label: 'Interés ganado (compuesto)', value: last.compuesto - capital, fmt: 'money' },
      { label: 'Tasa efectiva anual (compuesto)', value: (Math.pow(1 + r / frecuencia, frecuencia) - 1) * 100, fmt: 'pct' },
    ],
    columns: [
      { key: 'anio', label: 'Año', fmt: 'int' },
      { key: 'simple', label: 'Interés simple', fmt: 'money' },
      { key: 'compuesto', label: 'Interés compuesto', fmt: 'money' },
      { key: 'diferencia', label: 'Diferencia', fmt: 'money' },
    ],
    rows,
    chart: {
      labels: rows.map((x) => `Año ${x.anio}`),
      datasets: [
        { label: 'Interés simple', data: rows.map((x) => r2(x.simple)), kind: 'line' },
        { label: 'Interés compuesto', data: rows.map((x) => r2(x.compuesto)), kind: 'line' },
      ],
    },
  };
}

// ---------- 27. Amortización anticipada de préstamo ----------
/** Simula un préstamo francés con cuota fija hasta cancelarlo; devuelve cuotas, intereses y saldos mensuales. */
function simularPrestamo(saldo, i, cuota) {
  let b = saldo;
  let interes = 0;
  let n = 0;
  const saldos = [b];
  while (b > 0.005 && n < 1200) {
    const int = b * i;
    const pago = Math.min(cuota, b + int);
    interes += int;
    b = b + int - pago;
    n++;
    saldos.push(b > 0.005 ? b : 0);
  }
  return { n, interes, saldos };
}

/** modo 1: mantener la cuota y acortar el plazo. modo 2: mantener el plazo y bajar la cuota. */
export function amortizacionAnticipada({ saldo, tna, cuotas, pago, modo }) {
  const i = tna / 100 / 12;
  const cuota = pmt(saldo, i, cuotas);
  const base = simularPrestamo(saldo, i, cuota);
  const saldo2 = saldo - Math.min(pago, saldo);
  const cuota2 = modo === 1 ? cuota : pmt(saldo2, i, cuotas);
  const nuevo = simularPrestamo(saldo2, i, cuota2);
  const ahorro = base.interes - nuevo.interes;
  const rows = [];
  const anios = Math.ceil(cuotas / 12);
  for (let y = 0; y <= anios; y++) {
    const m = y * 12;
    rows.push({ anio: y, sin: m <= base.n ? base.saldos[m] : 0, con: m <= nuevo.n ? nuevo.saldos[m] : 0 });
  }
  return {
    summary: [
      { label: 'Ahorro en intereses', value: ahorro, fmt: 'money', highlight: true },
      { label: 'Cuota mensual actual', value: cuota, fmt: 'money2' },
      { label: 'Cuota mensual después del pago', value: cuota2, fmt: 'money2' },
      { label: 'Cuotas restantes después del pago', value: nuevo.n, fmt: 'int' },
      { label: 'Cuotas que te ahorrás', value: base.n - nuevo.n, fmt: 'int' },
      { label: 'Intereses sin pago anticipado', value: base.interes, fmt: 'money' },
      { label: 'Intereses con pago anticipado', value: nuevo.interes, fmt: 'money' },
    ],
    columns: [
      { key: 'anio', label: 'Año', fmt: 'int' },
      { key: 'sin', label: 'Saldo sin pago anticipado', fmt: 'money' },
      { key: 'con', label: 'Saldo con pago anticipado', fmt: 'money' },
    ],
    rows,
    chart: {
      labels: rows.map((x) => `Año ${x.anio}`),
      datasets: [
        { label: 'Sin pago anticipado', data: rows.map((x) => r2(x.sin)), kind: 'line' },
        { label: 'Con pago anticipado', data: rows.map((x) => r2(x.con)), kind: 'line' },
      ],
    },
  };
}

// ---------- 28. Simulador DCA ----------
/** Precio = P0 × (1+g)^(t/12) × (1 + oscilación × sen(2π t/12)); compra al inicio de cada mes. */
export function simuladorDca({ aporte, anios, precio, crecimiento, oscilacion }) {
  const g = crecimiento / 100;
  const px = (t) => precio * Math.pow(1 + g, t / 12) * (1 + (oscilacion / 100) * Math.sin((2 * Math.PI * t) / 12));
  const N = anios * 12;
  let unidades = 0;
  let invertido = 0;
  const rows = [];
  const total = aporte * N;
  const unidadesUnica = total / px(0);
  for (let t = 0; t < N; t++) {
    unidades += aporte / px(t);
    invertido += aporte;
    if ((t + 1) % 12 === 0) {
      const y = (t + 1) / 12;
      rows.push({ anio: y, invertido, unidades, promedio: invertido / unidades, precio: px(t + 1), valor: unidades * px(t + 1), unica: unidadesUnica * px(t + 1) });
    }
  }
  const fin = rows[rows.length - 1];
  return {
    summary: [
      { label: 'Valor final de tu cartera (DCA)', value: fin.valor, fmt: 'money', highlight: true },
      { label: 'Total invertido', value: invertido, fmt: 'money' },
      { label: 'Ganancia', value: fin.valor - invertido, fmt: 'money' },
      { label: 'Rentabilidad', value: ((fin.valor - invertido) / invertido) * 100, fmt: 'pct' },
      { label: 'Precio promedio de compra', value: fin.promedio, fmt: 'money2' },
      { label: 'Precio de mercado final', value: fin.precio, fmt: 'money2' },
      { label: 'Valor si hubieras invertido todo el día 1', value: fin.unica, fmt: 'money' },
      { label: 'DCA menos inversión única', value: fin.valor - fin.unica, fmt: 'money' },
    ],
    columns: [
      { key: 'anio', label: 'Año', fmt: 'int' },
      { key: 'invertido', label: 'Invertido', fmt: 'money' },
      { key: 'unidades', label: 'Unidades', fmt: 'num4' },
      { key: 'promedio', label: 'Precio promedio', fmt: 'money2' },
      { key: 'valor', label: 'Valor DCA', fmt: 'money' },
      { key: 'unica', label: 'Valor inversión única', fmt: 'money' },
    ],
    rows,
    chart: {
      labels: rows.map((x) => `Año ${x.anio}`),
      datasets: [
        { label: 'Invertido', data: rows.map((x) => r2(x.invertido)), kind: 'bar' },
        { label: 'Valor DCA', data: rows.map((x) => r2(x.valor)), kind: 'line' },
        { label: 'Inversión única', data: rows.map((x) => r2(x.unica)), kind: 'line' },
      ],
    },
  };
}

// ---------- 29. Dividendos y yield ----------
export function dividendosYield({ acciones, precio, dividendo, crecDiv, crecPrecio, retencion, anios, reinvertir }) {
  let s = acciones;
  let acumulado = 0;
  const rows = [];
  let brutoFinal = 0;
  for (let y = 1; y <= anios; y++) {
    const d = dividendo * Math.pow(1 + crecDiv / 100, y - 1);
    const p = precio * Math.pow(1 + crecPrecio / 100, y - 1);
    const bruto = s * d;
    const neto = bruto * (1 - retencion / 100);
    acumulado += neto;
    brutoFinal = bruto;
    if (reinvertir === 1) s += neto / p;
    rows.push({ anio: y, dividendo: d, acciones: s, neto, valor: s * precio * Math.pow(1 + crecPrecio / 100, y) });
  }
  const bruto1 = acciones * dividendo;
  const neto1 = bruto1 * (1 - retencion / 100);
  const fin = rows[rows.length - 1];
  return {
    summary: [
      { label: 'Yield por dividendos', value: (dividendo / precio) * 100, fmt: 'pct', highlight: true },
      { label: 'Dividendos brutos del año 1', value: bruto1, fmt: 'money' },
      { label: 'Dividendos netos del año 1', value: neto1, fmt: 'money' },
      { label: 'Ingreso neto mensual promedio (año 1)', value: neto1 / 12, fmt: 'money' },
      { label: 'Dividendos netos acumulados', value: acumulado, fmt: 'money' },
      { label: 'Acciones al final', value: s, fmt: 'num' },
      { label: 'Valor final de la cartera', value: fin.valor, fmt: 'money' },
      { label: 'Yield sobre costo en el último año', value: (brutoFinal / (acciones * precio)) * 100, fmt: 'pct' },
    ],
    columns: [
      { key: 'anio', label: 'Año', fmt: 'int' },
      { key: 'dividendo', label: 'Dividendo por acción', fmt: 'money2' },
      { key: 'acciones', label: 'Acciones', fmt: 'num' },
      { key: 'neto', label: 'Dividendos netos', fmt: 'money' },
      { key: 'valor', label: 'Valor de la cartera', fmt: 'money' },
    ],
    rows,
    chart: {
      labels: rows.map((x) => `Año ${x.anio}`),
      datasets: [{ label: 'Dividendos netos', data: rows.map((x) => r2(x.neto)), kind: 'bar' }, { label: 'Valor de la cartera', data: rows.map((x) => r2(x.valor)), kind: 'line', axis: 'y1' }],
    },
  };
}

// ---------- 30. Punto de equilibrio ----------
export function puntoEquilibrio({ costosFijos, precio, costoVariable, unidades, utilidadObjetivo }) {
  const mc = precio - costoVariable;
  const viable = mc > 0;
  const be = viable ? costosFijos / mc : NaN;
  const tope = Math.max(unidades * 1.5, viable ? be * 2 : 0, 10);
  const rows = [];
  for (let k = 0; k <= 10; k++) {
    const u = (tope * k) / 10;
    const ingresos = u * precio;
    const costos = costosFijos + u * costoVariable;
    rows.push({ unidades: u, ingresos, costos, resultado: ingresos - costos });
  }
  return {
    summary: [
      { label: 'Punto de equilibrio (unidades)', value: be, fmt: 'num', highlight: true },
      { label: 'Punto de equilibrio (ventas)', value: be * precio, fmt: 'money' },
      { label: 'Margen de contribución por unidad', value: mc, fmt: 'money2' },
      { label: 'Margen de contribución', value: (mc / precio) * 100, fmt: 'pct' },
      { label: 'Resultado con las unidades esperadas', value: unidades * mc - costosFijos, fmt: 'money' },
      { label: 'Margen de seguridad', value: viable ? ((unidades - be) / unidades) * 100 : NaN, fmt: 'pct' },
      { label: 'Unidades para la utilidad objetivo', value: viable ? (costosFijos + utilidadObjetivo) / mc : NaN, fmt: 'num' },
    ],
    columns: [
      { key: 'unidades', label: 'Unidades', fmt: 'num' },
      { key: 'ingresos', label: 'Ingresos', fmt: 'money' },
      { key: 'costos', label: 'Costos totales', fmt: 'money' },
      { key: 'resultado', label: 'Resultado', fmt: 'money' },
    ],
    rows,
    chart: {
      labels: rows.map((x) => String(Math.round(x.unidades))),
      datasets: [
        { label: 'Ingresos', data: rows.map((x) => r2(x.ingresos)), kind: 'line' },
        { label: 'Costos totales', data: rows.map((x) => r2(x.costos)), kind: 'line' },
      ],
    },
  };
}

// ---------- 31. Monotributo (Argentina) ----------
// Escala de ingresos brutos anuales (ARCA, vigente ago-2025 a ene-2026). Las categorías se actualizan todas por el
// mismo porcentaje: se reescalan con el tope de la categoría K vigente, que es un campo editable.
const MONO_LETRAS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K'];
const MONO_BASE = [10277988.13, 15058447.71, 21113696.52, 26212853.42, 30833964.37, 38642048.36, 46211109.37, 70113407.33, 78479211.62, 89872640.3, 108357084.05];

/** tipo 1 = servicios (hasta la categoría H), tipo 2 = venta de bienes (hasta la K). */
export function recategorizacionMonotributo({ facturacion, tipo, categoriaActual, topeK, crecimiento, cuotaActual, cuotaNueva }) {
  const f = topeK / MONO_BASE[10];
  const topes = MONO_BASE.map((t) => t * f);
  const maxIdx = tipo === 1 ? 7 : 10;
  const categoria = (monto) => {
    const k = topes.findIndex((t) => monto <= t);
    return k < 0 || k > maxIdx ? -1 : k;
  };
  const idx = categoria(facturacion);
  const prom = facturacion / 12;
  let proy = 0;
  for (let k = 1; k <= 12; k++) proy += prom * Math.pow(1 + crecimiento / 100, k);
  const idxProy = categoria(proy);
  const nombre = (k) => (k < 0 ? 'Régimen general' : `Categoría ${MONO_LETRAS[k]}`);
  const actual = categoriaActual - 1;
  let mov = 'Excedés el tope: régimen general';
  if (idx >= 0) mov = idx > actual ? `Subís de ${MONO_LETRAS[actual]} a ${MONO_LETRAS[idx]}` : idx < actual ? `Bajás de ${MONO_LETRAS[actual]} a ${MONO_LETRAS[idx]}` : `Te mantenés en ${MONO_LETRAS[idx]}`;
  const rows = topes.map((t, k) => ({
    categoria: MONO_LETRAS[k],
    tope: t,
    uso: (facturacion / t) * 100,
    estado: k > maxIdx ? 'No disponible para servicios' : k === idx && k === actual ? 'Tu categoría actual y la que corresponde' : k === idx ? 'Te corresponde' : k === actual ? 'Tu categoría actual' : '',
  }));
  return {
    summary: [
      { label: 'Categoría que te corresponde', value: nombre(idx), fmt: 'text', highlight: true },
      { label: 'Movimiento', value: mov, fmt: 'text' },
      { label: 'Tope de esa categoría', value: idx < 0 ? NaN : topes[idx], fmt: 'money' },
      { label: 'Margen disponible antes de saltar de categoría', value: idx < 0 ? NaN : topes[idx] - facturacion, fmt: 'money' },
      { label: 'Facturación proyectada a 12 meses', value: proy, fmt: 'money' },
      { label: 'Categoría con esa proyección', value: nombre(idxProy), fmt: 'text' },
      { label: 'Diferencia anual de cuotas', value: (cuotaNueva - cuotaActual) * 12, fmt: 'money' },
    ],
    columns: [
      { key: 'categoria', label: 'Categoría', fmt: 'text' },
      { key: 'tope', label: 'Tope anual', fmt: 'money' },
      { key: 'uso', label: '% usado', fmt: 'pct' },
      { key: 'estado', label: 'Estado', fmt: 'text' },
    ],
    rows,
    chart: {
      labels: MONO_LETRAS,
      datasets: [
        { label: 'Tope anual de la categoría', data: topes.map(r2), kind: 'bar' },
        { label: 'Tu facturación', data: topes.map(() => r2(facturacion)), kind: 'line' },
      ],
    },
  };
}

// ---------- 32. Cuotas sin interés vs contado (Argentina) ----------
/** Valor presente de las cuotas a la tasa mensual de referencia (inflación o rendimiento alternativo). */
export function cuotasVsContado({ precio, cuotas, descuento, tasaMensual, primerPago }) {
  const t = tasaMensual / 100;
  const cuota = precio / cuotas;
  const contado = precio * (1 - descuento / 100);
  const rows = [];
  let vp = 0;
  for (let k = 0; k < cuotas; k++) {
    const v = cuota / Math.pow(1 + t, k + primerPago);
    vp += v;
    rows.push({ cuota: k + 1, mes: k + primerPago, nominal: cuota, presente: v, acumulado: vp });
  }
  const gana = contado - vp;
  return {
    summary: [
      { label: 'Conviene', value: gana > 0.005 ? 'Pagar en cuotas' : gana < -0.005 ? 'Pagar de contado' : 'Es indiferente', fmt: 'text', highlight: true },
      { label: 'Costo real de las cuotas (valor presente)', value: vp, fmt: 'money' },
      { label: 'Precio de contado', value: contado, fmt: 'money' },
      { label: 'Ventaja de cuotas sobre contado', value: gana, fmt: 'money' },
      { label: 'Descuento de contado que lo iguala', value: (1 - vp / precio) * 100, fmt: 'pct' },
      { label: 'Valor de cada cuota', value: cuota, fmt: 'money' },
    ],
    columns: [
      { key: 'cuota', label: 'Cuota', fmt: 'int' },
      { key: 'mes', label: 'Mes de pago', fmt: 'int' },
      { key: 'nominal', label: 'Importe nominal', fmt: 'money' },
      { key: 'presente', label: 'Valor presente', fmt: 'money' },
      { key: 'acumulado', label: 'Valor presente acumulado', fmt: 'money' },
    ],
    rows,
    chart: {
      labels: rows.map((x) => `Cuota ${x.cuota}`),
      datasets: [
        { label: 'Importe nominal', data: rows.map((x) => r2(x.nominal)), kind: 'bar' },
        { label: 'Valor presente', data: rows.map((x) => r2(x.presente)), kind: 'line' },
      ],
    },
  };
}

// ---------- 33. Vacaciones proporcionales (Argentina, LCT arts. 150-156) ----------
/** modo 1: egreso, proporcional a lo trabajado en el año (art. 156). modo 2: goce en el año (art. 151: mitad del año o 1 día cada 20 trabajados). */
export function vacacionesProporcionales({ sueldo, antiguedad, diasTrabajados, gozados, modo }) {
  const base = antiguedad <= 5 ? 14 : antiguedad <= 10 ? 21 : antiguedad <= 20 ? 28 : 35;
  const dias = modo === 1 ? (base * diasTrabajados) / 365 : diasTrabajados >= 182.5 ? base : Math.floor(diasTrabajados / 20);
  const pendientes = Math.max(0, dias - gozados);
  const valorDia = sueldo / 25;
  const importe = pendientes * valorDia;
  const sac = importe / 12;
  const rows = [
    { concepto: 'Días que te corresponden', dias, importe: dias * valorDia },
    { concepto: 'Días ya gozados', dias: gozados, importe: gozados * valorDia },
    { concepto: 'Días pendientes de pago', dias: pendientes, importe },
    { concepto: 'SAC sobre vacaciones (1/12)', dias: 0, importe: sac },
  ];
  return {
    summary: [
      { label: 'Vacaciones a liquidar', value: importe, fmt: 'money', highlight: true },
      { label: 'Días que te corresponden', value: dias, fmt: 'num' },
      { label: 'Días pendientes', value: pendientes, fmt: 'num' },
      { label: 'Valor de cada día (sueldo ÷ 25)', value: valorDia, fmt: 'money' },
      { label: 'Días de un año completo (por antigüedad)', value: base, fmt: 'int' },
      { label: 'SAC sobre vacaciones', value: sac, fmt: 'money' },
      { label: 'Total con SAC', value: importe + sac, fmt: 'money' },
    ],
    columns: [
      { key: 'concepto', label: 'Concepto', fmt: 'text' },
      { key: 'dias', label: 'Días', fmt: 'num' },
      { key: 'importe', label: 'Importe', fmt: 'money' },
    ],
    rows,
    chart: { labels: rows.map((x) => x.concepto), datasets: [{ label: 'Importe', data: rows.map((x) => r2(x.importe)), kind: 'bar' }] },
  };
}

// ---------- 34. Indemnización art. 245 con tope (Argentina) ----------
/** Base = mejor remuneración limitada por el tope (multiplicador × promedio de convenio) y con un piso porcentual (criterio "Vizzoti", 67 %). */
export function indemnizacionArt245({ mejorSueldo, anios, meses, promedioConvenio, multiplicador, aplicarTope, pisoPct }) {
  const aniosComp = Math.max(1, anios + (meses > 3 ? 1 : 0));
  const tope = promedioConvenio * multiplicador;
  const piso = (mejorSueldo * pisoPct) / 100;
  const base = aplicarTope === 1 ? Math.max(Math.min(mejorSueldo, tope), piso) : mejorSueldo;
  const indem = base * aniosComp;
  const sinTope = mejorSueldo * aniosComp;
  const rows = [
    { concepto: 'Mejor remuneración mensual normal y habitual', importe: mejorSueldo },
    { concepto: 'Tope (multiplicador × promedio del convenio)', importe: tope },
    { concepto: 'Piso (% de la mejor remuneración)', importe: piso },
    { concepto: 'Base de cálculo aplicada', importe: base },
    { concepto: 'Indemnización sin tope', importe: sinTope },
    { concepto: 'Indemnización con la base aplicada', importe: indem },
  ];
  return {
    summary: [
      { label: 'Indemnización por antigüedad', value: indem, fmt: 'money', highlight: true },
      { label: 'Base de cálculo aplicada', value: base, fmt: 'money' },
      { label: 'Tope calculado', value: tope, fmt: 'money' },
      { label: 'Años computables', value: aniosComp, fmt: 'int' },
      { label: 'Base sobre la mejor remuneración', value: (base / mejorSueldo) * 100, fmt: 'pct' },
      { label: 'Diferencia contra el cálculo sin tope', value: sinTope - indem, fmt: 'money' },
    ],
    columns: [
      { key: 'concepto', label: 'Concepto', fmt: 'text' },
      { key: 'importe', label: 'Importe', fmt: 'money' },
    ],
    rows,
    chart: { labels: ['Mejor sueldo', 'Tope', 'Piso', 'Base aplicada'], datasets: [{ label: 'Importe', data: rows.slice(0, 4).map((x) => r2(x.importe)), kind: 'bar' }] },
  };
}

// ---------- 35. Dólar tarjeta y percepciones (Argentina) ----------
export function dolarTarjeta({ usd, cotizacion, iva, percGanancias, otros }) {
  const base = usd * cotizacion;
  const ivaImp = (base * iva) / 100;
  const pg = (base * percGanancias) / 100;
  const ot = (base * otros) / 100;
  const total = base + ivaImp + pg + ot;
  const rows = [
    { concepto: 'Consumo al dólar de referencia', importe: base, pct: 100 },
    { concepto: 'IVA / servicios digitales', importe: ivaImp, pct: iva },
    { concepto: 'Percepción de Ganancias / Bienes Personales', importe: pg, pct: percGanancias },
    { concepto: 'Otros impuestos y percepciones', importe: ot, pct: otros },
    { concepto: 'Total en pesos', importe: total, pct: (total / base) * 100 },
  ];
  return {
    summary: [
      { label: 'Total a pagar en pesos', value: total, fmt: 'money', highlight: true },
      { label: 'Dólar tarjeta efectivo', value: total / usd, fmt: 'money2' },
      { label: 'Recargo total sobre la cotización', value: (total / base - 1) * 100, fmt: 'pct' },
      { label: 'Impuestos y percepciones', value: total - base, fmt: 'money' },
      { label: 'Percepción potencialmente recuperable', value: pg, fmt: 'money' },
      { label: 'Costo si recuperás la percepción', value: total - pg, fmt: 'money' },
    ],
    columns: [
      { key: 'concepto', label: 'Concepto', fmt: 'text' },
      { key: 'importe', label: 'Importe', fmt: 'money' },
      { key: 'pct', label: '% sobre el consumo', fmt: 'pct' },
    ],
    rows,
    chart: { labels: ['Consumo', 'IVA', 'Percepción Ganancias', 'Otros'], datasets: [{ label: 'Importe', data: rows.slice(0, 4).map((x) => r2(x.importe)), kind: 'bar' }] },
  };
}

// ---------- 36. ISR mensual (México, art. 96 LISR) ----------
// [límite inferior, cuota fija, tasa %] — tarifa mensual de referencia (2025). Se reescala con el factor de actualización.
const ISR_MX_MENSUAL = [
  [0.01, 0, 1.92], [844.6, 16.21, 6.4], [7168.52, 420.95, 10.88], [12598.03, 1011.68, 16], [14644.65, 1339.14, 17.92],
  [17533.65, 1856.84, 21.36], [35362.84, 5665.16, 23.52], [55736.69, 10457.09, 30], [106410.51, 25659.23, 32],
  [141880.67, 37009.69, 34], [425642.0, 133488.54, 35],
];

export function isrMensualMexico({ ingreso, actualizacion, subsidioMonto, subsidioLimite, aplicarSubsidio }) {
  const f = 1 + actualizacion / 100;
  const tabla = ISR_MX_MENSUAL.map(([l, c, t]) => [l * f, c * f, t]);
  let idx = -1;
  tabla.forEach(([l], k) => { if (ingreso >= l) idx = k; });
  const isr = idx < 0 ? 0 : tabla[idx][1] + (ingreso - tabla[idx][0]) * (tabla[idx][2] / 100);
  const sub = aplicarSubsidio === 1 && ingreso <= subsidioLimite ? subsidioMonto : 0;
  const retener = Math.max(0, isr - sub);
  const remanente = Math.max(0, sub - isr);
  const rows = tabla.map(([l, c, t], k) => ({ tramo: k + 1, desde: l, cuota: c, tasa: t, isr: k === idx ? isr : 0 }));
  return {
    summary: [
      { label: 'ISR a retener en el mes', value: retener, fmt: 'money2', highlight: true },
      { label: 'ISR causado según la tarifa', value: isr, fmt: 'money2' },
      { label: 'Subsidio para el empleo aplicado', value: sub, fmt: 'money2' },
      { label: 'Subsidio remanente a favor', value: remanente, fmt: 'money2' },
      { label: 'Ingreso neto (antes de IMSS)', value: ingreso - retener + remanente, fmt: 'money2' },
      { label: 'Tasa efectiva', value: ingreso > 0 ? (retener / ingreso) * 100 : 0, fmt: 'pct' },
      { label: 'Tasa marginal', value: idx < 0 ? 0 : tabla[idx][2], fmt: 'pct' },
    ],
    columns: [
      { key: 'tramo', label: 'Tramo', fmt: 'int' },
      { key: 'desde', label: 'Límite inferior', fmt: 'money2' },
      { key: 'cuota', label: 'Cuota fija', fmt: 'money2' },
      { key: 'tasa', label: 'Tasa sobre excedente', fmt: 'pct' },
      { key: 'isr', label: 'ISR en tu tramo', fmt: 'money2' },
    ],
    rows,
    chart: {
      labels: tabla.map((_, k) => `Tramo ${k + 1}`),
      fmt: 'pct',
      datasets: [{ label: 'Tasa marginal', data: tabla.map((x) => x[2]), kind: 'bar' }],
    },
  };
}

// ---------- 37. Pensión IMSS Ley 73 (México) ----------
// [tope de veces UMA, cuantía básica %, incremento anual %] (art. 167 Ley del Seguro Social de 1973).
const IMSS_GRUPOS = [
  [1.0, 80.0, 0.563], [1.25, 77.11, 0.814], [1.5, 58.18, 1.178], [1.75, 49.23, 1.43], [2.0, 42.67, 1.615], [2.25, 37.65, 1.756],
  [2.5, 33.68, 1.868], [2.75, 30.48, 1.958], [3.0, 27.83, 2.033], [3.25, 25.6, 2.096], [3.5, 23.7, 2.149], [3.75, 22.07, 2.195],
  [4.0, 20.65, 2.235], [4.25, 19.39, 2.271], [4.5, 18.29, 2.302], [4.75, 17.3, 2.33], [5.0, 16.41, 2.355], [5.25, 15.61, 2.377],
  [5.5, 14.88, 2.398], [5.75, 14.22, 2.417], [6.0, 13.62, 2.434], [Infinity, 13.0, 2.45],
];
const IMSS_FACTOR_EDAD = { 60: 75, 61: 80, 62: 85, 63: 90, 64: 95, 65: 100 };
const IMSS_DIAS_MES = 30.4;

export function pensionImss({ edad, semanas, salario, uma, conyuge, hijos }) {
  const sal = Math.min(salario, uma * 25);
  const veces = sal / uma;
  const g = IMSS_GRUPOS.find(([tope]) => veces <= tope);
  const exc = Math.max(0, semanas - 500);
  const resto = exc % 52;
  const anios = Math.floor(exc / 52) + (resto >= 27 ? 1 : resto >= 13 ? 0.5 : 0);
  const pct = g[1] + g[2] * anios;
  const factor = IMSS_FACTOR_EDAD[edad];
  const cumple = semanas >= 500;
  const base = cumple ? (sal * IMSS_DIAS_MES * pct * factor) / 10000 : 0;
  const asig = base * (conyuge * 0.15 + hijos * 0.1);
  const total = base + asig;
  const rows = [
    { concepto: 'Salario promedio diario considerado ($)', valor: sal },
    { concepto: 'Salario en veces UMA', valor: veces },
    { concepto: 'Cuantía básica (%)', valor: g[1] },
    { concepto: 'Incrementos por años cotizados (%)', valor: g[2] * anios },
    { concepto: 'Factor por edad (%)', valor: factor },
    { concepto: 'Pensión base mensual ($)', valor: base },
    { concepto: 'Asignaciones familiares ($)', valor: asig },
  ];
  return {
    summary: [
      { label: 'Pensión mensual estimada', value: total, fmt: 'money2', highlight: true },
      { label: 'Pensión base (sin asignaciones)', value: base, fmt: 'money2' },
      { label: 'Asignaciones familiares', value: asig, fmt: 'money2' },
      { label: 'Aguinaldo anual de pensionado', value: total, fmt: 'money2' },
      { label: 'Pensión sobre el salario mensual', value: (total / (sal * IMSS_DIAS_MES)) * 100, fmt: 'pct' },
      { label: 'Años de cotización excedentes (sobre 500 semanas)', value: anios, fmt: 'num' },
      { label: 'Cumple las 500 semanas mínimas', value: cumple ? 'Sí' : 'No', fmt: 'text' },
    ],
    columns: [
      { key: 'concepto', label: 'Concepto', fmt: 'text' },
      { key: 'valor', label: 'Valor', fmt: 'num' },
    ],
    rows,
    chart: { labels: ['Pensión base', 'Asignaciones'], datasets: [{ label: 'Pesos por mes', data: [r2(base), r2(asig)], kind: 'bar' }] },
  };
}

// ---------- 38. Pagas extras prorrateadas (España) ----------
const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const MESES_EXTRA = { 12: [], 13: [11], 14: [5, 11], 15: [2, 5, 11] };

export function pagasExtrasEspana({ brutoAnual, pagas, irpf, ss }) {
  const prorr = brutoAnual / 12;
  const paga = brutoAnual / pagas;
  const k = 1 - (irpf + ss) / 100;
  const extras = MESES_EXTRA[pagas];
  const rows = MESES.map((mes, m) => ({ mes, sin: paga * (extras.includes(m) ? 2 : 1) * k, con: prorr * k }));
  return {
    summary: [
      { label: 'Bruto mensual con pagas prorrateadas', value: prorr, fmt: 'eur2', highlight: true },
      { label: 'Bruto mensual sin prorratear (paga ordinaria)', value: paga, fmt: 'eur2' },
      { label: 'Importe de cada paga extra', value: pagas > 12 ? paga : 0, fmt: 'eur2' },
      { label: 'Neto mensual prorrateado (estimado)', value: prorr * k, fmt: 'eur2' },
      { label: 'Neto mensual ordinario sin prorrata (estimado)', value: paga * k, fmt: 'eur2' },
      { label: 'Neto en un mes con paga extra (estimado)', value: pagas > 12 ? paga * 2 * k : paga * k, fmt: 'eur2' },
      { label: 'Neto anual (igual en ambos casos)', value: brutoAnual * k, fmt: 'eur2' },
    ],
    columns: [
      { key: 'mes', label: 'Mes', fmt: 'text' },
      { key: 'sin', label: 'Neto sin prorrata', fmt: 'eur2' },
      { key: 'con', label: 'Neto con prorrata', fmt: 'eur2' },
    ],
    rows,
    chart: {
      labels: MESES,
      fmt: 'eur',
      datasets: [
        { label: 'Neto sin prorrata', data: rows.map((x) => r2(x.sin)), kind: 'bar' },
        { label: 'Neto con prorrata', data: rows.map((x) => r2(x.con)), kind: 'line' },
      ],
    },
  };
}

// ---------- 39. Hipoteca con carencia (España) ----------
/** Durante la carencia se pagan solo intereses; luego, cuota francesa sobre el plazo restante. */
export function hipotecaCarencia({ capital, anios, tipo, carencia }) {
  const i = tipo / 100 / 12;
  const n = anios * 12;
  const c = Math.min(carencia, n - 1);
  const cuotaCar = capital * i;
  const cuotaDesp = pmt(capital, i, n - c);
  const cuotaSin = pmt(capital, i, n);
  let saldo = capital;
  const rows = [];
  let pagadoY = 0, intY = 0, capY = 0;
  let totalCon = 0;
  for (let m = 1; m <= n; m++) {
    const int = saldo * i;
    const cuota = m <= c ? cuotaCar : cuotaDesp;
    const amort = cuota - int;
    saldo -= amort;
    pagadoY += cuota; intY += int; capY += amort; totalCon += cuota;
    if (m % 12 === 0 || m === n) {
      rows.push({ anio: Math.ceil(m / 12), pagado: pagadoY, intereses: intY, capital: capY, saldo: Math.max(0, saldo) });
      pagadoY = 0; intY = 0; capY = 0;
    }
  }
  const totalSin = cuotaSin * n;
  return {
    summary: [
      { label: 'Cuota durante la carencia (solo intereses)', value: cuotaCar, fmt: 'eur2', highlight: true },
      { label: 'Cuota después de la carencia', value: cuotaDesp, fmt: 'eur2' },
      { label: 'Cuota sin carencia', value: cuotaSin, fmt: 'eur2' },
      { label: 'Aumento de cuota frente a no tener carencia', value: cuotaDesp - cuotaSin, fmt: 'eur2' },
      { label: 'Intereses totales con carencia', value: totalCon - capital, fmt: 'eur' },
      { label: 'Intereses totales sin carencia', value: totalSin - capital, fmt: 'eur' },
      { label: 'Sobrecoste por la carencia', value: totalCon - totalSin, fmt: 'eur' },
    ],
    columns: [
      { key: 'anio', label: 'Año', fmt: 'int' },
      { key: 'pagado', label: 'Pagado en el año', fmt: 'eur' },
      { key: 'intereses', label: 'Intereses', fmt: 'eur' },
      { key: 'capital', label: 'Capital amortizado', fmt: 'eur' },
      { key: 'saldo', label: 'Saldo pendiente', fmt: 'eur' },
    ],
    rows,
    chart: {
      labels: rows.map((x) => `Año ${x.anio}`),
      stacked: true,
      fmt: 'eur',
      datasets: [
        { label: 'Capital amortizado', data: rows.map((x) => r2(x.capital)), kind: 'bar', stack: 's' },
        { label: 'Intereses', data: rows.map((x) => r2(x.intereses)), kind: 'bar', stack: 's' },
      ],
    },
  };
}

// ---------- 40. Rentabilidad de alquiler (España) ----------
export function rentabilidadAlquiler({ precio, gastosCompra, reforma, alquiler, mesesVacio, gastosAnuales, impuesto }) {
  const inversion = precio * (1 + gastosCompra / 100) + reforma;
  const brutoAnual = alquiler * 12;
  const efectivo = alquiler * Math.max(0, 12 - mesesVacio);
  const neto = efectivo - gastosAnuales;
  const imp = Math.max(0, neto) * (impuesto / 100);
  const rows = [
    { concepto: 'Alquiler bruto teórico (12 meses)', anual: brutoAnual, mensual: brutoAnual / 12 },
    { concepto: 'Alquiler cobrado (descontando vacío)', anual: efectivo, mensual: efectivo / 12 },
    { concepto: 'Gastos anuales (IBI, comunidad, seguros…)', anual: -gastosAnuales, mensual: -gastosAnuales / 12 },
    { concepto: 'Beneficio neto antes de impuestos', anual: neto, mensual: neto / 12 },
    { concepto: 'Impuestos estimados', anual: -imp, mensual: -imp / 12 },
    { concepto: 'Beneficio neto después de impuestos', anual: neto - imp, mensual: (neto - imp) / 12 },
  ];
  return {
    summary: [
      { label: 'Rentabilidad neta', value: (neto / inversion) * 100, fmt: 'pct', highlight: true },
      { label: 'Rentabilidad bruta', value: (brutoAnual / precio) * 100, fmt: 'pct' },
      { label: 'Rentabilidad neta después de impuestos', value: ((neto - imp) / inversion) * 100, fmt: 'pct' },
      { label: 'Inversión total', value: inversion, fmt: 'eur' },
      { label: 'Beneficio neto anual', value: neto, fmt: 'eur' },
      { label: 'Años para recuperar la inversión', value: neto > 0 ? inversion / neto : NaN, fmt: 'num' },
    ],
    columns: [
      { key: 'concepto', label: 'Concepto', fmt: 'text' },
      { key: 'anual', label: 'Anual', fmt: 'eur' },
      { key: 'mensual', label: 'Mensual', fmt: 'eur2' },
    ],
    rows,
    chart: { labels: ['Alquiler cobrado', 'Gastos', 'Impuestos', 'Neto final'], fmt: 'eur', datasets: [{ label: 'Euros por año', data: [efectivo, gastosAnuales, imp, neto - imp].map(r2), kind: 'bar' }] },
  };
}

// ---------- 41. Materiales por m² ----------
const MORTERO_FACTOR_SECO = 1.3; // m³ de materiales secos por m³ de mortero colocado
const CEMENTO_KG_M3 = 1440; // densidad aparente del cemento
const BOLSA_KG = 50;

export function materialesMuro({ area, largo, alto, espesor, junta, arena, desperdicio }) {
  const w = 1 + desperdicio / 100;
  const porM2 = 1 / (((largo + junta) / 100) * ((alto + junta) / 100));
  const volLadrillo = (largo * alto * espesor) / 1e6;
  const mortero = Math.max(0, espesor / 100 - porM2 * volLadrillo); // m³ por m²
  const seco = mortero * MORTERO_FACTOR_SECO;
  const cementoM3 = seco / (1 + arena);
  const arenaM3 = (seco * arena) / (1 + arena);
  const cantidades = (m2) => ({
    ladrillos: Math.ceil(m2 * porM2 * w - 1e-9),
    bolsas: Math.ceil((m2 * cementoM3 * CEMENTO_KG_M3 * w) / BOLSA_KG - 1e-9),
    arena: m2 * arenaM3 * w,
    mortero: m2 * mortero * w,
    cementoKg: m2 * cementoM3 * CEMENTO_KG_M3 * w,
  });
  const tot = cantidades(area);
  const rows = [0.25, 0.5, 0.75, 1, 1.25, 1.5].map((k) => ({ m2: area * k, ...cantidades(area * k) }));
  return {
    summary: [
      { label: 'Ladrillos necesarios', value: tot.ladrillos, fmt: 'int', highlight: true },
      { label: 'Bolsas de cemento de 50 kg', value: tot.bolsas, fmt: 'int' },
      { label: 'Arena', value: tot.arena, fmt: 'm3' },
      { label: 'Mortero de asiento', value: tot.mortero, fmt: 'm3' },
      { label: 'Cemento total', value: tot.cementoKg, fmt: 'kg' },
      { label: 'Ladrillos por m² (sin desperdicio)', value: porM2, fmt: 'num' },
    ],
    columns: [
      { key: 'm2', label: 'Superficie (m²)', fmt: 'num' },
      { key: 'ladrillos', label: 'Ladrillos', fmt: 'int' },
      { key: 'bolsas', label: 'Bolsas de cemento', fmt: 'int' },
      { key: 'arena', label: 'Arena (m³)', fmt: 'num' },
    ],
    rows,
    chart: {
      labels: rows.map((x) => `${r2(x.m2)} m²`),
      fmt: 'num',
      datasets: [
        { label: 'Ladrillos', data: rows.map((x) => x.ladrillos), kind: 'bar' },
        { label: 'Bolsas de cemento', data: rows.map((x) => x.bolsas), kind: 'line', axis: 'y1' },
      ],
    },
  };
}

// ---------- 42. Litros de pintura ----------
export function litrosPintura({ largo, ancho, alto, aberturas, techo, manos, rendimiento, desperdicio, lata, precio }) {
  const paredes = Math.max(0, 2 * (largo + ancho) * alto - aberturas);
  const cielo = techo === 1 ? largo * ancho : 0;
  const area = paredes + cielo;
  const porMano = (area / rendimiento) * (1 + desperdicio / 100);
  const litros = porMano * manos;
  const latas = Math.ceil(litros / lata - 1e-9);
  const rows = [
    { concepto: 'Paredes (descontadas las aberturas)', m2: paredes },
    { concepto: 'Techo', m2: cielo },
    { concepto: 'Superficie total a pintar', m2: area },
    { concepto: 'Superficie total contando las manos', m2: area * manos },
  ];
  return {
    summary: [
      { label: 'Litros de pintura necesarios', value: litros, fmt: 'l', highlight: true },
      { label: 'Latas a comprar', value: latas, fmt: 'int' },
      { label: 'Superficie a pintar', value: area, fmt: 'm2' },
      { label: 'Litros por mano', value: porMano, fmt: 'l' },
      { label: 'Pintura sobrante', value: latas * lata - litros, fmt: 'l' },
      { label: 'Costo estimado', value: latas * lata * precio, fmt: 'money' },
    ],
    columns: [{ key: 'concepto', label: 'Concepto', fmt: 'text' }, { key: 'm2', label: 'Superficie (m²)', fmt: 'num' }],
    rows,
    chart: { labels: ['Paredes', 'Techo', 'Total'], fmt: 'num', datasets: [{ label: 'm²', data: rows.slice(0, 3).map((x) => r2(x.m2)), kind: 'bar' }] },
  };
}

// ---------- 43. Frigorías / BTU ----------
const FRIG_PERSONA = 125; // frigorías/h por persona adicional (se asumen 2 incluidas en el factor por m³)
const FRIG_POR_W = 0.86; // 1 W = 0.86 kcal/h
const FRIG_A_BTU = 3.968;
const FRIG_A_KW = 0.001163;
const CAPACIDADES = [1500, 2250, 3000, 4500, 6000, 9000, 12000, 18000, 24000];

export function frigoriasBtu({ largo, ancho, alto, clima, sol, personas, equipos }) {
  const vol = largo * ancho * alto;
  const base = vol * clima;
  const conSol = base * sol;
  const gente = Math.max(0, personas - 2) * FRIG_PERSONA;
  const aparatos = equipos * FRIG_POR_W;
  const total = conSol + gente + aparatos;
  const sug = CAPACIDADES.find((c) => c >= total) ?? Math.ceil(total / 1000) * 1000;
  const rows = [
    { concepto: 'Volumen del ambiente (m³)', valor: vol },
    { concepto: 'Carga base por volumen y clima', valor: base },
    { concepto: 'Recargo por exposición al sol', valor: conSol - base },
    { concepto: 'Personas adicionales (más de 2)', valor: gente },
    { concepto: 'Equipos eléctricos', valor: aparatos },
    { concepto: 'Total frigorías/h', valor: total },
  ];
  return {
    summary: [
      { label: 'Frigorías por hora necesarias', value: total, fmt: 'frig', highlight: true },
      { label: 'Equivalente en BTU/h', value: total * FRIG_A_BTU, fmt: 'btu' },
      { label: 'Potencia térmica', value: total * FRIG_A_KW, fmt: 'kw' },
      { label: 'Capacidad comercial sugerida', value: sug, fmt: 'frig' },
      { label: 'Capacidad sugerida en BTU/h', value: sug * FRIG_A_BTU, fmt: 'btu' },
      { label: 'Volumen del ambiente', value: vol, fmt: 'm3' },
    ],
    columns: [{ key: 'concepto', label: 'Concepto', fmt: 'text' }, { key: 'valor', label: 'Valor', fmt: 'num' }],
    rows,
    chart: { labels: ['Base', 'Sol', 'Personas', 'Equipos'], fmt: 'num', datasets: [{ label: 'Frigorías/h', data: [base, conSol - base, gente, aparatos].map(r2), kind: 'bar' }] },
  };
}

// ---------- 44. Combustible y costo de viaje ----------
export function combustibleViaje({ distancia, tramos, consumo, precio, peajes, personas, viajes }) {
  const km = distancia * tramos;
  const litros = (km * consumo) / 100;
  const comb = litros * precio;
  const peajeTotal = peajes * tramos;
  const total = comb + peajeTotal;
  const rows = [
    { concepto: 'Distancia total (km)', valor: km },
    { concepto: 'Combustible (litros)', valor: litros },
    { concepto: 'Costo del combustible', valor: comb },
    { concepto: 'Peajes y estacionamiento', valor: peajeTotal },
    { concepto: 'Costo total del viaje', valor: total },
  ];
  return {
    summary: [
      { label: 'Costo total del viaje', value: total, fmt: 'money', highlight: true },
      { label: 'Combustible necesario', value: litros, fmt: 'l' },
      { label: 'Costo del combustible', value: comb, fmt: 'money' },
      { label: 'Costo por persona', value: total / personas, fmt: 'money' },
      { label: 'Costo por kilómetro', value: km > 0 ? total / km : 0, fmt: 'money2' },
      { label: 'Costo mensual según viajes', value: total * viajes, fmt: 'money' },
    ],
    columns: [{ key: 'concepto', label: 'Concepto', fmt: 'text' }, { key: 'valor', label: 'Valor', fmt: 'num' }],
    rows,
    chart: { labels: ['Combustible', 'Peajes', 'Total'], datasets: [{ label: 'Importe', data: [comb, peajeTotal, total].map(r2), kind: 'bar' }] },
  };
}

// ---------- 45. Paneles solares y baterías ----------
export function dimensionadorSolar({ consumoMensual, hsp, rendimiento, panelW, autonomia, dod, bateriaKwh, picoKw }) {
  const diario = consumoMensual / 30;
  const kwpNecesarios = diario / (hsp * (rendimiento / 100));
  const paneles = Math.ceil((kwpNecesarios * 1000) / panelW - 1e-9);
  const kwp = (paneles * panelW) / 1000;
  const generacion = kwp * hsp * (rendimiento / 100) * 30;
  const energiaBat = (diario * autonomia) / (dod / 100);
  const baterias = Math.ceil(energiaBat / bateriaKwh - 1e-9);
  const inversor = picoKw * 1.25;
  const rows = [
    { componente: 'Paneles solares', cantidad: paneles, nota: `${panelW} W cada uno, ${r2(kwp)} kWp en total` },
    { componente: 'Baterías', cantidad: baterias, nota: `${bateriaKwh} kWh cada una, ${r2(energiaBat)} kWh de banco` },
    { componente: 'Inversor (kW)', cantidad: r2(inversor), nota: 'Pico simultáneo con 25 % de margen' },
  ];
  return {
    summary: [
      { label: 'Paneles necesarios', value: paneles, fmt: 'int', highlight: true },
      { label: 'Potencia instalada', value: kwp, fmt: 'kwp' },
      { label: 'Generación mensual estimada', value: generacion, fmt: 'kwh' },
      { label: 'Cobertura del consumo', value: Math.min(100, (generacion / consumoMensual) * 100), fmt: 'pct' },
      { label: 'Baterías necesarias', value: baterias, fmt: 'int' },
      { label: 'Capacidad del banco de baterías', value: energiaBat, fmt: 'kwh' },
      { label: 'Inversor sugerido', value: inversor, fmt: 'kw' },
    ],
    columns: [{ key: 'componente', label: 'Componente', fmt: 'text' }, { key: 'cantidad', label: 'Cantidad', fmt: 'num' }, { key: 'nota', label: 'Detalle', fmt: 'text' }],
    rows,
    chart: { labels: ['Consumo mensual', 'Generación mensual'], fmt: 'kwh', datasets: [{ label: 'kWh por mes', data: [consumoMensual, generacion].map(r2), kind: 'bar' }] },
  };
}

// ---------- 46. Frecuencia cardíaca por zonas (Karvonen) ----------
const KARVONEN_ZONAS = [[50, 60, 'Zona 1 · Recuperación'], [60, 70, 'Zona 2 · Base aeróbica'], [70, 80, 'Zona 3 · Aeróbica intensa'], [80, 90, 'Zona 4 · Umbral'], [90, 100, 'Zona 5 · Máximo esfuerzo']];

/** formula 1: 220 − edad. formula 2: Tanaka (208 − 0,7 × edad). Si `fcMaxMedida` > 0 se usa ese valor. */
export function karvonenZonas({ edad, reposo, formula, fcMaxMedida }) {
  const fcMax = fcMaxMedida > 0 ? fcMaxMedida : formula === 1 ? 220 - edad : 208 - 0.7 * edad;
  const reserva = fcMax - reposo;
  const zonas = KARVONEN_ZONAS.map(([a, b, nombre]) => ({ zona: nombre, rango: `${a}–${b} %`, min: Math.round((reserva * a) / 100 + reposo), max: Math.round((reserva * b) / 100 + reposo) }));
  return {
    summary: [
      { label: 'Frecuencia cardíaca máxima', value: fcMax, fmt: 'bpm', highlight: true },
      { label: 'Reserva cardíaca', value: reserva, fmt: 'bpm' },
      { label: 'Zona 2 (base aeróbica) desde', value: zonas[1].min, fmt: 'bpm' },
      { label: 'Zona 2 hasta', value: zonas[1].max, fmt: 'bpm' },
      { label: 'Zona 4 (umbral) desde', value: zonas[3].min, fmt: 'bpm' },
      { label: 'Zona 4 hasta', value: zonas[3].max, fmt: 'bpm' },
    ],
    columns: [{ key: 'zona', label: 'Zona', fmt: 'text' }, { key: 'rango', label: '% de reserva', fmt: 'text' }, { key: 'min', label: 'Desde (lpm)', fmt: 'int' }, { key: 'max', label: 'Hasta (lpm)', fmt: 'int' }],
    rows: zonas,
    chart: { labels: zonas.map((z) => z.zona.split(' · ')[0]), fmt: 'int', datasets: [{ label: 'Desde (lpm)', data: zonas.map((z) => z.min), kind: 'bar' }, { label: 'Hasta (lpm)', data: zonas.map((z) => z.max), kind: 'bar' }] },
  };
}

// ---------- 47. Hidratación diaria ----------
const AGUA_ML_KG = 35; // ml de agua por kg de peso corporal
const AGUA_ML_MIN = 12; // ml extra por minuto de ejercicio

export function hidratacionDiaria({ peso, minutos, clima }) {
  const base = ((peso * AGUA_ML_KG) / 1000) * clima;
  const extra = (minutos * AGUA_ML_MIN) / 1000;
  const total = base + extra;
  const franjas = [['Mañana (6 a 12 h)', 0.35], ['Tarde (12 a 18 h)', 0.4], ['Noche (18 a 22 h)', 0.25]];
  const rows = franjas.map(([franja, p]) => ({ franja, pct: p * 100, litros: total * p }));
  return {
    summary: [
      { label: 'Agua diaria recomendada', value: total, fmt: 'l', highlight: true },
      { label: 'Necesidad base', value: base, fmt: 'l' },
      { label: 'Extra por ejercicio', value: extra, fmt: 'l' },
      { label: 'Vasos de 250 ml', value: total * 4, fmt: 'num' },
      { label: 'Botellas de 500 ml', value: total * 2, fmt: 'num' },
      { label: 'Ritmo mientras estás despierto (ml/h)', value: (total * 1000) / 16, fmt: 'int' },
    ],
    columns: [{ key: 'franja', label: 'Franja', fmt: 'text' }, { key: 'pct', label: '% del día', fmt: 'pct' }, { key: 'litros', label: 'Litros', fmt: 'num' }],
    rows,
    chart: { labels: rows.map((x) => x.franja), fmt: 'l', datasets: [{ label: 'Litros', data: rows.map((x) => r2(x.litros)), kind: 'bar' }] },
  };
}

// ---------- 48. Ritmo de carrera ----------
const RIEGEL = 1.06;
const CARRERAS = [[5, '5K'], [10, '10K'], [21.0975, 'Media maratón (21K)'], [42.195, 'Maratón (42K)']];

export function ritmoCarrera({ distancia, horas, minutos, segundos }) {
  const total = horas * 3600 + minutos * 60 + segundos;
  const ritmo = total / distancia;
  const rows = CARRERAS.map(([d, nombre]) => {
    const cte = ritmo * d;
    const rie = total * Math.pow(d / distancia, RIEGEL);
    return { carrera: nombre, constante: hms(cte), riegel: hms(rie), ritmoRiegel: hms(rie / d), segConstante: cte, segRiegel: rie };
  });
  return {
    summary: [
      { label: 'Ritmo (min/km)', value: hms(ritmo), fmt: 'text', highlight: true },
      { label: 'Velocidad media', value: (distancia / total) * 3600, fmt: 'kmh' },
      { label: 'Tiempo total', value: hms(total), fmt: 'text' },
      { label: '5K a ritmo constante', value: rows[0].constante, fmt: 'text' },
      { label: '10K a ritmo constante', value: rows[1].constante, fmt: 'text' },
      { label: 'Media maratón a ritmo constante', value: rows[2].constante, fmt: 'text' },
      { label: 'Maratón a ritmo constante', value: rows[3].constante, fmt: 'text' },
    ],
    columns: [
      { key: 'carrera', label: 'Distancia', fmt: 'text' },
      { key: 'constante', label: 'Tiempo (ritmo constante)', fmt: 'text' },
      { key: 'riegel', label: 'Tiempo (con fatiga, Riegel)', fmt: 'text' },
      { key: 'ritmoRiegel', label: 'Ritmo con fatiga (min/km)', fmt: 'text' },
    ],
    rows,
    chart: {
      labels: rows.map((x) => x.carrera),
      fmt: 'num',
      datasets: [{ label: 'Ritmo constante (min)', data: rows.map((x) => r2(x.segConstante / 60)), kind: 'bar' }, { label: 'Con fatiga, Riegel (min)', data: rows.map((x) => r2(x.segRiegel / 60)), kind: 'bar' }],
    },
  };
}

// ---------- 49. Horas trabajadas y horas extra ----------
export function horasExtra({ sueldo, divisor, dias, horasDia, he50, he100, rec50, rec100 }) {
  const vh = sueldo / divisor;
  const v50 = vh * (1 + rec50 / 100);
  const v100 = vh * (1 + rec100 / 100);
  const i50 = he50 * v50;
  const i100 = he100 * v100;
  const normales = dias * horasDia;
  const rows = [
    { concepto: 'Horas normales', horas: normales, valor: vh, importe: sueldo },
    { concepto: `Horas extra con recargo del ${rec50} %`, horas: he50, valor: v50, importe: i50 },
    { concepto: `Horas extra con recargo del ${rec100} %`, horas: he100, valor: v100, importe: i100 },
  ];
  return {
    summary: [
      { label: 'Remuneración bruta total', value: sueldo + i50 + i100, fmt: 'money', highlight: true },
      { label: 'Valor de la hora normal', value: vh, fmt: 'money2' },
      { label: 'Valor de la hora extra (recargo menor)', value: v50, fmt: 'money2' },
      { label: 'Valor de la hora extra (recargo mayor)', value: v100, fmt: 'money2' },
      { label: 'Importe de horas extra', value: i50 + i100, fmt: 'money' },
      { label: 'Horas trabajadas en total', value: normales + he50 + he100, fmt: 'hs' },
    ],
    columns: [{ key: 'concepto', label: 'Concepto', fmt: 'text' }, { key: 'horas', label: 'Horas', fmt: 'num' }, { key: 'valor', label: 'Valor por hora', fmt: 'money2' }, { key: 'importe', label: 'Importe', fmt: 'money' }],
    rows,
    chart: { labels: ['Sueldo base', 'Extras (recargo menor)', 'Extras (recargo mayor)'], datasets: [{ label: 'Importe', data: [sueldo, i50, i100].map(r2), kind: 'bar' }] },
  };
}

// ---------- 50. Nota necesaria (promedio ponderado) ----------
export function notaNecesaria({ n1, p1, n2, p2, n3, p3, aprobar, maxNota }) {
  const usado = Math.min(100, p1 + p2 + p3);
  const resto = Math.max(0, 100 - usado);
  const puntos = (n1 * p1 + n2 * p2 + n3 * p3) / 100;
  const necesaria = resto > 0 ? (aprobar - puntos) / (resto / 100) : NaN;
  const promedio = usado > 0 ? puntos / (usado / 100) : 0;
  let estado;
  if (resto === 0) estado = puntos >= aprobar ? 'Aprobado' : 'Desaprobado';
  else if (necesaria <= 0) estado = 'Ya aprobaste';
  else if (necesaria <= maxNota) estado = 'Es posible aprobar';
  else estado = 'No alcanzable';
  const rows = Array.from({ length: 10 }, (_, k) => {
    const objetivo = (maxNota * (k + 1)) / 10;
    return { objetivo, necesaria: resto > 0 ? Math.max(0, (objetivo - puntos) / (resto / 100)) : NaN };
  });
  return {
    summary: [
      { label: 'Nota necesaria en lo que falta', value: resto > 0 ? Math.max(0, necesaria) : NaN, fmt: 'num', highlight: true },
      { label: 'Estado', value: estado, fmt: 'text' },
      { label: 'Promedio ponderado actual', value: promedio, fmt: 'num' },
      { label: 'Peso que falta evaluar', value: resto, fmt: 'pct' },
      { label: 'Puntos acumulados', value: puntos, fmt: 'num' },
    ],
    columns: [{ key: 'objetivo', label: 'Nota final objetivo', fmt: 'num' }, { key: 'necesaria', label: 'Nota necesaria en lo que falta', fmt: 'num' }],
    rows,
    chart: { labels: rows.map((x) => String(r2(x.objetivo))), fmt: 'num', datasets: [{ label: 'Nota necesaria', data: rows.map((x) => (Number.isFinite(x.necesaria) ? r2(x.necesaria) : 0)), kind: 'bar' }] },
  };
}

// ---------- Lote 3 ----------

/** Plazo fijo UVA vs tradicional renovado cada 30 días, al vencimiento (90/180 días). */
export function uvaVsTradicional({ monto, dias, inflacion, tasaUva, tna }) {
  const meses = dias / 30;
  const calc = (pi) => {
    const factor = Math.pow(1 + pi, meses);
    const uva = monto * factor * (1 + (tasaUva / 100) * (dias / 365));
    const trad = monto * Math.pow(1 + (tna / 100) * (30 / 365), meses);
    return { uva, trad, factor };
  };
  const { uva, trad, factor } = calc(inflacion / 100);
  const equilibrio = (Math.pow(trad / (monto * (1 + (tasaUva / 100) * (dias / 365))), 1 / meses) - 1) * 100;
  const dif = uva - trad;
  const escenarios = [...new Set([-1.5, -1, -0.5, 0, 0.5, 1, 1.5].map((d) => r2(Math.max(0, inflacion + d))))];
  const rows = escenarios.map((e) => {
    const x = calc(e / 100);
    return { inflacion: e, uva: x.uva, trad: x.trad, dif: x.uva - x.trad, realUva: x.uva / x.factor - monto, realTrad: x.trad / x.factor - monto };
  });
  return {
    summary: [
      { label: 'Conviene', value: dif > 0.5 ? 'Plazo fijo UVA' : dif < -0.5 ? 'Plazo fijo tradicional' : 'Es indiferente', fmt: 'text', highlight: true },
      { label: 'Diferencia neta UVA − tradicional', value: dif, fmt: 'money' },
      { label: 'Monto final UVA', value: uva, fmt: 'money' },
      { label: 'Monto final tradicional', value: trad, fmt: 'money' },
      { label: 'Ganancia real UVA (en pesos de hoy)', value: uva / factor - monto, fmt: 'money' },
      { label: 'Ganancia real tradicional (en pesos de hoy)', value: trad / factor - monto, fmt: 'money' },
      { label: 'Inflación mensual que los empata', value: equilibrio, fmt: 'pct' },
    ],
    columns: [
      { key: 'inflacion', label: 'Inflación mensual', fmt: 'pct' },
      { key: 'uva', label: 'Final UVA', fmt: 'money' },
      { key: 'trad', label: 'Final tradicional', fmt: 'money' },
      { key: 'dif', label: 'UVA − tradicional', fmt: 'money' },
      { key: 'realUva', label: 'Ganancia real UVA', fmt: 'money' },
      { key: 'realTrad', label: 'Ganancia real tradicional', fmt: 'money' },
    ],
    rows,
    chart: {
      labels: rows.map((x) => `${String(x.inflacion).replace('.', ',')} % mensual`),
      datasets: [
        { label: 'Monto final UVA', data: rows.map((x) => r2(x.uva)), kind: 'bar' },
        { label: 'Monto final tradicional', data: rows.map((x) => r2(x.trad)), kind: 'bar' },
      ],
    },
  };
}

/** Interés compuesto con aportes mensuales, frecuencia de capitalización y momento del aporte. */
export function interesAportes({ capital, aporte, tasa, anios, frecuencia, momento }) {
  const tea = Math.pow(1 + tasa / 100 / frecuencia, frecuencia) - 1;
  const m = Math.pow(1 + tea, 1 / 12) - 1;
  let saldo = capital;
  let aportado = capital;
  let cruce = 0;
  const rows = [];
  for (let y = 1; y <= anios; y++) {
    let interesAnio = 0;
    for (let k = 0; k < 12; k++) {
      if (momento === 1) saldo += aporte;
      const g = saldo * m;
      interesAnio += g;
      saldo += g;
      if (momento !== 1) saldo += aporte;
      aportado += aporte;
    }
    if (!cruce && aporte > 0 && interesAnio > aporte * 12) cruce = y;
    rows.push({ anio: y, interesAnio, aportado, intereses: saldo - aportado, saldo });
  }
  const intereses = saldo - aportado;
  return {
    summary: [
      { label: 'Capital final', value: saldo, fmt: 'money', highlight: true },
      { label: 'Capital aportado', value: aportado, fmt: 'money' },
      { label: 'Intereses generados', value: intereses, fmt: 'money' },
      { label: 'Parte del total que son intereses', value: saldo > 0 ? (intereses / saldo) * 100 : 0, fmt: 'pct' },
      { label: 'Tasa efectiva anual (TEA)', value: tea * 100, fmt: 'pct' },
      { label: 'Los intereses del año superan a los aportes', value: cruce ? `En el año ${cruce}` : 'No dentro del plazo', fmt: 'text' },
    ],
    columns: [
      { key: 'anio', label: 'Año', fmt: 'int' },
      { key: 'interesAnio', label: 'Interés del año', fmt: 'money' },
      { key: 'aportado', label: 'Aportado acumulado', fmt: 'money' },
      { key: 'intereses', label: 'Intereses acumulados', fmt: 'money' },
      { key: 'saldo', label: 'Saldo', fmt: 'money' },
    ],
    rows,
    chart: {
      labels: rows.map((x) => `Año ${x.anio}`),
      stacked: true,
      datasets: [
        { label: 'Capital aportado', data: rows.map((x) => r2(x.aportado)), kind: 'bar', stack: 's' },
        { label: 'Intereses', data: rows.map((x) => r2(x.intereses)), kind: 'bar', stack: 's' },
      ],
    },
  };
}

/** Compara contado con descuento contra planes de 3, 6, 12 y 18 cuotas (valor presente). */
export function cuotasComparador({ precio, descuento, inflacion, recargo3, recargo6, recargo12, recargo18, primerPago }) {
  const t = inflacion / 100;
  const contado = precio * (1 - descuento / 100);
  const vpDe = (total, n, tasa) => {
    let vp = 0;
    for (let k = 0; k < n; k++) vp += total / n / Math.pow(1 + tasa, k + primerPago);
    return vp;
  };
  // Inflación mensual desde la que el plan cuesta lo mismo que el contado (bisección).
  const empate = (total, n) => {
    if (total <= contado) return 0;
    let lo = 0;
    let hi = 1;
    if (vpDe(total, n, hi) > contado) return NaN;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (vpDe(total, n, mid) > contado) lo = mid; else hi = mid;
    }
    return hi * 100;
  };
  const planes = [[3, recargo3], [6, recargo6], [12, recargo12], [18, recargo18]].map(([n, rec]) => {
    const total = precio * (1 + rec / 100);
    const presente = vpDe(total, n, t);
    return { plan: `${n} cuotas`, cuota: total / n, total, presente, ahorro: contado - presente, empate: empate(total, n) };
  });
  const rows = [{ plan: 'Contado', cuota: contado, total: contado, presente: contado, ahorro: 0, empate: '—' }, ...planes];
  const mejor = rows.reduce((a, b) => (b.presente < a.presente - 0.5 ? b : a));
  return {
    summary: [
      { label: 'Opción más barata en pesos de hoy', value: mejor.plan === 'Contado' ? 'Pagar de contado' : `Pagar en ${mejor.plan}`, fmt: 'text', highlight: true },
      { label: 'Costo real de esa opción', value: mejor.presente, fmt: 'money' },
      { label: 'Ahorro frente al contado', value: mejor.ahorro, fmt: 'money' },
      { label: 'Precio de contado con descuento', value: contado, fmt: 'money' },
      { label: 'Valor de cada pago en esa opción', value: mejor.cuota, fmt: 'money' },
    ],
    columns: [
      { key: 'plan', label: 'Plan', fmt: 'text' },
      { key: 'cuota', label: 'Valor de cuota', fmt: 'money' },
      { key: 'total', label: 'Total nominal', fmt: 'money' },
      { key: 'presente', label: 'Valor presente', fmt: 'money' },
      { key: 'ahorro', label: 'Ahorro vs contado', fmt: 'money' },
      { key: 'empate', label: 'Inflación mensual de empate', fmt: 'pct' },
    ],
    rows,
    chart: {
      labels: rows.map((x) => x.plan),
      datasets: [
        { label: 'Total nominal', data: rows.map((x) => r2(x.total)), kind: 'bar' },
        { label: 'Valor en pesos de hoy', data: rows.map((x) => r2(x.presente)), kind: 'bar' },
      ],
    },
  };
}

/** Amortización de tarjeta: 1 = % del saldo (AR), 2 = regla Banxico (MX), 3 = pago fijo. */
export function pagoMinimoTarjeta({ modo, deuda, tna, iva, pctMin, piso, limite, pagoFijo, cargos }) {
  const i = tna / 100 / 12;
  const r = i * (1 + iva / 100);
  const MAX = 600;
  let saldo = deuda;
  let intereses = 0;
  let impuestos = 0;
  let otros = 0;
  let pagado = 0;
  let meses = 0;
  let nunca = false;
  const rows = [];
  const pagoDe = (s) => {
    const int = s * i;
    const imp = int * (iva / 100);
    const costo = int + imp + cargos;
    let pago;
    if (modo === 2) pago = Math.max(0.015 * s + int + imp, 0.0125 * limite) + cargos;
    else if (modo === 3) pago = pagoFijo;
    else pago = Math.max((pctMin / 100) * s + costo, piso);
    return { int, imp, costo, pago: Math.min(pago, s + costo) };
  };
  const primero = pagoDe(deuda).pago;
  while (saldo > 0.005) {
    const { int, imp, costo, pago } = pagoDe(saldo);
    if ((pago <= costo + 0.005 && pago < saldo + costo - 0.005) || meses >= MAX) { nunca = true; break; }
    saldo = Math.max(0, saldo + costo - pago);
    meses += 1;
    intereses += int;
    impuestos += imp;
    otros += cargos;
    pagado += pago;
    rows.push({ mes: meses, pago, interes: int, impuesto: imp + cargos, capital: pago - costo, saldo });
  }
  const cuota12 = (r === 0 ? deuda / 12 : (deuda * r) / (1 - Math.pow(1 + r, -12))) + cargos;
  const plazo = (n) => {
    const a = Math.floor(n / 12);
    const m = n % 12;
    return [a ? `${a} ${a === 1 ? 'año' : 'años'}` : '', m ? `${m} ${m === 1 ? 'mes' : 'meses'}` : ''].filter(Boolean).join(' y ');
  };
  return {
    summary: [
      { label: 'Tiempo para saldar la deuda', value: nunca ? (meses >= MAX ? 'Más de 50 años' : 'No se salda con ese pago') : plazo(meses), fmt: 'text', highlight: true },
      { label: 'Primer pago', value: primero, fmt: 'money' },
      { label: 'Intereses totales', value: nunca ? NaN : intereses, fmt: 'money' },
      { label: 'IVA y cargos totales', value: nunca ? NaN : impuestos + otros, fmt: 'money' },
      { label: 'Total pagado', value: nunca ? NaN : pagado, fmt: 'money' },
      { label: 'Costo financiero sobre la deuda', value: nunca ? NaN : ((pagado - deuda) / deuda) * 100, fmt: 'pct' },
      { label: 'Costo efectivo anual (interés + IVA)', value: (Math.pow(1 + r, 12) - 1) * 100, fmt: 'pct' },
      { label: 'Cuota fija para saldar en 12 meses', value: cuota12, fmt: 'money' },
    ],
    columns: [
      { key: 'mes', label: 'Mes', fmt: 'int' },
      { key: 'pago', label: 'Pago', fmt: 'money' },
      { key: 'interes', label: 'Interés', fmt: 'money' },
      { key: 'impuesto', label: 'IVA y cargos', fmt: 'money' },
      { key: 'capital', label: 'Baja la deuda', fmt: 'money' },
      { key: 'saldo', label: 'Saldo restante', fmt: 'money' },
    ],
    rows,
    chart: {
      labels: rows.map((x) => `Mes ${x.mes}`),
      datasets: [{ label: 'Saldo de la deuda', data: rows.map((x) => r2(x.saldo)), kind: 'line' }],
    },
  };
}

/** Ahorro en dólares: quieto (0 %) frente a dos rendimientos anuales efectivos (APY). */
export function ahorroDolares({ inicial, aporte, apyCuenta, apyStaking, anios, inflacionUsd }) {
  const mensual = (apy) => Math.pow(1 + apy / 100, 1 / 12) - 1;
  const a = mensual(apyCuenta);
  const b = mensual(apyStaking);
  let quieto = inicial;
  let cuenta = inicial;
  let staking = inicial;
  const rows = [];
  for (let y = 1; y <= anios; y++) {
    for (let k = 0; k < 12; k++) {
      quieto += aporte;
      cuenta = cuenta * (1 + a) + aporte;
      staking = staking * (1 + b) + aporte;
    }
    rows.push({ anio: y, quieto, cuenta, staking });
  }
  const factor = Math.pow(1 + inflacionUsd / 100, anios);
  return {
    summary: [
      { label: 'Saldo con la alternativa / staking', value: staking, fmt: 'usd', highlight: true },
      { label: 'Saldo en cuenta remunerada', value: cuenta, fmt: 'usd' },
      { label: 'Saldo con el dinero quieto (0 %)', value: quieto, fmt: 'usd' },
      { label: 'Extra de la cuenta remunerada', value: cuenta - quieto, fmt: 'usd' },
      { label: 'Extra de la alternativa', value: staking - quieto, fmt: 'usd' },
      { label: 'Poder de compra del dinero quieto', value: quieto / factor, fmt: 'usd' },
      { label: 'Poder de compra con la alternativa', value: staking / factor, fmt: 'usd' },
    ],
    columns: [
      { key: 'anio', label: 'Año', fmt: 'int' },
      { key: 'quieto', label: 'Quieto (0 %)', fmt: 'usd' },
      { key: 'cuenta', label: 'Cuenta remunerada', fmt: 'usd' },
      { key: 'staking', label: 'Alternativa', fmt: 'usd' },
    ],
    rows,
    chart: {
      labels: rows.map((x) => `Año ${x.anio}`),
      fmt: 'usd',
      datasets: [
        { label: 'Quieto (0 %)', data: rows.map((x) => r2(x.quieto)), kind: 'line' },
        { label: 'Cuenta remunerada', data: rows.map((x) => r2(x.cuenta)), kind: 'line' },
        { label: 'Alternativa', data: rows.map((x) => r2(x.staking)), kind: 'line' },
      ],
    },
  };
}

/** Punto de equilibrio de un emprendimiento con gastos detallados y comisiones sobre la venta. */
export function equilibrioNegocio({ alquiler, sueldos, servicios, otros, precio, costoVariable, comision, dias, ganancia }) {
  const fijos = alquiler + sueldos + servicios + otros;
  const mc = precio * (1 - comision / 100) - costoVariable;
  const viable = mc > 0;
  const unidadesDe = (objetivo) => (viable ? Math.ceil((fijos + objetivo) / mc - 1e-9) : NaN);
  const be = unidadesDe(0);
  const obj = unidadesDe(ganancia);
  const tope = viable ? Math.max(obj * 1.25, be * 2, 10) : 100;
  const rows = [];
  for (let k = 0; k <= 10; k++) {
    const u = Math.round((tope * k) / 10);
    const ventas = u * precio;
    const variables = u * costoVariable + ventas * (comision / 100);
    rows.push({ unidades: u, ventas, variables, fijos, resultado: ventas - variables - fijos });
  }
  return {
    summary: [
      { label: 'Unidades por mes para no perder', value: viable ? be : 'No hay punto de equilibrio', fmt: viable ? 'int' : 'text', highlight: true },
      { label: 'Facturación mínima mensual', value: be * precio, fmt: 'money' },
      { label: 'Unidades por día de venta', value: viable ? be / dias : NaN, fmt: 'num' },
      { label: 'Costos fijos mensuales', value: fijos, fmt: 'money' },
      { label: 'Margen de contribución por unidad', value: mc, fmt: 'money2' },
      { label: 'Margen de contribución sobre el precio', value: (mc / precio) * 100, fmt: 'pct' },
      { label: 'Unidades para tu ganancia objetivo', value: obj, fmt: 'int' },
      { label: 'Facturación para tu ganancia objetivo', value: obj * precio, fmt: 'money' },
    ],
    columns: [
      { key: 'unidades', label: 'Unidades', fmt: 'int' },
      { key: 'ventas', label: 'Ventas', fmt: 'money' },
      { key: 'variables', label: 'Costos variables y comisiones', fmt: 'money' },
      { key: 'fijos', label: 'Costos fijos', fmt: 'money' },
      { key: 'resultado', label: 'Resultado', fmt: 'money' },
    ],
    rows,
    chart: {
      labels: rows.map((x) => String(x.unidades)),
      datasets: [
        { label: 'Ventas', data: rows.map((x) => r2(x.ventas)), kind: 'line' },
        { label: 'Costos totales', data: rows.map((x) => r2(x.variables + x.fijos)), kind: 'line' },
        { label: 'Costos fijos', data: rows.map((x) => r2(x.fijos)), kind: 'line' },
      ],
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
  'interes-simple-vs-compuesto': interesSimpleVsCompuesto,
  'amortizacion-anticipada': amortizacionAnticipada,
  'simulador-dca': simuladorDca,
  'dividendos-yield': dividendosYield,
  'punto-equilibrio': puntoEquilibrio,
  'recategorizacion-monotributo': recategorizacionMonotributo,
  'cuotas-vs-contado': cuotasVsContado,
  'vacaciones-proporcionales': vacacionesProporcionales,
  'indemnizacion-art-245': indemnizacionArt245,
  'dolar-tarjeta': dolarTarjeta,
  'isr-mensual-mexico': isrMensualMexico,
  'pension-imss': pensionImss,
  'pagas-extras-espana': pagasExtrasEspana,
  'hipoteca-carencia': hipotecaCarencia,
  'rentabilidad-alquiler': rentabilidadAlquiler,
  'materiales-muro': materialesMuro,
  'litros-pintura': litrosPintura,
  'frigorias-btu': frigoriasBtu,
  'combustible-viaje': combustibleViaje,
  'dimensionador-solar': dimensionadorSolar,
  'karvonen-zonas': karvonenZonas,
  'hidratacion-diaria': hidratacionDiaria,
  'ritmo-carrera': ritmoCarrera,
  'horas-extra': horasExtra,
  'nota-necesaria': notaNecesaria,
  'uva-vs-tradicional': uvaVsTradicional,
  'interes-aportes': interesAportes,
  'cuotas-comparador': cuotasComparador,
  'pago-minimo-tarjeta': pagoMinimoTarjeta,
  'ahorro-dolares': ahorroDolares,
  'equilibrio-negocio': equilibrioNegocio,
};

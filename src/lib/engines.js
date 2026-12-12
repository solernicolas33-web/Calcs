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

export const engines = {
  'interes-compuesto': interesCompuesto,
  'inflacion-acumulada': inflacionAcumulada,
  'plazo-fijo-vs-dolar': plazoFijoVsDolar,
  'prestamo-frances': prestamoFrances,
  'roi': roi,
};

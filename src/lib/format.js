const loc = 'es-AR';
const nf = (min, max) => new Intl.NumberFormat(loc, { minimumFractionDigits: min, maximumFractionDigits: max });
const n0 = nf(0, 0);
const n2 = nf(2, 2);
const nAuto = nf(0, 2);
const n4 = nf(0, 4);

export function format(value, fmt) {
  if (typeof value === 'string') return value;
  if (!Number.isFinite(value)) return '—';
  switch (fmt) {
    case 'money': return '$ ' + n0.format(value);
    case 'money2': return '$ ' + n2.format(value);
    case 'usd': return 'US$ ' + nAuto.format(value);
    case 'pct': return n2.format(value) + ' %';
    case 'int': return n0.format(value);
    case 'num': return nAuto.format(value);
    case 'num4': return n4.format(value);
    case 'eur': return n0.format(value) + ' €';
    case 'eur2': return n2.format(value) + ' €';
    case 'kg': return nAuto.format(value) + ' kg';
    case 'g': return n0.format(value) + ' g';
    case 'kcal': return n0.format(value) + ' kcal';
    case 'kwh': return nAuto.format(value) + ' kWh';
    case 'mbps': return nAuto.format(value) + ' Mbps';
    case 'm2': return nAuto.format(value) + ' m²';
    case 'm3': return nAuto.format(value) + ' m³';
    case 'l': return nAuto.format(value) + ' L';
    case 'frig': return n0.format(value) + ' fg/h';
    case 'btu': return n0.format(value) + ' BTU/h';
    case 'kw': return nAuto.format(value) + ' kW';
    case 'kwp': return nAuto.format(value) + ' kWp';
    case 'bpm': return n0.format(value) + ' lpm';
    case 'kmh': return nAuto.format(value) + ' km/h';
    case 'hs': return nAuto.format(value) + ' h';
    default: return String(value);
  }
}

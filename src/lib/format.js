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
    default: return String(value);
  }
}

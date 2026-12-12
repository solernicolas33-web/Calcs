// Uso: node scripts/eval-engines.mjs <archivo.json> -> imprime resultados de los motores.
// Lo usa tests/test_formulas.py para cruzar el JS contra la referencia en Python.
import { readFileSync } from 'node:fs';
import { engines } from '../src/lib/engines.js';

const casos = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const out = casos.map(({ engine, values }) => {
  const r = engines[engine](values);
  return { summary: r.summary.map((s) => s.value), rows: r.rows };
});
process.stdout.write(JSON.stringify(out));

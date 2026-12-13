import data from '../../data/calculadoras.json' with { type: 'json' };

export const calculadoras = data;

export const slugCategoria = (c) => c.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/**
 * Enlaces internos: `n` calculadoras de la misma categoría y hasta `extra` de otras.
 * Primero van las indicadas en `relacionadas`; siempre se incluye la siguiente de la categoría (en anillo),
 * así cada calculadora recibe al menos un enlace entrante.
 */
export function relacionadas(calc, n = 4, extra = 2) {
  const categoria = data.filter((c) => c.categoria === calc.categoria);
  const pos = categoria.findIndex((c) => c.slug === calc.slug);
  const anillo = [...categoria.slice(pos + 1), ...categoria.slice(0, pos)];
  const explicit = (calc.relacionadas ?? []).map((s) => data.find((c) => c.slug === s)).filter((c) => c && c.slug !== calc.slug);
  const propias = explicit.filter((c) => c.categoria === calc.categoria);
  const misma = [...new Set([...propias.slice(0, n - 1), ...anillo.slice(0, 1), ...anillo])].slice(0, n);
  const otras = explicit.filter((c) => c.categoria !== calc.categoria).slice(0, extra);
  return [...misma, ...otras];
}

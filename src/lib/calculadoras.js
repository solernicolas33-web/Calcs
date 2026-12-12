import data from '../../data/calculadoras.json';

export const calculadoras = data;

/** 4 relacionadas: primero las indicadas en `relacionadas`, luego misma categoría, luego el resto. */
export function relacionadas(calc, n = 4) {
  const otras = data.filter((c) => c.slug !== calc.slug);
  const explicit = (calc.relacionadas ?? []).map((s) => otras.find((c) => c.slug === s)).filter(Boolean);
  const misma = otras.filter((c) => c.categoria === calc.categoria && !explicit.includes(c));
  const resto = otras.filter((c) => !explicit.includes(c) && !misma.includes(c));
  return [...explicit, ...misma, ...resto].slice(0, n);
}

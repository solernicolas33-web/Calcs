---
name: fabricar-calculadoras
description: Genera, valida y despliega nuevos lotes de calculadoras SEO siguiendo los estándares visuales, matemáticos y técnicos del portal.
---

# Fábrica de Calculadoras Pro — guía de trabajo

Portal 100 % estático (Astro SSG + Tailwind v4 + Chart.js), en español, optimizado para SEO en Argentina, México y España.

## Dominio oficial
`https://calcs-psi.vercel.app` — usarlo en `site` de `astro.config.mjs`, en `public/robots.txt` (Sitemap), canonicals, JSON-LD y cualquier URL absoluta. Nunca dominios placeholder.

## Arquitectura

| Pieza | Archivo | Rol |
|---|---|---|
| Datos | `data/calculadoras.json` | Array de calculadoras: metadatos SEO, inputs, textos educativos, FAQ |
| Motores | `src/lib/engines.js` | Funciones **puras** (sin DOM) registradas en `export const engines = { 'engine-id': fn }` |
| Formatos | `src/lib/format.js` | `format(valor, fmt)` en `es-AR`: `money`, `money2`, `eur`, `eur2`, `usd`, `pct`, `int`, `num`, `num4`, `kg`, `g`, `kcal`, `kwh`, `mbps`, `m2`, `m3`, `l`, `frig`, `btu`, `kw`, `kwp`, `bpm`, `kmh`, `hs`, `text` |
| UI calculadora | `src/components/Calculadora.astro` | Inputs, sliders, resumen, gráfico, tabla, copiar/reiniciar |
| Página | `src/pages/calculadora/[slug].astro` | SEO, JSON-LD (`WebApplication` + `FAQPage`), contenido educativo, 4 relacionadas |
| Portada | `src/pages/index.astro` | Secciones por categoría, chips de filtro y buscador (si hay más de 10) |
| Layout/tema | `src/layouts/Base.astro`, `src/styles/global.css` | Cabecera, botón Sol/Luna, tokens de color |
| Tests | `tests/test_formulas.py`, `tests/test_data.py` | Ver "Tests" |

### Entrada del JSON (campos)
`slug` (único, kebab-case), `engine` (clave en `engines`), `categoria`, `appCategory` (tipo de aplicación del schema: `FinanceApplication` por defecto, `HealthApplication`, `UtilitiesApplication`), `nombre`, `titulo` (≤ 75 car.), `descripcion` (110–165 car.), `resumen`, `inputs[]`, `comoFunciona[]`, `formula {texto, variables[]}`, `ejemplo[]`, `faq[]` (mínimo 3 `{q, a}`; 4 o más en los lotes nuevos), `relacionadas[]` (slugs; el resto se completa automáticamente hasta 4).

> Nota: el campo se llama `appCategory` en el código y en el JSON (la página lo vuelca en `applicationCategory` del JSON-LD `WebApplication`).

### Inputs
- Numérico: `{ id, label, min, max, step, default, fmt, suffix? }` → input numérico + slider sincronizados. Se requiere `min ≤ default ≤ max` y `step > 0`.
- `select`: añadir `options: [{ value, label }]`; `min`/`max` = menor/mayor `value`, `step` cualquier positivo (se usó `1e-6`). Se renderiza un `<select>` sin slider; `value` debe ser numérico.
- Un input puede ser opcional para el motor (p. ej. `hoy` ISO en `edadExacta`, solo para tests).

### Motor
`fn(values) → { summary, columns, rows, chart }`
- `summary`: `[{ label, value, fmt, highlight? }]` (un `highlight` principal).
- `columns`: `[{ key, label, fmt }]`; `rows`: objetos con esas claves (tabla de desglose paso a paso / año a año).
- `chart`: `{ labels, datasets: [{ label, data, kind: 'bar'|'line', stack?, axis?: 'y1' }], stacked?, fmt? }`. **`chart.fmt`** define la unidad del eje y del tooltip (`'eur'`, `'kg'`, `'kcal'`, `'pct'`, `'num'`…); si se omite se usa `'money'` (`$`).
- Registrar el motor en `engines` al final del archivo (id = valor de `engine` en el JSON). No usar DOM ni estado global.

## Flujo para un lote
1. Revisar `data/calculadoras.json` para no repetir slugs, títulos ni descripciones.
2. Escribir el/los motor(es) en `src/lib/engines.js` y registrarlos.
3. Agregar las calculadoras al JSON con textos SEO completos (Cómo funciona, Fórmula, Ejemplo práctico con **cifras calculadas con el motor real**, 3 FAQ). Un script auxiliar que importe `engines.js` y genere el JSON evita errores de transcripción.
4. Escribir tests en `tests/test_formulas.py` (valores a mano + referencia independiente en Python + cruce con el motor).
5. Checklist final (abajo).

## Tests
- `tests/test_formulas.py`: cada fórmula con (1) valores verificables a mano y (2) una referencia independiente escrita en Python, cruzada contra el motor real ejecutado con Node mediante `scripts/eval-engines.mjs`. `run_js` usa `subprocess.run(..., encoding="utf-8")` — **imprescindible en Windows** (si no, los textos con tildes llegan corruptos). Incluir bordes: ceros, topes, límites de tramos, cambios de categoría.
- `tests/test_data.py`: slugs únicos, título ≤ 75, descripción 110–165, 3 FAQ o más, motor registrado, inputs válidos.
- `test_defaults_del_json_calculan` recorre todos los defaults del JSON: cada calculadora nueva queda cubierta automáticamente.
- Ejecutar con `npm test` (unittest discover).

## Rigor legal y tributario
Para calculadoras fiscales o laborales de un país (Ganancias/ARCA, aguinaldo/UMA México, IRPF y cuota de autónomos España, etc.):
- Los parámetros que cambian (tasas, escalas, topes, UMA, actualización semestral) deben ser **campos editables** (inputs) o constantes con nombre claras y comentadas con la vigencia (p. ej. "ARCA jul–dic 2026", "Orden PJC/297/2026").
- Verificar los valores en fuentes oficiales o, al menos, contrastados entre varias fuentes; indicar en el resumen final qué cifras no se pudieron verificar.
- Las FAQ deben aclarar explícitamente que es una **estimación orientativa** y qué no contempla (topes indemnizatorios, ISR exacto, comunidad autónoma, deducciones adicionales…). No presentar asesoramiento legal ni fiscal.

## Modo Claro / Oscuro (obligatorio en todo componente nuevo)
- Tokens en `src/styles/global.css` (variables CSS) y utilidades Tailwind: `bg-bg`, `bg-card`, `bg-soft`, `bg-code`, `border-line`, `text-ink` (principal), `text-mute` (secundario), `text-accent`/`bg-accent`/`border-accent` (acento primario: sliders, botones, chips, foco), `text-gain`/`border-gain`/`bg-gain-soft` (resultado/ganancia), `bg-accent-soft`, `hover:bg-accent-hover`.
- Paleta clara: fondo `#F8FAFC`, tarjetas `#FFFFFF`, bordes `#E2E8F0`, texto `#0F172A`, secundario `#475569`, acento `#2563EB`, ganancia `#059669`. Oscura: `#090D16`, `#111827`, `#1E293B`, `#F1F5F9`, `#94A3B8`, `#3B82F6`, `#10B981`.
- **Prohibido** usar colores fijos (`bg-white`, `text-slate-*`, `border-slate-*`, hex sueltos) en componentes: siempre los tokens. Inputs y selects llevan `bg-card text-ink border-line`.
- Mecánica: script inline en `<head>` de `Base.astro` aplica la clase `dark`/`light` antes del primer render (sin parpadeo) según `localStorage['tema']` o `prefers-color-scheme`; el botón Sol/Luna alterna, guarda la elección y dispara el evento `window` `tema-cambio`. Sin JS aplica `@media (prefers-color-scheme: dark)`.
- Gráficos Chart.js: los colores (ejes, grillas, leyendas, series) se leen de las variables CSS en `tema()` dentro de `Calculadora.astro` y se recalculan en cada `render()`; se redibuja al recibir `tema-cambio`. Cualquier gráfico o widget nuevo debe escuchar ese evento.

## Monetización, legales y SEO interno (no tocar la estructura en nuevos lotes)
- **Páginas legales**: `src/pages/privacidad.astro`, `terminos.astro`, `acerca.astro`, enlazadas en el footer de `Base.astro`. `acerca` lee `PUBLIC_CONTACT_EMAIL` (sin valor muestra un aviso, no un enlace roto). Si se añade analítica o un nuevo proveedor publicitario, actualizar `privacidad.astro`.
- **`src/components/AdSlot.astro`** (`slotId`): no renderiza nada sin `slotId`; con él, contenedor responsivo con etiqueta "Publicidad". El ID de editor está en `src/lib/adsense.js` (`PUBLIC_ADSENSE_CLIENT` lo sobrescribe) y debe coincidir con `public/ads.txt`; `Base.astro` carga el script de AdSense en todas las páginas salvo `/admin`. En `[slug].astro` hay dos slots: tras el resultado (`PUBLIC_ADSENSE_SLOT_RESULTADO`) y antes de las FAQ (`PUBLIC_ADSENSE_SLOT_FAQ`). Variables listadas en `.env.example`.
- **`src/components/ContextualCta.astro`** (`categoria`): lee `data/monetizacion.json`. `enabled: false` → no muestra nada. Para activarlo: `enabled: true` y completar `titulo`, `texto`, `boton`, `url` en `porCategoria["<categoría exacta>"]`; enlaces con `rel="sponsored"`. **Una categoría nueva en el JSON de calculadoras debe añadirse también en `porCategoria`.**
- **Migas de pan**: `[slug].astro` muestra `Inicio › Categoría › Calculadora` (la categoría enlaza a `/#<slug-categoría>`, ids de `index.astro`) y emite JSON-LD `BreadcrumbList` junto a `WebApplication` y `FAQPage`. No romper el cálculo de `slugCat`, que debe coincidir con el de `index.astro`.
- Todo componente nuevo usa los tokens claro/oscuro, nunca colores fijos.

## Checklist obligatorio antes de terminar
1. `npm test` al 100 %.
2. `npm run build` sin errores.
3. Revisar en el navegador (claro y oscuro) al menos una calculadora nueva si es posible; si no se pudo, decirlo.
4. `git add . && git commit -m "feat: ..." && git push`.

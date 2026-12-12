# Reglas de la Fábrica de Calculadoras Pro

## Objetivo
Construir un portal web ultrarrápido de calculadoras (finanzas, impuestos, salud, física, conversión) 100% estático (SSG) optimizado para SEO en español.

## Dominio Oficial
El dominio oficial del sitio es `https://calcs-psi.vercel.app`. Todos los lotes futuros deben usarlo en `site` de `astro.config.mjs`, en el `Sitemap` de `public/robots.txt`, en canonicals, JSON-LD y cualquier URL absoluta. No usar dominios placeholder.

## Estándares de Calidad Obligatorios (Nivel Pro)
1. **UI/UX Moderna:** Usar Tailwind CSS. Diseño limpio, responsive, con sliders interactivos + inputs numéricos sincronizados, botones de "Copiar resultado" y "Reiniciar".
2. **Visualización de Datos:** Toda calculadora financiera o de proyección debe incluir un gráfico dinámico (usando Chart.js o Recharts) y una tabla de desglose año por año / paso a paso.
3. **Cero Errores Matemáticos:** Cada fórmula en `data/calculadoras.json` debe tener un test unitario en Python antes de publicarse.
4. **SEO On-Page Completo:**
   - Título único (`<title>`) y `meta description` persuasiva.
   - Schema JSON-LD (`WebApplication` y `FAQPage`) en cada página.
   - Contenido educativo debajo de la calculadora: Cómo funciona, Fórmula utilizada, Ejemplo práctico y 3 Preguntas Frecuentes (FAQ).
   - Enlazado interno automático a 4 calculadoras relacionadas.

## Flujo de Trabajo
Cuando se te pida generar un lote de calculadoras:
1. Revisa `data/calculadoras.json` para no repetir slugs.
2. Agrega las nuevas calculadoras con sus fórmulas exactas y textos SEO completos.
3. Ejecuta los tests de validación matemática.
4. Ejecuta `npm run build` para verificar que no haya errores de compilación.
5. Ejecuta `git add . && git commit -m "feat: nuevo lote de calculadoras" && git push`.

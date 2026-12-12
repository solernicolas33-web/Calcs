import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';

// Dominio oficial (ver CLAUDE.md): lo usan canonicals, sitemap y JSON-LD.
export default defineConfig({
  site: 'https://calcs-psi.vercel.app',
  output: 'static',
  trailingSlash: 'always',
  integrations: [sitemap({ filter: (page) => !page.includes('/admin/') })],
  vite: { plugins: [tailwindcss()] },
});

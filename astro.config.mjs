import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';

// Dominio oficial (ver CLAUDE.md): lo usan canonicals, sitemap y JSON-LD.
export default defineConfig({
  site: 'https://calcs-psi.vercel.app',
  output: 'static', // todo estático; solo src/pages/api/gsc-stats.ts es serverless (prerender = false)
  adapter: vercel(),
  trailingSlash: 'always',
  integrations: [sitemap({ filter: (page) => !page.includes('/admin/') })],
  vite: { plugins: [tailwindcss()] },
});

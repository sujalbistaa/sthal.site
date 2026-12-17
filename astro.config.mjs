import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://sthal.site',
  output: 'static',
  trailingSlash: 'never',
  integrations: [sitemap({ filter: (page) => !page.includes('/404') })],
  devToolbar: { enabled: false },
  build: { inlineStylesheets: 'always' },
  // MapLibre is one large chunk, loaded only on /atlas after the page is usable.
  vite: { build: { chunkSizeWarningLimit: 1200 } },
});

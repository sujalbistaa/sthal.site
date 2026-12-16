import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://sthal.site',
  output: 'static',
  trailingSlash: 'ignore',
  devToolbar: { enabled: false },
  build: { inlineStylesheets: 'always' },
  // MapLibre is one large chunk, loaded only on /atlas after the page is usable.
  vite: { build: { chunkSizeWarningLimit: 1200 } },
});

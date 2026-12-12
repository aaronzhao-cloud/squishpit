// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { site } from './src/config/site';

// https://astro.build/config
export default defineConfig({
  site: site.domain,
  trailingSlash: 'always',
  build: { inlineStylesheets: 'auto' },
  integrations: [
    sitemap({
      // 纯游戏静态文件和跳转页不进 sitemap
      filter: (page) =>
        !page.includes('/game/') && !page.includes('/play/') && !page.includes('/404'),
    }),
  ],
  // /play 永远跳到首页那个默认游戏，换站只改 site.defaultGame
  redirects: {
    '/play': `/games/${site.defaultGame}`,
  },
});
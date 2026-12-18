import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

// base relativa: funciona no GitHub Pages (subpasta), num domínio próprio e dentro do Capacitor.
export default defineConfig({
  base: './',
  build: {target: 'es2022', sourcemap: false, chunkSizeWarningLimit: 700},
  test: {environment: 'node', include: ['tests/**/*.test.js']},
  plugins: [
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/*.png'],
      manifest: {
        id: './',
        name: 'ActivePath',
        short_name: 'ActivePath',
        description: 'Planos de treino personalizados e adaptativos. Your path. Your pace. Your progress.',
        lang: 'pt-PT',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f2f5f8',
        theme_color: '#12344d',
        categories: ['health', 'fitness', 'sports'],
        icons: [
          {src: 'icons/activepath-original-v9-192.png', sizes: '192x192', type: 'image/png', purpose: 'any'},
          {src: 'icons/activepath-original-v9-512.png', sizes: '512x512', type: 'image/png', purpose: 'any'},
          {src: 'icons/activepath-original-v9-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable'},
          {src: 'icons/activepath-original-v9-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable'},
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,webp,woff2}'],
        navigateFallback: 'index.html',
        // nunca guardar em cache pedidos à API (dados pessoais)
        runtimeCaching: [],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});

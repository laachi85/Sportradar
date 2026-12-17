import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/icon.svg', 'icons/favicon-32.png', 'icons/apple-touch-icon.png', 'icons/badge-96.png'],
      manifest: {
        name: 'SportiCal – sportnaptár',
        short_name: 'SportiCal',
        description: 'Sportnaptár magyar idő szerint, magyar TV-közvetítésekkel.',
        lang: 'hu',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#000413',
        theme_color: '#0A0B0D',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Értesítések (push és koppintás) kezelése: public/push-sw.js
        importScripts: ['/push-sw.js'],
        // Zászlók és logók nem kerülnek az előtöltésbe (sok fájl); használatkor gyorsítótárazzuk őket.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        globIgnores: ['flags/**', 'logos/**', 'gear/**'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/flags/') || url.pathname.startsWith('/logos/') || url.pathname.startsWith('/gear/') || url.pathname.startsWith('/api/logo'),
            handler: 'CacheFirst',
            options: { cacheName: 'images', expiration: { maxEntries: 400, maxAgeSeconds: 60 * 86400 } },
          },
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/api/events'),
            handler: 'NetworkFirst',
            options: { cacheName: 'api-events', networkTimeoutSeconds: 6, expiration: { maxEntries: 4, maxAgeSeconds: 7 * 86400 } },
          },
        ],
      },
    }),
  ],
  server: { proxy: { '/api': 'http://localhost:8787' } },
});

import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

// Preact preset aliases react / react-dom -> preact/compat, so the components
// lifted from Cadence run unchanged. The site is always served from a root
// custom domain (vocab.novus-opus.ch today, Cloudflare later), so base '/' —
// which also keeps the PWA service-worker scope simple. vite-plugin-pwa
// generates the manifest + an offline service worker that precaches the hashed
// build, so Ludus stays installable and fully offline, no backend.
export default defineConfig({
  base: '/',
  plugins: [
    preact(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/apple-touch-icon.png', 'icons/favicon-64.png', 'icons/favicon-32.png'],
      manifest: {
        name: 'Ludus',
        short_name: 'Ludus',
        description: 'Learn by playing — spaced repetition and games over decks of any subject. Offline, no login, no server.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#12161f',
        theme_color: '#12161f',
        lang: 'en',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,webmanifest,json}'],
        navigateFallback: 'index.html'
      }
    })
  ],
  build: { outDir: 'dist', emptyOutDir: true }
});

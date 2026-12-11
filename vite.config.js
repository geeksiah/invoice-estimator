import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['logo.png', 'icon-192.png', 'icon-512.png'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,woff2,woff}'],
        globIgnores: ['config.js'],
        navigateFallback: 'index.html',
        runtimeCaching: [{ urlPattern: /config\.js$/, handler: 'NetworkFirst', options: { cacheName: 'config' } }],
      },
      manifest: {
        name: 'Roofing Estimator',
        short_name: 'Estimator',
        description: 'Roofing and wood estimates, clients and projects',
        theme_color: '#14275e',
        background_color: '#edf0f5',
        display: 'standalone',
        start_url: './',
        scope: './',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})

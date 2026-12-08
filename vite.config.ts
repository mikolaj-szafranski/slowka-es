import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// base './' = ścieżki względne, więc ta sama paczka działa na GitHub Pages
// (https://user.github.io/repo/), na Vercelu i lokalnie – bez ustawiania nazwy repo.
export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Słówka ES',
        short_name: 'Słówka ES',
        description: 'Nauka słówek hiszpańskich – Learn, Fiszki, Test.',
        lang: 'pl',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#0f1115',
        theme_color: '#0f1115',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Arkusz Google NIE jest cache'owany przez service worker – robi to
        // nasza warstwa danych (localStorage), żeby zawsze próbować świeżych danych.
        navigateFallback: 'index.html',
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});

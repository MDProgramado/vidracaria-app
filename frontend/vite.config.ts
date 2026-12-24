/// <reference types="vitest" />
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'path'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        // O sw.js gerado aqui substitui o de public/. O tratamento de push fica em
        // public/push-sw.js e entra no service worker por importScripts.
        importScripts: ['push-sw.js'],
        // A landing page (GSAP + Three.js) fica fora do pré-cache: quem usa o
        // sistema logado não precisa baixar o 3D em segundo plano.
        globIgnores: ['**/LandingPage-*.js', '**/GlassScene-*.js'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [
          /^\/sitemap\.xml$/,
          /^\/robots\.txt$/,
          /^\/llms\.txt$/,
          /^\/google.*\.html$/,
          /^\/api\//,
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/setupTests.ts'],
    globals: true,
  },
})

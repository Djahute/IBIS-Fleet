import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  define: {
    __IBIS_EMBLEM_URL__: JSON.stringify('/ibis-emblem-3d.jpg.jpg?v=8')
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          supabase: ['@supabase/supabase-js'],
          icons: ['lucide-react'],
          receipt: ['html2canvas', 'react-signature-canvas']
        }
      }
    }
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'Ibis Mobility & Fleet Services',
        short_name: 'Ibis Fleet',
        start_url: '/',
        display: 'standalone',
        background_color: '#060911',
        theme_color: '#060911',
        icons: [
          {
            src: '/icon-192.png?v=10',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: '/icon-512.png?v=10',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          }
        ]
      },
      workbox: {
        cacheId: 'ibis-fleet-v10',
        cleanupOutdatedCaches: true
      }
    })
  ]
})

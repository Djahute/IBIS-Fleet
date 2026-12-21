import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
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
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true
      },
      includeAssets: ['ibis-icon.svg'],
      manifest: {
        name: 'Ibis Mobility & Fleet Services',
        short_name: 'Ibis Mobility & Fleet Services',
        start_url: '/apply',
        display: 'standalone',
        background_color: '#060B19',
        theme_color: '#060B19',
        icons: [
          {
            src: '/ibis-icon.svg?v=5',
            sizes: '128x128',
            type: 'image/svg+xml',
            purpose: 'any'
          }
        ]
      }
    })
  ]
})

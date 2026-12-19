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
      includeAssets: ['ibis-logo.jpg', 'ibis-192.png', 'ibis-512.png'],
      manifest: {
        name: 'Ibis Mobility & Fleet Services',
        short_name: 'Ibis Mobility & Fleet Services',
        start_url: '/apply',
        display: 'standalone',
        background_color: '#060B19',
        theme_color: '#060B19',
        icons: [
          {
            src: '/ibis-logo.jpg',
            sizes: '128x128',
            type: 'image/jpeg',
            purpose: 'any'
          },
          {
            src: '/ibis-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable'
          },
          {
            src: '/ibis-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      }
    })
  ]
})

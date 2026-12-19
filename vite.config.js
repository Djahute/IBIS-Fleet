import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['ibis-logo.jpg'],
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
            src: '/ibis-logo.jpg',
            sizes: '192x192',
            type: 'image/jpeg',
            purpose: 'any maskable'
          },
          {
            src: '/ibis-logo.jpg',
            sizes: '512x512',
            type: 'image/jpeg',
            purpose: 'any maskable'
          }
        ]
      }
    })
  ]
})

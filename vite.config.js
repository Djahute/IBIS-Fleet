import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['ibis-icon.svg'],
      manifest: {
        name: 'IBIS Fleet',
        short_name: 'IBIS Fleet',
        start_url: '/apply',
        display: 'standalone',
        background_color: '#060B19',
        theme_color: '#060B19',
        icons: [
          {
            src: '/ibis-icon.svg',
            sizes: '128x128',
            type: 'image/svg+xml',
            purpose: 'any'
          },
          {
            src: '/ibis-icon.svg',
            sizes: '192x192',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          },
          {
            src: '/ibis-icon.svg',
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          }
        ]
      }
    })
  ]
})

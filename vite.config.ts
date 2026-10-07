import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      devOptions: {
        enabled: true
      },
      includeAssets: [
        'face_mesh/**',
        'ocr_data/**',
        'tfjs_graph_model/**',
        'best_skin_model.onnx.placeholder'
      ],
      manifest: {
        name: 'AuraSight',
        short_name: 'AuraSight',
        display: 'standalone',
        theme_color: '#0F6B66',
        background_color: '#0F6B66',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          }
        ]
      },
      workbox: { maximumFileSizeToCacheInBytes: 15000000,
        globPatterns: ['**/*.{js,css,html,ico,png,svg,wasm,bin,json,gz,placeholder}']
      }
    })
  ]
})

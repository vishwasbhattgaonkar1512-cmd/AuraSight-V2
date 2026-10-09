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
        name: 'AuraSight — Neurological Screening',
        short_name: 'AuraSight',
        description: 'Offline neurological and physical wellness screening. Face, Motor, Speech, Gait, Cognitive, Skin & OCR — all on-device.',
        id: '/',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#0F6B66',
        background_color: '#0A0F13',
        categories: ['health', 'medical', 'utilities'],
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ],
        screenshots: [
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            form_factor: 'narrow',
            label: 'AuraSight — Clinical Screening Dashboard'
          }
        ]
      },
      workbox: { maximumFileSizeToCacheInBytes: 15000000,
        globPatterns: ['**/*.{js,css,html,ico,png,svg,wasm,bin,json,gz,placeholder}']
      }
    })
  ]
})

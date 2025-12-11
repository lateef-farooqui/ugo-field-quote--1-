
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  // Load env file based on `mode` in the current working directory.
  const env = loadEnv(mode, (process as any).cwd(), '');

  // DEFINING KEYS:
  // We explicitly map the "Working Key" (starts with AIzaSyApC) to API_KEY and GOOGLE_MAPS_API_KEY
  // because the Firebase key (starts with AIzaSyBkA) is blocked for Maps/Solar/AI.
  const WORKING_KEY = "AIzaSyApC34OJTP77M6fn_P0s5YyU2jyzWDu_8Y";

  return {
    define: {
      'process.env.API_KEY': JSON.stringify(WORKING_KEY),
      'process.env.GOOGLE_MAPS_API_KEY': JSON.stringify(WORKING_KEY),
      'process.env.VITE_FIREBASE_API_KEY': JSON.stringify(env.VITE_FIREBASE_API_KEY || "AIzaSyBkA7wNCAoZHaY5KFoX5Cjxug5yW3G6gB0"),
      '__BUILD_DATE__': JSON.stringify(new Date().toLocaleString())
    },
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'masked-icon.svg'],
        manifest: {
          name: 'UGO Inspect & Quote',
          short_name: 'UGO Inspect',
          description: 'Professional Roofing Inspection and Quoting App',
          theme_color: '#0f172a',
          background_color: '#f8fafc',
          display: 'standalone',
          orientation: 'portrait',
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
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any maskable'
            }
          ]
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,json}'],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/cdn\.tailwindcss\.com/,
              handler: 'CacheFirst',
              options: {
                cacheName: 'tailwind-cdn',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 30 // 30 days
                }
              }
            },
            {
              urlPattern: /^https:\/\/cdnjs\.cloudflare\.com/,
              handler: 'CacheFirst',
              options: {
                cacheName: 'external-libs',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365 // 1 year
                }
              }
            }
          ]
        }
      })
    ],
    build: {
      outDir: 'dist',
      sourcemap: false
    }
  };
});

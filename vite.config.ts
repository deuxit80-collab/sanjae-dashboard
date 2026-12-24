import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/sanjae-dashboard/',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: '산재 보상 민원 현황 리포트',
        short_name: '산재리포트',
        description: '근로복지공단 산재 보상 민원 엑셀 누적 관리·전년 대비 월별 실적·재해자 이력 타임라인 (100% 로컬 PWA)',
        theme_color: '#0d3b36',
        background_color: '#f6f4ef',
        display: 'standalone',
        orientation: 'any',
        lang: 'ko',
        start_url: '/sanjae-dashboard/',
        scope: '/sanjae-dashboard/',
        icons: [
          {
            src: 'icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
});

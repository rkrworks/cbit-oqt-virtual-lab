import { webcrypto } from 'node:crypto';
if (!globalThis.crypto) {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto });
}
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string;
};

export default defineConfig({
  base: './',
  plugins: [
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['robots.txt', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'],
      manifest: {
        name: 'CBIT OQT Virtual Physics Lab (26PYC02)',
        short_name: 'OQT Lab',
        description:
          'Offline-capable 3D virtual physics lab for Optics & Quantum Technology Lab (26PYC02, R26), CBIT Hyderabad.',
        start_url: './',
        display: 'standalone',
        background_color: '#0f172a',
        theme_color: '#0f172a',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml' }
        ]
      },
      workbox: {
        cacheId: `oqt-lab-v${pkg.version}`,
        cleanupOutdatedCaches: true,
        navigateFallback: 'index.html',
        globPatterns: ['**/*.{js,css,html,ico,png,svg,json}'],
        globIgnores: ['**/three-vendor-*.js'],
        runtimeCaching: [
          {
            urlPattern: /three-vendor-.*\.js$/,
            handler: 'CacheFirst',
            options: {
              cacheName: `oqt-lab-three-v${pkg.version}`,
              expiration: { maxEntries: 4 }
            }
          }
        ],
        maximumFileSizeToCacheInBytes: 2 * 1024 * 1024
      }
    })
  ],
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) {
            return 'three-vendor';
          }
          return undefined;
        }
      }
    }
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'tests/unit/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      include: ['src/core/**/*.ts', 'src/experiments/exp-01-torsional-pendulum/**/*.ts'],
      exclude: [
        '**/*.test.ts',
        'src/experiments/exp-01-torsional-pendulum/scene.ts',
        'src/experiments/exp-01-torsional-pendulum/view.ts',
        'src/core/physics/index.ts'
      ],
      thresholds: {
        lines: 90,
        functions: 90,
        statements: 90,
        branches: 85
      }
    }
  }
});

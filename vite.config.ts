import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {execSync} from 'child_process';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

interface BuildMeta {
  buildNumber: number;
  stamp: string;
  builtAt: string;
  shortSha: string;
}

const BUILD_META_PATH = path.resolve(process.cwd(), 'build-meta.json');

function readBuildMeta(): BuildMeta {
  try {
    if (fs.existsSync(BUILD_META_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(BUILD_META_PATH, 'utf8')) as Partial<BuildMeta>;
      return {
        buildNumber: typeof parsed.buildNumber === 'number' ? parsed.buildNumber : 0,
        stamp: typeof parsed.stamp === 'string' ? parsed.stamp : '',
        builtAt: typeof parsed.builtAt === 'string' ? parsed.builtAt : '',
        shortSha: typeof parsed.shortSha === 'string' ? parsed.shortSha : '',
      };
    }
  } catch {
    // Fall back to defaults if build-meta.json is unreadable
  }
  return {buildNumber: 0, stamp: '', builtAt: '', shortSha: ''};
}

function formatBuildStamp(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}.${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}`;
}

function detectShortSha(): string {
  const envSha = process.env.AWS_COMMIT_ID || process.env.GITHUB_SHA || process.env.VERCEL_GIT_COMMIT_SHA;
  if (envSha && envSha.trim().length >= 7) {
    return envSha.trim().slice(0, 7);
  }
  try {
    return execSync('git rev-parse --short HEAD', {stdio: ['ignore', 'pipe', 'ignore']})
      .toString()
      .trim()
      .slice(0, 7);
  } catch {
    return '';
  }
}

export default defineConfig(({command}) => {
  const previous = readBuildMeta();
  const isBuild = command === 'build';
  const now = new Date();
  const currentBuild: BuildMeta = isBuild
    ? {
        buildNumber: previous.buildNumber + 1,
        stamp: formatBuildStamp(now),
        builtAt: now.toISOString(),
        shortSha: detectShortSha(),
      }
    : previous;

  return {
    define: {
      __MEADOWBEE_BUILD__: JSON.stringify({
        number: currentBuild.buildNumber,
        stamp: currentBuild.stamp,
        builtAt: currentBuild.builtAt,
        shortSha: currentBuild.shortSha,
      }),
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        manifest: {
          id: '/',
          name: 'MeadowBee Spelling',
          short_name: 'MeadowBee',
          description:
            'Kid-safe sunny storybook spelling bee practice app with voice recognition, stage map, rewards vault, and Parent Hub.',
          theme_color: '#FBFDF7',
          background_color: '#FBFDF7',
          display: 'standalone',
          orientation: 'portrait-primary',
          start_url: '/',
          scope: '/',
          categories: ['education', 'kids', 'games'],
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,jpg,svg,woff,woff2}'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/__\/auth\//, /^\/api\//],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          // Never register a dev service worker on local 127.0.0.1/localhost dev servers,
          // which caused broken localhost PWA installs; keep enabled only in AI Studio preview.
          enabled: process.env.DISABLE_HMR === 'true',
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(process.cwd(), 'dist');
          const srcAssets = path.resolve(process.cwd(), 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Persists the incremented build number ONLY after a successful production compilation.
      {
        name: 'record-successful-build',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          try {
            fs.writeFileSync(BUILD_META_PATH, `${JSON.stringify(currentBuild, null, 2)}\n`, 'utf8');
          } catch {
            // Ignore read-only filesystem errors in CI environments
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(process.cwd(), '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

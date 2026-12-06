import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin, type PluginOption } from 'vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { VitePWA } from 'vite-plugin-pwa'

// Plugin to replace environment variables in HTML
function htmlEnvPlugin(): Plugin {
  return {
    name: 'html-env-plugin',
    transformIndexHtml(html) {
      return html
        .replace(
          /%%VITE_ADSENSE_CLIENT_ID%%/g,
          process.env.VITE_ADSENSE_CLIENT_ID || ''
        )
        .replace(
          /%%VITE_GA_ID%%/g,
          process.env.VITE_GA_ID || ''
        )
    },
  }
}

// /welcome/<slug>/ pages are copies of welcome/index.html written by scripts/prerender.ts
// after the build; in dev, serve the same entry for them.
function welcomeLocaleDevRewrite(): Plugin {
  return {
    name: 'welcome-locale-dev-rewrite',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url && /^\/welcome\/(?:zh-tw|en|ja|ko)\/?(?:[?#]|$)/.test(req.url)) {
          req.url = req.url.replace(/^\/welcome\/[^/?#]+\/?/, '/welcome/')
        }
        next()
      })
    },
  }
}

// React Compiler (stable Babel build) memoizes components and hooks at build time.
// It needs Babel 7: babel-plugin-react-compiler 1.0 mis-parses Babel 8's AST, so @babel/core
// stays on ^7 (@rolldown/plugin-babel ^0.3 is fine with Babel 7).
// Functions it can't analyze are left as written (unmemoized); `COMPILER_REPORT=1 bun run build`
// lists which ones were compiled and which were skipped, and why.
function reactCompiler(): PluginOption[] {
  const report = process.env.COMPILER_REPORT === '1'
  const compiled: string[] = []
  const skipped: string[] = []
  const logger = {
    logEvent(filename: string | null, event: { kind: string; fnName?: string | null; detail?: unknown }) {
      const where = `${filename?.split('/src/')[1] ?? filename}:${event.fnName ?? '(anonymous)'}`
      if (event.kind === 'CompileSuccess') compiled.push(where)
      else if (event.kind === 'CompileError' || event.kind === 'CompileSkip') {
        const detail = event.detail as { reason?: string; options?: { reason?: string } } | undefined
        skipped.push(`${filename?.split('/src/')[1] ?? filename} — ${detail?.reason ?? detail?.options?.reason ?? event.kind}`)
      }
    },
  }
  return [
    babel({ presets: [reactCompilerPreset(report ? ({ logger } as never) : undefined)] }),
    {
      name: 'react-compiler-report',
      apply: 'build',
      closeBundle() {
        if (!report) return
        console.log(`\nReact Compiler: ${compiled.length} compiled, ${skipped.length} skipped`)
        for (const line of [...new Set(skipped)].sort()) console.log(`  skipped ${line}`)
      },
    },
  ]
}

export default defineConfig({
  plugins: [
    react(),
    ...reactCompiler(),
    htmlEnvPlugin(),
    welcomeLocaleDevRewrite(),
    VitePWA({
      registerType: 'prompt',
      manifest: {
        name: '垃圾車地圖',
        short_name: '垃圾車地圖',
        lang: 'zh-TW',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        orientation: 'portrait-primary',
        background_color: '#0f172a',
        theme_color: '#111827',
        description: '即時查詢台北、新北、基隆、桃園、新竹、台中、高雄、彰化、雲林垃圾車與資源回收車的停靠地點、清運路線與到達時間，支援常用站點收藏與離線瀏覽。',
        icons: [
          {
            src: '/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: '/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable'
          },
          {
            src: '/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          }
        ]
      },
      workbox: {
        // Static schedules and the /welcome/ landing page must remain normal HTML
        // navigations after the PWA takes control, rather than receiving the map shell.
        navigateFallbackDenylist: [
          /^\/welcome(?:\/|$)/,
          /^\/live(?:\/|$)/,
          /^\/bins(?:\/|$)/,
          /^\/(?:taipei|new-taipei|keelung|taoyuan|hsinchu|taichung|kaohsiung|changhua|yunlin)(?:\/|$)/,
        ],
        globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
        globIgnores: ['**/logo.png', '**/logo-160.svg'],
        // Legacy /welcome/?lang=xx links should still hit the precached /welcome/ page offline
        ignoreURLParametersMatching: [/^utm_/, /^fbclid$/, /^lang$/],
        maximumFileSizeToCacheInBytes: 10 * 1024 * 1024, // 10 MB
        cleanupOutdatedCaches: true,
        // Take control of open pages as soon as a worker activates (first install and
        // user-approved updates), so offline support doesn't wait for a second visit.
        clientsClaim: true,
        runtimeCaching: [
          {
            // /welcome/<slug>/ pages are written by prerender after the precache manifest
            // is built, so cache them on visit for offline revisits.
            urlPattern: ({ request, url }) => request.mode === 'navigate' && /^\/welcome\/[^/]+\/$/.test(url.pathname),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'welcome-pages',
              expiration: { maxEntries: 8 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // City point data (and Taipei's street bins) changes at most weekly: serve the cached copy instantly and
            // refresh it in the background, instead of blocking on the network
            // (Taichung's published file is ~8 MB).
            urlPattern: ({ sameOrigin, url }) => sameOrigin && /(?:-?trash-collection-points|-street-bins)\.json$/.test(url.pathname),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'city-data',
              expiration: {
                maxEntries: 16,
                maxAgeSeconds: 60 * 60 * 24 * 30 // 30 days
              },
              cacheableResponse: {
                statuses: [200]
              }
            }
          },
          {
            // English stop names (/i18n/<city>.json, en/ko only), rebuilt with the data weekly
            urlPattern: ({ sameOrigin, url }) => sameOrigin && url.pathname.startsWith('/i18n/'),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'stop-translations',
              expiration: { maxEntries: 16, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Route geometry, manifests and metadata are served same-origin under /routes/ and
            // rebuilt weekly: show the cached copy instantly, refresh in the background.
            // Kept in its own cache so it can't evict city data.
            urlPattern: ({ sameOrigin, url }) => sameOrigin && url.pathname.startsWith('/routes/'),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'route-geometry',
              expiration: {
                maxEntries: 300,
                maxAgeSeconds: 60 * 60 * 24 * 30 // 30 days
              },
              cacheableResponse: {
                statuses: [200]
              }
            }
          }
        ]
      },
      devOptions: {
        enabled: false
      }
    })
  ],
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('index.html', import.meta.url)),
        welcome: fileURLToPath(new URL('welcome/index.html', import.meta.url)),
      },
    },
  },
  base: '/',
})

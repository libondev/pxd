import { fromHighlighter } from '@shikijs/markdown-it/core'
import slugify from '@sindresorhus/slugify'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import vueJsx from '@vitejs/plugin-vue-jsx'
import anchor from 'markdown-it-anchor'
import attrs from 'markdown-it-attrs'
import { container, noticeboard } from 'markdown-it-plugins'
import { fileURLToPath, URL } from 'node:url'
import { createHighlighter } from 'shiki'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import autoImport from 'unplugin-auto-import/vite'
import components from 'unplugin-vue-components/vite'
import layouts from 'vite-plugin-vue-meta-layouts'
import { defineConfig } from 'vite-plus'
import markdown from 'vite-vue-md'
import { VueRouterAutoImports } from 'vue-router/unplugin'
import router from 'vue-router/vite'
import pxdDev from '../../src/plugins/dev'
import pxdResolver from '../../src/plugins/resolver'
import { siteUrl } from './scripts/site-url.js'
import { fileCreateWatcher } from './scripts/vite-plugin-file-create-watcher.js'
import pageMeta from './scripts/vite-plugin-page-meta.js'
import seoFiles from './scripts/vite-plugin-seo-files.js'

const codeThemes = {
  dark: 'github-dark',
  light: 'github-light',
}

const codeHighlighter = await createHighlighter({
  engine: createJavaScriptRegexEngine(),
  themes: [
    import(`@shikijs/themes/${codeThemes.dark}`),
    import(`@shikijs/themes/${codeThemes.light}`),
  ],
  langs: [
    import('@shikijs/langs/md'),
    import('@shikijs/langs/vue'),
    import('@shikijs/langs/javascript'),
    import('@shikijs/langs/bash'),
  ],
})

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const assetsDir = 'assets'

  return {
    define: {
      __SITE_URL__: JSON.stringify(siteUrl),
    },

    build: {
      reportCompressedSize: false,
      cssCodeSplit: false,
      chunkSizeWarningLimit: 700,
      assetsDir,
    },

    // vite-ssg also builds the SSR entry; inlining applies to the browser output only.
    environments: {
      client: {
        build: {
          rolldownOptions: {
            preserveEntrySignatures: false,
            output: {
              chunkFileNames: (chunk) => {
                const isIconSet = chunk.facadeModuleId
                  ?.replace(/\\/g, '/')
                  .includes('@tabler/icons-vue')

                return `${assetsDir}/${isIconSet ? 'icon-set' : '[name]'}-[hash].js`
              },
              codeSplitting: {
                minShareCount: 3,
                groups: [
                  {
                    name: 'vendor',
                    test: /node_modules/,
                  },
                ],
                inlineChunks: {
                  maxSize: 40 * 1024,
                  maxDuplicatedSize: 4 * 1024,
                },
              },
            },
          },
        },
      },
    },

    plugins: [
      pxdDev(),
      layouts({
        target: './src/layouts',
        defaultLayout: 'default',
      }),
      router({
        caseSensitive: false,
        dts: './shims/typed-router.d.ts',
        extensions: ['.vue', '.md'],
        routesFolder: ['src/pages', { src: '../../docs', exclude: ['**/README.md'] }],
      }),
      vue({
        include: [/\.vue$/, /\.md$/],
      }),
      vueJsx(),
      tailwindcss(),
      components({
        dts: './shims/components.d.ts',
        extensions: ['vue', 'md'],
        include: [/\.vue$/, /\.vue\?vue/, /\.vue\.[tj]sx?\?vue/, /\.md$/],
        resolvers: [pxdResolver()],
      }),
      autoImport({
        dts: './shims/auto-imports.d.ts',
        dirs: ['./src/components', './src/pages'],
        include: [/\.vue$/, /\.vue\?vue/, /\.vue\.[tj]sx?\?vue/, /\.md$/],
        imports: ['vue', VueRouterAutoImports],
      }) as any,
      markdown({
        markdownItOptions: {
          html: true,
          linkify: true,
          typographer: true,
          quotes: '""\'\'',
        },
        async markdownItSetup(md) {
          md.use(attrs)
          md.use(anchor, {
            slugify: (s: string) => slugify(s),
            permalink: anchor.permalink.headerLink(),
          })
          md.use(container)
          md.use(noticeboard)
          md.use(
            fromHighlighter(codeHighlighter, {
              themes: codeThemes,
            }),
          )
          md.renderer.rules.table_open = () => '<div class="table-wrap"><table>\n'
          md.renderer.rules.table_close = () => '</table></div>\n'
        },
        onDemo(component, code) {
          this.registerComponent('CodeBlock', '@/components/CodeBlock.vue')

          const highlightedCode = codeHighlighter
            .codeToHtml(code, {
              lang: 'vue',
              themes: codeThemes,
            })
            .replace(/\{\{(.*?)\}\}/g, '&lbrace;&lbrace;$1&rbrace;&rbrace;')
            .replace('tabindex="0"', 'translate="no"')

          return `<CodeBlock>
            ${component}
            <template #code>${highlightedCode}</template>
          </CodeBlock>`
        },
      }),
      pageMeta(),
      seoFiles(),
      mode === 'development' && fileCreateWatcher(),
    ],

    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },

    ssr: {
      // `pxd` ships source-level `.vue` files through the unbuild stub, and the icon
      // set is raw SFCs — both have to go through Vite instead of being externalized.
      noExternal: ['pxd', '@tabler/icons-vue', 'dayjs'],
    },

    ssgOptions: {
      entry: 'src/main.ts',
      // vite-ssg only injects the main render buffer, never `ctx.teleports`, and Vue starts
      onPageRendered: (_route: string, html: string) =>
        html.replace(/(<body[^>]*>)\s+/, '$1').replace(/\s+(?=<\/body>)/, ''),
      includedRoutes: (paths: string[]) => {
        const pages = paths.filter((path) => !path.includes(':') && !path.includes('*'))

        // Meta layouts turn every directory into a parent route, and those render an
        // empty shell. A path that only prefixes other paths is one of them.
        const isSectionRoot = (path: string) =>
          pages.some((other: string) => other.startsWith(`${path}/`))

        // The catch-all renders the 404 page, so it is filtered out above; render it
        // once here so the host can serve `404.html` for unknown paths.
        return [...pages.filter((path: string) => !isSectionRoot(path)), '/404']
      },
    },

    optimizeDeps: {
      include: [
        '@vue/shared',
        'canvas-confetti',
        '@unhead/vue',
        '@unhead/vue/client',
        'dayjs/esm/index.js',
        'dayjs/esm/plugin/duration/index.js',
      ],
    },

    server: {
      host: '0.0.0.0',
      port: 9527,
    },
  }
})

import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

const ICON_IMPORT_PREFIX = '@tabler/icons-vue/icons/'
const VIRTUAL_PREFIX = 'virtual:pxd-tabler-icons/'
const CREATE_VUE_COMPONENT = `${VIRTUAL_PREFIX}createVueComponent`
const DEFAULT_ATTRIBUTES = `${VIRTUAL_PREFIX}defaultAttributes`

const esmDir = join(
  dirname(createRequire(import.meta.url).resolve('@tabler/icons-vue/package.json')),
  'dist/esm',
)

function readEsm(file: string) {
  return readFileSync(join(esmDir, file), 'utf8')
}

// Structural so the emitted declaration never imports vite's Plugin from this package's own Vite copy.
type PxdDevPlugin = {
  name: string
  enforce: 'pre'
  config: () => { optimizeDeps: { exclude: string[] } }
  resolveId: (id: string) => string | undefined
  load: (id: string) => string | undefined
}

export default function pxdDev(): PxdDevPlugin {
  return {
    name: 'pxd:dev',
    enforce: 'pre',
    config: () => ({ optimizeDeps: { exclude: ['microlighter'] } }),
    resolveId(id) {
      if (id.startsWith(ICON_IMPORT_PREFIX)) {
        return `${VIRTUAL_PREFIX}${id.slice(ICON_IMPORT_PREFIX.length)}`
      }

      if (id === CREATE_VUE_COMPONENT || id === DEFAULT_ATTRIBUTES) {
        return id
      }
    },
    load(id) {
      if (id === CREATE_VUE_COMPONENT) {
        return readEsm('createVueComponent.mjs').replaceAll(
          './defaultAttributes.mjs',
          DEFAULT_ATTRIBUTES,
        )
      }

      if (id === DEFAULT_ATTRIBUTES) {
        return readEsm('defaultAttributes.mjs')
      }

      if (id.startsWith(VIRTUAL_PREFIX)) {
        return readEsm(`icons/${id.slice(VIRTUAL_PREFIX.length)}.mjs`).replaceAll(
          '../createVueComponent.mjs',
          CREATE_VUE_COMPONENT,
        )
      }
    },
  }
}

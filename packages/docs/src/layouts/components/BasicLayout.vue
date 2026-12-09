<script lang="ts" setup>
import { useHead } from '@unhead/vue'
import { humanize } from 'pxd/utils/format'
import { isExternalLink } from 'pxd/utils/is'
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { githubLink, siteUrl } from '@/consts/link'
import pageMeta from '@/consts/page-meta.json'
import Menus from '../../components/Menus.vue'
import TocNav from '../../components/TocNav.vue'

const HOME_TITLE = 'PXD - Universal UI components for Vue 3.3+'
const DEFAULT_DESCRIPTION =
  'A universal UI component library for Vue 3.3+, built from one codebase. Built-in light/dark theme, PC & mobile ready, animation-free mode supported.'

const pageMetaMap = pageMeta as Record<string, { title: string; description: string } | undefined>

interface MenuItem {
  label: string
  path: string
}

interface MenuGroup {
  group: string
  children: MenuItem[]
}

type Menu = MenuItem | MenuGroup

interface Props {
  menus?: Menu[]
}

const { menus = [] } = defineProps<Props>()

const route = useRoute()

const showViewSource = computed(() => {
  const name = String(route.name)
  return (name.startsWith('/components') || name.startsWith('/composables')) && !name.endsWith('/')
})

const flattenedMenus = computed(() => {
  const _menus = menus.flatMap((menu) => {
    if ('children' in menu) {
      return menu.children
    }

    return menu
  })

  // A menu entry that leaves the site has no place in the reading order of the pages.
  return _menus.filter((menu) => !isExternalLink(menu.path))
})

const paginationData = computed(() => {
  const index = flattenedMenus.value.findIndex((menu) => menu.path === route.path)
  const prev = flattenedMenus.value[index - 1]
  const next = flattenedMenus.value[index + 1]

  return {
    prev: prev && {
      label: prev.label,
      href: prev.path,
    },
    next: next && {
      label: next.label,
      href: next.path,
    },
  }
})

const componentSourcePath = computed(() => {
  const path = `${githubLink}/blob/dev/src${route.path}`

  if (path.includes('/composables')) {
    return path + '.ts'
  }

  return path + '/index.vue'
})

const metaOfCurrentPage = computed(() => pageMetaMap[route.path])

const pageTitle = computed(() => {
  const slug = route.path.split('/').pop() || 'PXD'
  const label = metaOfCurrentPage.value?.title || humanize(slug)

  if (route.path === '/') {
    return HOME_TITLE
  }

  if (route.path.startsWith('/components/')) {
    return `${label} - Vue Component | PXD`
  }

  if (route.path.startsWith('/composables/')) {
    return `${label} - Vue Composable | PXD`
  }

  // Pages whose heading is the library name (the introduction) cannot title themselves:
  // they would repeat the home page, so they fall back to their file name.
  return `${label === 'PXD' ? humanize(slug) : label} - PXD`
})

const pageDescription = computed(() => metaOfCurrentPage.value?.description || DEFAULT_DESCRIPTION)

const pageUrl = computed(() => (route.path === '/' ? `${siteUrl}/` : `${siteUrl}${route.path}`))

useHead({
  title: () => pageTitle.value,
  meta: [
    { name: 'description', content: () => pageDescription.value },
    { property: 'og:title', content: () => pageTitle.value },
    { property: 'og:description', content: () => pageDescription.value },
    { property: 'og:url', content: () => pageUrl.value },
  ],
  link: [{ rel: 'canonical', href: () => pageUrl.value }],
})
</script>

<template>
  <div class="left-0 top-0 bottom-0 max-md:hidden absolute">
    <aside class="sidebar top-12 bottom-0 w-56 xl:border-l fixed z-0 border-r bg-background-100">
      <PScrollArea class="h-full" content-class="p-2.5" fader-direction="vertical">
        <Menus :menus="menus" />
      </PScrollArea>
    </aside>
  </div>

  <div
    class="md:ps-56 xl:border-r min-w-0 flex min-h-[calc(100vh-50px)] w-full max-w-full flex-1 flex-col"
  >
    <div class="min-w-0 relative flex w-full flex-1">
      <div
        class="peer top-12 toc-aside w-56 xl:block sticky z-0 order-2 hidden shrink-0 self-start bg-background-100 empty:hidden"
      >
        <TocNav />
      </div>

      <main class="prose px-6 py-12 min-w-0 peer-not-empty:xl:border-r flex-1 overflow-x-clip">
        <slot />

        <template v-if="showViewSource">
          <h2 id="source" class="mbe-4" tabindex="-1">
            <a class="header-anchor" href="#source">Source</a>
          </h2>

          <PLinkButton :href="componentSourcePath" external-icon target="_blank" text="Source" />
        </template>

        <div class="mbs-16 -mx-2">
          <PPaginationNav :prev="paginationData.prev" :next="paginationData.next" />
        </div>
      </main>
    </div>

    <SiteFooter />
  </div>
</template>

<style lang="postcss">
.sidebar .pxd-link-button.router-link-exact-active {
  background-color: var(--color-background-200);
  border-color: var(--color-gray-300);
  pointer-events: none;
}

.noticeboard {
  line-height: 1.5 !important;
}

.prose,
.markdown-body {
  --background: var(--color-background-100);
  max-width: 100%;
  line-height: 1.5;

  & > :is(h1, h2, h3, h4) {
    font-weight: 600;
    position: relative;
    letter-spacing: -0.03em;
    outline: none;

    & > a {
      outline: none;
      outline-offset: 2px;

      &:focus-visible {
        outline: 2px solid hsl(var(--ring));
      }
    }

    &:not(:first-child) {
      margin-top: 2em;
    }

    & + p {
      margin-top: 0;
    }

    &:hover::before {
      content: '#';
    }
  }

  & > h1::before,
  & > h2::before,
  & > h3::before,
  & > h4::before {
    position: absolute;
    left: -2px;
    transform: translateX(-100%) scale(0.75);
    font-weight: 500;
    color: hsl(var(--color-gray-800-value));
  }

  & > h1 {
    font-size: 1.875rem;
  }

  & > h2 {
    font-size: 1.5rem;
  }

  & > h3 {
    font-size: 1.25rem;
  }

  & > h4 {
    font-size: 1.125rem;
  }

  blockquote {
    padding-left: 1em;
    padding-block: 1px;
    border-left: 4px solid var(--color-gray-alpha-300);
    background-color: var(--color-gray-alpha-100);

    p {
      margin-block: 0.25em;
    }
  }

  ul:not([class*='pxd-']) {
    padding-left: 2em;
    list-style-type: auto;
  }

  li:not([class*='pxd-']) {
    margin-block: 0.5em;
  }

  hr {
    margin-block: 1.68em;
  }

  p:not([class*='pxd-']) {
    margin-block: 0.5em;
  }

  .markdown-body > pre:not(.shiki) {
    padding-left: 1.25em;
    margin-block: 1em;
    border-radius: var(--radius);

    code {
      white-space: pre-wrap;
      word-break: break-word;
    }
  }

  pre.shiki {
    position: relative;
    max-width: 100%;
    margin-block: 1em;
    padding: 1.25em 1.5em;
    line-height: 1.25;
    border-radius: 0.5em;
    word-break: break-all;
    border: 1px solid var(--color-gray-300);
    outline: none;
    overflow: auto;

    &:has(.line:not(:only-child)) {
      padding: 1.25em 0;
    }
  }

  pre > code {
    max-width: 100%;
    font-size: 0.875rem;
  }

  pre.shiki > code {
    counter-reset: section;
  }

  pre.shiki code .line {
    position: relative;
  }

  pre.shiki code .line:not(:only-child) {
    &::before {
      content: counter(section);
      display: inline-block;
      position: sticky;
      top: 0;
      left: 0;
      width: 50px;
      padding-right: 1em;
      user-select: none;
      text-align: right;
      pointer-events: none;
      color: var(--color-gray-600);
      counter-increment: section;
      background: linear-gradient(to right, var(--color-background-100) 80%, transparent);
      z-index: 1;
    }

    &::after {
      content: ' ';
      position: sticky;
      right: -1px;
      top: 0;
      display: inline-block;
      width: 1.5rem;
      height: 100%;
      pointer-events: none;
      background: linear-gradient(to left, var(--color-background-100) 35%, transparent);
      z-index: 0;
    }
  }

  pre.shiki code.language-bash .line:not(:only-child)::before {
    content: '$';
    color: var(--color-gray-600);
  }

  .table-wrap {
    max-width: 100%;
    overflow-x: auto;
    overscroll-behavior-x: contain;
  }

  h2 ~ .table-wrap > table {
    table-layout: auto;
    width: 100%;
    max-width: 100%;
    border-left: 1px solid var(--color-gray-300);
    margin-block: 1.68em;
    font-size: 14px;

    thead {
      border-top: 1px solid var(--color-gray-300);
    }

    tbody {
      border-block: 1px solid var(--color-gray-300);
    }

    th {
      font-weight: 500;
      text-align: left;
    }

    tr + tr {
      border-top: 1px solid var(--color-gray-300);
    }

    th,
    td {
      padding: 0.75em 0.75em;
      border-right: 1px solid var(--color-gray-300);
    }

    th:first-child,
    td:first-child {
      white-space: nowrap;
    }

    th:last-child,
    td:last-child {
      min-width: 16rem;
    }

    @media (max-width: 48rem) {
      th,
      td {
        padding: 0.6em 0.5em;
      }

      th:last-child,
      td:last-child {
        min-width: 12rem;
      }

      code:not(pre > code) {
        margin-right: 0.1em;
        padding-inline: 0.35em;
      }
    }
  }

  :not(pre) > code {
    font-size: 0.875rem;
    margin-right: 0.15em;
    padding: 0 0.5em;
    border-radius: 0.25em;
    background-color: var(--color-gray-100);
    border: 1px solid var(--color-gray-300);
    overflow-wrap: break-word;
    word-break: normal;
  }
}

.shiki,
.shiki span {
  background-color: transparent !important;
}

html.dark .shiki,
html.dark .shiki span {
  color: var(--shiki-dark) !important;
  font-style: var(--shiki-dark-font-style) !important;
  font-weight: var(--shiki-dark-font-weight) !important;
  text-decoration: var(--shiki-dark-text-decoration) !important;
}
</style>

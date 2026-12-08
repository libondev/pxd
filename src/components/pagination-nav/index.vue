<script lang="ts" setup>
import type { PaginationNavProps } from './types'
import IconChevronRight from '@tabler/icons-vue/icons/IconChevronRight'
import { shallowRef } from 'vue'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { useConfigProvider } from '../../contexts/config-provider.js'

defineOptions({
  name: 'PPaginationNav',
  inheritAttrs: false,
})

defineProps<PaginationNavProps>()

const rootRef = shallowRef<HTMLElement>()

const configProvider = useConfigProvider()

useAgentNode({
  name: 'pagination-nav',
  el: () => rootRef.value,
  actions: {},
})
</script>

<template>
  <nav
    ref="rootRef"
    data-pagination-nav
    :aria-label="configProvider.locale.pagination.label"
    class="pxd-pagination-nav relative flex w-full flex-wrap items-start justify-between"
    v-bind="$attrs"
  >
    <RouterLink
      v-if="prev"
      :to="prev.href"
      class="pxd-pagination-nav--prev group py-1 pe-2 ps-6 rounded-md no-underline! self-focus-ring outline-none"
    >
      <span
        class="text-xs text-foreground-secondary group-hover:text-foreground motion-safe:transition-colors"
      >
        {{ configProvider.locale.pagination.prev }}
      </span>

      <div class="pxd-pagination-nav--label prev relative flex items-center text-foreground">
        <span class="font-medium text-foreground">{{ prev.label }}</span>
        <IconChevronRight
          aria-hidden="true"
          class="-left-5 absolute size-em rotate-180 text-foreground-secondary"
        />
      </div>
    </RouterLink>

    <div class="pxd-pagination-nav--children">
      <slot />
    </div>

    <RouterLink
      v-if="next"
      :to="next.href"
      class="pxd-pagination-nav--next group py-1 ps-2 pe-6 rounded-md text-right no-underline! self-focus-ring outline-none"
    >
      <span
        class="text-xs text-foreground-secondary group-hover:text-foreground motion-safe:transition-colors"
      >
        {{ configProvider.locale.pagination.next }}
      </span>

      <div class="pxd-pagination-nav--label next relative flex items-center text-foreground">
        <span class="font-medium text-foreground">{{ next.label }}</span>
        <IconChevronRight
          aria-hidden="true"
          class="-right-5 absolute size-em text-foreground-secondary"
        />
      </div>
    </RouterLink>
  </nav>
</template>

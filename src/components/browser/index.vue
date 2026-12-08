<script lang="ts" setup>
import type { BrowserProps } from './types'
import IconArrowLeft from '@tabler/icons-vue/icons/IconArrowLeft'
import IconLock from '@tabler/icons-vue/icons/IconLock'
import IconRefresh from '@tabler/icons-vue/icons/IconRefresh'
import PCopyButton from '../copy-button/index.vue'

defineOptions({
  name: 'PBrowser',
  inheritAttrs: false,
})

defineProps<BrowserProps>()

const SLOT_CLASS = 'gap-4 min-w-0 flex flex-1 items-center justify-center'
</script>

<template>
  <div
    data-browser
    class="pxd-browser overflow-hidden rounded-md border bg-background-200"
    v-bind="$attrs"
  >
    <div class="py-2.5 px-5 gap-4 md:gap-6 flex justify-between border-b bg-background-100">
      <div :class="[SLOT_CLASS, 'md:first:max-w-35 max-md:first:flex-none first:justify-start']">
        <div class="gap-2 flex items-center">
          <div class="w-3 h-3 rounded-full bg-[#FE5F57]" />
          <div class="w-3 h-3 rounded-full bg-[#FEBB2E]" />
          <div class="w-3 h-3 rounded-full bg-[#26C941]" />
        </div>

        <div class="gap-4 text-sm max-md:hidden flex items-center text-gray-900">
          <IconArrowLeft aria-hidden="true" class="size-em" />
          <IconArrowLeft aria-hidden="true" class="size-em rotate-180" />
          <IconRefresh aria-hidden="true" class="size-em" />
        </div>
      </div>

      <div :class="[SLOT_CLASS, 'shrink-0']">
        <div
          class="lg:max-w-xs ps-2.5 pe-1 py-1 flex w-full items-center justify-between rounded-full border border-gray-400 bg-background-200"
        >
          <IconLock aria-hidden="true" class="text-sm size-em text-foreground-secondary" />

          <div class="ps-1.5 min-w-0 text-xs flex-1 truncate text-center text-gray-1000">
            {{ address }}
          </div>

          <PCopyButton variant="ghost" size="xs" shape="rounded" :content="address" />
        </div>
      </div>

      <div :class="[SLOT_CLASS, 'md:last:max-w-35 max-lg:hidden last:justify-end']" />
    </div>

    <slot />
  </div>
</template>

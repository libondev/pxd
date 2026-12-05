<script lang="ts" setup>
import type { DividerProps } from './types'

defineOptions({
  name: 'PDivider',
  inheritAttrs: false,
})

withDefaults(defineProps<DividerProps>(), {
  direction: 'vertical',
})
</script>

<template>
  <div
    data-divider
    role="divider"
    :aria-orientation="direction"
    class="pxd-divider aria-[orientation=vertical]:h-3 box-border inline-block shrink-0 border-0 border-gray-300 leading-inherit aria-[orientation=horizontal]:w-full aria-[orientation=horizontal]:border-t aria-[orientation=vertical]:border-l aria-[orientation=vertical]:border-gray-500"
    v-bind="$attrs"
  />
</template>

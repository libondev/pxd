<script lang="ts" setup>
import type { ReasoningProps } from './types'
import IconBrain from '@tabler/icons-vue/icons/IconBrain'
import PDisclosure from '../disclosure/index.vue'
import PShimmerText from '../shimmer-text/index.vue'

defineOptions({
  name: 'PReasoning',
  inheritAttrs: false,
})

withDefaults(defineProps<ReasoningProps>(), {
  variant: 'default',
  streaming: true,
  expand: true,
})
</script>

<template>
  <PDisclosure
    data-reasoning
    class="pxd-reasoning"
    :variant="variant"
    :expand="expand"
    summary-class="pxd-reasoning--trigger"
    unmount
    v-bind="$attrs"
  >
    <template #header>
      <IconBrain aria-hidden="true" class="size-em shrink-0" />

      <PShimmerText :variant="shimmerVariant" class="pxd-reasoning--title" :animated="streaming">
        {{ heading }}
      </PShimmerText>
    </template>

    <template #default="{ contentClass }">
      <div
        class="pxd-reasoning--content text-sm whitespace-normal text-foreground-secondary"
        :class="contentClass"
      >
        <slot />
      </div>
    </template>
  </PDisclosure>
</template>

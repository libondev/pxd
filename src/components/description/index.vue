<script lang="ts" setup>
import type { DescriptionProps } from './types'
import IconInfoSmall from '@tabler/icons-vue/icons/IconInfoSmall'
import PTooltip from '../tooltip/index.vue'

defineOptions({
  name: 'PDescription',
  inheritAttrs: false,
})

defineProps<DescriptionProps>()
</script>

<template>
  <dl data-description class="pxd-description" v-bind="$attrs">
    <dt
      class="pxd-description--title gap-1 text-sm mbe-1.5 flex items-center leading-none text-nowrap text-foreground-secondary capitalize"
    >
      <slot name="heading">
        {{ heading }}
      </slot>

      <PTooltip v-if="tooltip" :content="tooltip">
        <IconInfoSmall aria-hidden="true" class="text-base size-em scale-125" />
      </PTooltip>
    </dt>
    <dd
      v-if="description || $slots.description"
      class="pxd-description--description text-sm font-medium leading-4 text-foreground empty:hidden"
    >
      <slot name="description">
        {{ description }}
      </slot>
    </dd>
  </dl>
</template>

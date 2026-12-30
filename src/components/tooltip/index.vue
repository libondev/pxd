<script lang="ts" setup>
import type { TooltipProps } from './types'
import { computed } from 'vue'
import {
  TOOLTIP_VARIANTS,
  TOOLTIP_CONTENT_CLASS,
  TOOLTIP_WRAPPER_CLASS,
} from '../../constants/tooltip-variants.js'
import { getFallbackValue } from '../../utils/helper.js'
import { isTouchDevice } from '../../utils/is.js'
import PPopover from '../popover/index.vue'

defineOptions({
  name: 'PTooltip',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<TooltipProps>(), {
  variant: 'default',
  position: 'top',
  showDelay: 300,
  hideDelay: 300,
})

const computedVariant = computed(() => getFallbackValue(props.variant, TOOLTIP_VARIANTS))

const isDisabled = computed(() => {
  return props.disabled || (props.desktopOnly && isTouchDevice())
})

const contentClassComputed = computed(() => {
  const classes = [
    'px-2.5 py-2',
    TOOLTIP_CONTENT_CLASS,
    computedVariant.value.base,
    props.contentClass,
  ]

  return classes
})
</script>

<template>
  <PPopover
    data-tooltip
    show-arrow
    class="pxd-tooltip"
    :trigger="['hover', 'focus']"
    content-role="tooltip"
    :data-variant="variant"
    :position="position"
    :disabled="isDisabled"
    :show-delay="showDelay"
    :hide-delay="hideDelay"
    :wrapper-class="TOOLTIP_WRAPPER_CLASS"
    :arrow-color="computedVariant.bg"
    :content-class="contentClassComputed"
    :interactive="false"
    v-bind="$attrs"
    :agent="false"
  >
    <slot />

    <template #content="{ activeTrigger, activeTriggerIndex }">
      <slot
        name="content"
        :active-trigger="activeTrigger"
        :active-trigger-index="activeTriggerIndex"
      >
        {{ content }}
      </slot>
    </template>
  </PPopover>
</template>

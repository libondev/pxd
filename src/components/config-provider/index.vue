<script lang="ts" setup>
import type { ComponentAs } from '../../types/shared/props'
import type { ConfigProviderProps } from './types'
import { computed, onBeforeUnmount, watch } from 'vue'
import { useMotionReduced } from '../../composables/use-motion-reduced.js'
import { provideConfigProvider } from '../../contexts/config-provider.js'
import enUS from '../../locales/en-us.js'
import { NOOP } from '../../utils/event.js'
import { isServer } from '../../utils/is.js'
import { mergeDeep } from '../../utils/merge.js'

interface Props extends ConfigProviderProps {
  as?: ComponentAs
}

defineOptions({
  name: 'PConfigProvider',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<Props>(), {
  as: 'div',
  size: 'md',
  locale: () => enUS,
  enterMotion: true,
  leaveMotion: true,
})

const locale = computed(() => mergeDeep(enUS, props.locale))
const motionReduced = useMotionReduced()

function removeMotionReducedAttr() {
  document.documentElement.removeAttribute('data-motion-reduced')
}

if (!isServer()) {
  watch(
    motionReduced,
    (v) => {
      if (v) {
        document.documentElement.setAttribute('data-motion-reduced', '')
      } else {
        removeMotionReducedAttr()
      }
    },
    { immediate: true },
  )
}

provideConfigProvider({
  get size() {
    return props.size
  },
  get locale() {
    return locale.value
  },
  get enterMotion() {
    return props.enterMotion
  },
  get leaveMotion() {
    return props.leaveMotion
  },
})

onBeforeUnmount(() => {
  removeMotionReducedAttr()
})
</script>

<template>
  <Component
    data-config-provider
    :is="as"
    class="pxd-config-provider h-inherit"
    @touchstart="NOOP"
    v-bind="$attrs"
  >
    <slot />
  </Component>
</template>

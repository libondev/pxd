<script lang="ts" setup>
import type { ThemeSwitcherEmits } from './types'
import IconDeviceDesktop from '@tabler/icons-vue/icons/IconDeviceDesktop'
import IconMoon from '@tabler/icons-vue/icons/IconMoon'
import IconSun from '@tabler/icons-vue/icons/IconSun'
import { computed, watch } from 'vue'
import { changeDetailsFor } from '../../composables/_internal/use-change-details.js'
import { useColorScheme } from '../../composables/use-color-scheme.js'
import PButton from '../button/index.vue'

defineOptions({
  name: 'PThemeSwitcher',
  inheritAttrs: false,
})

const emits = defineEmits<ThemeSwitcherEmits>()

let manualToggle = false

const { colorScheme, isDark, toggleDarkMode } = useColorScheme({
  syncStatus: true,
})

const renderIcon = computed(() => {
  if (colorScheme.value === 'auto') {
    return IconDeviceDesktop
  }

  return isDark.value ? IconMoon : IconSun
})

function onToggleClick() {
  manualToggle = true

  try {
    toggleDarkMode()
  } finally {
    manualToggle = false
  }
}

watch(
  () => colorScheme.value,
  (newVal) => {
    emits('toggle', newVal)
  },
  { flush: 'sync' },
)

watch(
  [isDark, colorScheme],
  ([dark, scheme], [previousDark, previousScheme]) => {
    if (dark === previousDark) {
      return
    }

    const reason = scheme === previousScheme ? 'system' : manualToggle ? 'trigger-press' : 'sync'

    emits('change', dark ? 'dark' : 'light', changeDetailsFor({ reason }))
  },
  { flush: 'sync' },
)
</script>

<template>
  <PButton
    icon-only
    data-theme-switcher
    aria-label="Toggle color mode"
    class="pxd-theme-switcher"
    v-bind="$attrs"
    @click="onToggleClick"
  >
    <span class="grid shrink-0">
      <Component :is="renderIcon" class="col-start-1 row-start-1 size-em" />
    </span>
  </PButton>
</template>

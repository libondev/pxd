<script lang="ts" setup>
import type { ThemeSwitcherEmits } from './types'
import IconDeviceDesktop from '@tabler/icons-vue/icons/IconDeviceDesktop'
import IconMoon from '@tabler/icons-vue/icons/IconMoon'
import IconSun from '@tabler/icons-vue/icons/IconSun'
import { computed, watch } from 'vue'
import { useColorScheme } from '../../composables/use-color-scheme.js'
import PButton from '../button/index.vue'

defineOptions({
  name: 'PThemeSwitcher',
  inheritAttrs: false,
})

const emits = defineEmits<ThemeSwitcherEmits>()

const { colorScheme, isDark, toggleDarkMode } = useColorScheme({
  syncStatus: true,
})

const renderIcon = computed(() => {
  if (colorScheme.value === 'auto') {
    return IconDeviceDesktop
  }

  return isDark.value ? IconMoon : IconSun
})

watch(
  () => colorScheme.value,
  (newVal) => {
    emits('toggle', newVal)
  },
)
</script>

<template>
  <PButton
    icon-only
    data-theme-switcher
    aria-label="Toggle color mode"
    class="pxd-theme-switcher"
    v-bind="$attrs"
    @click="toggleDarkMode()"
  >
    <span class="grid shrink-0">
      <Component :is="renderIcon" class="col-start-1 row-start-1 size-em" />
    </span>
  </PButton>
</template>

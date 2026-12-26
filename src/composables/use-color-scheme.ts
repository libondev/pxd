import { computed, onScopeDispose, shallowRef, watchEffect } from 'vue'
import { cachedOn } from '../utils/event.js'
import { getUniqueId } from '../utils/helper.js'
import { isServer } from '../utils/is.js'
import { PRESET_MEDIA_QUERIES, useMediaQuery } from './use-media-query.js'

export type ColorScheme = 'light' | 'dark'
export type ColorPreference = ColorScheme | 'auto' | 'inverted'

interface Options {
  syncStatus?: boolean
}

interface Subscriber {
  id: number | string
  mode: ColorPreference
}

const SCHEME_CYCLE: Record<ColorPreference, ColorPreference> = {
  auto: 'inverted',
  inverted: 'auto',
  light: 'auto',
  dark: 'auto',
}

export function useColorScheme(options: Options = {}) {
  const uniqueId = getUniqueId()
  const EVENT_NAME = '#toggle-color-scheme'
  const STORAGE_KEY = 'pxd.color-scheme'

  const colorScheme = shallowRef<ColorPreference>('auto')
  const preferredDark = useMediaQuery(PRESET_MEDIA_QUERIES.COLOR_SCHEME_DARK)

  let disableTransitionStyleEl: HTMLStyleElement | null = null
  const DISABLE_TRANSITION_CSS = `*,*::before,*::after{transition:none!important}`

  const isDark = computed(() => {
    if (colorScheme.value === 'dark') {
      return true
    }
    if (colorScheme.value === 'light') {
      return false
    }
    if (colorScheme.value === 'inverted') {
      return !preferredDark.value
    }
    return preferredDark.value
  })

  function updateStorages() {
    localStorage.setItem(STORAGE_KEY, colorScheme.value)
  }

  function createDisableTransitionStyle() {
    if (!disableTransitionStyleEl) {
      const styleEl = document.createElement('style')
      styleEl.appendChild(document.createTextNode(DISABLE_TRANSITION_CSS))
      disableTransitionStyleEl = styleEl
    }

    if (disableTransitionStyleEl.parentElement !== document.head) {
      document.head.appendChild(disableTransitionStyleEl)
    }
  }

  function removeDisableTransitionStyle() {
    // Read a computed style while transitions are disabled so the theme swap commits in one
    // recalc; removing the style afterwards cannot animate a change that already landed.
    getComputedStyle(document.documentElement).getPropertyValue('color')

    if (disableTransitionStyleEl?.parentElement === document.head) {
      document.head.removeChild(disableTransitionStyleEl)
    }
  }

  function cleanupStyleElements() {
    if (disableTransitionStyleEl?.parentElement === document.head) {
      document.head.removeChild(disableTransitionStyleEl)
    }

    disableTransitionStyleEl = null
  }

  function toggleDarkMode(mode?: ColorPreference) {
    createDisableTransitionStyle()

    colorScheme.value = mode ?? SCHEME_CYCLE[colorScheme.value]

    updateStorages()
    removeDisableTransitionStyle()

    // Keep all theme-switcher components internally in sync.
    if (options.syncStatus) {
      const payload = { id: uniqueId, mode: colorScheme.value }

      window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: payload }))
    }
  }

  function onToggleModeType({ detail }: CustomEvent<Subscriber>) {
    if (detail.id === uniqueId) {
      return
    }

    colorScheme.value = detail.mode
  }

  if (!isServer()) {
    const stored = localStorage.getItem(STORAGE_KEY)

    if (stored === 'dark' || stored === 'light' || stored === 'inverted' || stored === 'auto') {
      colorScheme.value = stored as ColorPreference
      updateStorages()
    }

    // Sync so sync watchers in theme switchers emit their change with the class already applied
    const stopEffect = watchEffect(
      () => {
        const htmlEl = document.documentElement

        if (isDark.value) {
          htmlEl.classList.add('dark')
        } else {
          htmlEl.classList.remove('dark')
        }
      },
      { flush: 'sync' },
    )

    let unbindSubscriber = () => {}

    if (options.syncStatus) {
      unbindSubscriber = cachedOn(window, EVENT_NAME, onToggleModeType)
    }

    onScopeDispose(() => {
      stopEffect()
      unbindSubscriber()
      cleanupStyleElements()
    })
  }

  return {
    isDark,
    colorScheme,
    toggleDarkMode,
  }
}

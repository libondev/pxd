<script lang="ts" setup>
import type { ListKeyboardMap } from '../../composables/_internal/use-list-keyboard-controller'
import type { ComponentValue } from '../../types/shared/props'
import type { TabsEmits, TabsProps, TabsOption } from './types'
import IconChevronRight from '@tabler/icons-vue/icons/IconChevronRight'
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, useSlots, watch } from 'vue'
import { optionItems } from '../../agent/items.js'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { useListKeyboardController } from '../../composables/_internal/use-list-keyboard-controller.js'
import { useListNavigation } from '../../composables/_internal/use-list-navigation.js'
import { useModelCommit } from '../../composables/_internal/use-model-commit.js'
import { useConfigProvider } from '../../contexts/config-provider.js'
import { getUniqueId } from '../../utils/helper.js'
import { PSlotRender } from '../_internal/slot-render.js'

defineOptions({
  name: 'PTabs',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<TabsProps>(), {
  variant: 'default',
  direction: 'horizontal',
  options: () => [],
})
const emits = defineEmits<TabsEmits>()

const BORDER_WIDTH = 2
const SCROLL_EPSILON = 2
const uid = getUniqueId('pxd-tabs')
let resizeObserver: ResizeObserver | null = null
const tabRefs = new Map<ComponentValue, HTMLElement>()
const tabCallbacks = new WeakMap<
  TabsOption,
  {
    setRef: (el: unknown) => void
    label: () => ReturnType<typeof renderLabel>
    item: () => ReturnType<typeof renderItem>
  }
>()

const scrollRef = shallowRef<HTMLElement>()
const innerNavRef = shallowRef<HTMLElement>()
const overflowing = shallowRef(false)
const canScrollLeft = shallowRef(false)
const canScrollRight = shallowRef(false)
/**
 * Values whose panel was already activated. Kept as a plain array because
 * reactive collections are banned here, and pruned so dynamic option lists
 * cannot grow it without bound.
 */
const activatedValues = shallowRef<ComponentValue[]>([])
const rootRef = shallowRef<HTMLElement>()

const optionValues = computed(() => props.options.map((option) => option.value))
const isVertical = computed(() => props.direction === 'vertical')

/** Uncontrolled fallback: a bound `modelValue` always wins. */
const { modelValue: activeValue, commit } = useModelCommit(props, emits, {
  defaultValue: () => props.defaultValue,
})
const configProvider = useConfigProvider()
const slots = useSlots()
/** Roving tabindex: arrow keys move focus and activate, matching the APG tabs pattern. */
const navigation = useListNavigation({
  count: () => props.options.length,
  isDisabled: (index) => !!props.options[index]?.disabled,
  scrollToIndex: (index) => focusTab(index),
})

const { onKeydown: onNavKeydown } = useListKeyboardController({
  keymap: (): ListKeyboardMap =>
    props.direction === 'vertical'
      ? {
          ArrowDown: 'next',
          ArrowUp: 'previous',
          Home: 'first',
          End: 'last',
        }
      : {
          ArrowRight: 'next',
          ArrowLeft: 'previous',
          Home: 'first',
          End: 'last',
        },
  onCommand: (command) => {
    if (!navigation.dispatch(command)) {
      return false
    }

    const option = props.options[navigation.activeIndex.value]

    if (option) {
      select(option.value)
    }

    return true
  },
})

useAgentNode({
  name: 'tabs',
  closed: true,
  items: () => optionItems(props.options, activeValue.value),
  el: () => rootRef.value,
  state: () => ({ value: activeValue.value }),
  actions: {
    setValue: (value: ComponentValue) => select(value),
  },
})

function tabId(index: number) {
  return `${uid}-tab-${index}`
}

function panelId(index: number) {
  return `${uid}-panel-${index}`
}

function setTabRef(value: ComponentValue, el: unknown) {
  if (el instanceof HTMLElement) {
    tabRefs.set(value, el)
  } else {
    tabRefs.delete(value)
  }
}

function isActiveOption(option: TabsOption) {
  return activeValue.value === option.value
}

function select(value: ComponentValue) {
  const option = props.options.find((entry) => entry.value === value)

  if (!option || option.disabled || isActiveOption(option)) {
    return
  }

  activeValue.value = value
  commit(value, { reason: 'item-press' })
}
function isActivated(option: TabsOption) {
  return isActiveOption(option) || activatedValues.value.includes(option.value)
}

function renderLabel(option: TabsOption) {
  return slots.label?.({ active: isActiveOption(option), option })
}

function renderItem(option: TabsOption) {
  return slots.item?.({ active: isActiveOption(option), option })
}

function getTabCallbacks(option: TabsOption) {
  let callbacks = tabCallbacks.get(option)

  if (!callbacks) {
    callbacks = {
      setRef: (el: unknown) => setTabRef(option.value, el),
      label: () => renderLabel(option),
      item: () => renderItem(option),
    }
    tabCallbacks.set(option, callbacks)
  }

  return callbacks
}

function updateScrollState() {
  const el = scrollRef.value

  if (!el) {
    overflowing.value = false
    canScrollLeft.value = false
    canScrollRight.value = false

    return
  }

  const scroll = isVertical.value ? el.scrollTop : el.scrollLeft
  const size = isVertical.value ? el.clientHeight : el.clientWidth
  const total = isVertical.value ? el.scrollHeight : el.scrollWidth

  overflowing.value = total > size + BORDER_WIDTH
  canScrollLeft.value = scroll > SCROLL_EPSILON
  canScrollRight.value = scroll + size < total - SCROLL_EPSILON
}

function scrollTabs(direction: 'prev' | 'next') {
  const el = scrollRef.value

  if (!el) {
    return
  }

  const size = isVertical.value ? el.clientHeight : el.clientWidth
  const delta = Math.max(Math.floor(size * 0.65), 96)
  const offset = direction === 'next' ? delta : -delta

  el.scrollBy(
    isVertical.value ? { top: offset, behavior: 'smooth' } : { left: offset, behavior: 'smooth' },
  )
}

function scrollActiveTabIntoView() {
  const wrap = scrollRef.value
  const nav = innerNavRef.value

  if (!wrap || !nav || !overflowing.value) {
    return
  }

  const selectedValue = activeValue.value
  const active = selectedValue === undefined ? undefined : tabRefs.get(selectedValue)

  if (!active) {
    return
  }

  const wrapRect = wrap.getBoundingClientRect()
  const tabRect = active.getBoundingClientRect()

  if (isVertical.value) {
    if (tabRect.top < wrapRect.top) {
      wrap.scrollBy({
        top: tabRect.top - wrapRect.top - SCROLL_EPSILON,
        behavior: 'smooth',
      })
    } else if (tabRect.bottom > wrapRect.bottom) {
      wrap.scrollBy({
        top: tabRect.bottom - wrapRect.bottom + SCROLL_EPSILON,
        behavior: 'smooth',
      })
    }

    return
  }

  if (tabRect.left < wrapRect.left) {
    wrap.scrollBy({
      left: tabRect.left - wrapRect.left - SCROLL_EPSILON,
      behavior: 'smooth',
    })
  } else if (tabRect.right > wrapRect.right) {
    wrap.scrollBy({
      left: tabRect.right - wrapRect.right + SCROLL_EPSILON,
      behavior: 'smooth',
    })
  }
}

function refreshScroll() {
  updateScrollState()
  scrollActiveTabIntoView()
}

function focusTab(index: number) {
  const option = props.options[index]

  if (option) {
    tabRefs.get(option.value)?.focus()
  }
}
function teardownScrollObservers() {
  resizeObserver?.disconnect()
  resizeObserver = null
}

function setupScrollObservers() {
  teardownScrollObservers()

  const scrollEl = scrollRef.value
  const navEl = innerNavRef.value

  if (typeof ResizeObserver === 'undefined' || !scrollEl) {
    refreshScroll()

    return
  }

  resizeObserver = new ResizeObserver(() => {
    updateScrollState()
  })
  resizeObserver.observe(scrollEl)

  if (navEl) {
    resizeObserver.observe(navEl)
  }

  refreshScroll()
}

watch(
  activeValue,
  (value) => {
    if (value !== undefined && !activatedValues.value.includes(value)) {
      activatedValues.value = [...activatedValues.value, value]
    }
  },
  { immediate: true, flush: 'sync' },
)

watch(
  () => optionValues.value.join('\u0000'),
  () => {
    const values = optionValues.value
    const kept = activatedValues.value.filter((value) => values.includes(value))

    if (kept.length !== activatedValues.value.length) {
      activatedValues.value = kept
    }

    nextTick(refreshScroll)
  },
)
watch(
  () => props.options.length,
  () => {
    nextTick(setupScrollObservers)
  },
  { flush: 'post' },
)

watch(
  isVertical,
  () => {
    nextTick(setupScrollObservers)
  },
  { flush: 'post' },
)

watch(
  activeValue,
  async () => {
    await nextTick()

    refreshScroll()
  },
  { flush: 'post' },
)

watch(
  [activeValue, () => props.options.length],
  () => {
    const index = props.options.findIndex((option) => isActiveOption(option))

    if (index >= 0) {
      navigation.setActiveIndex(index)
    }
  },
  { immediate: true, flush: 'post' },
)

onMounted(() => {
  nextTick(setupScrollObservers)
})

onBeforeUnmount(() => {
  teardownScrollObservers()
})
</script>

<template>
  <div
    ref="rootRef"
    data-tabs
    class="pxd-tabs"
    :class="isVertical ? 'gap-4 flex items-stretch' : ''"
    :data-variant="variant"
    :data-direction="direction"
    v-bind="$attrs"
  >
    <div
      class="pxd-tabs--header min-w-0 text-sm relative flex items-stretch"
      :class="isVertical ? 'shrink-0 flex-col' : ''"
      :data-variant="variant"
      :data-direction="direction"
    >
      <button
        v-if="overflowing"
        type="button"
        class="pxd-tabs--arrow px-1.5 inline-flex shrink-0 items-center justify-center self-stretch border-border text-foreground-secondary self-focus-ring outline-none hover:text-foreground enabled:cursor-pointer disabled:pointer-events-none disabled:border-transparent disabled:opacity-35 motion-safe:transition-colors"
        :class="isVertical ? 'border-b' : 'border-r'"
        :disabled="!canScrollLeft"
        :aria-label="configProvider.locale.tabs.scrollPrev"
        @click="scrollTabs('prev')"
      >
        <IconChevronRight
          class="size-em"
          :class="isVertical ? '-rotate-90' : 'rotate-180'"
          aria-hidden="true"
        />
      </button>

      <div
        ref="scrollRef"
        class="pxd-tabs--scroll min-h-0 min-w-0 scrollbar-none flex-1"
        :class="
          isVertical
            ? 'overflow-y-auto overscroll-y-contain'
            : 'overflow-x-auto overscroll-x-contain'
        "
        @scroll.passive="updateScrollState"
      >
        <div
          ref="innerNavRef"
          role="tablist"
          class="pxd-tabs--nav inline-flex flex-nowrap"
          :class="isVertical ? 'flex-col' : ''"
          :aria-orientation="direction"
          @keydown="onNavKeydown"
        >
          <button
            v-for="(option, index) in options"
            :key="option.value"
            type="button"
            role="tab"
            :ref="getTabCallbacks(option).setRef"
            :id="tabId(index)"
            :disabled="option.disabled"
            :tabindex="isActiveOption(option) ? 0 : -1"
            :aria-controls="panelId(index)"
            :aria-selected="isActiveOption(option)"
            class="pxd-tabs--nav-item flex cursor-pointer items-center self-focus-ring outline-none enabled:hover:text-foreground disabled:cursor-not-allowed disabled:text-foreground-secondary motion-safe:transition-colors"
            :class="isVertical ? 'justify-start' : 'justify-center'"
            @click="select(option.value)"
          >
            <PSlotRender v-if="slots.label" :render="getTabCallbacks(option).label" />
            <template v-else>
              {{ option.label }}
            </template>
          </button>
        </div>
      </div>

      <button
        v-if="overflowing"
        type="button"
        class="pxd-tabs--arrow px-1.5 inline-flex shrink-0 items-center justify-center self-stretch border-border text-foreground-secondary self-focus-ring outline-none hover:text-foreground enabled:cursor-pointer disabled:pointer-events-none disabled:border-transparent disabled:opacity-35 motion-safe:transition-colors"
        :class="isVertical ? 'border-t' : 'border-l'"
        :disabled="!canScrollRight"
        :aria-label="configProvider.locale.tabs.scrollNext"
        @click="scrollTabs('next')"
      >
        <IconChevronRight
          class="size-em"
          :class="isVertical ? 'rotate-90' : ''"
          aria-hidden="true"
        />
      </button>
    </div>

    <div class="pxd-tabs--content" :class="isVertical ? 'min-w-0 flex-1' : ''">
      <div
        v-for="(option, index) in options"
        :key="option.value"
        :id="panelId(index)"
        role="tabpanel"
        :aria-labelledby="tabId(index)"
        :hidden="!isActiveOption(option)"
        class="pxd-tabs--panel"
      >
        <KeepAlive v-if="keepAlive">
          <PSlotRender v-if="isActivated(option)" :render="getTabCallbacks(option).item" />
        </KeepAlive>
        <PSlotRender v-else-if="isActiveOption(option)" :render="getTabCallbacks(option).item" />
      </div>
    </div>
  </div>
</template>
<style lang="postcss">
.pxd-tabs .pxd-tabs--nav-item:focus-visible {
  outline-offset: -2px;
}

.pxd-tabs--header {
  &[data-variant='default'] {
    padding-bottom: 1px;
    box-shadow: 0 -1px 0 0 var(--color-border) inset;

    & + .pxd-tabs--content {
      padding-top: 0.75rem;
    }

    .pxd-tabs--scroll {
      margin-bottom: -1px;
    }

    .pxd-tabs--nav {
      gap: 1.5rem;
    }

    .pxd-tabs--nav-item {
      border-bottom: 0.125rem solid transparent;
      padding: 0.875rem 0.375rem;

      &:not(:disabled) {
        color: var(--color-gray-900);
      }

      &[aria-selected='true'] {
        border-color: currentColor;
        color: var(--color-primary);
      }
    }
  }

  &[data-variant='secondary'] {
    & + .pxd-tabs--content {
      padding-top: 0.5rem;
    }

    .pxd-tabs--nav {
      gap: 0.5rem;
    }

    .pxd-tabs--nav-item {
      height: 1.5rem;
      padding: 0 0.375rem;
      border-radius: var(--radius-md);
      font-size: 0.75rem;
      background-color: var(--color-gray-alpha-200);

      &:disabled {
        background-color: var(--color-gray-100);
      }

      &[aria-selected='true'] {
        background-color: var(--color-primary);
        color: var(--color-gray-100);
      }
    }
  }

  &[data-variant='segmented'] {
    padding: 0.25rem;
    width: max-content;
    border-radius: var(--radius-md);
    background-color: var(--color-gray-alpha-200);
    color: var(--color-gray-800);

    & + .pxd-tabs--content {
      padding-top: 0.75rem;
    }

    .pxd-tabs--arrow {
      border-width: 0;
    }

    .pxd-tabs--nav {
      gap: 0.25rem;
    }

    .pxd-tabs--nav-item {
      height: 1.5rem;
      padding: 0 0.5rem;
      border-radius: var(--radius-sm);

      &:hover {
        color: var(--color-foreground);
      }

      &:disabled {
        color: var(--color-gray-500);
      }

      &[aria-selected='true'] {
        background-color: var(--color-background-100);
        color: var(--color-foreground);
        box-shadow: var(--shadow-small);
      }
    }
  }

  &[data-direction='vertical'] {
    padding-bottom: 0;

    & + .pxd-tabs--content {
      padding-top: 0;
    }

    .pxd-tabs--nav {
      width: 100%;
    }
  }

  &[data-variant='default'][data-direction='vertical'] {
    border-inline-end: 1px solid var(--color-border);
    box-shadow: none;

    .pxd-tabs--nav {
      gap: 0.25rem;
    }

    .pxd-tabs--nav-item {
      border-bottom: 0;
      border-inline-start: 0.125rem solid transparent;
      padding: 0.5rem 0.75rem;

      &[aria-selected='true'] {
        border-color: currentColor;
      }
    }
  }
}
</style>

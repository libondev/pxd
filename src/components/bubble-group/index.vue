<script lang="ts" setup>
import type { VirtualListScrollSource } from '../../composables/use-virtual-list.js'
import type { BubbleGroupProps } from './types'
import type { CSSProperties } from 'vue'
import { computed, onMounted, onScopeDispose, shallowRef } from 'vue'
import { useResizeObserver } from '../../composables/use-resize-observer.js'
import { useVirtualList } from '../../composables/use-virtual-list.js'
import { cachedOn, throttleByRaf } from '../../utils/event.js'
import PBackTop from '../back-top/index.vue'
import PStickToBottom from '../stick-to-bottom/index.vue'

defineOptions({
  name: 'PBubbleGroup',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<BubbleGroupProps>(), {
  fader: true,
})

const ITEM_STYLE_CACHE_LIMIT = 512
const itemStyles = new Map<number, CSSProperties>()
let domBase: number | null = null
let domOffsets: (number | undefined)[] = []
let domRowCount = 0
let stopScroll: (() => void) | null = null
const bumpScroll = throttleByRaf(bumpScrollVersion)
const scheduleInvalidateDomOffsets = throttleByRaf(invalidateDomOffsets)

const stickRef = shallowRef<InstanceType<typeof PStickToBottom>>()
const itemsRef = shallowRef<HTMLElement>()
const scrollVersion = shallowRef(0)
const isVirtual = computed(() => props.virtual === true && !!props.data)

const {
  totalSize,
  virtualItems,
  measureElement,
  scrollSource: virtualScrollSource,
} = useVirtualList(() => stickRef.value?.containerRef ?? null, {
  enabled: () => isVirtual.value,
  get dataKey() {
    return props.dataKey
  },
  get items() {
    return props.data
  },
  get itemSize() {
    return props.itemSize
  },
  get overScan() {
    return props.overScan
  },
  growSizer: (height) => {
    const root = stickRef.value?.$el as HTMLElement | undefined
    root?.style.setProperty('--bubble-group-height', `${height}px`)
  },
  // The content's height comes from the measured total, so the grow is not a node the stick can
  // see: its size is only final once the render that applies it has landed.
  onGeometryChange: () => stickRef.value?.stickIfNeeded(),
})

const scrollSource: VirtualListScrollSource = {
  getOffsetForIndex(index) {
    return isVirtual.value ? virtualScrollSource.getOffsetForIndex(index) : getDomOffset(index)
  },
  getScrollOffset() {
    if (isVirtual.value) {
      return virtualScrollSource.getScrollOffset()
    }

    void scrollVersion.value

    return getContainer()?.scrollTop ?? null
  },
  getMaxScrollOffset() {
    if (isVirtual.value) {
      return virtualScrollSource.getMaxScrollOffset()
    }

    void scrollVersion.value

    const container = getContainer()

    return container ? Math.max(0, container.scrollHeight - container.clientHeight) : 0
  },
  scrollToIndex(index) {
    if (isVirtual.value) {
      virtualScrollSource.scrollToIndex(index, { behavior: 'instant' })
      stickRef.value?.update()

      return
    }

    const offset = getDomOffset(index)
    const container = getContainer()

    if (offset == null || !container) {
      return
    }

    container.scrollTo({ top: Math.max(0, offset), behavior: 'instant' })
    stickRef.value?.update()
  },
}

const contentStyle = computed(() => {
  if (!isVirtual.value) {
    return undefined
  }

  return {
    '--bubble-group-height': `${totalSize.value}px`,
  }
})

useResizeObserver(
  () => (isVirtual.value ? null : (itemsRef.value ?? null)),
  scheduleInvalidateDomOffsets,
)

function bumpScrollVersion() {
  if (isVirtual.value) {
    return
  }

  scrollVersion.value++
}

function invalidateDomOffsets() {
  if (isVirtual.value) {
    return
  }

  domBase = null
  domOffsets = []
  domRowCount = 0
  scrollVersion.value++
}

function getItemStyle(start: number): CSSProperties {
  let style = itemStyles.get(start)

  if (!style) {
    if (itemStyles.size >= ITEM_STYLE_CACHE_LIMIT) {
      itemStyles.clear()
    }

    // `top`, not a translate: a transform above a row pins its `position: sticky` children to the
    // row's own offset instead of the scrollport.
    style = { top: `${start}px` }
    itemStyles.set(start, style)
  }

  return style
}

function getDataItemKey(item: any, index: number) {
  return (props.dataKey ? item[props.dataKey] : index) ?? index
}

function getContainer(): HTMLElement | null {
  return stickRef.value?.containerRef ?? null
}

function getDomOffset(index: number): number | undefined {
  void scrollVersion.value

  const container = getContainer()
  const content = stickRef.value?.contentRef
  const list = itemsRef.value

  if (!container || !content || !list) {
    return undefined
  }

  const rows = list.children

  if (index < 0 || index >= rows.length) {
    return undefined
  }

  if (domBase === null || domRowCount !== rows.length) {
    domBase =
      content.getBoundingClientRect().top -
      container.getBoundingClientRect().top +
      container.scrollTop +
      content.clientTop
    domOffsets = []
    domRowCount = rows.length
  }

  let offset = domOffsets[index]

  if (offset === undefined) {
    offset = domBase + (rows[index] as HTMLElement).offsetTop
    domOffsets[index] = offset
  }

  return offset
}

onMounted(() => {
  const container = getContainer()

  if (container) {
    stopScroll = cachedOn(container, 'scroll', bumpScroll, { passive: true })
  }

  stickRef.value?.forceStickToBottom()
})

onScopeDispose(() => {
  stopScroll?.()
  stopScroll = null
  bumpScroll.cancel()
  scheduleInvalidateDomOffsets.cancel()
})

defineExpose({
  scrollSource,
  isAtBottom: computed(() => stickRef.value?.isAtBottom ?? true),
  forceStickToBottom: () => stickRef.value?.forceStickToBottom(),
})
</script>

<template>
  <PStickToBottom
    ref="stickRef"
    data-bubble-group
    class="pxd-bubble-group min-h-0 h-full flex-1"
    wrapper-class="overflow-x-hidden pbe-4 scrollbar-gutter-both"
    content-class="pxd-bubble-group--content relative w-full h-(--bubble-group-height)"
    :style="contentStyle"
    :fader="props.fader"
    :anchor="!isVirtual"
    fader-direction="vertical"
    v-bind="$attrs"
  >
    <template v-if="data && virtual">
      <div
        v-for="virtualItem in virtualItems"
        :key="virtualItem.key"
        :ref="measureElement"
        :data-index="virtualItem.index"
        class="pxd-bubble-group--item left-0 absolute w-full"
        :style="getItemStyle(virtualItem.start)"
      >
        <slot name="item" :item="data[virtualItem.index]" :index="virtualItem.index" />
      </div>
    </template>

    <template v-else-if="data">
      <slot name="header" />
      <div ref="itemsRef" class="pxd-bubble-group--items w-full">
        <div
          v-for="(item, index) in data"
          :key="getDataItemKey(item, index)"
          :data-index="index"
          class="pxd-bubble-group--item w-full"
        >
          <slot name="item" :item="item" :index="index" />
        </div>
      </div>
      <slot name="footer" />
    </template>

    <slot v-else />

    <template #action="{ container, forceStickToBottom }">
      <PBackTop
        :scroll-container="container"
        class="bottom-4 shadow-sm left-1/2 z-1 w-max -translate-x-1/2 rounded-full"
        scroll-target="bottom"
        :append-to-body="false"
        scroll-behavior="instant"
        @click="forceStickToBottom"
      />
    </template>
  </PStickToBottom>
</template>

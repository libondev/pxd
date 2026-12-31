<script lang="ts" setup>
import type { ComponentDirection } from '../../types/shared/props'
import type { ScrollAreaEmits, ScrollAreaProps } from './types'
import { computed, onBeforeUnmount, onMounted, shallowRef } from 'vue'
import { useMutationObserver } from '../../composables/use-mutation-observer.js'
import { useResizeObserver } from '../../composables/use-resize-observer.js'
import { getStyle } from '../../utils/dom.js'
import { cachedOff, cachedOn, off, on, raf, throttleByRaf } from '../../utils/event.js'
import PFader from '../fader/index.vue'

interface DragState {
  direction: ComponentDirection
  startClientPos: number
  startThumbPos: number
  appliedClientPos: number
  appliedThumbPos: number
  scrollArea: number
  maxScroll: number
}

interface ScrollPos {
  top: number
  left: number
}

defineOptions({
  name: 'PScrollArea',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<ScrollAreaProps>(), {
  fader: true,
  scrollbar: true,
  bottomThreshold: 16,
})

const emits = defineEmits<ScrollAreaEmits>()

const MIN_THUMB = 30
const reachedEnd: Record<ComponentDirection, boolean> = { horizontal: false, vertical: false }

let drag: DragState | null = null
let lastScrollPos: ScrollPos | null = null
let lastDragClientPos = 0

const scheduleDragMove = throttleByRaf(applyDragPosition)

const wrapperRef = shallowRef<HTMLElement>()
const contentRef = shallowRef<HTMLElement>()

// Equal shallowRef writes do not wake the render effect on every measurement frame.
const isScrollAreaX = shallowRef(false)
const isScrollAreaY = shallowRef(false)
const verticalThumbTop = shallowRef(0)
const horizontalThumbLeft = shallowRef(0)
const verticalThumbHeight = shallowRef(0)
const horizontalThumbWidth = shallowRef(0)
const observedContent = shallowRef<HTMLElement[]>([])

const computedStyle = computed(() => ({
  '--scrollbar-dimension': props.scrollbarDimension,
  '--scrollbar-color': props.scrollbarColor,
  '--scrollbar-hover-color': props.scrollbarHoverColor,
}))

const verticalThumbStyle = computed(() => ({
  height: `${verticalThumbHeight.value}px`,
  transform: `translateY(${verticalThumbTop.value}px)`,
}))

const horizontalThumbStyle = computed(() => ({
  width: `${horizontalThumbWidth.value}px`,
  transform: `translateX(${horizontalThumbLeft.value}px)`,
}))

useResizeObserver(
  () => (props.scrollbar ? [wrapperRef.value, contentRef.value, ...observedContent.value] : []),
  updateScrollbarMetrics,
)

useMutationObserver(
  () => (props.scrollbar ? contentRef.value : undefined),
  (items) => {
    if (items.some((item) => item.entry.type === 'childList')) {
      syncObservedContent()
    }

    updateScrollbarMetrics()
  },
  { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] },
)

function readPadding(el: HTMLElement) {
  const { paddingTop, paddingRight, paddingBottom, paddingLeft } = getStyle(el)

  return {
    x: (Number.parseFloat(paddingLeft) || 0) + (Number.parseFloat(paddingRight) || 0),
    y: (Number.parseFloat(paddingTop) || 0) + (Number.parseFloat(paddingBottom) || 0),
  }
}

function updateScrollbarMetrics() {
  if (!props.scrollbar) {
    return
  }

  const contentEl = contentRef.value

  if (!contentEl || !contentEl.isConnected) {
    return
  }

  const padding = readPadding(contentEl)
  const { clientWidth, clientHeight, scrollWidth, scrollHeight, scrollTop, scrollLeft } = contentEl

  // Track pixels come from the wrapper, ratios from the padding-adjusted content.
  const trackW = wrapperRef.value!.clientWidth
  const trackH = wrapperRef.value!.clientHeight

  const effClientW = Math.max(0, clientWidth - padding.x)
  const effClientH = Math.max(0, clientHeight - padding.y)
  const effScrollW = Math.max(effClientW, scrollWidth - padding.x)
  const effScrollH = Math.max(effClientH, scrollHeight - padding.y)

  isScrollAreaX.value = effScrollW > effClientW
  isScrollAreaY.value = effScrollH > effClientH

  const verticalRatio = effScrollH > 0 ? effClientH / effScrollH : 0
  const horizontalRatio = effScrollW > 0 ? effClientW / effScrollW : 0

  verticalThumbHeight.value = Math.max(Math.round(trackH * verticalRatio), MIN_THUMB)
  horizontalThumbWidth.value = Math.max(Math.round(trackW * horizontalRatio), MIN_THUMB)

  const scrollAreaHeight = Math.max(0, trackH - verticalThumbHeight.value)
  const scrollAreaWidth = Math.max(0, trackW - horizontalThumbWidth.value)
  const maxScrollX = Math.max(1, scrollWidth - clientWidth)
  const maxScrollY = Math.max(1, scrollHeight - clientHeight)

  verticalThumbTop.value = Math.min(1, Math.max(0, scrollTop / maxScrollY)) * scrollAreaHeight
  horizontalThumbLeft.value = Math.min(1, Math.max(0, scrollLeft / maxScrollX)) * scrollAreaWidth

  if (drag) {
    const isVertical = drag.direction === 'vertical'
    const scrollArea = isVertical ? scrollAreaHeight : scrollAreaWidth
    const maxScroll = isVertical ? maxScrollY : maxScrollX

    if (scrollArea !== drag.scrollArea || maxScroll !== drag.maxScroll) {
      drag.startClientPos = drag.appliedClientPos
      drag.startThumbPos = drag.appliedThumbPos
      drag.scrollArea = scrollArea
      drag.maxScroll = maxScroll
    }
  }
}

function checkEnd(
  direction: ComponentDirection,
  curr: number,
  prev: number,
  clientSize: number,
  scrollSize: number,
  ev: Event,
) {
  if (curr === prev) {
    return
  }

  const atEnd = Math.floor(curr + clientSize) >= scrollSize - props.bottomThreshold

  if (atEnd && !reachedEnd[direction]) {
    reachedEnd[direction] = true
    emits('bottom', direction, ev)
    return
  }

  if (!atEnd) {
    reachedEnd[direction] = false
  }
}

function onContainerScroll(ev: Event) {
  emits('scroll', ev)

  if (props.scrollbar && !drag) {
    updateScrollbarMetrics()
  }

  const el = contentRef.value
  if (!el) {
    return
  }

  const pos: ScrollPos = { top: el.scrollTop, left: el.scrollLeft }
  const prev = lastScrollPos
  lastScrollPos = pos

  if (props.loading || !prev) {
    return
  }

  checkEnd('vertical', pos.top, prev.top, el.clientHeight, el.scrollHeight, ev)
  checkEnd('horizontal', pos.left, prev.left, el.clientWidth, el.scrollWidth, ev)
}

function applyDragPosition() {
  if (!drag) {
    return
  }

  const contentEl = contentRef.value
  if (!contentEl) {
    return
  }

  const isVertical = drag.direction === 'vertical'
  const delta = lastDragClientPos - drag.startClientPos
  const thumbPos = Math.max(0, Math.min(drag.scrollArea, drag.startThumbPos + delta))
  const offset = drag.scrollArea > 0 ? (thumbPos / drag.scrollArea) * drag.maxScroll : 0

  drag.appliedThumbPos = thumbPos
  drag.appliedClientPos = drag.startClientPos + (thumbPos - drag.startThumbPos)

  if (isVertical) {
    contentEl.scrollTop = offset
    verticalThumbTop.value = thumbPos
    return
  }

  contentEl.scrollLeft = offset
  horizontalThumbLeft.value = thumbPos
}

function startDrag(direction: ComponentDirection, clientPos: number, thumbPos: number) {
  const contentEl = contentRef.value!
  const isVertical = direction === 'vertical'
  const trackSize = isVertical ? wrapperRef.value!.clientHeight : wrapperRef.value!.clientWidth
  const thumbSize = isVertical ? verticalThumbHeight.value : horizontalThumbWidth.value
  const clientSize = isVertical ? contentEl.clientHeight : contentEl.clientWidth
  const scrollSize = isVertical ? contentEl.scrollHeight : contentEl.scrollWidth

  drag = {
    direction,
    startClientPos: clientPos,
    startThumbPos: thumbPos,
    appliedClientPos: clientPos,
    appliedThumbPos: thumbPos,
    scrollArea: Math.max(0, trackSize - thumbSize),
    maxScroll: Math.max(0, scrollSize - clientSize),
  }
  lastDragClientPos = clientPos
  cachedOn(document, 'mousemove', onDragMove)
  on(document, 'mouseup', onEndDrag)
}

function onDragMove(e: MouseEvent) {
  if (!drag) {
    return
  }

  lastDragClientPos = drag.direction === 'vertical' ? e.clientY : e.clientX
  scheduleDragMove()
}

function onEndDrag(ev: MouseEvent) {
  ev.stopPropagation()

  if (!drag) {
    return
  }

  scheduleDragMove.cancel()
  lastDragClientPos = drag.direction === 'vertical' ? ev.clientY : ev.clientX
  applyDragPosition()
  drag = null
  cachedOff(document, 'mousemove', onDragMove)
  off(document, 'mouseup', onEndDrag)
  raf(updateScrollbarMetrics)
}

function scrollTo(top: number, left: number) {
  if (!contentRef.value) {
    return
  }
  contentRef.value.scrollTo({ top, left, behavior: 'instant' })
}

function syncObservedContent() {
  const contentEl = contentRef.value
  const next = contentEl ? (Array.from(contentEl.children) as HTMLElement[]) : []
  const prev = observedContent.value

  if (prev.length === next.length && prev.every((el, i) => el === next[i])) {
    return
  }

  observedContent.value = next
}

function forceUpdate() {
  syncObservedContent()
  updateScrollbarMetrics()
}

onMounted(() => {
  syncObservedContent()
  raf(updateScrollbarMetrics)
})

onBeforeUnmount(() => {
  scheduleDragMove.cancel()
  cachedOff(document, 'mousemove', onDragMove)
  off(document, 'mouseup', onEndDrag)
})

defineExpose({
  scrollTo,
  forceUpdate,
  contentEl: contentRef,
})
</script>

<template>
  <div
    data-scroll-area
    ref="wrapperRef"
    class="pxd-scroll-area group/scroll-area relative flex flex-col overflow-hidden hover:[--o:1] pointer-fine:[--o:0]"
    :class="wrapperClass"
    :style="computedStyle"
    v-bind="$attrs"
  >
    <div
      ref="contentRef"
      :class="contentClass"
      class="pxd-scroll-area--content relative scrollbar-none h-full max-h-inherit max-w-full flex-1 shrink-0 overflow-scroll intrinsic-size-auto"
      @scroll.passive="onContainerScroll"
    >
      <slot />
    </div>

    <PFader
      v-if="fader"
      :color="faderColor"
      :scroll-target="contentRef"
      :dimension="faderDimension"
      :direction="faderDirection"
      :threshold="bottomThreshold"
    />

    <template v-if="scrollbar">
      <div
        aria-hidden="true"
        class="pxd-scroll-area--scrollbar-x left-0 right-0 bottom-0 absolute touch-none opacity-(--o) delay-1000 select-none group-hover/scroll-area:delay-0 active:opacity-100 motion-safe:transition-opacity"
        :class="{ 'pointer-events-none opacity-0!': !isScrollAreaX }"
      >
        <div
          class="pxd-scroll-area--thumb h-inherit rounded-full group-hover/scroll-area:will-change-transform active:opacity-100 motion-safe:transition-colors"
          :style="horizontalThumbStyle"
          @mousedown.prevent.stop="startDrag('horizontal', $event.clientX, horizontalThumbLeft)"
        />
      </div>

      <div
        aria-hidden="true"
        class="pxd-scroll-area--scrollbar-y top-0 right-0 bottom-0 absolute touch-none opacity-(--o) delay-1000 select-none group-hover/scroll-area:delay-0 active:opacity-100 motion-safe:transition-opacity"
        :class="{ 'pointer-events-none opacity-0!': !isScrollAreaY }"
      >
        <div
          class="pxd-scroll-area--thumb w-inherit rounded-full group-hover/scroll-area:will-change-transform active:opacity-100 motion-safe:transition-colors"
          :style="verticalThumbStyle"
          @mousedown.prevent.stop="startDrag('vertical', $event.clientY, verticalThumbTop)"
        />
      </div>
    </template>
  </div>
</template>

<style>
.pxd-scroll-area--scrollbar-x {
  height: calc(var(--scrollbar-dimension, 6) * 0.0625rem);
}

.pxd-scroll-area--scrollbar-y {
  width: calc(var(--scrollbar-dimension, 6) * 0.0625rem);
}

.pxd-scroll-area--thumb {
  background-color: var(--scrollbar-color, var(--color-gray-alpha-300));
}

.pxd-scroll-area--thumb:hover,
.pxd-scroll-area--thumb:active {
  background-color: var(--scrollbar-hover-color, var(--color-gray-alpha-500));
}
</style>

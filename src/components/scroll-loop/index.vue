<script lang="ts" setup>
import type { ScrollLoopItem, ScrollLoopProps } from './types'
import { computed, onMounted, shallowRef, watch } from 'vue'
import { useResizeObserver } from '../../composables/use-resize-observer.js'
import { isServer } from '../../utils/is.js'

defineOptions({
  name: 'PScrollLoop',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<ScrollLoopProps>(), {
  as: 'div',
  data: () => [],
  direction: 'vertical',
  reverse: false,
  speed: 40,
  pauseOnHover: false,
})

const rootRef = shallowRef<HTMLElement>()
const contentRef = shallowRef<HTMLElement>()
const loopStyle = shallowRef<Record<string, string>>()
const renderedGroups = shallowRef([1])

const isHorizontal = computed(() => props.direction === 'horizontal')
const normalizedSpeed = computed(() => {
  const n = Number(props.speed)
  return Number.isFinite(n) && n > 0 ? n : 40
})

const renderedItems = computed(() => props.data.map((item, index) => ({ item, index })))

useResizeObserver(rootRef, () => {
  applyLoop()
})

useResizeObserver(contentRef, () => {
  applyLoop()
})

function getItemLabel(item: ScrollLoopItem) {
  return typeof item === 'object' && item !== null ? item.label : item
}

function applyLoop() {
  if (isServer()) {
    return
  }

  const root = rootRef.value
  const content = contentRef.value

  if (!root || !content) {
    return
  }

  const viewport = isHorizontal.value ? root.clientWidth : root.clientHeight
  const size = isHorizontal.value ? content.scrollWidth : content.scrollHeight

  if (!viewport || !size) {
    return
  }

  const copies = Math.ceil(viewport / size) + 1

  loopStyle.value = {
    '--scroll-loop-size': `${size}px`,
    '--scroll-loop-duration': `${size / normalizedSpeed.value}s`,
  }

  if (copies > renderedGroups.value.length) {
    renderedGroups.value = Array.from({ length: copies }, (_, index) => index)
  }
}

watch([isHorizontal, normalizedSpeed, () => props.data], applyLoop)

onMounted(applyLoop)
</script>

<template>
  <Component
    :is="as"
    ref="rootRef"
    data-scroll-loop
    class="pxd-scroll-loop"
    :data-direction="direction"
    :data-reverse="reverse ? 'true' : 'false'"
    :data-pause-on-hover="pauseOnHover ? 'true' : 'false'"
    :style="loopStyle"
    v-bind="$attrs"
  >
    <div class="pxd-scroll-loop--track">
      <div
        v-for="groupIndex in renderedGroups"
        :key="groupIndex"
        :ref="
          (el) => {
            if (groupIndex === 1) contentRef = el as HTMLElement
          }
        "
        :class="['pxd-scroll-loop--content', contentClass]"
        :aria-hidden="groupIndex > 0 ? 'true' : undefined"
      >
        <div
          v-for="{ item, index } in renderedItems"
          :key="index"
          class="pxd-scroll-loop--item"
          :data-index="index"
        >
          <slot name="item" :item="item" :index="index">{{ getItemLabel(item) }}</slot>
        </div>
      </div>
    </div>
    <div class="pxd-scroll-loop--fader" aria-hidden="true" />
  </Component>
</template>

<style>
.pxd-scroll-loop {
  --scroll-loop-size: 0px;
  --scroll-loop-duration: 0s;
  --scroll-loop-x: 0;
  --scroll-loop-y: -1;
  --scroll-loop-fader-color: var(--color-background-100);
  --scroll-loop-fader-size: 2rem;

  position: relative;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.pxd-scroll-loop--fader {
  position: absolute;
  inset: 0;
  pointer-events: none;
  border-radius: inherit;
  background: var(--scroll-loop-fader-color);
  mask-image: linear-gradient(
    to bottom,
    black 0,
    transparent var(--scroll-loop-fader-size),
    transparent calc(100% - var(--scroll-loop-fader-size)),
    black 100%
  );
}

.pxd-scroll-loop[data-direction='horizontal'] .pxd-scroll-loop--fader {
  mask-image: linear-gradient(
    to right,
    black 0,
    transparent var(--scroll-loop-fader-size),
    transparent calc(100% - var(--scroll-loop-fader-size)),
    black 100%
  );
}

.pxd-scroll-loop[data-direction='horizontal'] {
  --scroll-loop-x: -1;
  --scroll-loop-y: 0;
}

.pxd-scroll-loop--track {
  display: flex;
  flex: none;
  will-change: transform;
  animation: pxd-scroll-loop var(--scroll-loop-duration) linear infinite;
}

.pxd-scroll-loop[data-direction='horizontal'] .pxd-scroll-loop--track {
  flex-direction: row;
  width: max-content;
}

.pxd-scroll-loop[data-direction='vertical'] .pxd-scroll-loop--track {
  flex-direction: column;
  width: 100%;
}

.pxd-scroll-loop--content {
  flex: none;
}

.pxd-scroll-loop[data-direction='vertical'] .pxd-scroll-loop--content {
  width: 100%;
}

.pxd-scroll-loop[data-reverse='true'] .pxd-scroll-loop--track {
  animation-direction: reverse;
}

.pxd-scroll-loop[data-pause-on-hover='true']:hover .pxd-scroll-loop--track {
  animation-play-state: paused;
}

@media (prefers-reduced-motion: reduce) {
  .pxd-scroll-loop .pxd-scroll-loop--track {
    animation: none;
  }
}

@keyframes pxd-scroll-loop {
  from {
    transform: translate3d(0, 0, 0);
  }

  to {
    transform: translate3d(
      calc(var(--scroll-loop-x) * var(--scroll-loop-size)),
      calc(var(--scroll-loop-y) * var(--scroll-loop-size)),
      0
    );
  }
}
</style>

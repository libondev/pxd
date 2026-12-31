<script lang="ts" setup>
import type { BorderBeamProps } from './types'
import { computed, shallowRef } from 'vue'
import { useIntersectionObserver } from '../../composables/use-intersection-observer.js'
import { useResizeObserver } from '../../composables/use-resize-observer.js'
import { clampValue, toArray } from '../../utils/format.js'

defineOptions({
  name: 'PBorderBeam',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<BorderBeamProps>(), {
  variant: 'glow',
  strength: 1,
  animated: true,
})

const containerRef = shallowRef<HTMLElement>()
const orbitPath = shallowRef('')
const inView = shallowRef(true)
const orbitTarget = computed(() => (props.variant === 'bottom' ? null : containerRef.value))

const computedStyle = computed(() => {
  const style: Record<string, string | number> = {
    '--border-beam-strength': clampValue(props.strength, 0, 1),
  }

  const colors = toArray(props.color)

  if (colors.length > 0) {
    style['--pxd-border-beam-gradient'] = buildGradient(colors)
  }

  if (props.variant !== 'bottom' && orbitPath.value) {
    style['--pxd-border-beam-path'] = orbitPath.value
  }

  return style
})

const target = computed(() => (props.animated ? containerRef.value : undefined))

const observerOptions = computed(() => ({ rootMargin: '64px' }))

useResizeObserver(
  orbitTarget,
  (items) => {
    const item = items[0]

    if (!item) {
      return
    }

    orbitPath.value = buildOrbitPath(item.target, item.entry)
  },
  { box: 'border-box' },
)

const { observer } = useIntersectionObserver(
  target,
  ([{ entry }]) => {
    inView.value = entry.isIntersecting
  },
  observerOptions,
)

const gated = computed(() => !!observer.value)
const offscreen = computed(() => gated.value && !inView.value)

function buildGradient(colors: string[]) {
  if (colors.length === 1) {
    return `linear-gradient(90deg, transparent 0%, ${colors[0]} 22%, ${colors[0]} 78%, transparent 100%)`
  }

  const lastIndex = colors.length - 1
  const stops = colors
    .map((color, index) => {
      const percent = Math.round(18 + (66 * index) / lastIndex)
      return `${color} ${percent}%`
    })
    .join(', ')

  return `linear-gradient(90deg, transparent 0%, ${stops}, transparent 100%)`
}

function buildOrbitPath(el: HTMLElement, entry?: ResizeObserverEntry) {
  const boxSize = entry?.borderBoxSize?.[0]
  const cs = getComputedStyle(el)
  const isVertical = cs.writingMode.startsWith('vertical') || cs.writingMode.startsWith('sideways')
  const w = boxSize ? (isVertical ? boxSize.blockSize : boxSize.inlineSize) : el.offsetWidth
  const h = boxSize ? (isVertical ? boxSize.inlineSize : boxSize.blockSize) : el.offsetHeight

  if (w <= 0 || h <= 0) {
    return ''
  }

  const [tl, tr, br, bl] = [
    parseCornerRadius(cs.borderTopLeftRadius, w, h),
    parseCornerRadius(cs.borderTopRightRadius, w, h),
    parseCornerRadius(cs.borderBottomRightRadius, w, h),
    parseCornerRadius(cs.borderBottomLeftRadius, w, h),
  ] as const

  const scale = Math.min(
    1,
    tl[0] + tr[0] > 0 ? w / (tl[0] + tr[0]) : 1,
    bl[0] + br[0] > 0 ? w / (bl[0] + br[0]) : 1,
    tl[1] + bl[1] > 0 ? h / (tl[1] + bl[1]) : 1,
    tr[1] + br[1] > 0 ? h / (tr[1] + br[1]) : 1,
  )

  const [tlx, tly] = [round(tl[0] * scale), round(tl[1] * scale)]
  const [trx, try_] = [round(tr[0] * scale), round(tr[1] * scale)]
  const [brx, bry] = [round(br[0] * scale), round(br[1] * scale)]
  const [blx, bly] = [round(bl[0] * scale), round(bl[1] * scale)]
  const rw = round(w)
  const rh = round(h)

  const segments = [
    `M ${tlx} 0`,
    lineSegment(tlx, 0, round(rw - trx), 0),
    arcSegment(trx, try_, rw, try_),
    lineSegment(rw, try_, rw, round(rh - bry)),
    arcSegment(brx, bry, round(rw - brx), rh),
    lineSegment(round(rw - brx), rh, blx, rh),
    arcSegment(blx, bly, 0, round(rh - bly)),
    lineSegment(0, round(rh - bly), 0, tly),
    arcSegment(tlx, tly, tlx, 0),
    'Z',
  ].filter(Boolean)

  return `path('${segments.join(' ')}')`
}

function round(value: number) {
  return Math.round(value * 100) / 100
}

function lineSegment(x1: number, y1: number, x2: number, y2: number) {
  if (x1 === x2 && y1 === y2) {
    return ''
  }

  return `L ${x2} ${y2}`
}

function parseCornerRadius(value: string, width: number, height: number): [number, number] {
  const parts = value.trim().split(/\s+/)
  const rx = parseRadiusToken(parts[0], width)
  const ry = parseRadiusToken(parts[1] ?? parts[0], height)

  return [rx, ry]
}

function parseRadiusToken(token: string | undefined, basis: number) {
  if (!token) {
    return 0
  }

  const num = Number.parseFloat(token)

  if (!Number.isFinite(num) || num <= 0) {
    return 0
  }

  return token.endsWith('%') ? (num / 100) * basis : num
}

function arcSegment(rx: number, ry: number, x: number, y: number) {
  if (rx <= 0 || ry <= 0) {
    return ''
  }

  return `A ${rx} ${ry} 0 0 1 ${x} ${y}`
}
</script>

<template>
  <div
    ref="containerRef"
    data-border-beam
    class="pxd-border-beam relative overflow-hidden"
    :data-variant="variant"
    :data-animated="animated"
    :data-offscreen="offscreen ? '' : undefined"
    :data-orbit-ready="orbitPath ? '' : undefined"
    :style="computedStyle"
    v-bind="$attrs"
  >
    <slot />
    <div
      v-if="variant === 'glow'"
      aria-hidden="true"
      class="pxd-border-beam--glow inset-0 pointer-events-none absolute z-1 overflow-hidden rounded-inherit"
    >
      <div class="pxd-border-beam--track inset-0 absolute" />
    </div>
    <div
      aria-hidden="true"
      class="pxd-border-beam--stroke inset-0 pointer-events-none absolute z-2 overflow-hidden rounded-inherit p-px"
    >
      <div class="pxd-border-beam--track inset-0 absolute" />
    </div>
    <div
      v-if="variant !== 'line'"
      aria-hidden="true"
      class="pxd-border-beam--bloom inset-0 pointer-events-none absolute z-3 overflow-hidden rounded-inherit p-px"
    >
      <div class="pxd-border-beam--track inset-0 absolute" />
    </div>
  </div>
</template>

<style lang="postcss">
.pxd-border-beam {
  --pxd-border-beam-duration: 3.6s;
  --pxd-border-beam-bottom-duration: 2.6s;
  --pxd-border-beam-gradient: linear-gradient(
    90deg,
    transparent 0%,
    var(--color-pink-700) 18%,
    var(--color-purple-600) 40%,
    var(--color-blue-600) 64%,
    var(--color-amber-600) 84%,
    transparent 100%
  );
}

.pxd-border-beam--glow,
.pxd-border-beam--stroke,
.pxd-border-beam--bloom {
  opacity: var(--border-beam-strength);
  transition: opacity 0.5s ease;
}

.pxd-border-beam--stroke,
.pxd-border-beam--bloom {
  mask:
    linear-gradient(#fff 0 0) content-box,
    linear-gradient(#fff 0 0);
  mask-composite: exclude;
}

.pxd-border-beam--glow {
  mask-image:
    linear-gradient(
      white 0%,
      rgba(255, 255, 255, 0.45) 12px,
      rgba(255, 255, 255, 0.12) 24px,
      transparent 40px,
      transparent calc(100% - 40px),
      rgba(255, 255, 255, 0.12) calc(100% - 24px),
      rgba(255, 255, 255, 0.45) calc(100% - 12px),
      white 100%
    ),
    linear-gradient(
      to right,
      white 0%,
      rgba(255, 255, 255, 0.45) 12px,
      rgba(255, 255, 255, 0.12) 24px,
      transparent 40px,
      transparent calc(100% - 40px),
      rgba(255, 255, 255, 0.12) calc(100% - 24px),
      rgba(255, 255, 255, 0.45) calc(100% - 12px),
      white 100%
    );
  mask-composite: add;
}

.pxd-border-beam--track {
  transform-origin: 0 0;
}

.pxd-border-beam--track::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  mask-image: radial-gradient(closest-side, black 45%, transparent 100%);
  transform: translate3d(-50%, -50%, 0);
}

.pxd-border-beam:not([data-variant='bottom']) .pxd-border-beam--track::before {
  offset-path: var(--pxd-border-beam-path, none);
  offset-distance: 0%;
  offset-rotate: auto;
  transform: none;
}

.pxd-border-beam:not([data-variant='bottom']) .pxd-border-beam--track {
  container-type: size;
}

.pxd-border-beam--glow .pxd-border-beam--track::before {
  width: clamp(150px, min(56%, 190cqmin), 440px);
  height: min(132px, 82%);
  opacity: 0.48;
  background: var(--pxd-border-beam-gradient);
  filter: saturate(1.3);
  mask-image: radial-gradient(
    closest-side,
    black 0%,
    rgba(0, 0, 0, 0.86) 34%,
    rgba(0, 0, 0, 0.46) 58%,
    rgba(0, 0, 0, 0.14) 78%,
    transparent 100%
  );
}

.pxd-border-beam--stroke .pxd-border-beam--track::before {
  width: clamp(68px, min(44%, 170cqmin), 340px);
  height: clamp(32px, 85%, 96px);
  background:
    radial-gradient(ellipse 38% 100% at 62% 50%, rgba(255, 255, 255, 0.72), transparent 75%),
    var(--pxd-border-beam-gradient);
  filter: brightness(1.18) saturate(1.2);
}

.pxd-border-beam--bloom {
  filter: blur(8px) brightness(1.25) saturate(1.2);
}

.pxd-border-beam--bloom .pxd-border-beam--track::before {
  width: clamp(60px, min(36%, 150cqmin), 260px);
  height: clamp(32px, 85%, 96px);
  opacity: 0.9;
  background:
    radial-gradient(ellipse 42% 100% at 60% 50%, rgba(255, 255, 255, 0.85), transparent 72%),
    var(--pxd-border-beam-gradient);
}

.pxd-border-beam:not([data-variant='bottom']):not([data-orbit-ready]) .pxd-border-beam--glow,
.pxd-border-beam:not([data-variant='bottom']):not([data-orbit-ready]) .pxd-border-beam--stroke,
.pxd-border-beam:not([data-variant='bottom']):not([data-orbit-ready]) .pxd-border-beam--bloom {
  opacity: 0;
}

@media (prefers-reduced-motion: no-preference) {
  .pxd-border-beam[data-orbit-ready]:not([data-variant='bottom']) .pxd-border-beam--track::before {
    animation: pxd-animation-border-beam-orbit var(--pxd-border-beam-duration) linear infinite;
  }
}

.pxd-border-beam[data-variant='line'] .pxd-border-beam--stroke .pxd-border-beam--track::before {
  width: clamp(64px, min(40%, 170cqmin), 300px);
  height: clamp(32px, 85%, 96px);
  background: var(--pxd-border-beam-gradient);
  filter: none;
}

.pxd-border-beam[data-variant='bottom'] .pxd-border-beam--track {
  transform: translate3d(50%, 100%, 0);
}

.pxd-border-beam[data-variant='bottom'] .pxd-border-beam--stroke .pxd-border-beam--track::before {
  width: clamp(120px, 42%, 320px);
  height: min(20px, 36%);
  background:
    radial-gradient(ellipse 36% 100% at 50% 50%, rgba(255, 255, 255, 0.72), transparent 72%),
    var(--pxd-border-beam-gradient);
  filter: brightness(1.15) saturate(1.2);
}

.pxd-border-beam[data-variant='bottom'] .pxd-border-beam--bloom {
  mask: none;
  filter: blur(14px) saturate(1.25);
}

.pxd-border-beam[data-variant='bottom'] .pxd-border-beam--bloom .pxd-border-beam--track::before {
  width: clamp(128px, 44%, 340px);
  height: min(34px, 46%);
  opacity: 0.65;
  background:
    radial-gradient(ellipse 38% 100% at 50% 50%, rgba(255, 255, 255, 0.55), transparent 70%),
    var(--pxd-border-beam-gradient);
}

@media (prefers-reduced-motion: no-preference) {
  .pxd-border-beam[data-variant='bottom'] .pxd-border-beam--track {
    animation: pxd-animation-border-beam-bottom var(--pxd-border-beam-bottom-duration) linear
      infinite;
  }
}

.pxd-border-beam[data-animated='false'] .pxd-border-beam--track,
.pxd-border-beam[data-animated='false'] .pxd-border-beam--track::before {
  animation-play-state: paused;
}

.pxd-border-beam[data-offscreen] .pxd-border-beam--track,
.pxd-border-beam[data-offscreen] .pxd-border-beam--track::before {
  animation-play-state: paused;
}

.pxd-border-beam[data-animated='false'] .pxd-border-beam--glow,
.pxd-border-beam[data-animated='false'] .pxd-border-beam--stroke,
.pxd-border-beam[data-animated='false'] .pxd-border-beam--bloom {
  opacity: 0;
}

@keyframes pxd-animation-border-beam-orbit {
  from {
    offset-distance: 0%;
  }
  to {
    offset-distance: 100%;
  }
}

@keyframes pxd-animation-border-beam-bottom {
  0% {
    opacity: 0;
    transform: translate3d(-15%, 100%, 0);
  }
  15% {
    opacity: 1;
  }
  85% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translate3d(115%, 100%, 0);
  }
}
</style>

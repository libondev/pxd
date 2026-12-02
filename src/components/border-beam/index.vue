<script lang="ts" setup>
import type { BorderBeamProps } from './types'
import { computed } from 'vue'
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

const computedStyle = computed(() => {
  const style: Record<string, string | number> = {
    '--border-beam-strength': clampValue(props.strength, 0, 1),
  }

  const colors = toArray(props.color)

  if (colors.length > 0) {
    style['--pxd-border-beam-gradient'] = buildGradient(colors)
  }

  return style
})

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
</script>

<template>
  <div
    data-border-beam
    class="pxd-border-beam relative overflow-hidden"
    :data-variant="variant"
    :data-animated="animated"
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
  transform: translate3d(50%, 0, 0);
}

.pxd-border-beam--track::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  mask-image: radial-gradient(closest-side, black 45%, transparent 100%);
  transform: translate3d(-50%, -50%, 0);
}

.pxd-border-beam--glow .pxd-border-beam--track::before {
  width: clamp(120px, 46%, 360px);
  height: min(92px, 65%);
  opacity: 0.48;
  background: var(--pxd-border-beam-gradient);
  filter: blur(22px) saturate(1.3);
}

.pxd-border-beam--stroke .pxd-border-beam--track::before {
  width: clamp(110px, 44%, 340px);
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
  width: clamp(96px, 36%, 260px);
  height: clamp(32px, 85%, 96px);
  opacity: 0.9;
  background:
    radial-gradient(ellipse 42% 100% at 60% 50%, rgba(255, 255, 255, 0.85), transparent 72%),
    var(--pxd-border-beam-gradient);
}

@media (prefers-reduced-motion: no-preference) {
  .pxd-border-beam:not([data-variant='bottom']) .pxd-border-beam--track {
    animation: pxd-animation-border-beam-orbit var(--pxd-border-beam-duration) linear infinite;
  }
}

.pxd-border-beam[data-variant='line'] .pxd-border-beam--stroke .pxd-border-beam--track::before {
  width: clamp(100px, 40%, 300px);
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

.pxd-border-beam[data-animated='false'] .pxd-border-beam--track {
  animation-play-state: paused;
}

.pxd-border-beam[data-animated='false'] .pxd-border-beam--glow,
.pxd-border-beam[data-animated='false'] .pxd-border-beam--stroke,
.pxd-border-beam[data-animated='false'] .pxd-border-beam--bloom {
  opacity: 0;
}

@keyframes pxd-animation-border-beam-orbit {
  0% {
    transform: translate3d(0, 0, 0) rotate(-45deg);
  }
  4% {
    transform: translate3d(11.76%, 0, 0) rotate(0deg);
  }
  30% {
    transform: translate3d(88.24%, 0, 0) rotate(0deg);
  }
  34% {
    transform: translate3d(100%, 0, 0) rotate(45deg);
  }
  38% {
    transform: translate3d(100%, 25%, 0) rotate(90deg);
  }
  46% {
    transform: translate3d(100%, 75%, 0) rotate(90deg);
  }
  50% {
    transform: translate3d(100%, 100%, 0) rotate(135deg);
  }
  54% {
    transform: translate3d(88.24%, 100%, 0) rotate(180deg);
  }
  80% {
    transform: translate3d(11.76%, 100%, 0) rotate(180deg);
  }
  84% {
    transform: translate3d(0, 100%, 0) rotate(225deg);
  }
  88% {
    transform: translate3d(0, 75%, 0) rotate(270deg);
  }
  96% {
    transform: translate3d(0, 25%, 0) rotate(270deg);
  }
  100% {
    transform: translate3d(0, 0, 0) rotate(315deg);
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

<script lang="ts" setup>
import type { ImageGenerateEmits, ImageGenerateProps, ImageGenerateStatus } from './types'
import { computed } from 'vue'
import { useConfigProvider } from '../../contexts/config-provider.js'
import { clampValue } from '../../utils/format.js'
import PButton from '../button/index.vue'
import PLoadingDots from '../loading-dots/index.vue'

defineOptions({
  name: 'PImageGenerate',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<ImageGenerateProps>(), {
  alt: '',
  disabled: false,
})

const emits = defineEmits<ImageGenerateEmits>()

const BLUR_STEPS = 4

const hasImage = computed(() => Boolean(props.src))
const status = computed<ImageGenerateStatus>(
  () => props.status ?? (hasImage.value ? 'done' : 'idle'),
)
const isGenerating = computed(() => status.value === 'generating')
const isError = computed(() => status.value === 'error')
const progressValue = computed(() => {
  const progress = props.progress

  return typeof progress === 'number' && Number.isFinite(progress)
    ? clampValue(progress, 0, 100)
    : null
})
const progressNow = computed(() =>
  progressValue.value === null ? undefined : Math.round(progressValue.value),
)
const imageStyle = computed(() => {
  const remaining = isGenerating.value ? 1 - (progressValue.value ?? 0) / 100 : 0
  const blurStep = remaining > 0 ? Math.ceil(remaining * BLUR_STEPS) / BLUR_STEPS : 0
  const blur = blurStep > 0 ? 1.6 + blurStep * 10.4 : 0
  const scale = 1 + remaining * 0.04

  return {
    filter: `blur(${blur.toFixed(2)}px)`,
    opacity: isError.value ? '0.6' : '1',
    scale: scale.toFixed(3),
  }
})

const configProvider = useConfigProvider()

const actionLabel = computed(() => {
  if (isError.value) {
    return configProvider.locale.imageGenerate.retry
  }

  return hasImage.value
    ? configProvider.locale.imageGenerate.regenerate
    : configProvider.locale.imageGenerate.generate
})

function onGenerate() {
  if (props.disabled) {
    return
  }

  emits('generate')
}
</script>

<template>
  <div
    data-image-generate
    :data-status="status"
    :data-has-image="hasImage || undefined"
    :data-disabled="disabled || undefined"
    :aria-busy="isGenerating || undefined"
    class="pxd-image-generate group relative isolate aspect-[3/4] w-full overflow-hidden rounded-xl border bg-background-200"
    v-bind="$attrs"
  >
    <slot v-if="!hasImage" name="placeholder" />

    <img
      v-if="hasImage"
      data-image-generate-print
      :src="src ?? undefined"
      :alt="alt"
      draggable="false"
      class="pxd-image-generate--image inset-0 absolute size-full rounded-inherit object-cover select-none motion-reduced:transition-none"
      :style="imageStyle"
    />

    <div
      v-if="isGenerating"
      class="pxd-image-generate--generating inset-0 absolute z-1 rounded-inherit"
    >
      <slot name="generating">
        <span
          class="pxd-image-generate--haze inset-0 absolute rounded-inherit motion-reduced:animate-none"
        />
      </slot>
    </div>

    <div
      v-if="isError"
      role="alert"
      class="pxd-image-generate--error inset-0 gap-3 p-4 text-sm backdrop-blur-sm absolute z-2 flex flex-col items-center justify-center rounded-inherit bg-background-200 text-center text-foreground-secondary"
    >
      <slot name="error">
        {{ configProvider.locale.imageGenerate.failed }}
      </slot>

      <PButton
        type="button"
        class="px-4 shadow-sm"
        shape="rounded"
        :disabled="disabled"
        @click="onGenerate"
      >
        {{ configProvider.locale.imageGenerate.retry }}
      </PButton>
    </div>

    <PButton
      v-else-if="!isGenerating"
      type="button"
      shape="rounded"
      :disabled="disabled"
      class="px-4 shadow-sm absolute top-1/2 left-1/2 z-2 -translate-x-1/2 -translate-y-1/2"
      @click="onGenerate"
    >
      {{ actionLabel }}
    </PButton>

    <span
      v-if="isGenerating"
      role="progressbar"
      :aria-label="configProvider.locale.imageGenerate.progress"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-valuenow="progressNow"
      aria-live="off"
      class="pxd-image-generate--progress bottom-2 left-2 h-5.5 min-w-7 px-2 font-medium backdrop-blur-sm pointer-events-none absolute z-2 inline-flex items-center justify-center rounded-md border bg-background-200 text-[11px] text-foreground tabular-nums shadow-tooltip"
    >
      <template v-if="progressNow !== undefined">{{ progressNow }}%</template>
      <PLoadingDots v-else />
    </span>
  </div>
</template>

<style lang="postcss">
.pxd-image-generate--image {
  transition-property: filter, opacity, scale;
  transition-duration: 500ms;
  transition-timing-function: var(--default-transition-timing-function);
}

.pxd-image-generate--haze {
  background-image: linear-gradient(
    110deg,
    transparent 30%,
    rgb(235 235 235 / 0.05) 35%,
    rgb(235 235 235 / 0.175) 40%,
    rgb(235 235 235 / 0.3) 45%,
    rgb(235 235 235 / 0.35) 50%,
    rgb(235 235 235 / 0.3) 55%,
    rgb(235 235 235 / 0.175) 60%,
    rgb(235 235 235 / 0.05) 65%,
    transparent 70%
  );
  background-size: 166.67% 100%;
  animation: pxd-image-generate-haze 2s linear infinite;
}

@keyframes pxd-image-generate-haze {
  from {
    background-position: 250% 0;
  }

  to {
    background-position: 0 0;
  }
}
</style>

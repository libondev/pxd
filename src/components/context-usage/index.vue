<script lang="ts" setup>
import type { ContextUsageProps } from './types'
import { computed, ref } from 'vue'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { useTailwindVariant } from '../../composables/_internal/use-tailwind-variant.js'
import { useConfigProvider } from '../../contexts/config-provider.js'

defineOptions({
  name: 'PContextUsage',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<ContextUsageProps>(), {
  legend: true,
})

const SEGMENT_COLORS = [
  'var(--color-gray-600)',
  'var(--color-red-600)',
  'var(--color-blue-600)',
  'var(--color-teal-700)',
  'var(--color-amber-700)',
  'var(--color-green-700)',
  'var(--color-orange-300)',
  'var(--color-purple-700)',
  'var(--color-emerald-600)',
  'var(--color-pink-700)',
  'var(--color-rose-400)',
] as const

const DIM_OPACITY = 0.2

const MIN_VISIBLE_PERCENTAGE = 0.1

const hoveredIndex = ref<number | null>(null)

const usedTokens = computed(() => props.data.reduce((sum, segment) => sum + segment.tokens, 0))

const usedPercentage = computed(() => {
  if (props.total <= 0) {
    return 0
  }

  return Math.round(Math.min((usedTokens.value / props.total) * 100, 100))
})

const freeTokens = computed(() => Math.max(props.total - usedTokens.value, 0))

const items = computed(() =>
  props.data
    .toSorted((a, b) => b.tokens - a.tokens)
    .map((segment) => ({
      ...segment,
      percentage: props.total > 0 ? (segment.tokens / props.total) * 100 : 0,
    })),
)

const viewItems = computed(() =>
  items.value.map((item, index) => {
    return {
      ...item,
      color: SEGMENT_COLORS[index % SEGMENT_COLORS.length],
    }
  }),
)

const configProvider = useConfigProvider()
const { classes, attrs } = useTailwindVariant(
  {
    base: 'pxd-context-usage--track flex w-full overflow-hidden rounded-full',
    variants: {
      size: {
        sm: 'h-1.5',
        md: 'h-2',
        lg: 'h-2.5',
      },
    },
  },
  {
    selection: () => ({ size: props.size || configProvider.size }),
  },
)

useAgentNode({
  name: 'context-usage',
  state: () => ({
    percentage: usedPercentage.value,
    used: usedTokens.value,
    total: props.total,
    segments: items.value.map((segment) => ({
      name: segment.name,
      tokens: segment.tokens,
      percentage: Math.round(segment.percentage * 10) / 10,
    })),
  }),
  actions: {},
})

function formatPercentage(tokens: number, percentage: number) {
  if (tokens === 0) {
    return '0.0%'
  }

  return percentage < MIN_VISIBLE_PERCENTAGE / 2
    ? `≤ ${MIN_VISIBLE_PERCENTAGE}%`
    : `${percentage.toFixed(1)}%`
}

function onItemEnter(index: number) {
  hoveredIndex.value = index
}

function onItemLeave() {
  hoveredIndex.value = null
}
</script>

<template>
  <div
    data-context-usage
    role="meter"
    aria-label="Context usage"
    class="pxd-context-usage gap-2 flex w-full flex-col"
    :aria-valuemin="0"
    :aria-valuemax="100"
    :aria-valuenow="usedPercentage"
    :aria-valuetext="usedPercentage + '% used'"
    v-bind="attrs"
  >
    <div :class="classes" aria-hidden="true">
      <div
        v-for="(item, index) in viewItems"
        :key="item.name"
        class="pxd-context-usage--segment basis-0 min-w-[2%] bg-(--context-usage-color) not-first:border-l motion-safe:transition-opacity"
        :style="{
          '--context-usage-color': item.color,
          flexGrow: item.tokens,
          opacity: hoveredIndex !== null && hoveredIndex !== index ? DIM_OPACITY : 1,
        }"
        @pointerenter="onItemEnter(index)"
        @pointerleave="onItemLeave()"
      />
      <div
        class="pxd-context-usage--free basis-0 pointer-events-none bg-gray-alpha-200"
        :style="{ flexGrow: freeTokens }"
      />
    </div>

    <ul v-if="legend" class="pxd-context-usage--legend px-0.5 flex flex-col">
      <li
        v-for="(item, index) in viewItems"
        :key="item.name"
        class="min-w-0 gap-2 sibling:pbs-1 text-sm m-0! flex cursor-default items-center leading-none motion-safe:transition-opacity"
        :style="{ opacity: hoveredIndex !== null && hoveredIndex !== index ? DIM_OPACITY : 1 }"
        @pointerenter="onItemEnter(index)"
        @pointerleave="onItemLeave()"
      >
        <i
          aria-hidden="true"
          class="pxd-context-usage--dot size-2 rounded-xs shrink-0 bg-(--context-usage-color)"
          :style="{ '--context-usage-color': item.color }"
        />

        <span class="min-w-0 flex-1 shrink-0 truncate text-foreground-secondary">{{
          item.name
        }}</span>
        <span class="text-xs text-foreground-secondary">{{ item.tokens }}</span>
        <span class="text-xs min-w-12 inline-flex justify-end text-foreground-secondary">{{
          formatPercentage(item.tokens, item.percentage)
        }}</span>
      </li>
    </ul>
  </div>
</template>

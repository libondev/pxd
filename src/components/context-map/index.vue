<script lang="ts" setup>
import type { ChangeAt } from '../../types/shared/change'
import type { ComponentValue } from '../../types/shared/props'
import type {
  ContextMapBlock,
  ContextMapChangeReason,
  ContextMapCompactionStats,
  ContextMapDetailScope,
  ContextMapEmits,
  ContextMapFate,
  ContextMapFillLevel,
  ContextMapFooterScope,
  ContextMapProps,
  ContextMapTileScope,
  ContextMapView,
  ContextMapViewChangeReason,
} from './types'
import type { ComponentPublicInstance } from 'vue'
import { autoUpdate, computePosition, flip, offset, shift } from '@floating-ui/dom'
import IconSparkles from '@tabler/icons-vue/icons/IconSparkles'
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, watch } from 'vue'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { changeDetailsFor } from '../../composables/_internal/use-change-details.js'
import {
  allocateLayerZIndex,
  getLayerTarget,
  registerLayer,
  unregisterLayer,
} from '../../composables/_internal/use-layer-stack.js'
import { useModelValue } from '../../composables/_internal/use-model-value.js'
import { useOutsideClick } from '../../composables/use-outside-click.js'
import { useResizeObserver } from '../../composables/use-resize-observer.js'
import { useConfigProvider } from '../../contexts/config-provider.js'
import {
  computeCompactionStats,
  computeContextTreemap,
  formatContextTokens,
} from '../../utils/_internal/context-map-layout.js'
import { getCssUnitValue } from '../../utils/format.js'
import { getUniqueId } from '../../utils/helper.js'
import { isServer } from '../../utils/is.js'
import PClientTeleport from '../_internal/client-teleport.vue'
import PShimmerText from '../shimmer-text/index.vue'
import PSpinner from '../spinner/index.vue'

defineOptions({
  name: 'PContextMap',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<ContextMapProps>(), {
  data: () => [],
  limit: 0,
  heading: undefined,
  compaction: undefined,
  defaultView: 'after',
  defaultValue: null,
  animated: true,
  emptyText: '',
  tokenFormat: undefined,
})

const emits = defineEmits<ContextMapEmits>()

const DEFAULT_WIDTH = 640
const DEFAULT_HEIGHT = 280
const FREE_TILE_KEY = '__pxd_context_map_free__'
const HIDE_DELAY_MS = 100
const LABEL_MIN_WIDTH = 52
const LABEL_MIN_HEIGHT = 28
const TOKENS_MIN_HEIGHT = 42
const META_MIN_WIDTH = 128
const META_MIN_HEIGHT = 44
const cardId = getUniqueId('p-context-map-card')
const layerId = Symbol('context-map-card')
const tileEls = new Map<ComponentValue, HTMLElement>()
let hideTimer: ReturnType<typeof setTimeout> | undefined
let cleanupFloating: (() => void) | undefined
let layerRegistered = false

const rootRef = shallowRef<HTMLElement>()
const stageRef = shallowRef<HTMLElement>()
const cardRef = shallowRef<HTMLElement>()
const areaWidth = shallowRef(DEFAULT_WIDTH)
const areaHeight = shallowRef(DEFAULT_HEIGHT)
const internalView = shallowRef<ContextMapView>(props.defaultView)
const hoveredId = shallowRef<ComponentValue | null>(null)
const focusedId = shallowRef<ComponentValue | null>(null)
const rovingId = shallowRef<ComponentValue | null>(null)
const cardZIndex = shallowRef<number>(1001)
const cardReady = shallowRef(false)
const cardStyle = shallowRef<Record<string, string>>({
  left: '0px',
  top: '0px',
})

const hasCompaction = computed(() => props.compaction != null)

const activeView = computed<ContextMapView>(() => {
  if (!hasCompaction.value) {
    return 'after'
  }

  return props.view ?? internalView.value
})

const effectiveLimit = computed<number>(() =>
  Number.isFinite(props.limit) && props.limit > 0 ? props.limit : 0,
)

const displayBlocks = computed<readonly ContextMapBlock[]>(() => {
  if (hasCompaction.value && activeView.value === 'before') {
    return props.compaction!.before
  }

  return props.data
})

const usedTokens = computed<number>(() => {
  let sum = 0

  for (let i = 0; i < displayBlocks.value.length; i++) {
    const tokens = displayBlocks.value[i]!.tokens

    if (Number.isFinite(tokens) && tokens > 0) {
      sum += tokens
    }
  }

  return sum
})

const freeTokens = computed<number>(() =>
  effectiveLimit.value > 0 ? Math.max(0, effectiveLimit.value - usedTokens.value) : 0,
)

const usedPercentage = computed<number>(() => {
  if (effectiveLimit.value <= 0) {
    return 0
  }

  return Math.round((usedTokens.value / effectiveLimit.value) * 100)
})

const fillLevel = computed<ContextMapFillLevel>(() => {
  if (usedPercentage.value >= 90) {
    return 'full'
  }

  if (usedPercentage.value >= 75) {
    return 'high'
  }

  return 'normal'
})

const totalLayoutTokens = computed<number>(() => usedTokens.value + freeTokens.value)

const hasContent = computed<boolean>(
  () => displayBlocks.value.some((block) => block.tokens > 0) || freeTokens.value > 0,
)

const computedCompaction = computed(() => {
  if (!props.compaction) {
    return null
  }

  return computeCompactionStats(props.data, props.compaction)
})

const compactionStats = computed<ContextMapCompactionStats | null>(() => {
  if (!computedCompaction.value) {
    return null
  }

  const { fateMap: _fateMap, ...stats } = computedCompaction.value

  return stats
})

const footerKey = computed<string>(() => {
  if (!compactionStats.value) {
    return 'empty'
  }

  const s = compactionStats.value

  return `${s.beforeTokens}-${s.afterTokens}-${s.keptCount}-${s.summarizedCount}-${s.droppedCount}`
})

const areaStyle = computed<Record<string, string> | undefined>(() => {
  if (props.dimension !== undefined && props.dimension !== '') {
    return { '--context-map-height': getCssUnitValue(props.dimension) }
  }

  return undefined
})

const showHeading = computed<boolean>(() => props.heading !== '')

const isStatusActive = computed<boolean>(() => props.status != null && props.status !== '')

const teleportTarget = computed(() => getLayerTarget(rootRef.value))

const cardInlineStyle = computed<Record<string, string>>(() => ({
  ...cardStyle.value,
  zIndex: String(cardZIndex.value),
}))

const layoutEntries = computed(() => {
  const entries = displayBlocks.value
    .filter((block) => Number.isFinite(block.tokens) && block.tokens > 0)
    .map((block) => ({ id: block.id, tokens: block.tokens }))

  if (freeTokens.value > 0) {
    entries.push({ id: FREE_TILE_KEY, tokens: freeTokens.value })
  }

  return entries
})

const layoutRects = computed(() =>
  computeContextTreemap(layoutEntries.value, areaWidth.value, areaHeight.value),
)
const footerScope = computed<ContextMapFooterScope>(() => ({
  compaction: props.compaction ?? null,
  view: activeView.value,
  stats: compactionStats.value,
}))

const configProvider = useConfigProvider()

const words = computed(() => configProvider.locale.contextMap)

const headerHeading = computed(() => props.heading ?? words.value.heading)

const ariaListLabel = computed(() =>
  String(headerHeading.value === '' ? words.value.heading : headerHeading.value),
)
const freeTile = computed(() => {
  if (freeTokens.value <= 0) {
    return null
  }

  const rect = layoutRects.value.find((entry) => entry.id === FREE_TILE_KEY)

  if (!rect) {
    return null
  }

  const formatted = formatTokens(freeTokens.value)

  return {
    formatted,
    showLabel: rect.width >= LABEL_MIN_WIDTH && rect.height >= LABEL_MIN_HEIGHT,
    showTokens: rect.width >= LABEL_MIN_WIDTH && rect.height >= TOKENS_MIN_HEIGHT,
    ariaLabel: `${words.value.free}, ${formatted}`,
    itemStyle: {
      left: `${rect.xPct}%`,
      top: `${rect.yPct}%`,
      width: `${rect.wPct}%`,
      height: `${rect.hPct}%`,
      '--tile-w': `${rect.width}px`,
      '--tile-h': `${rect.height}px`,
    },
  }
})
const summaryOriginText = computed<string>(() => {
  if (!compactionStats.value) {
    return ''
  }

  return words.value.fromBlocks
    .replace('{count}', String(compactionStats.value.summarizedCount))
    .replace('{tokens}', formatTokens(compactionStats.value.summarizedBeforeTokens))
})

const keptSummaryText = computed<string>(() =>
  compactionStats.value
    ? words.value.kept.replace('{count}', String(compactionStats.value.keptCount))
    : '',
)

const summarizedSummaryText = computed<string>(() =>
  compactionStats.value
    ? words.value.summarized.replace('{count}', String(compactionStats.value.summarizedCount))
    : '',
)

const summarizedTokensText = computed<string>(() => {
  if (!compactionStats.value) {
    return ''
  }

  const before = formatTokens(compactionStats.value.summarizedBeforeTokens)

  if (compactionStats.value.summarizedAfterTokens > 0) {
    return words.value.summarizedInto
      .replace('{before}', before)
      .replace('{after}', formatTokens(compactionStats.value.summarizedAfterTokens))
  }

  return before
})

const droppedSummaryText = computed<string>(() =>
  compactionStats.value
    ? words.value.dropped.replace('{count}', String(compactionStats.value.droppedCount))
    : '',
)

const { modelValue: value, change } = useModelValue(props, emits, {
  defaultValue: () => props.defaultValue ?? null,
})

const isPinned = computed<boolean>(
  () => value.value != null && displayBlocks.value.some((block) => block.id === value.value),
)

const activeBlockId = computed<ComponentValue | null>(() => {
  if (isPinned.value && value.value != null) {
    return value.value
  }

  if (hoveredId.value != null) {
    return hoveredId.value
  }

  return focusedId.value
})

const activeBlock = computed<ContextMapBlock | null>(() => {
  if (activeBlockId.value == null) {
    return null
  }

  return displayBlocks.value.find((block) => block.id === activeBlockId.value) ?? null
})

const activeFate = computed<ContextMapFate | null>(() =>
  activeBlock.value ? resolveFate(activeBlock.value.id) : null,
)

const activePercentage = computed<number>(() =>
  activeBlock.value ? blockPercentage(activeBlock.value.tokens) : 0,
)

const detailScope = computed<ContextMapDetailScope | null>(() => {
  if (!activeBlock.value) {
    return null
  }

  return {
    block: activeBlock.value,
    pinned: isPinned.value && activeBlock.value.id === value.value,
    fate: activeFate.value,
    percentage: activePercentage.value,
    compactionStats: compactionStats.value,
  }
})
const blockTiles = computed(() => {
  const rectById = new Map(layoutRects.value.map((rect) => [rect.id, rect]))
  const tiles: Array<{
    key: string
    block: ContextMapBlock
    fate: ContextMapFate | null
    selected: boolean
    showLabel: boolean
    showTokens: boolean
    showMeta: boolean
    metaText: string
    ariaLabel: string
    itemStyle: Record<string, string>
    scope: ContextMapTileScope
  }> = []

  for (let i = 0; i < displayBlocks.value.length; i++) {
    const block = displayBlocks.value[i]!
    const rect = rectById.get(block.id)

    if (!rect) {
      continue
    }

    const fate = resolveFate(block.id)
    const selected = value.value === block.id
    const percentage = blockPercentage(block.tokens)
    const kindLabel = words.value.kind[block.kind]
    const fateLabel = fate ? words.value.fate[fate] : null
    const formatted = formatTokens(block.tokens)
    const metaText = fateLabel ? `${formatted} · ${fateLabel}` : `${formatted} · ${kindLabel}`

    tiles.push({
      key: String(block.id),
      block,
      fate,
      selected,
      showLabel: rect.width >= LABEL_MIN_WIDTH && rect.height >= LABEL_MIN_HEIGHT,
      showTokens: rect.width >= LABEL_MIN_WIDTH && rect.height >= TOKENS_MIN_HEIGHT,
      showMeta: rect.width >= META_MIN_WIDTH && rect.height >= META_MIN_HEIGHT,
      metaText,
      ariaLabel: `${String(block.label ?? block.id)}, ${kindLabel}, ${formatted}${fateLabel ? `, ${fateLabel}` : ''}`,
      itemStyle: {
        left: `${rect.xPct}%`,
        top: `${rect.yPct}%`,
        width: `${rect.wPct}%`,
        height: `${rect.hPct}%`,
        '--tile-w': `${rect.width}px`,
        '--tile-h': `${rect.height}px`,
      },
      scope: {
        block,
        rect,
        selected,
        fate,
        percentage,
      },
    })
  }

  return tiles
})
const showSummaryOrigin = computed<boolean>(() => {
  if (
    !activeBlock.value ||
    activeView.value !== 'after' ||
    !compactionStats.value ||
    compactionStats.value.summaryId !== activeBlock.value.id ||
    compactionStats.value.summarizedCount <= 0
  ) {
    return false
  }

  return true
})

const activeTabId = computed<ComponentValue | null>(() => {
  if (value.value != null && blockTiles.value.some((tile) => tile.block.id === value.value)) {
    return value.value
  }

  if (rovingId.value != null && blockTiles.value.some((tile) => tile.block.id === rovingId.value)) {
    return rovingId.value
  }

  return blockTiles.value[0]?.block.id ?? null
})

useResizeObserver(stageRef, updateStageSize)

useOutsideClick(rootRef, {
  allowList: [rootRef, cardRef],
  enabled: () => isPinned.value,
  eventName: 'pointerdown',
  onTrigger: (event) => {
    clearSelection({ reason: 'outside-press', event })
  },
})

useAgentNode({
  name: 'context-map',
  el: () => rootRef.value,
  items: () =>
    displayBlocks.value.map((block) => ({
      label: String(block.label ?? block.id),
      value: block.id,
      ...(value.value === block.id ? { selected: true } : {}),
    })),
  state: () => ({
    value: value.value,
    view: activeView.value,
    used: usedTokens.value,
    limit: effectiveLimit.value,
    percentage: usedPercentage.value,
    level: fillLevel.value,
  }),
  actions: {
    setValue: (id) => {
      selectBlock(id == null ? null : (id as ComponentValue))
    },
    setView: (view) => {
      if (view === 'before' || view === 'after') {
        setView(view)
      }
    },
  },
})

function formatTokens(tokens: number): string {
  return props.tokenFormat ? props.tokenFormat(tokens) : formatContextTokens(tokens)
}

function blockPercentage(tokens: number): number {
  const denom = effectiveLimit.value > 0 ? effectiveLimit.value : totalLayoutTokens.value

  if (denom <= 0) {
    return 0
  }

  return Math.round((Math.max(0, tokens) / denom) * 1000) / 10
}

function resolveFate(id: ComponentValue): ContextMapFate | null {
  if (!computedCompaction.value || activeView.value !== 'before') {
    return null
  }

  return computedCompaction.value.fateMap.get(id) ?? null
}

function updateStageSize() {
  const el = stageRef.value

  if (!el) {
    return
  }

  if (el.clientWidth > 0) {
    areaWidth.value = el.clientWidth
  }

  if (el.clientHeight > 0) {
    areaHeight.value = el.clientHeight
  }
}

function setTileEl(id: ComponentValue, el: Element | ComponentPublicInstance | null) {
  if (el instanceof HTMLElement) {
    tileEls.set(id, el)
  } else {
    tileEls.delete(id)
  }
}

function cancelHideTimer() {
  if (hideTimer !== undefined) {
    clearTimeout(hideTimer)
    hideTimer = undefined
  }
}

function scheduleHide() {
  cancelHideTimer()
  hideTimer = setTimeout(() => {
    hoveredId.value = null
    hideTimer = undefined
  }, HIDE_DELAY_MS)
}

function onTilePointerEnter(id: ComponentValue, event: PointerEvent) {
  if (event.pointerType === 'touch') {
    return
  }

  cancelHideTimer()
  hoveredId.value = id
}

function onTilePointerLeave(event: PointerEvent) {
  if (event.pointerType === 'touch') {
    return
  }

  scheduleHide()
}

function onTileFocus(id: ComponentValue) {
  cancelHideTimer()
  focusedId.value = id
  rovingId.value = id
}

function onTileBlur(id: ComponentValue) {
  if (focusedId.value === id) {
    focusedId.value = null
  }
}

function onTileKeydown(index: number, event: KeyboardEvent) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) {
    return
  }

  const tiles = blockTiles.value

  if (tiles.length === 0) {
    return
  }

  let next = index

  if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
    next = Math.max(0, index - 1)
  } else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
    next = Math.min(tiles.length - 1, index + 1)
  } else if (event.key === 'Home') {
    next = 0
  } else if (event.key === 'End') {
    next = tiles.length - 1
  } else {
    return
  }

  event.preventDefault()

  const target = tiles[next]

  if (!target) {
    return
  }

  rovingId.value = target.block.id
  tileEls.get(target.block.id)?.focus()
}

function onCardPointerEnter() {
  cancelHideTimer()
}

function onCardPointerLeave() {
  scheduleHide()
}

function clearSelection(at: ChangeAt<ContextMapChangeReason>): boolean {
  if (value.value == null) {
    return false
  }

  return change(null, at)
}

function selectBlock(id: ComponentValue | null) {
  if (id == null) {
    clearSelection({ reason: 'api' })

    return
  }

  if (!displayBlocks.value.some((block) => block.id === id)) {
    return
  }

  if (value.value === id) {
    return
  }

  change(id, { reason: 'api' })
}

function onTileClick(block: ContextMapBlock, event: MouseEvent) {
  if (value.value === block.id) {
    if (change(null, { reason: 'item-press', event })) {
      cancelHideTimer()
      hoveredId.value = null
      focusedId.value = null
      emits('select', null, event)
    }

    return
  }

  if (change(block.id, { reason: 'item-press', event })) {
    emits('select', block, event)
  }
}

function onFreeClick(event: MouseEvent) {
  clearSelection({ reason: 'item-press', event })
  emits('select', null, event)
}

function writeView(next: ContextMapView, at: ChangeAt<ContextMapViewChangeReason>) {
  if (!hasCompaction.value || activeView.value === next) {
    return
  }

  if (props.view === undefined) {
    internalView.value = next
  }

  emits('update:view', next)
  emits('view-change', next, changeDetailsFor(at))
}

function setView(next: ContextMapView) {
  writeView(next, { reason: 'api' })
}

function onViewClick(next: ContextMapView, event: MouseEvent) {
  writeView(next, { reason: 'item-press', event })
}

function dismissActive(event: KeyboardEvent): boolean {
  const hadTransient = hoveredId.value != null || focusedId.value != null

  cancelHideTimer()
  hoveredId.value = null
  focusedId.value = null

  const clearedPinned = clearSelection({ reason: 'escape-key', event })

  return clearedPinned || hadTransient
}

function syncLayerRegistration(active: boolean) {
  if (active && !layerRegistered) {
    cardZIndex.value = allocateLayerZIndex()
    registerLayer({
      id: layerId,
      kind: 'portal',
      target: () => teleportTarget.value,
      zIndex: () => cardZIndex.value,
      onPressEscape: (event) => {
        dismissActive(event)
      },
    })
    layerRegistered = true
  } else if (!active && layerRegistered) {
    unregisterLayer(layerId)
    layerRegistered = false
  }
}

function stopFloating() {
  if (cleanupFloating) {
    cleanupFloating()
    cleanupFloating = undefined
  }
}

async function updateCardPosition() {
  const id = activeBlockId.value
  const reference = id != null ? tileEls.get(id) : undefined
  const floating = cardRef.value

  if (!reference || !floating || isServer()) {
    return
  }

  const { x, y } = await computePosition(reference, floating, {
    strategy: 'fixed',
    placement: 'top',
    middleware: [offset(8), flip(), shift({ padding: 8 })],
  })

  if (activeBlockId.value !== id || cardRef.value !== floating) {
    return
  }

  cardStyle.value = {
    left: `${Math.round(x)}px`,
    top: `${Math.round(y)}px`,
  }
  cardReady.value = true
}

function onTileTransitionEnd(id: ComponentValue, event: TransitionEvent) {
  if (
    id !== activeBlockId.value ||
    event.target !== event.currentTarget ||
    (event.propertyName !== 'left' &&
      event.propertyName !== 'top' &&
      event.propertyName !== 'width' &&
      event.propertyName !== 'height')
  ) {
    return
  }

  void updateCardPosition()
}

watch(
  [activeBlockId, cardRef],
  async ([id, floating]) => {
    stopFloating()

    if (id == null || !floating || isServer()) {
      cardReady.value = false
      cardStyle.value = {
        left: '0px',
        top: '0px',
      }

      return
    }

    await nextTick()

    const reference = tileEls.get(id)

    if (!reference || cardRef.value !== floating || activeBlockId.value !== id) {
      return
    }

    cleanupFloating = autoUpdate(reference, floating, () => {
      void updateCardPosition()
    })
  },
  { flush: 'post' },
)

watch(
  displayBlocks,
  (blocks) => {
    if (value.value != null && !blocks.some((block) => block.id === value.value)) {
      change(null, { reason: 'sync' })
    }

    if (hoveredId.value != null && !blocks.some((block) => block.id === hoveredId.value)) {
      hoveredId.value = null
    }

    if (focusedId.value != null && !blocks.some((block) => block.id === focusedId.value)) {
      focusedId.value = null
    }

    if (rovingId.value != null && !blocks.some((block) => block.id === rovingId.value)) {
      rovingId.value = null
    }
  },
  { deep: false },
)

watch(
  activeBlockId,
  (id) => {
    syncLayerRegistration(id != null)
  },
  { immediate: true },
)

onMounted(() => {
  updateStageSize()
})

onBeforeUnmount(() => {
  cancelHideTimer()
  stopFloating()
  syncLayerRegistration(false)
})

defineExpose({
  selectBlock,
  setView,
  getStats: () => compactionStats.value,
})
</script>

<template>
  <div
    ref="rootRef"
    data-context-map
    class="pxd-context-map min-w-0 font-sans w-full overflow-clip rounded-xl border border-gray-alpha-200 bg-background-100"
    :data-animated="animated ? undefined : 'false'"
    v-bind="$attrs"
  >
    <div
      class="pxd-context-map--bar gap-2 px-4 py-2.5 min-h-7 flex flex-wrap items-center border-b border-gray-alpha-100"
    >
      <div
        v-if="$slots.heading || showHeading"
        class="pxd-context-map--title gap-1.5 inline-flex shrink-0 items-center"
      >
        <slot name="heading" :heading="headerHeading">
          <span class="pxd-context-map--heading text-sm font-medium text-foreground">
            {{ headerHeading }}
          </span>
        </slot>
      </div>

      <span
        v-if="status != null && status !== ''"
        class="pxd-context-map--status h-5 gap-1.5 px-2 text-xs font-medium inline-flex shrink-0 items-center rounded-full bg-green-200 text-green-900"
      >
        <PSpinner class="size-3 text-green-900!" />
        <span>{{ status }}</span>
      </span>

      <div
        v-if="hasCompaction"
        role="group"
        :aria-label="words.compareView"
        class="pxd-context-map--compare p-0.5 gap-0.5 inline-flex shrink-0 items-center rounded-md bg-gray-alpha-100"
      >
        <button
          type="button"
          class="pxd-context-map--view-btn h-5 px-2 text-xs font-medium cursor-pointer rounded-sm self-focus-ring motion-safe:transition-colors"
          :class="
            activeView === 'before'
              ? 'bg-background-100 text-foreground shadow-small'
              : 'text-foreground-secondary hover:text-foreground'
          "
          :aria-pressed="activeView === 'before'"
          data-view="before"
          @click="onViewClick('before', $event)"
        >
          {{ words.before }}
        </button>
        <button
          type="button"
          class="pxd-context-map--view-btn h-5 px-2 text-xs font-medium cursor-pointer rounded-sm self-focus-ring motion-safe:transition-colors"
          :class="
            activeView === 'after'
              ? 'bg-background-100 text-foreground shadow-small'
              : 'text-foreground-secondary hover:text-foreground'
          "
          :aria-pressed="activeView === 'after'"
          data-view="after"
          @click="onViewClick('after', $event)"
        >
          {{ words.after }}
        </button>
      </div>

      <div
        class="pxd-context-map--usage gap-1.5 text-xs ms-auto flex shrink-0 items-center tabular-nums"
      >
        <PShimmerText
          class="pxd-context-map--used font-semibold text-foreground"
          :animated="animated && usedTokens > 0 && isStatusActive"
          :duration="1800"
          color="var(--color-gray-500)"
        >
          {{ formatTokens(usedTokens) }}
        </PShimmerText>
        <span v-if="effectiveLimit > 0" class="text-foreground-secondary">
          / {{ formatTokens(effectiveLimit) }}
        </span>
        <span
          v-if="effectiveLimit > 0"
          class="pxd-context-map--pct min-w-9 h-5 px-1.5 text-xs font-medium inline-flex items-center justify-center rounded-md leading-none tabular-nums"
          :data-level="fillLevel"
        >
          {{ usedPercentage }}%
        </span>
      </div>
    </div>

    <div
      v-if="hasContent"
      role="list"
      :aria-label="ariaListLabel"
      class="pxd-context-map--area relative w-full overflow-hidden select-none"
      :style="areaStyle"
    >
      <div ref="stageRef" class="pxd-context-map--stage absolute">
        <TransitionGroup name="pxd-context-map-tile">
          <div
            v-for="(tile, index) in blockTiles"
            :key="tile.key"
            role="listitem"
            class="pxd-context-map--tile-item absolute"
            :style="tile.itemStyle"
            @transitionend="onTileTransitionEnd(tile.block.id, $event)"
          >
            <button
              :ref="(el) => setTileEl(tile.block.id, el)"
              type="button"
              :tabindex="tile.block.id === activeTabId ? 0 : -1"
              class="pxd-context-map--tile relative block size-full cursor-pointer overflow-hidden text-left self-focus-ring outline-none focus-visible:-outline-offset-2"
              :data-kind="tile.block.kind"
              :data-fate="tile.fate ?? undefined"
              :data-pinned="tile.selected || undefined"
              :data-tile="String(tile.block.id)"
              :aria-pressed="tile.selected"
              :aria-label="tile.ariaLabel"
              :aria-describedby="activeBlock?.id === tile.block.id ? cardId : undefined"
              @pointerenter="onTilePointerEnter(tile.block.id, $event)"
              @pointerleave="onTilePointerLeave($event)"
              @focus="onTileFocus(tile.block.id)"
              @blur="onTileBlur(tile.block.id)"
              @keydown="onTileKeydown(index, $event)"
              @click="onTileClick(tile.block, $event)"
            >
              <slot name="tile" v-bind="tile.scope">
                <span
                  v-if="tile.fate === 'summarized'"
                  class="pxd-context-map--sparkle top-1.5 right-1.5 pointer-events-none absolute"
                  aria-hidden="true"
                >
                  <IconSparkles class="size-3" />
                </span>
                <span
                  v-if="tile.showLabel"
                  class="pxd-context-map--tile-label gap-0.5 inset-x-0 top-0 pointer-events-none absolute flex flex-col"
                >
                  <span
                    class="pxd-context-map--tile-name gap-1 text-xs font-medium leading-tight flex items-center whitespace-nowrap"
                    :class="{ 'line-through': tile.fate === 'dropped' }"
                  >
                    <img
                      v-if="typeof tile.block.icon === 'string'"
                      :src="tile.block.icon"
                      alt=""
                      class="size-3 rounded-xs shrink-0 object-contain"
                    />
                    <component
                      :is="tile.block.icon"
                      v-else-if="tile.block.icon"
                      class="size-3 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{{ tile.block.label }}</span>
                  </span>
                  <span
                    v-if="tile.showTokens"
                    class="pxd-context-map--tile-tokens leading-tight whitespace-nowrap tabular-nums opacity-75"
                  >
                    {{ tile.showMeta ? tile.metaText : formatTokens(tile.block.tokens) }}
                  </span>
                </span>
              </slot>
            </button>
          </div>

          <div
            v-if="freeTile"
            :key="FREE_TILE_KEY"
            role="listitem"
            class="pxd-context-map--tile-item absolute"
            :style="freeTile.itemStyle"
          >
            <div
              class="pxd-context-map--tile pxd-context-map--free relative size-full cursor-default overflow-hidden"
              data-kind="free"
              :aria-label="freeTile.ariaLabel"
              @click="onFreeClick"
            >
              <span
                v-if="freeTile.showLabel"
                class="pxd-context-map--tile-label gap-0.5 inset-x-0 top-0 pointer-events-none absolute flex flex-col"
              >
                <span class="text-xs font-medium leading-tight whitespace-nowrap">
                  {{ words.free }}
                </span>
                <span
                  v-if="freeTile.showTokens"
                  class="pxd-context-map--tile-tokens leading-tight whitespace-nowrap tabular-nums opacity-75"
                >
                  {{ freeTile.formatted }}
                </span>
              </span>
            </div>
          </div>
        </TransitionGroup>
      </div>
    </div>

    <div
      v-else
      class="pxd-context-map--empty px-4 py-8 text-sm flex items-center justify-center text-foreground-secondary"
      :style="areaStyle"
    >
      <slot name="empty">{{ emptyText }}</slot>
    </div>

    <PClientTeleport :to="teleportTarget">
      <Transition name="pxd-context-map-card">
        <div
          v-if="activeBlock && detailScope"
          ref="cardRef"
          :id="cardId"
          role="tooltip"
          class="pxd-context-map--card p-3 max-w-75 text-xs pointer-events-auto fixed rounded-xl bg-background-100 text-foreground shadow-border-menu"
          :data-kind="activeBlock.kind"
          :data-pinned="detailScope.pinned || undefined"
          :data-ready="cardReady || undefined"
          :data-animated="animated ? undefined : 'false'"
          :style="cardInlineStyle"
          @pointerenter="onCardPointerEnter"
          @pointerleave="onCardPointerLeave"
        >
          <slot name="detail" v-bind="detailScope">
            <div class="gap-2 flex items-center">
              <span
                class="pxd-context-map--swatch size-2.5 rounded-xs shrink-0"
                :data-kind="activeBlock.kind"
                aria-hidden="true"
              />
              <img
                v-if="typeof activeBlock.icon === 'string'"
                :src="activeBlock.icon"
                alt=""
                class="size-3.5 rounded-xs shrink-0 object-contain"
              />
              <component
                :is="activeBlock.icon"
                v-else-if="activeBlock.icon"
                class="size-3.5 shrink-0 text-foreground-secondary"
                aria-hidden="true"
              />
              <span class="font-medium truncate text-foreground">{{ activeBlock.label }}</span>
            </div>

            <div class="mt-1 text-foreground-secondary tabular-nums">
              {{ words.kind[activeBlock.kind] }} ·
              {{ words.tokens.replace('{count}', formatTokens(activeBlock.tokens)) }} ·
              {{ activePercentage }}%<template v-if="activeFate">
                · {{ words.fate[activeFate] }}
              </template>
            </div>

            <p
              v-if="activeBlock.detail != null && activeBlock.detail !== ''"
              class="mt-1.5 leading-relaxed text-foreground-secondary"
            >
              {{ activeBlock.detail }}
            </p>

            <div
              v-if="showSummaryOrigin"
              class="mt-2 px-2 py-1 gap-1.5 flex items-center rounded-md bg-green-200 text-[11px] text-green-900"
            >
              <IconSparkles class="size-3 shrink-0" aria-hidden="true" />
              <span>{{ summaryOriginText }}</span>
            </div>
          </slot>
        </div>
      </Transition>
    </PClientTeleport>

    <div
      v-if="$slots.footer || compaction !== undefined"
      class="pxd-context-map--footer px-4 py-2.5 min-h-4 text-xs overflow-hidden border-t border-gray-alpha-100 text-foreground-secondary"
    >
      <slot name="footer" v-bind="footerScope">
        <Transition name="pxd-context-map-roll" mode="out-in">
          <p v-if="!compactionStats" key="empty" class="m-0 leading-4">
            {{ words.notCompacted }}
          </p>
          <div
            v-else
            :key="footerKey"
            class="gap-x-3 gap-y-1 leading-4 flex flex-wrap items-center tabular-nums"
          >
            <span class="font-medium text-foreground">
              {{ formatTokens(compactionStats.beforeTokens) }} →
              {{ formatTokens(compactionStats.afterTokens) }}
            </span>

            <span v-if="compactionStats.keptCount > 0" class="gap-1.5 inline-flex items-center">
              <span
                class="size-2 rounded-xs inline-block shrink-0 bg-gray-alpha-500"
                aria-hidden="true"
              />
              <span> {{ keptSummaryText }} · {{ formatTokens(compactionStats.keptTokens) }} </span>
            </span>

            <span
              v-if="compactionStats.summarizedCount > 0"
              class="gap-1.5 inline-flex items-center"
            >
              <span
                class="size-2 rounded-xs inline-block shrink-0 border border-dashed border-green-700 bg-green-200"
                aria-hidden="true"
              />
              <span> {{ summarizedSummaryText }} · {{ summarizedTokensText }} </span>
            </span>

            <span v-if="compactionStats.droppedCount > 0" class="gap-1.5 inline-flex items-center">
              <span
                class="size-2 rounded-xs inline-block shrink-0 bg-gray-alpha-200 opacity-50"
                aria-hidden="true"
              />
              <span>
                {{ droppedSummaryText }} · {{ formatTokens(compactionStats.droppedTokens) }}
              </span>
            </span>
          </div>
        </Transition>
      </slot>
    </div>
  </div>
</template>

<style lang="postcss">
.pxd-context-map {
  --context-map-height: 280px;
  --context-map-pad: 6px;
  --context-map-gap: 3px;
  container-type: inline-size;
}

.pxd-context-map--area,
.pxd-context-map--empty {
  height: var(--context-map-height);
}

.pxd-context-map--stage {
  inset: calc(var(--context-map-pad) - var(--context-map-gap) / 2);
}

.pxd-context-map--tile-item {
  padding: calc(var(--context-map-gap) / 2);
  transition:
    left 360ms var(--timing-function),
    top 360ms var(--timing-function),
    width 360ms var(--timing-function),
    height 360ms var(--timing-function),
    opacity 240ms var(--timing-function),
    transform 240ms var(--timing-function);
}

.pxd-context-map--tile {
  border-radius: min(6px, calc(var(--tile-w, 24px) / 4), calc(var(--tile-h, 24px) / 4));
  border: 1px solid color-mix(in srgb, hsl(var(--context-map-border)) 75%, transparent);
  background-color: hsl(var(--context-map-bg));
  color: hsl(var(--context-map-ink));
  transition:
    border-color var(--duration) var(--timing-function),
    box-shadow var(--duration) var(--timing-function),
    opacity var(--duration) var(--timing-function),
    filter var(--duration) var(--timing-function);
}

button.pxd-context-map--tile:hover {
  border-color: hsl(var(--context-map-accent));
}

.pxd-context-map--tile[data-fate='summarized'] {
  border-style: dashed;
  border-color: hsl(var(--context-map-accent));
}

button.pxd-context-map--tile[data-pinned] {
  border-style: solid;
  border-color: hsl(var(--context-map-ink));
  box-shadow: inset 0 0 0 0.5px hsl(var(--context-map-ink));
}

.pxd-context-map--tile[data-fate='dropped'] {
  opacity: 0.45;
  filter: grayscale(1);
}

.pxd-context-map--tile[data-kind='free'] {
  border: 1px dashed var(--color-gray-alpha-300);
  color: var(--color-foreground-secondary);
  background: repeating-linear-gradient(
    135deg,
    transparent 0 6px,
    var(--color-gray-alpha-200) 6px 7px
  );
  background-clip: padding-box;
}

.pxd-context-map--tile-label {
  padding: 7px 9px;
  -webkit-mask-image: linear-gradient(
    to right,
    #000 calc(100% - 22px),
    transparent calc(100% - 4px)
  );
  mask-image: linear-gradient(to right, #000 calc(100% - 22px), transparent calc(100% - 4px));
}

.pxd-context-map--tile[data-fate='summarized'] .pxd-context-map--tile-label {
  padding-right: 22px;
}

.pxd-context-map--tile-tokens {
  font-size: 11px;
}

.pxd-context-map--card {
  z-index: var(--popover-index);
  opacity: 0;
  transform: scale(0.96);
  transition:
    opacity 160ms var(--timing-function),
    transform 160ms var(--timing-function);
}

.pxd-context-map--card[data-ready] {
  opacity: 1;
  transform: scale(1);
}

.pxd-context-map--swatch {
  background-color: hsl(var(--context-map-accent));
}

.pxd-context-map--pct[data-level='normal'] {
  background-color: var(--color-gray-alpha-100);
  color: var(--color-foreground-secondary);
}

.pxd-context-map--pct[data-level='high'] {
  background-color: var(--color-amber-200);
  color: var(--color-amber-900);
}

.pxd-context-map--pct[data-level='full'] {
  background-color: var(--color-red-200);
  color: var(--color-red-900);
}

.pxd-context-map [data-kind='system'],
.pxd-context-map--card[data-kind='system'],
.pxd-context-map--card [data-kind='system'] {
  --context-map-bg: var(--color-gray-100-value);
  --context-map-border: var(--color-gray-400-value);
  --context-map-ink: var(--color-gray-900-value);
  --context-map-accent: var(--color-gray-700-value);
}

.pxd-context-map [data-kind='tools'],
.pxd-context-map--card[data-kind='tools'],
.pxd-context-map--card [data-kind='tools'] {
  --context-map-bg: var(--color-teal-200-value);
  --context-map-border: var(--color-teal-400-value);
  --context-map-ink: var(--color-teal-900-value);
  --context-map-accent: var(--color-teal-700-value);
}

.pxd-context-map [data-kind='memory'],
.pxd-context-map--card[data-kind='memory'],
.pxd-context-map--card [data-kind='memory'] {
  --context-map-bg: var(--color-purple-200-value);
  --context-map-border: var(--color-purple-400-value);
  --context-map-ink: var(--color-purple-900-value);
  --context-map-accent: var(--color-purple-700-value);
}

.pxd-context-map [data-kind='file'],
.pxd-context-map--card[data-kind='file'],
.pxd-context-map--card [data-kind='file'] {
  --context-map-bg: var(--color-blue-200-value);
  --context-map-border: var(--color-blue-400-value);
  --context-map-ink: var(--color-blue-900-value);
  --context-map-accent: var(--color-blue-700-value);
}

.pxd-context-map [data-kind='chat'],
.pxd-context-map--card[data-kind='chat'],
.pxd-context-map--card [data-kind='chat'] {
  --context-map-bg: var(--color-pink-200-value);
  --context-map-border: var(--color-pink-400-value);
  --context-map-ink: var(--color-pink-900-value);
  --context-map-accent: var(--color-pink-700-value);
}

.pxd-context-map [data-kind='result'],
.pxd-context-map--card[data-kind='result'],
.pxd-context-map--card [data-kind='result'] {
  --context-map-bg: var(--color-amber-200-value);
  --context-map-border: var(--color-amber-400-value);
  --context-map-ink: var(--color-amber-900-value);
  --context-map-accent: var(--color-amber-700-value);
}

.pxd-context-map [data-kind='summary'],
.pxd-context-map--card[data-kind='summary'],
.pxd-context-map--card [data-kind='summary'] {
  --context-map-bg: var(--color-green-200-value);
  --context-map-border: var(--color-green-400-value);
  --context-map-ink: var(--color-green-900-value);
  --context-map-accent: var(--color-green-700-value);
}

.pxd-context-map-card-enter-active,
.pxd-context-map-card-leave-active {
  transition:
    opacity 160ms var(--timing-function),
    transform 160ms var(--timing-function);
}

.pxd-context-map-card-enter-from,
.pxd-context-map-card-leave-to {
  opacity: 0;
  transform: scale(0.96);
}

.pxd-context-map-tile-enter-from,
.pxd-context-map-tile-leave-to {
  opacity: 0;
  transform: scale(0.92);
}

.pxd-context-map-roll-enter-active,
.pxd-context-map-roll-leave-active {
  transition:
    opacity 260ms var(--timing-function),
    transform 260ms var(--timing-function);
}

.pxd-context-map-roll-enter-from {
  opacity: 0;
  transform: translateY(8px);
}

.pxd-context-map-roll-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

@container (inline-size < 480px) {
  .pxd-context-map {
    --context-map-height: 240px;
  }

  .pxd-context-map--usage {
    flex-basis: 100%;
    justify-content: flex-start;
    margin-inline-start: 0;
  }
}

.pxd-context-map[data-animated='false'] .pxd-context-map--tile-item,
.pxd-context-map[data-animated='false'] .pxd-context-map--tile,
.pxd-context-map[data-animated='false'] .pxd-context-map-roll-enter-active,
.pxd-context-map[data-animated='false'] .pxd-context-map-roll-leave-active,
.pxd-context-map--card[data-animated='false'],
.pxd-context-map--card[data-animated='false'].pxd-context-map-card-enter-active,
.pxd-context-map--card[data-animated='false'].pxd-context-map-card-leave-active,
html[data-motion-reduced] .pxd-context-map--tile-item,
html[data-motion-reduced] .pxd-context-map--tile,
html[data-motion-reduced] .pxd-context-map--card,
html[data-motion-reduced] .pxd-context-map-roll-enter-active,
html[data-motion-reduced] .pxd-context-map-roll-leave-active,
html[data-motion-reduced] .pxd-context-map-card-enter-active,
html[data-motion-reduced] .pxd-context-map-card-leave-active {
  transition: none !important;
}

@media (prefers-reduced-motion: reduce) {
  .pxd-context-map--tile-item,
  .pxd-context-map--tile,
  .pxd-context-map--card,
  .pxd-context-map-roll-enter-active,
  .pxd-context-map-roll-leave-active,
  .pxd-context-map-card-enter-active,
  .pxd-context-map-card-leave-active {
    transition: none !important;
  }
}
</style>

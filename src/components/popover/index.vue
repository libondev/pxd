<script lang="ts" setup>
import type { PopoverEmits, PopoverProps } from './types'
import type { ComponentPublicInstance } from 'vue'
import { computed, mergeProps, onUpdated, shallowRef, useAttrs, watch } from 'vue'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { useFocusScope } from '../../composables/_internal/use-focus-scope.js'
import { allocateLayerZIndex, getLayerTarget } from '../../composables/_internal/use-layer-stack.js'
import { usePopover } from '../../composables/_internal/use-popover.js'
import { PRESET_MEDIA_QUERIES, useMediaQuery } from '../../composables/use-media-query.js'
import { useConfigProvider } from '../../contexts/config-provider.js'
import { getElement } from '../../utils/dom.js'
import { isTruthyProp, toArray } from '../../utils/format.js'
import PPopoverArrow from '../_internal/popover-arrow.vue'
import PPopoverTrigger from '../_internal/popover-trigger.vue'
import POverlay from '../overlay/index.vue'

defineOptions({
  name: 'PPopover',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<PopoverProps>(), {
  trigger: () => ['hover'],
  position: 'bottom',
  layout: 'auto',
  matchWidth: false,
  shrinkHeight: true,
  shrinkWidth: true,
  showDelay: 0,
  hideDelay: 0,
  interactive: true,
  autoPosition: true,
  destroyDelay: 3000,
  toggleOnTrigger: true,
  closeOnInvisible: true,
  initialFocus: false,
  returnFocus: true,
  closeOnPressEscape: true,
  closeOnOutsideClick: true,
  agent: true,
  asChild: false,
})

const emits = defineEmits<PopoverEmits>()

let triggerSource: Element | ComponentPublicInstance | null = null
let warnedResolve = false
let warnedForward = false

const arrowRef = shallowRef<HTMLElement | null>(null)
const triggerRef = shallowRef<HTMLElement | null>(null)
const wrapperRef = shallowRef<HTMLElement | null>(null)
const allocatedZIndex = shallowRef<number>()

const panelZIndex = computed(() => (props.zIndex === '' ? undefined : props.zIndex))
const effectiveZIndex = computed(() => panelZIndex.value ?? allocatedZIndex.value)
const overlayZIndex = computed(() => {
  const value = effectiveZIndex.value

  if (value === undefined) {
    return undefined
  }

  const number = Number(value)

  return Number.isFinite(number) ? number : undefined
})

const panelRole = computed(() => props.contentRole || 'dialog')
const teleportTarget = computed(() => getLayerTarget(triggerRef.value))
const isAsChild = computed(() => props.asChild && !props.triggerSelector)

const isSmallScreen = useMediaQuery(PRESET_MEDIA_QUERIES.IS_XS)
const configProvider = useConfigProvider()
const attrs = useAttrs()

if (props.asChild && props.triggerSelector) {
  console.warn(
    '[pxd] PPopover as-child renders a single trigger, so trigger-selector is ignored while it is set.',
  )
}

const layoutMode = computed(() =>
  props.layout === 'auto' ? (isSmallScreen.value ? 'sheet' : 'anchored') : props.layout,
)
const isSheet = computed(() => layoutMode.value === 'sheet')
const isPanelModal = computed(
  () => isSheet.value && (panelRole.value === 'dialog' || panelRole.value === 'alertdialog'),
)
const shouldTrapFocus = computed(() => {
  if (props.trapFocus !== undefined) {
    return props.trapFocus
  }

  return isTruthyProp(props.initialFocus) || toArray(props.trigger).includes('click')
})

let capturePreOpenFocus = () => {}
let suppressReturnFocus = () => {}

const popover = usePopover({
  modelValue: () => props.modelValue,
  trigger: () => props.trigger,
  triggerSelector: () => props.triggerSelector,
  alignPoint: () => props.alignPoint,
  disabled: () => props.disabled,
  sheet: isSheet,
  maxWidth: () => props.maxWidth,
  maxHeight: () => props.maxHeight,
  offset: () => props.offset,
  position: () => props.position,
  showDelay: () => props.showDelay,
  hideDelay: () => props.hideDelay,
  showArrow: () => props.showArrow,
  arrowColor: () => props.arrowColor,
  interactive: () => props.interactive,
  autoPosition: () => props.autoPosition,
  destroyDelay: () => props.destroyDelay,
  contentRole: () => props.contentRole,
  ariaTarget: () => props.ariaTarget,
  toggleOnTrigger: () => props.toggleOnTrigger,
  matchWidth: () => props.matchWidth,
  shrinkHeight: () => props.shrinkHeight,
  shrinkWidth: () => props.shrinkWidth,
  closeOnInvisible: () => props.closeOnInvisible,
  closeOnOutsideClick: () => props.closeOnOutsideClick,
  zIndex: () => effectiveZIndex.value,
  triggerRef,
  wrapperRef,
  arrowRef,
  onBeforeShow: () => {
    capturePreOpenFocus()
    allocatedZIndex.value = panelZIndex.value === undefined ? allocateLayerZIndex() : undefined
  },
  onVisibleChange: (visible) => emits('visible-change', visible),
  onShow: () => {
    emits('show')
    emits('update:model-value', true)
  },
  onHide: () => {
    emits('hide')
    emits('update:model-value', false)
  },
  onEscape: (ev) => emits('escape', ev),
  onOutsideClick: (ev) => {
    if (props.closeOnOutsideClick && !toArray(props.trigger).includes('manual')) {
      suppressReturnFocus()
    }

    emits('outside-click', ev)
  },
  onTriggerClick: (ev) => emits('trigger-click', ev),
  onKeydown: (ev) => emits('wrapper-keydown', ev),
})

const focusScope = useFocusScope(wrapperRef, {
  enabled: () => popover.isRevealed.value,
  trap: shouldTrapFocus,
  initialFocus: () => props.initialFocus,
  returnFocus: () => props.returnFocus,
  returnTarget: () => props.ariaTarget ?? popover.activeTriggerRef.value ?? triggerRef.value,
})

capturePreOpenFocus = focusScope.captureReturnTarget
suppressReturnFocus = focusScope.suppressReturnFocus

const triggerProps = computed(() =>
  mergeProps(
    {
      'data-popover': '',
      'data-visible': popover.isVisible.value,
      'data-disabled': props.disabled,
      ref: setTriggerElement,
    },
    attrs,
    {
      onClickCapture: withTriggerRefresh(popover.onTriggerClick),
      onContextmenu: withTriggerRefresh(popover.onTriggerContextmenu),
      onFocusinCapture: withTriggerRefresh(popover.onTriggerFocusIn),
      onFocusoutCapture: popover.onTriggerFocusOut,
      onPointerover: withTriggerRefresh(popover.onTriggerPointerOver),
      onPointerout: popover.onTriggerPointerOut,
      onPointermove: popover.onTriggerPointerMove,
    },
  ),
)

if (props.agent) {
  useAgentNode({
    name: 'popover',
    namedBy: 'button',
    el: () => triggerRef.value || undefined,
    state: () => ({ open: popover.isVisible.value }),
    actions: {
      setOpen: async (open) => {
        await (open ? popover.show() : popover.hide())
      },
      toggle: async () => {
        await (popover.isVisible.value ? popover.hide() : popover.show())
      },
    },
  })
}

function setTriggerElement(element: Element | ComponentPublicInstance | null) {
  triggerSource = element

  const node = getElement(triggerSource)

  if (element && !node && !warnedResolve) {
    warnedResolve = true
    console.warn('[pxd] PPopover as-child needs a child that resolves to a single element.')
  }

  triggerRef.value = node
}

function refreshTriggerElement() {
  if (!isAsChild.value) {
    return
  }

  const node = getElement(triggerSource)

  if (node && node !== triggerRef.value) {
    triggerRef.value = node
  }
}

function withTriggerRefresh<T extends (event: never) => void>(handler: T): T {
  return ((event: never) => {
    refreshTriggerElement()
    handler(event)
  }) as T
}

watch(
  triggerRef,
  (element) => {
    if (warnedForward || !isAsChild.value || !element || element.hasAttribute('data-popover')) {
      return
    }

    warnedForward = true
    console.warn('[pxd] PPopover as-child needs a child that forwards attributes to its element.')
  },
  { flush: 'post' },
)

onUpdated(refreshTriggerElement)

defineExpose({
  show: popover.show,
  hide: popover.hide,
  update: popover.throttledUpdatePosition,
})
</script>

<template>
  <PPopoverTrigger :as-child="isAsChild" :trigger-props="triggerProps">
    <slot />

    <template #panel>
      <POverlay
        v-if="popover.isRender.value"
        :model-value="popover.isRevealed.value"
        :z-index="overlayZIndex"
        :to="teleportTarget"
        :variant="isSheet ? 'default' : 'none'"
        :close-on-press-escape="closeOnPressEscape"
        :lock-scroll-on-visible="isSheet"
        @escape="popover.escape"
      >
        <div
          ref="wrapperRef"
          tabindex="-1"
          :id="popover.contentId"
          :role="panelRole"
          :aria-modal="isPanelModal ? 'true' : undefined"
          :data-visible="popover.isRevealed.value"
          :inert="popover.isRevealed.value ? undefined : true"
          :data-layout="layoutMode"
          :data-position="popover.localPosition.value"
          :data-interactive="interactive"
          :class="wrapperClass"
          :style="popover.wrapperStyle.value"
          :aria-labelledby="ariaLabelledby"
          class="pxd-popover--wrapper sm:max-w-(--popover-max-width) fixed isolate z-(--popover-index) flex max-w-full will-change-transform outline-none data-[interactive=false]:pointer-events-none data-[visible=false]:pointer-events-none data-[visible=false]:transition-none! motion-reduced:data-[visible=false]:invisible"
          @keydown="popover.onWrapperKeydown"
          @pointerenter="popover.onWrapperPointerEnter"
          @pointerleave="popover.onWrapperPointerLeave"
        >
          <div
            class="pxd-popover--container min-h-0 pointer-events-none relative z-1 w-full max-w-inherit default-transition-duration default-transition-timing-function"
            :data-transition-type="isSheet ? 'fade-slide' : 'fade-scale'"
            :data-enter-motion="configProvider.enterMotion"
            :data-leave-motion="configProvider.leaveMotion"
          >
            <div
              class="pxd-popover--content h-full max-h-inherit max-w-inherit overflow-auto rounded-xl bg-background-100 shadow-border-menu"
              :class="contentClass"
            >
              <slot
                name="content"
                :active-trigger="popover.activeTriggerRef.value"
                :active-trigger-index="popover.activeTriggerIndex.value"
              />
            </div>

            <div
              v-if="showArrow"
              ref="arrowRef"
              class="pxd-popover--arrow pointer-events-none absolute z-1"
            >
              <PPopoverArrow
                fill="var(--popover-arrow-color,transparent)"
                stroke="var(--popover-arrow-border,transparent)"
              />
            </div>
          </div>
        </div>
      </POverlay>
    </template>
  </PPopoverTrigger>
</template>

<style lang="postcss">
.pxd-popover--wrapper {
  --popover-padding: calc(var(--popover-offset, 8) * 0.0625rem);
  --popover-origin: center;
  --popover-arrow-radius: 0.75rem;

  &[data-layout='anchored'] {
    max-height: min(var(--popover-available-height, 100svh), var(--popover-max-height));
  }

  &[data-layout='sheet'] {
    width: 100%;
    height: 100%;
    align-items: flex-end;
    pointer-events: none;
    max-height: 100svh;

    .pxd-popover--container {
      max-height: var(--popover-max-height);
    }

    .pxd-popover--content {
      width: 100%;
      border-radius: 0.75rem 0.75rem 0 0;
    }
  }

  &[data-position='top'] {
    --popover-origin: center bottom;
  }

  &[data-position='top-start'] {
    --popover-origin: left bottom;
  }

  &[data-position='top-end'] {
    --popover-origin: right bottom;
  }

  &[data-position='bottom'] {
    --popover-origin: center top;
  }

  &[data-position='bottom-start'] {
    --popover-origin: left top;
  }

  &[data-position='bottom-end'] {
    --popover-origin: right top;
  }

  &[data-position='left'] {
    --popover-origin: right center;
  }

  &[data-position='left-start'] {
    --popover-origin: right top;
  }

  &[data-position='left-end'] {
    --popover-origin: right bottom;
  }

  &[data-position='right'] {
    --popover-origin: left center;
  }

  &[data-position='right-start'] {
    --popover-origin: left top;
  }

  &[data-position='right-end'] {
    --popover-origin: left bottom;
  }

  &[data-position^='top'] {
    &[data-layout='anchored'] {
      padding-bottom: var(--popover-padding);
    }

    .pxd-popover--arrow {
      left: clamp(
        var(--popover-arrow-radius),
        var(--popover-arrow-x),
        calc(100% - var(--popover-arrow-radius) - 14px)
      );
      bottom: calc(2px - var(--popover-padding));
    }
  }

  &[data-position^='bottom'] {
    &[data-layout='anchored'] {
      padding-top: var(--popover-padding);
    }

    .pxd-popover--arrow {
      left: clamp(
        var(--popover-arrow-radius),
        var(--popover-arrow-x),
        calc(100% - var(--popover-arrow-radius) - 14px)
      );
      top: calc(2px - var(--popover-padding));
      transform: rotate(180deg);
    }
  }

  &[data-position^='left'] {
    &[data-layout='anchored'] {
      padding-right: var(--popover-padding);
    }

    .pxd-popover--arrow {
      top: clamp(
        calc(var(--popover-arrow-radius) + 3.5px),
        var(--popover-arrow-y),
        calc(100% - var(--popover-arrow-radius) - 10.5px)
      );
      right: calc(2px - var(--popover-padding));
      transform: translateX(4px) rotate(-90deg);
    }
  }

  &[data-position^='right'] {
    &[data-layout='anchored'] {
      padding-left: var(--popover-padding);
    }

    .pxd-popover--arrow {
      top: clamp(
        calc(var(--popover-arrow-radius) + 3.5px),
        var(--popover-arrow-y),
        calc(100% - var(--popover-arrow-radius) - 10.5px)
      );
      left: calc(2px - var(--popover-padding));
      transform: translateX(-4px) rotate(90deg);
    }
  }

  .pxd-popover--content:has(> [data-list]) {
    display: flex;
    flex-direction: column;
  }

  .pxd-popover--content.variant-inverted + .pxd-popover--arrow {
    --popover-arrow-border: var(--color-gray-300);
  }

  .pxd-popover--container {
    transition-property: opacity, transform;
    transform-origin: var(--popover-origin);
  }

  &[data-visible='true'] .pxd-popover--container {
    opacity: 1;
    pointer-events: auto;
  }

  &[data-visible='false'] .pxd-popover--container[data-transition-type='fade-scale'] {
    opacity: 0;
    transform: scale(var(--popover-scale));
  }

  &[data-visible='false'] .pxd-popover--container[data-transition-type='fade-slide'] {
    transform: translateY(100%);
  }
}
</style>

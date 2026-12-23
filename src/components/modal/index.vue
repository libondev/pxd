<script lang="ts" setup>
import type { OverlayCloseReason } from '../../composables/_internal/use-dialog-layer.js'
import type { ModalEmits, ModalProps } from './types'
import IconX from '@tabler/icons-vue/icons/IconX'
import { computed, shallowRef } from 'vue'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { dialogSectionClasses } from '../../composables/_internal/use-dialog-layer.js'
import { useModelValue } from '../../composables/_internal/use-model-value.js'
import { useSwipeDismiss } from '../../composables/_internal/use-swipe-dismiss.js'
import { PRESET_MEDIA_QUERIES, useMediaQuery } from '../../composables/use-media-query.js'
import { useConfigProvider } from '../../contexts/config-provider.js'
import { getCssUnitValue } from '../../utils/format.js'
import { getUniqueId } from '../../utils/helper.js'
import PDialogLayer from '../_internal/dialog-layer.vue'
import PButton from '../button/index.vue'
import PLoadingMask from '../loading-mask/index.vue'

defineOptions({
  name: 'PModal',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<ModalProps>(), {
  modelValue: false,
  initialFocus: false,
  defaultFooterStyle: true,
  defaultHeaderStyle: false,
  closeOnPressEscape: true,
  closeOnOutsideClick: true,
  closeable: false,
  swipeToClose: false,
})

const emits = defineEmits<ModalEmits>()

const titleId = getUniqueId()
const subtitleId = getUniqueId()

const panelRef = shallowRef<HTMLElement>()
const layerRef = shallowRef<InstanceType<typeof PDialogLayer>>()

const computedStyle = computed(() => {
  return {
    '--modal-width': getCssUnitValue(props.width),
  }
})

const defaultStyles = computed(() =>
  dialogSectionClasses(props.defaultHeaderStyle, props.defaultFooterStyle),
)

const { modelValue: isVisible, change } = useModelValue(props, emits)
const configProvider = useConfigProvider()

const isCompact = useMediaQuery(PRESET_MEDIA_QUERIES.IS_XS)
const swipeAvailable = computed(() => props.swipeToClose && isCompact.value)

const { dragging: swipeDragging, settling: swipeSettling } = useSwipeDismiss(panelRef, {
  visible: () => isVisible.value,
  enabled: () => swipeAvailable.value && !props.loading,
  motionReduced: () => !configProvider.enterMotion,
  position: () => 'bottom',
  onDismiss: (event) => layerRef.value?.closeIfAllowed('swipe', event),
})

useAgentNode({
  name: 'modal',
  el: () => panelRef.value,
  state: () => ({ open: isVisible.value }),
  actions: {
    setOpen: (open) => {
      change(Boolean(open), { reason: 'api' })
    },
  },
})

function onClose(reason: OverlayCloseReason, event?: Event) {
  emits('close', reason)

  return change(false, { reason, event })
}
</script>

<template>
  <PDialogLayer
    ref="layerRef"
    :visible="isVisible"
    transition="pxd-transition--modal"
    :loading="loading"
    :initial-focus="initialFocus"
    :before-close="beforeClose"
    :request-close="onClose"
    :close-on-press-escape="closeOnPressEscape"
    :close-on-outside-click="closeOnOutsideClick"
    :aria-labelledby="heading || $slots.heading ? titleId : undefined"
    :aria-describedby="subtitle || $slots.subtitle ? subtitleId : undefined"
    :style="computedStyle"
    @outside-click="emits('outside-click', $event)"
    @visible-change="emits('visible-change', $event)"
    @show="emits('show')"
    @hide="emits('hide')"
  >
    <template #default="{ closeIfAllowed }">
      <div
        data-modal
        ref="panelRef"
        class="pxd-modal group/modal left-0 translate-z-0 sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:[--t:scale(0.98)] sm:w-(--modal-width) max-sm:bottom-0 pointer-events-auto fixed isolate flex w-full max-w-full flex-col overflow-clip rounded-t-lg bg-background-100 shadow-border-modal default-transition-duration default-transition-timing-function outline-none [--o:0] data-[dragging]:overflow-visible data-[swipe-settling]:overflow-visible motion-safe:transition-[opacity,transform,scale,background-color,box-shadow,border-color,color] dark:bg-background-200"
        :class="wrapperClass"
        :aria-labelledby="heading || $slots.heading ? titleId : undefined"
        :aria-describedby="subtitle || $slots.subtitle ? subtitleId : undefined"
        :data-enter-motion="configProvider.enterMotion"
        :data-leave-motion="configProvider.leaveMotion"
        :data-swipe-settling="swipeSettling || undefined"
        :data-dragging="swipeDragging || undefined"
        v-bind="$attrs"
      >
        <div
          v-if="swipeToClose"
          data-swipe-handle
          aria-hidden="true"
          class="pxd-modal--handle top-0 sm:hidden w-18 min-h-10 py-2.5 after:h-1 after:w-9 absolute left-1/2 z-10 flex -translate-x-1/2 cursor-grab items-center justify-center group-data-dragging/modal:cursor-grabbing after:block after:rounded-full after:bg-gray-300"
        />

        <header
          class="pxd-modal--header p-5 relative shrink-0 empty:hidden"
          :class="[defaultStyles.headerClass, { 'pe-13': closeable }]"
        >
          <slot name="header">
            <h3
              v-if="heading || $slots.heading"
              :id="titleId"
              class="text-lg font-semibold tracking-tight mbs-0 mbe-1"
            >
              <slot name="heading">
                {{ heading }}
              </slot>
            </h3>

            <div
              v-if="subtitle || $slots.subtitle"
              :id="subtitleId"
              class="text-sm -mbs-1 mbe-1 text-gray-900"
            >
              <slot name="subtitle">
                {{ subtitle }}
              </slot>
            </div>
          </slot>

          <PButton
            v-if="closeable"
            icon-only
            size="xs"
            variant="ghost"
            class="top-5 right-5 absolute"
            :aria-label="configProvider.locale.interaction.close"
            :title="configProvider.locale.interaction.close"
            @click="closeIfAllowed('close-press', $event)"
          >
            <IconX aria-hidden="true" class="size-3" />
          </PButton>
        </header>

        <div
          class="pxd-modal--content empty:py-2.5 p-5 h-full flex-1 overflow-auto"
          :class="contentClass"
        >
          <slot />
        </div>

        <footer
          v-if="$slots.footer"
          class="pxd-modal--footer p-3 gap-2 relative flex shrink-0 items-center justify-between"
          :class="defaultStyles.footerClass"
        >
          <slot name="footer" />
        </footer>

        <PLoadingMask v-if="loading" :text="loadingText" />
      </div>
    </template>
  </PDialogLayer>
</template>

<style>
.pxd-modal {
  max-height: min(50rem, 80svh);
  translate: 0px calc(var(--swipe-offset, 0px)) 0px;
}

@media (min-width: 40rem) {
  .pxd-modal {
    translate: var(--tw-translate-x, 0px) var(--tw-translate-y, 0px);
  }
}

@supports (translate: round(nearest, 50%, 1px)) {
  @media (min-width: 40rem) {
    .pxd-modal {
      translate: round(nearest, var(--tw-translate-x, 0px), 1px)
        round(nearest, var(--tw-translate-y, 0px), 1px);
    }
  }
}

.pxd-modal::after {
  content: '';
  position: absolute;
  right: 0;
  left: 0;
  top: 100%;
  height: 200%;
  background: inherit;
  pointer-events: none;
}

.pxd-transition--modal-enter-active,
.pxd-transition--modal-leave-active {
  transition-property: transform, opacity;
}

.pxd-transition--modal-enter-from,
.pxd-transition--modal-leave-to,
.pxd-dialog[data-closing] > .pxd-modal {
  opacity: var(--o, 1);
  transform: var(--t, translate3d(0, 100%, 0));
}
</style>

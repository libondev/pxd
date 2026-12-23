<script lang="ts" setup>
import type { OverlayCloseReason } from '../../composables/_internal/use-dialog-layer.js'
import type { ComponentBeforeAction } from '../../types/shared/props'
import { computed } from 'vue'
import { useDialogLayer } from '../../composables/_internal/use-dialog-layer.js'
import PClientTeleport from './client-teleport.vue'

interface Props {
  visible?: boolean
  transition?: string
  backdrop?: boolean
  loading?: boolean
  initialFocus?: string | boolean
  beforeClose?: ComponentBeforeAction<[OverlayCloseReason]>
  /** Applies the close to the component's own model and reports whether it took effect. */
  requestClose: (reason: OverlayCloseReason, event?: Event) => boolean | void
  closeOnPressEscape?: boolean
  closeOnOutsideClick?: boolean
}

defineOptions({
  name: 'PDialogLayer',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  backdrop: true,
  loading: false,
  closeOnPressEscape: true,
  closeOnOutsideClick: true,
})

const emits = defineEmits<{
  'outside-click': [PointerEvent]
  'visible-change': [visible: boolean]
  show: []
  hide: []
}>()

const dialogClass = computed(() => [
  'pxd-dialog inset-0 m-0 p-0 pointer-events-auto fixed size-full max-h-full max-w-full overflow-visible border-0 bg-transparent text-inherit outline-none',
  props.backdrop
    ? 'backdrop:animate-dialog-backdrop backdrop:bg-background-100/80 backdrop:transition-opacity data-closing:backdrop:opacity-0'
    : 'backdrop:hidden',
])

const {
  setDialogRef,
  isClosing,
  closeIfAllowed,
  onCancel,
  onNativeClose,
  onDialogPointerDown,
  onDialogSubmit,
  onAfterLeave,
} = useDialogLayer({
  visible: () => props.visible,
  loading: () => props.loading,
  initialFocus: () => props.initialFocus,
  beforeClose: (reason) => props.beforeClose?.(reason),
  closeOnPressEscape: () => props.closeOnPressEscape,
  closeOnOutsideClick: () => props.closeOnOutsideClick,
  onClose: (reason, event) => props.requestClose(reason, event),
  onOutsidePress: (ev) => emits('outside-click', ev),
  onVisibleChange: (visible) => emits('visible-change', visible),
  onShow: () => emits('show'),
  onHide: () => emits('hide'),
})

defineExpose({
  closeIfAllowed,
})
</script>

<template>
  <PClientTeleport to="body">
    <dialog
      :ref="setDialogRef"
      :class="dialogClass"
      :data-closing="isClosing || undefined"
      @cancel="onCancel"
      @close="onNativeClose"
      @pointerdown="onDialogPointerDown"
      @submit="onDialogSubmit"
      v-bind="$attrs"
    >
      <Transition appear :name="transition" @after-leave="onAfterLeave">
        <slot v-if="visible" :close-if-allowed="closeIfAllowed" />
      </Transition>

      <!-- A teleport anchor must not share the dialog with the transition-owned panel: Vue derives
           the insert anchor from sibling nodes, and the panel's `_vte` text node breaks that. -->
      <div data-dialog-layer-host />
    </dialog>
  </PClientTeleport>
</template>

import type { MaybeRefOrGetter } from 'vue'
import { computed, onScopeDispose, shallowRef, toValue, watch } from 'vue'
import { isServer } from '../../utils/is.js'
import { useLayerScroll } from './use-layer-scroll.js'
import { allocateLayerZIndex, registerLayer, unregisterLayer } from './use-layer-stack.js'

export interface OverlayLayerOptions {
  visible: MaybeRefOrGetter<boolean>
  /** Teleport target of the panel: a dialog's layer host, or `body`. */
  target?: MaybeRefOrGetter<Element | string | null | undefined>
  zIndex?: MaybeRefOrGetter<number | undefined>
  lockScrollOnVisible?: MaybeRefOrGetter<boolean | undefined>
  /** The topmost open layer always owns Escape, whether or not it closes. */
  onPressEscape?: (ev: KeyboardEvent) => void
}

/** Joins the layer stack while visible: Escape routing and the page scroll lock. */
export function useOverlayLayer(options: OverlayLayerOptions) {
  const layerId = Symbol('pxd-overlay-layer')
  const allocatedZIndex = shallowRef<number>()

  const zIndex = computed(() => {
    const explicit = toValue(options.zIndex)

    return explicit === undefined ? allocatedZIndex.value : explicit
  })

  useLayerScroll({
    visible: options.visible,
    lockScroll: options.lockScrollOnVisible,
  })

  watch(
    () => Boolean(toValue(options.visible)),
    (visible) => {
      if (isServer()) {
        return
      }

      if (!visible) {
        unregisterLayer(layerId)

        return
      }

      allocatedZIndex.value = allocateLayerZIndex()
      registerLayer({
        id: layerId,
        kind: 'portal',
        target: options.target,
        zIndex: () => zIndex.value,
        onPressEscape: options.onPressEscape,
      })
    },
    { immediate: true },
  )

  onScopeDispose(() => {
    unregisterLayer(layerId)
  })

  return {
    zIndex,
  }
}

import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { nextTick, ref } from 'vue'
import { registerLayer, unregisterLayer } from '../../src/composables/_internal/use-layer-stack'
import { useOverlayLayer } from '../../src/composables/_internal/use-overlay-layer'
import { LAYER_Z_INDEX_BASE } from '../../src/constants/layer'
import { useSetupWrapper } from '../helpers/setup'

describe('useOverlayLayer', () => {
  afterEach(() => {
    document.documentElement.classList.remove('pointer-events-none')
  })

  function createLayer(options: Omit<Parameters<typeof useOverlayLayer>[0], 'visible'>) {
    const visible = ref(false)
    const { zIndex, unmount } = useSetupWrapper(() => useOverlayLayer({ ...options, visible }))

    return {
      visible,
      zIndex,
      unmount,
      show: async () => {
        visible.value = true
        await nextTick()
      },
      hide: async () => {
        visible.value = false
        await nextTick()
      },
    }
  }

  function createOverlay(handler: () => void, zIndex?: number, target?: Element) {
    const { unmount } = useSetupWrapper(() =>
      useOverlayLayer({
        visible: true,
        onPressEscape: handler,
        zIndex: () => zIndex,
        target: () => target,
      }),
    )

    return unmount
  }

  it('should join the stack while visible and leave it when hidden', async () => {
    const onPressEscape = vi.fn()
    const { show, hide, unmount } = createLayer({ onPressEscape, lockScrollOnVisible: true })

    await show()

    expect(document.documentElement.classList.contains('pointer-events-none')).toBe(true)

    const event = new Event('touchmove', { cancelable: true })
    document.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(onPressEscape).toHaveBeenCalledOnce()

    await hide()

    expect(document.documentElement.classList.contains('pointer-events-none')).toBe(false)

    const unlockedEvent = new Event('touchmove', { cancelable: true })
    document.dispatchEvent(unlockedEvent)
    expect(unlockedEvent.defaultPrevented).toBe(false)

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(onPressEscape).toHaveBeenCalledOnce()

    unmount()
  })

  it('should keep page interaction disabled until every layer unlocks', async () => {
    const first = createLayer({ lockScrollOnVisible: true })
    const second = createLayer({ lockScrollOnVisible: true })

    await first.show()
    await second.show()

    await first.hide()
    expect(document.documentElement.classList.contains('pointer-events-none')).toBe(true)

    await second.hide()
    expect(document.documentElement.classList.contains('pointer-events-none')).toBe(false)

    first.unmount()
    second.unmount()
  })

  it('should allocate a paint order above every open layer when none is given', async () => {
    const first = createLayer({})
    const second = createLayer({})

    expect(first.zIndex.value).toBeUndefined()

    await first.show()
    expect(first.zIndex.value).toBe(LAYER_Z_INDEX_BASE + 1)

    await second.show()
    expect(second.zIndex.value).toBe(LAYER_Z_INDEX_BASE + 2)

    first.unmount()
    second.unmount()
  })

  it('should keep an explicit z-index', async () => {
    const layer = createLayer({ zIndex: 42 })

    await layer.show()
    expect(layer.zIndex.value).toBe(42)

    layer.unmount()
  })

  function createEscapeLayer() {
    const onPressEscape = vi.fn()
    const { unmount } = useSetupWrapper(() =>
      useOverlayLayer({
        visible: true,
        onPressEscape,
      }),
    )

    return { onPressEscape, unmount }
  }

  it('should ignore Escape while composing', () => {
    const { onPressEscape, unmount } = createEscapeLayer()
    const event = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true })
    Object.assign(event, { isComposing: true })

    document.dispatchEvent(event)

    expect(onPressEscape).not.toHaveBeenCalled()

    unmount()
  })

  it('should ignore Escape already handled by a nested component', () => {
    const { onPressEscape, unmount } = createEscapeLayer()
    const event = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true })

    event.preventDefault()
    document.dispatchEvent(event)

    expect(onPressEscape).not.toHaveBeenCalled()

    unmount()
  })

  it('should ignore repeated Escape', () => {
    const { onPressEscape, unmount } = createEscapeLayer()
    const event = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true })
    Object.assign(event, { repeat: true })

    document.dispatchEvent(event)

    expect(onPressEscape).not.toHaveBeenCalled()

    unmount()
  })

  it('should route Escape only to the topmost layer and consume it', () => {
    const outer = vi.fn()
    const inner = vi.fn()
    const unmountOuter = createOverlay(outer)
    const unmountInner = createOverlay(inner)
    const event = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true })

    document.dispatchEvent(event)

    expect(inner).toHaveBeenCalledOnce()
    expect(outer).not.toHaveBeenCalled()
    expect(event.defaultPrevented).toBe(true)

    unmountOuter()
    unmountInner()
  })

  it('should order layers by z-index before registration order', () => {
    const high = vi.fn()
    const low = vi.fn()
    const unmountHigh = createOverlay(high, 20)
    const unmountLow = createOverlay(low, 5)

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))

    expect(high).toHaveBeenCalledOnce()
    expect(low).not.toHaveBeenCalled()

    unmountHigh()
    unmountLow()
  })

  it('should close layers in the same host in registration order', () => {
    const first = vi.fn()
    const second = vi.fn()
    const unmountFirst = createOverlay(first, 0)
    const unmountSecond = createOverlay(second, 0)

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))

    expect(second).toHaveBeenCalledOnce()
    expect(first).not.toHaveBeenCalled()

    unmountFirst()
    unmountSecond()
  })

  it('should let a layer hosted in a dialog win over a higher z-index on the page', () => {
    const dialog = document.createElement('dialog')
    const host = document.createElement('div')
    const dialogId = Symbol('dialog-layer')

    host.setAttribute('data-dialog-layer-host', '')
    dialog.append(host)
    document.body.append(dialog)
    registerLayer({ id: dialogId, kind: 'dialog', dialog })

    const page = vi.fn()
    const hosted = vi.fn()
    const unmountPage = createOverlay(page, 1000)
    const unmountHosted = createOverlay(hosted, 0, host)

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))

    expect(hosted).toHaveBeenCalledOnce()
    expect(page).not.toHaveBeenCalled()

    unmountPage()
    unmountHosted()
    unregisterLayer(dialogId)
    dialog.remove()
  })

  it('should react to lockScrollOnVisible changing while the layer is open', async () => {
    const visible = ref(true)
    const lockScrollOnVisible = ref(false)
    const { unmount } = useSetupWrapper(() => useOverlayLayer({ visible, lockScrollOnVisible }))

    expect(document.documentElement.classList.contains('pointer-events-none')).toBe(false)

    lockScrollOnVisible.value = true
    await nextTick()
    expect(document.documentElement.classList.contains('pointer-events-none')).toBe(true)

    lockScrollOnVisible.value = false
    await nextTick()
    expect(document.documentElement.classList.contains('pointer-events-none')).toBe(false)

    unmount()
  })
})

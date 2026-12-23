import { describe, expect, it } from 'vite-plus/test'
import {
  allocateLayerZIndex,
  getLayerTarget,
  registerLayer,
  unregisterLayer,
  useTopLayerTarget,
} from '../../src/composables/_internal/use-layer-stack'
import { LAYER_Z_INDEX_BASE } from '../../src/constants/layer'
import { runWithScope } from '../helpers/setup'

function createDialog() {
  const dialog = document.createElement('dialog')
  const host = document.createElement('div')

  host.setAttribute('data-dialog-layer-host', '')
  dialog.append(host)
  document.body.append(dialog)

  return { dialog, host }
}

describe('useLayerStack', () => {
  it('should resolve the host of the dialog an anchor sits in, and body otherwise', () => {
    const { dialog, host } = createDialog()
    const anchor = document.createElement('button')
    const pageAnchor = document.createElement('button')
    const id = Symbol('dialog-layer')

    dialog.append(anchor)
    document.body.append(pageAnchor)
    dialog.showModal()
    registerLayer({ id, kind: 'dialog', dialog })

    expect(getLayerTarget(anchor)).toBe(host)
    expect(getLayerTarget(pageAnchor)).toBe('body')
    expect(getLayerTarget(null)).toBe('body')

    dialog.close()
    unregisterLayer(id)
    expect(getLayerTarget(anchor)).toBe('body')

    dialog.remove()
    pageAnchor.remove()
  })

  it('should resolve the host of a closed dialog to body', () => {
    const { dialog } = createDialog()
    const anchor = document.createElement('button')
    const id = Symbol('dialog-layer')

    dialog.append(anchor)
    registerLayer({ id, kind: 'dialog', dialog })

    expect(getLayerTarget(anchor)).toBe('body')

    unregisterLayer(id)
    dialog.remove()
  })

  it('should fall back to a dialog that has no PXD host', () => {
    const dialog = document.createElement('dialog')
    const anchor = document.createElement('button')

    dialog.setAttribute('open', '')
    dialog.append(anchor)
    document.body.append(dialog)

    expect(getLayerTarget(anchor)).toBe(dialog)

    dialog.remove()
  })

  it('should allocate a paint order above every open layer', () => {
    const explicitId = Symbol('explicit-layer')
    const autoId = Symbol('auto-layer')

    expect(allocateLayerZIndex()).toBe(LAYER_Z_INDEX_BASE + 1)

    registerLayer({ id: explicitId, kind: 'portal', zIndex: 1500 })
    registerLayer({ id: autoId, kind: 'portal', zIndex: () => undefined })

    expect(allocateLayerZIndex()).toBe(1501)

    unregisterLayer(explicitId)
    unregisterLayer(autoId)
  })

  it('should follow the last dialog that entered the top layer', () => {
    const first = createDialog()
    const second = createDialog()
    const firstId = Symbol('first-dialog')
    const secondId = Symbol('second-dialog')
    const { result: target, stop } = runWithScope(() => useTopLayerTarget())

    expect(target.value).toBe('body')

    registerLayer({ id: firstId, kind: 'dialog', dialog: first.dialog })
    expect(target.value).toBe(first.host)

    registerLayer({ id: secondId, kind: 'dialog', dialog: second.dialog })
    expect(target.value).toBe(second.host)

    unregisterLayer(secondId)
    expect(target.value).toBe(first.host)

    unregisterLayer(firstId)
    expect(target.value).toBe('body')

    first.dialog.remove()
    second.dialog.remove()
    stop()
  })
})

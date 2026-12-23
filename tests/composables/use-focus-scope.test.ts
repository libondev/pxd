import { afterEach, describe, expect, it } from 'vite-plus/test'
import { nextTick, ref } from 'vue'
import { useFocusScope } from '../../src/composables/_internal/use-focus-scope'
import { registerLayer, unregisterLayer } from '../../src/composables/_internal/use-layer-stack'
import { useSetupWrapper } from '../helpers/setup'

function mountFixture() {
  const trigger = document.createElement('button')
  trigger.textContent = 'Trigger'

  const panel = document.createElement('div')
  panel.tabIndex = -1

  const first = document.createElement('button')
  first.textContent = 'First'

  const second = document.createElement('button')
  second.textContent = 'Second'

  panel.append(first, second)
  document.body.append(trigger, panel)

  return { trigger, panel, first, second }
}

describe('useFocusScope', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('should focus the initial element when activated and return focus on deactivation', async () => {
    const { trigger, panel, first } = mountFixture()
    const enabled = ref(false)

    trigger.focus()

    const { unmount } = useSetupWrapper(() =>
      useFocusScope(() => panel, {
        enabled,
        initialFocus: true,
        returnTarget: () => trigger,
      }),
    )

    enabled.value = true
    await nextTick()

    expect(document.activeElement).toBe(first)

    enabled.value = false
    await nextTick()

    expect(document.activeElement).toBe(trigger)

    unmount()
  })

  it('should focus a selector target when initialFocus is a selector string', async () => {
    const { panel, second } = mountFixture()
    second.dataset.target = 'true'
    const enabled = ref(false)

    const { unmount } = useSetupWrapper(() =>
      useFocusScope(() => panel, {
        enabled,
        initialFocus: '[data-target="true"]',
      }),
    )

    enabled.value = true
    await nextTick()

    expect(document.activeElement).toBe(second)

    unmount()
  })

  it('should trap Tab and Shift+Tab within the container when trap is enabled', async () => {
    const { panel, first, second } = mountFixture()
    const enabled = ref(false)

    const { unmount } = useSetupWrapper(() =>
      useFocusScope(() => panel, {
        enabled,
        trap: true,
        initialFocus: true,
      }),
    )

    enabled.value = true
    await nextTick()

    expect(document.activeElement).toBe(first)

    const shiftTab = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, cancelable: true })
    document.dispatchEvent(shiftTab)

    expect(shiftTab.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(second)

    const tab = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true })
    document.dispatchEvent(tab)

    expect(tab.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(first)

    unmount()
  })

  it('should stand down while a dialog is open above the scope', async () => {
    const { panel, first } = mountFixture()
    const enabled = ref(false)
    const dialog = document.createElement('dialog')
    const inside = document.createElement('button')
    const id = Symbol('focus-order-dialog')

    dialog.append(inside)
    document.body.append(dialog)

    const { unmount } = useSetupWrapper(() =>
      useFocusScope(() => panel, { enabled, trap: true, initialFocus: true }),
    )

    enabled.value = true
    await nextTick()
    expect(document.activeElement).toBe(first)

    registerLayer({ id, kind: 'dialog', dialog })
    inside.focus()

    const tab = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true })
    document.dispatchEvent(tab)

    expect(tab.defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(inside)

    unregisterLayer(id)
    const tabAfter = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true })
    document.dispatchEvent(tabAfter)

    expect(tabAfter.defaultPrevented).toBe(true)

    unmount()
    dialog.remove()
  })

  it('should keep trapping Tab for a scope inside the topmost dialog', async () => {
    const dialog = document.createElement('dialog')
    const panel = document.createElement('div')
    const first = document.createElement('button')
    const second = document.createElement('button')
    const id = Symbol('focus-order-inside-dialog')

    first.textContent = 'First'
    second.textContent = 'Second'
    panel.append(first, second)
    dialog.append(panel)
    dialog.setAttribute('open', '')
    document.body.append(dialog)

    registerLayer({ id, kind: 'dialog', dialog })

    const enabled = ref(false)
    const { unmount } = useSetupWrapper(() =>
      useFocusScope(() => panel, { enabled, trap: true, initialFocus: true }),
    )

    enabled.value = true
    await nextTick()
    expect(document.activeElement).toBe(first)

    second.focus()
    const tab = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true })
    document.dispatchEvent(tab)

    expect(tab.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(first)

    unregisterLayer(id)
    unmount()
    dialog.remove()
  })

  it('should blur a focused descendant when no external focusable return target exists', async () => {
    const { panel, first } = mountFixture()
    const enabled = ref(false)

    // No element focused beforehand (activeElement is body) and no returnTarget provided.
    const { unmount } = useSetupWrapper(() =>
      useFocusScope(() => panel, {
        enabled,
      }),
    )

    enabled.value = true
    await nextTick()

    first.focus()
    expect(document.activeElement).toBe(first)

    enabled.value = false
    await nextTick()

    expect(panel.contains(document.activeElement)).toBe(false)

    unmount()
  })

  it('should blur a focused descendant even when returnFocus is false', async () => {
    const { trigger, panel, first } = mountFixture()
    const enabled = ref(false)

    trigger.focus()

    const { unmount } = useSetupWrapper(() =>
      useFocusScope(() => panel, {
        enabled,
        returnFocus: false,
        returnTarget: () => trigger,
      }),
    )

    enabled.value = true
    await nextTick()

    first.focus()
    expect(document.activeElement).toBe(first)

    enabled.value = false
    await nextTick()

    expect(panel.contains(document.activeElement)).toBe(false)
    expect(document.activeElement).not.toBe(trigger)

    unmount()
  })

  it('should skip return focus when suppressReturnFocus is called before deactivation', async () => {
    const { trigger, panel, first } = mountFixture()
    const enabled = ref(false)

    trigger.focus()

    const { suppressReturnFocus, unmount } = useSetupWrapper(() =>
      useFocusScope(() => panel, {
        enabled,
        returnTarget: () => trigger,
      }),
    )

    enabled.value = true
    await nextTick()

    first.focus()
    suppressReturnFocus()
    enabled.value = false
    await nextTick()

    expect(panel.contains(document.activeElement)).toBe(false)
    expect(document.activeElement).not.toBe(trigger)

    unmount()
  })

  it('should preserve the pre-open focus target when captureReturnTarget is called before child focus moves inside', async () => {
    const { trigger, panel, first } = mountFixture()
    const enabled = ref(false)

    trigger.focus()

    const { captureReturnTarget, unmount } = useSetupWrapper(() =>
      useFocusScope(() => panel, {
        enabled,
      }),
    )

    captureReturnTarget()
    // Simulate a consumer focusing inside the panel before `enabled` flips to true.
    first.focus()
    enabled.value = true
    await nextTick()

    enabled.value = false
    await nextTick()

    expect(document.activeElement).toBe(trigger)

    unmount()
  })
})

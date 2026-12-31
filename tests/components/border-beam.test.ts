import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { nextTick } from 'vue'
import BorderBeam from '../../src/components/border-beam/index.vue'
import { installResizeObserverMock } from '../helpers/setup'

type MockCallback = (entries: unknown[], observer: unknown) => void

interface MockInstance {
  callback: MockCallback
  targets: Set<Element>
}

/** happy-dom delivers no IntersectionObserver callback; entries are replayed by hand. */
const instances: MockInstance[] = []

class MockIntersectionObserver {
  targets = new Set<Element>()
  callback: MockCallback

  constructor(callback: MockCallback) {
    this.callback = callback
    instances.push(this)
  }

  observe(el: Element) {
    this.targets.add(el)
  }

  unobserve(el: Element) {
    this.targets.delete(el)
  }

  disconnect() {
    this.targets.clear()
  }
}

function fire(isIntersecting: boolean) {
  for (const { callback, targets } of instances) {
    callback(
      Array.from(targets).map((target) => ({ target, isIntersecting })),
      {},
    )
  }
}

describe('border-beam', () => {
  beforeEach(() => {
    instances.length = 0
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })
  it('renders properly', () => {
    const wrapper = mount(BorderBeam, {
      slots: {
        default: 'Beam content',
      },
    })

    expect(wrapper.classes()).toContain('pxd-border-beam')
    expect(wrapper.text()).toBe('Beam content')
    expect(wrapper.find('.pxd-border-beam--bloom').exists()).toBe(true)

    wrapper.unmount()
  })

  it('should render the default slot', () => {
    const wrapper = mount(BorderBeam, {
      slots: {
        default: 'Slot Content',
      },
    })

    expect(wrapper.text()).toBe('Slot Content')

    wrapper.unmount()
  })

  it('should default animated to true', () => {
    const wrapper = mount(BorderBeam)

    expect(wrapper.attributes('data-variant')).toBe('glow')
    expect(wrapper.attributes('data-animated')).toBe('true')

    wrapper.unmount()
  })

  it('should reflect the line variant on data-variant', () => {
    const wrapper = mount(BorderBeam, {
      props: {
        variant: 'line',
      },
    })

    expect(wrapper.attributes('data-variant')).toBe('line')

    wrapper.unmount()
  })

  it('should reflect the bottom variant on data-variant', () => {
    const wrapper = mount(BorderBeam, {
      props: {
        variant: 'bottom',
      },
    })

    expect(wrapper.attributes('data-variant')).toBe('bottom')

    wrapper.unmount()
  })

  it('should reflect the animated prop on data-animated', async () => {
    const wrapper = mount(BorderBeam, {
      props: {
        animated: false,
      },
    })

    expect(wrapper.attributes('data-animated')).toBe('false')

    await wrapper.setProps({ animated: true })
    expect(wrapper.attributes('data-animated')).toBe('true')

    wrapper.unmount()
  })

  it('should set the strength variable clamped to [0, 1]', () => {
    const wrapper = mount(BorderBeam, {
      props: {
        strength: 0.5,
      },
    })

    expect(wrapper.attributes('style')).toContain('--border-beam-strength: 0.5')

    wrapper.unmount()
  })

  it('should clamp strength above 1 to 1', () => {
    const wrapper = mount(BorderBeam, {
      props: {
        strength: 2,
      },
    })

    expect(wrapper.attributes('style')).toContain('--border-beam-strength: 1')

    wrapper.unmount()
  })

  it('should clamp negative strength to 0', () => {
    const wrapper = mount(BorderBeam, {
      props: {
        strength: -0.5,
      },
    })

    expect(wrapper.attributes('style')).toContain('--border-beam-strength: 0')

    wrapper.unmount()
  })

  it('should not emit gradient variable when color is not set', () => {
    const wrapper = mount(BorderBeam)

    const style = wrapper.attributes('style') ?? ''

    expect(style).not.toContain('--pxd-border-beam-gradient')

    wrapper.unmount()
  })

  it('should build a single-color gradient', () => {
    const wrapper = mount(BorderBeam, {
      props: {
        color: '#ff0000',
      },
    })

    const style = wrapper.attributes('style') ?? ''

    expect(style).toContain(
      '--pxd-border-beam-gradient: linear-gradient(90deg, transparent 0%, #ff0000 22%, #ff0000 78%, transparent 100%)',
    )

    wrapper.unmount()
  })

  it('should distribute colors in array order along the gradient', () => {
    const wrapper = mount(BorderBeam, {
      props: {
        color: ['#ff0000', '#00ff00', '#0000ff'],
      },
    })

    const style = wrapper.attributes('style') ?? ''

    expect(style).toContain(
      '--pxd-border-beam-gradient: linear-gradient(90deg, transparent 0%, #ff0000 18%, #00ff00 51%, #0000ff 84%, transparent 100%)',
    )

    wrapper.unmount()
  })

  it('should not emit gradient variable for an empty color array', () => {
    const wrapper = mount(BorderBeam, {
      props: {
        color: [],
      },
    })

    const style = wrapper.attributes('style') ?? ''

    expect(style).not.toContain('--pxd-border-beam-gradient')

    wrapper.unmount()
  })

  it('should render only the layers needed for each variant', () => {
    const glow = mount(BorderBeam, { props: { variant: 'glow' } })
    expect(glow.find('.pxd-border-beam--glow').exists()).toBe(true)
    expect(glow.find('.pxd-border-beam--stroke').exists()).toBe(true)
    expect(glow.find('.pxd-border-beam--bloom').exists()).toBe(true)
    glow.unmount()

    const line = mount(BorderBeam, { props: { variant: 'line' } })
    expect(line.find('.pxd-border-beam--glow').exists()).toBe(false)
    expect(line.find('.pxd-border-beam--stroke').exists()).toBe(true)
    expect(line.find('.pxd-border-beam--bloom').exists()).toBe(false)
    line.unmount()

    const bottom = mount(BorderBeam, { props: { variant: 'bottom' } })
    expect(bottom.find('.pxd-border-beam--glow').exists()).toBe(false)
    expect(bottom.find('.pxd-border-beam--stroke').exists()).toBe(true)
    expect(bottom.find('.pxd-border-beam--bloom').exists()).toBe(true)
    bottom.unmount()
  })

  it('should pass through attrs to the root element', () => {
    const wrapper = mount(BorderBeam, {
      attrs: {
        class: 'custom-class',
        style: 'width: 120px; height: 80px;',
      },
    })

    expect(wrapper.classes()).toContain('custom-class')
    expect(wrapper.attributes('style')).toContain('width: 120px')

    wrapper.unmount()
  })

  it('should compute an arc-length orbit path from element size and border-radius', async () => {
    const ro = installResizeObserverMock()
    const wrapper = mount(BorderBeam, {
      attachTo: document.body,
      attrs: {
        style: 'border-radius: 12px;',
      },
    })

    await nextTick()

    const el = wrapper.element as HTMLElement
    Object.defineProperty(el, 'offsetWidth', { value: 600, configurable: true })
    Object.defineProperty(el, 'offsetHeight', { value: 100, configurable: true })

    ro.fireAll()
    await nextTick()

    expect(wrapper.attributes('data-orbit-ready')).toBe('')
    expect(wrapper.attributes('style')).toContain(
      "--pxd-border-beam-path: path('M 12 0 L 588 0 A 12 12 0 0 1 600 12 L 600 88 A 12 12 0 0 1 588 100 L 12 100 A 12 12 0 0 1 0 88 L 0 12 A 12 12 0 0 1 12 0 Z')",
    )

    wrapper.unmount()
  })

  it('should clamp pill border-radius to half the shorter edge', async () => {
    const ro = installResizeObserverMock()
    const wrapper = mount(BorderBeam, {
      attachTo: document.body,
      props: {
        variant: 'line',
      },
      attrs: {
        style: 'border-radius: 9999px;',
      },
    })

    await nextTick()

    const el = wrapper.element as HTMLElement
    Object.defineProperty(el, 'offsetWidth', { value: 300, configurable: true })
    Object.defineProperty(el, 'offsetHeight', { value: 40, configurable: true })

    ro.fireAll()
    await nextTick()

    expect(wrapper.attributes('style')).toContain(
      "--pxd-border-beam-path: path('M 20 0 L 280 0 A 20 20 0 0 1 300 20 A 20 20 0 0 1 280 40 L 20 40 A 20 20 0 0 1 0 20 A 20 20 0 0 1 20 0 Z')",
    )

    wrapper.unmount()
  })

  it('should not observe or emit orbit path for bottom variant', async () => {
    const ro = installResizeObserverMock()
    const wrapper = mount(BorderBeam, {
      props: {
        variant: 'bottom',
      },
    })

    await nextTick()
    expect(ro.observed()).toHaveLength(0)
    expect(wrapper.attributes('data-orbit-ready')).toBeUndefined()
    expect(wrapper.attributes('style') ?? '').not.toContain('--pxd-border-beam-path')

    wrapper.unmount()
  })

  it('pauses offscreen and resumes when it re-enters the viewport', async () => {
    const wrapper = mount(BorderBeam)
    await nextTick()

    expect(wrapper.attributes('data-offscreen')).toBeUndefined()

    fire(false)
    await nextTick()
    expect(wrapper.attributes('data-offscreen')).toBe('')

    fire(true)
    await nextTick()
    expect(wrapper.attributes('data-offscreen')).toBeUndefined()

    wrapper.unmount()
  })

  it('does not observe while animated is false', async () => {
    const wrapper = mount(BorderBeam, {
      props: {
        animated: false,
      },
    })
    await nextTick()

    expect(instances).toHaveLength(0)
    expect(wrapper.attributes('data-offscreen')).toBeUndefined()

    await wrapper.setProps({ animated: true })
    await nextTick()

    expect(instances).toHaveLength(1)

    wrapper.unmount()
  })

  it('stays running when IntersectionObserver is unavailable', async () => {
    vi.stubGlobal('IntersectionObserver', undefined)

    const wrapper = mount(BorderBeam)
    await nextTick()

    expect(wrapper.attributes('data-offscreen')).toBeUndefined()

    wrapper.unmount()
  })
})

import type { UptimeBarData } from '../../src/components/uptime-bar/types'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { nextTick } from 'vue'
import UptimeBar from '../../src/components/uptime-bar/index.vue'
import { installResizeObserverMock } from '../helpers/setup'

const data: UptimeBarData = [
  { date: 'Oct 11', uptime: 100 },
  { date: 'Oct 12', status: 'degraded', note: 'Elevated latency' },
  { date: 'Oct 13', uptime: 92.5 },
]

function bars(wrapper: ReturnType<typeof mount<typeof UptimeBar>>) {
  return wrapper.findAll('[role="img"]')
}

function stubWidth(element: Element, width: number) {
  Object.defineProperty(element, 'getBoundingClientRect', {
    configurable: true,
    value: () => ({ left: 0, width }),
  })
}

describe('uptime bar', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('renders one bar per visible slot and pads the missing days', () => {
    const wrapper = mount(UptimeBar, { props: { data, maxCount: 5 } })

    expect(bars(wrapper)).toHaveLength(5)
    expect(bars(wrapper)[0]!.attributes('aria-label')).toContain('No data')
    expect(bars(wrapper)[2]!.attributes('aria-label')).toContain('Operational')

    wrapper.unmount()
  })

  it('shows the label and the average uptime', () => {
    const wrapper = mount(UptimeBar, { props: { data, label: 'API', maxCount: 3 } })

    expect(wrapper.text()).toContain('API')
    expect(wrapper.find('.pxd-uptime-bar--average').text()).toBe('97.5% uptime')

    wrapper.unmount()
  })

  it('hides the average uptime when show-uptime is off', () => {
    const wrapper = mount(UptimeBar, {
      props: { data, label: 'API', showUptime: false, maxCount: 3 },
    })

    expect(wrapper.text()).toContain('API')
    expect(wrapper.find('.pxd-uptime-bar--average').exists()).toBe(false)

    wrapper.unmount()
  })

  it('derives the status from the uptime when no status is given', () => {
    const wrapper = mount(UptimeBar, { props: { data, maxCount: 3 } })

    expect(bars(wrapper)[0]!.classes()).toContain('is-up')
    expect(bars(wrapper)[1]!.classes()).toContain('is-degraded')
    expect(bars(wrapper)[2]!.classes()).toContain('is-down')

    wrapper.unmount()
  })

  it('steps the range down to fit the width', async () => {
    const observers = installResizeObserverMock()
    const wrapper = mount(UptimeBar, { props: { data, maxCount: 90 } })
    const strip = wrapper.find('.pxd-uptime-bar--strip').element

    await nextTick()
    stubWidth(strip, 400)
    Object.defineProperty(strip, 'offsetWidth', { configurable: true, value: 400 })
    observers.fireAll()
    await nextTick()

    expect(bars(wrapper)).toHaveLength(60)

    Object.defineProperty(strip, 'offsetWidth', { configurable: true, value: 100 })
    observers.fireAll()
    await nextTick()

    expect(bars(wrapper)).toHaveLength(20)

    wrapper.unmount()
  })

  it('shows the tooltip of the bar under the pointer', async () => {
    const wrapper = mount(UptimeBar, { props: { data, maxCount: 3 } })
    const strip = wrapper.find('.pxd-uptime-bar--strip')

    stubWidth(strip.element, 100)
    await strip.trigger('pointermove', { clientX: 20 })
    await nextTick()

    const tooltip = wrapper.find('.pxd-uptime-bar--tooltip')

    expect(tooltip.exists()).toBe(true)
    expect(tooltip.text()).toContain('Oct 11')
    expect(tooltip.text()).toContain('100% uptime')

    await strip.trigger('pointermove', { clientX: 90 })
    await nextTick()

    expect(wrapper.find('.pxd-uptime-bar--tooltip').text()).toContain('Outage')

    wrapper.unmount()
  })

  it('moves the tooltip with the keyboard', async () => {
    const wrapper = mount(UptimeBar, { props: { data, maxCount: 4 } })
    const strip = wrapper.find('.pxd-uptime-bar--strip')

    await strip.trigger('keydown', { key: 'ArrowRight' })
    await nextTick()

    expect(wrapper.find('.pxd-uptime-bar--tooltip').text()).toContain('No data')

    await strip.trigger('keydown', { key: 'End' })
    await nextTick()

    expect(wrapper.find('.pxd-uptime-bar--tooltip').text()).toContain('Outage')

    await strip.trigger('keydown', { key: 'Home' })
    await nextTick()

    expect(wrapper.find('.pxd-uptime-bar--tooltip').text()).toContain('No data')

    await strip.trigger('keydown', { key: 'Escape' })
    await nextTick()

    expect(wrapper.find('.pxd-uptime-bar--tooltip').exists()).toBe(false)

    wrapper.unmount()
  })

  it('keeps the tooltip inside the strip', async () => {
    const observers = installResizeObserverMock()
    const wrapper = mount(UptimeBar, { props: { data, maxCount: 3 } })
    const strip = wrapper.find('.pxd-uptime-bar--strip')

    await nextTick()
    stubWidth(strip.element, 300)
    Object.defineProperty(strip.element, 'offsetWidth', { configurable: true, value: 300 })
    observers.fireAll()
    await nextTick()

    await strip.trigger('keydown', { key: 'End' })
    await nextTick()

    const tooltip = wrapper.find('.pxd-uptime-bar--tooltip').element as HTMLElement

    Object.defineProperty(tooltip, 'offsetWidth', { configurable: true, value: 120 })
    observers.fireAll()
    await nextTick()

    expect(tooltip.style.transform).toBe('translateX(180px)')

    wrapper.unmount()
  })

  it('keeps a tapped tooltip open until the next tap outside', async () => {
    const wrapper = mount(UptimeBar, { props: { data, maxCount: 3 } })
    const strip = wrapper.find('.pxd-uptime-bar--strip')

    stubWidth(strip.element, 100)
    await strip.trigger('pointerdown', { clientX: 50, pointerType: 'touch' })
    await strip.trigger('pointerleave', { pointerType: 'touch' })
    await nextTick()

    expect(wrapper.find('.pxd-uptime-bar--tooltip').exists()).toBe(true)

    document.dispatchEvent(new PointerEvent('pointerdown'))
    await nextTick()

    expect(wrapper.find('.pxd-uptime-bar--tooltip').exists()).toBe(false)

    wrapper.unmount()
  })

  it('emits the clicked day and ignores the padding', async () => {
    const wrapper = mount(UptimeBar, { props: { data, maxCount: 5 } })
    const strip = wrapper.find('.pxd-uptime-bar--strip')

    stubWidth(strip.element, 100)

    await strip.trigger('click', { clientX: 10 })
    await strip.trigger('click', { clientX: 50 })
    await strip.trigger('click', { clientX: 90 })

    expect(wrapper.emitted('day-click')).toEqual([
      [data[0], 0],
      [data[2], 2],
    ])

    wrapper.unmount()
  })
})

import IconDeviceDesktop from '@tabler/icons-vue/icons/IconDeviceDesktop'
import IconMoon from '@tabler/icons-vue/icons/IconMoon'
import IconSun from '@tabler/icons-vue/icons/IconSun'
import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { defineComponent, nextTick } from 'vue'
import ThemeSwitcher from '../../src/components/theme-switcher/index.vue'

let originalMatchMedia: typeof window.matchMedia

function stubSystemScheme(initialDark: boolean) {
  let dark = initialDark
  const listeners = new Set<EventListener>()
  const mql = {
    get matches() {
      return dark
    },
    media: '',
    onchange: null,
    addEventListener: vi.fn((type: string, listener: EventListener) => {
      if (type === 'change') {
        listeners.add(listener)
      }
    }),
    removeEventListener: vi.fn((type: string, listener: EventListener) => {
      if (type === 'change') {
        listeners.delete(listener)
      }
    }),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }

  window.matchMedia = vi.fn().mockImplementation(() => mql)

  return {
    setDark(nextDark: boolean) {
      dark = nextDark

      for (const listener of listeners) {
        listener(new Event('change'))
      }
    },
  }
}

describe('theme-switcher', () => {
  beforeEach(() => {
    localStorage.clear()
    originalMatchMedia = window.matchMedia
    stubSystemScheme(false)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    window.matchMedia = originalMatchMedia
  })

  it('should toggle between auto and inverted when clicked', async () => {
    const wrapper = mount(ThemeSwitcher)

    await wrapper.find('button').trigger('click')
    await wrapper.find('button').trigger('click')

    expect(wrapper.emitted().toggle).toEqual([['inverted'], ['auto']])

    wrapper.unmount()
  })

  it('should emit change when clicked', async () => {
    const wrapper = mount(ThemeSwitcher)

    await wrapper.find('button').trigger('click')

    expect(wrapper.emitted().toggle).toEqual([['inverted']])
    expect(wrapper.emitted().change).toEqual([
      ['dark', expect.objectContaining({ source: 'user', reason: 'trigger-press' })],
    ])

    wrapper.unmount()
  })

  it('should emit change when the system scheme changes in auto mode', async () => {
    const system = stubSystemScheme(false)
    const wrapper = mount(ThemeSwitcher)

    expect(wrapper.emitted('change')).toBeUndefined()

    system.setDark(true)
    await nextTick()

    expect(wrapper.emitted('toggle')).toBeUndefined()
    expect(wrapper.emitted('change')).toEqual([
      ['dark', expect.objectContaining({ reason: 'system' })],
    ])

    system.setDark(false)
    await nextTick()

    expect(wrapper.emitted('change')?.at(-1)).toEqual([
      'light',
      expect.objectContaining({ reason: 'system' }),
    ])

    wrapper.unmount()
  })

  it('should not emit change when the system scheme changes in a fixed mode', async () => {
    const system = stubSystemScheme(true)
    localStorage.setItem('fe.system.color-scheme', 'light')
    const wrapper = mount(ThemeSwitcher)

    system.setDark(false)
    await nextTick()

    expect(wrapper.emitted('change')).toBeUndefined()

    wrapper.unmount()
  })

  it('should emit change with sync reason for a synchronized switcher', async () => {
    const Host = defineComponent({
      components: { ThemeSwitcher },
      template: '<div><ThemeSwitcher /><ThemeSwitcher /></div>',
    })
    const wrapper = mount(Host)
    const [first, second] = wrapper.findAllComponents(ThemeSwitcher)

    await first.find('button').trigger('click')

    expect(first.emitted().change).toEqual([
      ['dark', expect.objectContaining({ source: 'user', reason: 'trigger-press' })],
    ])
    expect(second.emitted().change).toEqual([['dark', expect.objectContaining({ reason: 'sync' })]])

    wrapper.unmount()
  })

  it('should show the device icon in auto mode', () => {
    const wrapper = mount(ThemeSwitcher)

    expect(wrapper.findComponent(IconDeviceDesktop).exists()).toBe(true)

    wrapper.unmount()
  })

  it('should show the moon icon when inverted on a light system', () => {
    localStorage.setItem('fe.system.color-scheme', 'inverted')
    const wrapper = mount(ThemeSwitcher)

    expect(wrapper.findComponent(IconMoon).exists()).toBe(true)

    wrapper.unmount()
  })

  it('should show the sun icon when inverted on a dark system', () => {
    stubSystemScheme(true)
    localStorage.setItem('fe.system.color-scheme', 'inverted')
    const wrapper = mount(ThemeSwitcher)

    expect(wrapper.findComponent(IconSun).exists()).toBe(true)

    wrapper.unmount()
  })
})

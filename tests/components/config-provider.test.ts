import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { createSSRApp, defineComponent, h, nextTick } from 'vue'
import { renderToString } from 'vue/server-renderer'
import ConfigProvider from '../../src/components/config-provider/index.vue'
import { useConfigProvider } from '../../src/contexts/config-provider'
import { installMutationObserverMock } from '../helpers/setup'

function stubComputedStyle(duration: string) {
  vi.stubGlobal(
    'getComputedStyle',
    vi.fn(() => ({
      getPropertyValue: () => duration,
    })),
  )
}

const LocaleConsumer = defineComponent({
  setup() {
    const configProvider = useConfigProvider()

    return () =>
      h('span', `${configProvider.locale.interaction.cancel}|${configProvider.locale.date.now}`)
  },
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('config-provider', () => {
  it('should render properly', () => {
    const wrapper = mount(ConfigProvider)

    expect(wrapper.html()).toMatchInlineSnapshot(
      `"<div data-config-provider="" class="pxd-config-provider h-inherit"></div>"`,
    )

    wrapper.unmount()
  })

  it('merges partial locale values and updates when locale changes', async () => {
    const wrapper = mount(ConfigProvider, {
      props: {
        locale: {
          interaction: {
            cancel: 'Close',
          },
        },
      },
      slots: {
        default: () => h(LocaleConsumer),
      },
    })

    expect(wrapper.find('span').text()).toBe('Close|Now')

    await wrapper.setProps({
      locale: {
        date: {
          now: 'Current time',
        },
      },
    })

    expect(wrapper.find('span').text()).toBe('Cancel|Current time')

    wrapper.unmount()
  })

  it('adds the root attribute when --duration is zero and removes it on unmount', () => {
    stubComputedStyle('0')

    const wrapper = mount(ConfigProvider)

    expect(document.documentElement.hasAttribute('data-motion-reduced')).toBe(true)

    wrapper.unmount()

    expect(document.documentElement.hasAttribute('data-motion-reduced')).toBe(false)
  })

  it('does not add the root attribute when --duration is not zero', () => {
    stubComputedStyle('.15s')

    const wrapper = mount(ConfigProvider)

    expect(document.documentElement.hasAttribute('data-motion-reduced')).toBe(false)

    wrapper.unmount()
  })

  it('updates the root attribute when root attributes change --duration', async () => {
    const observer = installMutationObserverMock()
    stubComputedStyle('.15s')

    const wrapper = mount(ConfigProvider)

    expect(document.documentElement.hasAttribute('data-motion-reduced')).toBe(false)

    stubComputedStyle('0')
    observer.fireAll()
    await nextTick()

    expect(document.documentElement.hasAttribute('data-motion-reduced')).toBe(true)

    wrapper.unmount()

    expect(document.documentElement.hasAttribute('data-motion-reduced')).toBe(false)
  })

  it('does not touch the root attribute during SSR', async () => {
    const root = document.documentElement

    vi.stubGlobal('document', undefined)

    try {
      const html = await renderToString(
        createSSRApp({
          render: () => h(ConfigProvider),
        }),
      )

      expect(html).toContain('data-config-provider')
    } finally {
      vi.unstubAllGlobals()
    }

    expect(root.hasAttribute('data-motion-reduced')).toBe(false)
  })
})

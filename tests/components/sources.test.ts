import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import { nextTick } from 'vue'
import Sources from '../../src/components/sources/index.vue'

const sources = [
  { title: 'Vue 3.3 release notes', url: 'https://blog.vuejs.org/posts/vue-3-3' },
  { title: 'Tailwind CSS v4.0', url: 'https://tailwindcss.com/blog/tailwindcss-v4' },
]

describe('sources', () => {
  it('renders the count and one link per source', () => {
    const wrapper = mount(Sources, {
      props: { data: sources },
    })

    expect(wrapper.find('.pxd-sources--title').text()).toBe('Used 2 sources')

    const links = wrapper.findAll('a')

    expect(links).toHaveLength(2)

    for (const [index, link] of links.entries()) {
      expect(link.attributes('href')).toBe(sources[index].url)
      expect(link.attributes('target')).toBe('_blank')
      expect(link.attributes('rel')).toBe('noreferrer')
      expect(link.text()).toContain(sources[index].title)
      expect(link.text()).toContain('(opens in a new tab)')
    }

    wrapper.unmount()
  })

  it('uses the singular label for one source', () => {
    const wrapper = mount(Sources, {
      props: { data: [sources[0]] },
    })

    expect(wrapper.find('.pxd-sources--title').text()).toBe('Used 1 source')

    wrapper.unmount()
  })

  it('updates the count when data changes', async () => {
    const wrapper = mount(Sources, {
      props: { data: sources },
    })

    await wrapper.setProps({ data: [sources[0]] })

    expect(wrapper.find('.pxd-sources--title').text()).toBe('Used 1 source')
    expect(wrapper.findAll('a')).toHaveLength(1)

    wrapper.unmount()
  })

  it('is expanded by default and starts collapsed when expand is false', () => {
    const wrapper = mount(Sources, {
      props: { data: sources },
    })

    expect((wrapper.find('details').element as HTMLDetailsElement).open).toBe(true)

    const collapsed = mount(Sources, {
      props: { data: sources, expand: false },
    })

    expect((collapsed.find('details').element as HTMLDetailsElement).open).toBe(false)

    collapsed.unmount()
    wrapper.unmount()
  })

  it('applies the expand command from outside', async () => {
    const wrapper = mount(Sources, {
      props: { data: sources, expand: false },
    })

    expect((wrapper.find('details').element as HTMLDetailsElement).open).toBe(false)

    await wrapper.setProps({ expand: true })
    await nextTick()

    expect((wrapper.find('details').element as HTMLDetailsElement).open).toBe(true)

    wrapper.unmount()
  })

  it('toggles open state on trigger click', async () => {
    const wrapper = mount(Sources, {
      props: { data: sources },
    })

    await wrapper.find('summary').trigger('click')
    await nextTick()

    expect((wrapper.find('details').element as HTMLDetailsElement).open).toBe(false)

    await wrapper.find('summary').trigger('click')
    await nextTick()

    expect((wrapper.find('details').element as HTMLDetailsElement).open).toBe(true)

    wrapper.unmount()
  })
})

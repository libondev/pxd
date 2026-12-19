import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import Welcome from '../../src/components/welcome/index.vue'

describe('welcome', () => {
  it('renders properly', () => {
    const wrapper = mount(Welcome)

    expect(wrapper.find('[data-welcome]').exists()).toBe(true)

    wrapper.unmount()
  })

  it('renders heading and description', () => {
    const wrapper = mount(Welcome, {
      props: {
        heading: 'What can I help with?',
        description: 'Ask a question or paste code.',
      },
    })

    expect(wrapper.find('.pxd-welcome--heading').text()).toBe('What can I help with?')
    expect(wrapper.find('.pxd-welcome--description').text()).toBe('Ask a question or paste code.')

    wrapper.unmount()
  })

  it('omits empty heading and description', () => {
    const wrapper = mount(Welcome)

    expect(wrapper.find('.pxd-welcome--header').exists()).toBe(false)
    expect(wrapper.find('.pxd-welcome--heading').exists()).toBe(false)
    expect(wrapper.find('.pxd-welcome--description').exists()).toBe(false)
    expect(wrapper.find('.pxd-welcome--content').exists()).toBe(false)

    wrapper.unmount()
  })

  it('renders heading and description slots', () => {
    const wrapper = mount(Welcome, {
      props: {
        heading: 'Fallback heading',
        description: 'Fallback description',
      },
      slots: {
        heading: '<span>Custom heading</span>',
        description: '<span>Custom description</span>',
      },
    })

    expect(wrapper.find('.pxd-welcome--heading').text()).toBe('Custom heading')
    expect(wrapper.find('.pxd-welcome--description').text()).toBe('Custom description')
    expect(wrapper.text()).not.toContain('Fallback')

    wrapper.unmount()
  })

  it('renders icon and default slots', () => {
    const wrapper = mount(Welcome, {
      slots: {
        icon: '<span>◆</span>',
        default: '<button>Start</button>',
      },
    })

    expect(wrapper.find('.pxd-welcome--icon').text()).toBe('◆')
    expect(wrapper.find('.pxd-welcome--content').text()).toBe('Start')

    wrapper.unmount()
  })

  it('forwards attributes to the root element', () => {
    const wrapper = mount(Welcome, {
      attrs: {
        class: 'custom-welcome',
        'aria-label': 'Start screen',
      },
    })

    const root = wrapper.find('[data-welcome]')

    expect(root.classes()).toContain('custom-welcome')
    expect(root.attributes('aria-label')).toBe('Start screen')

    wrapper.unmount()
  })
})

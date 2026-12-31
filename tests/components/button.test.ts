import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vite-plus/test'
import Button from '../../src/components/button/index.vue'

describe('button', () => {
  it('renders properly', () => {
    const wrapper = mount(Button, {
      slots: {
        default: 'Hello PXD!',
      },
    })

    expect(wrapper.text()).toContain('Hello PXD!')

    wrapper.unmount()
  })

  it('renders text when no default slot is provided', () => {
    const wrapper = mount(Button, {
      props: {
        text: 'Save',
      },
    })

    expect(wrapper.text()).toBe('Save')

    wrapper.unmount()
  })

  it('prefers the default slot over text', () => {
    const wrapper = mount(Button, {
      props: {
        text: 'Save',
      },
      slots: {
        default: 'Submit',
      },
    })

    expect(wrapper.text()).toBe('Submit')

    wrapper.unmount()
  })

  it('renders a numeric text value', () => {
    const wrapper = mount(Button, {
      props: {
        text: 0,
      },
    })

    expect(wrapper.text()).toBe('0')

    wrapper.unmount()
  })

  it('should render an default button', () => {
    const wrapper = mount(Button, {
      props: {
        variant: 'default',
      },
    })

    expect(wrapper.attributes('data-variant')).toBe('default')

    wrapper.unmount()
  })

  it('should emit a click event when clicked', async () => {
    const wrapper = mount(Button)

    await wrapper.find('button').trigger('click')

    expect(wrapper.emitted()).toHaveProperty('click')

    wrapper.unmount()
  })

  it('keeps the icon of an icon-only button when loading', async () => {
    const wrapper = mount(Button, {
      props: {
        iconOnly: true,
      },
      slots: {
        default: 'Icon',
      },
    })

    expect(wrapper.find('[data-button-loading]').exists()).toBe(false)
    expect(wrapper.text()).toBe('Icon')

    await wrapper.setProps({ loading: true })

    expect(wrapper.find('[data-button-loading] svg').exists()).toBe(true)
    expect(wrapper.text()).toBe('Icon')

    wrapper.unmount()
  })

  it('covers the content with an overlay when loading', async () => {
    const wrapper = mount(Button, {
      props: {
        loading: true,
      },
      slots: {
        default: 'Save',
        prefix: 'P',
        suffix: 'S',
      },
    })

    expect(wrapper.find('[data-button-loading]').exists()).toBe(true)
    expect(wrapper.find('[data-button-loading] svg').exists()).toBe(true)
    expect(wrapper.text()).toBe('PSaveS')

    await wrapper.setProps({ loading: false })

    expect(wrapper.find('[data-button-loading]').exists()).toBe(false)
    expect(wrapper.text()).toBe('PSaveS')

    wrapper.unmount()
  })

  it('defaults to a non-submitting button', () => {
    const wrapper = mount(Button, {
      slots: {
        default: 'Save',
      },
    })

    expect(wrapper.element.tagName).toBe('BUTTON')
    expect(wrapper.attributes('type')).toBe('button')

    wrapper.unmount()
  })

  it('keeps an explicit type passed through attrs', () => {
    const wrapper = mount(Button, {
      attrs: {
        type: 'submit',
      },
    })

    expect(wrapper.attributes('type')).toBe('submit')

    wrapper.unmount()
  })

  it('blocks interaction when disabled', async () => {
    const onClick = vi.fn()
    const wrapper = mount(Button, {
      props: {
        disabled: true,
      },
      attrs: { onClick },
      slots: {
        default: 'Save',
      },
    })

    expect(wrapper.attributes('disabled')).toBeDefined()

    await wrapper.trigger('click')

    expect(onClick).not.toHaveBeenCalled()

    wrapper.unmount()
  })

  it('ignores clicks while loading', async () => {
    const onClick = vi.fn()
    const wrapper = mount(Button, {
      props: {
        loading: true,
      },
      attrs: { onClick },
      slots: {
        default: 'Save',
      },
    })

    expect(wrapper.attributes('disabled')).toBeDefined()

    await wrapper.trigger('click')

    expect(onClick).not.toHaveBeenCalled()

    wrapper.unmount()
  })
})

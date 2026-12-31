import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vite-plus/test'
import { defineComponent, h, mergeProps } from 'vue'
import ButtonGroup from '../../src/components/button-group/index.vue'
import LinkButton from '../../src/components/link-button/index.vue'

describe('link-button', () => {
  it('should render properly', () => {
    const wrapper = mount(LinkButton, {
      props: {
        href: 'https://vuejs.org/',
        target: '_blank',
      },
    })

    const el = wrapper.element as HTMLAnchorElement

    expect(el.tagName).toBe('A')
    expect(el.href).toBe('https://vuejs.org/')
    expect(el.target).toBe('_blank')
    expect(el.rel).toBe('noopener noreferrer')

    wrapper.unmount()
  })

  it('lets attrs override the default rel of an external link', () => {
    const wrapper = mount(LinkButton, {
      props: {
        href: 'https://vuejs.org/',
        target: '_blank',
      },
      attrs: {
        rel: 'nofollow',
      },
    })

    expect(wrapper.attributes('rel')).toBe('nofollow')

    wrapper.unmount()
  })

  it('renders text when only a prefix slot is provided', () => {
    const wrapper = mount(LinkButton, {
      props: {
        href: '/',
        text: 'New chat',
      },
      slots: {
        prefix: '<span data-icon>+</span>',
      },
    })

    expect(wrapper.text()).toBe('+New chat')

    wrapper.unmount()
  })

  it('prefers the default slot over text', () => {
    const wrapper = mount(LinkButton, {
      props: {
        href: '/',
        text: 'New chat',
      },
      slots: {
        default: 'Slot label',
      },
    })

    expect(wrapper.text()).toBe('Slot label')

    wrapper.unmount()
  })

  it('should render external link icon when set', () => {
    const wrapper = mount(LinkButton, {
      props: {
        href: '/',
        externalIcon: true,
      },
    })

    const children = wrapper.element.children

    expect(children.length).toBe(2)
    expect(children[1].tagName).toBe('svg')

    wrapper.unmount()
  })

  it('renders a plain anchor for internal paths without a router', () => {
    const wrapper = mount(LinkButton, {
      props: {
        href: '/settings',
      },
    })

    expect(wrapper.element.tagName).toBe('A')
    expect(wrapper.attributes('href')).toBe('/settings')

    wrapper.unmount()
  })

  it('renders a router-link when the host registers one', () => {
    const RouterLink = defineComponent({
      props: {
        to: String,
      },
      setup: (linkProps) => () => h('a', { 'data-router-link': '', href: linkProps.to }),
    })

    const wrapper = mount(LinkButton, {
      props: {
        href: '/settings',
      },
      global: {
        components: {
          RouterLink,
        },
      },
    })

    expect(wrapper.find('[data-router-link]').attributes('href')).toBe('/settings')

    wrapper.unmount()
  })

  it('falls back to a plain button with a safe type when href is empty', () => {
    const wrapper = mount(LinkButton, {
      props: {
        href: '',
      },
    })

    expect(wrapper.element.tagName).toBe('BUTTON')
    expect(wrapper.attributes('type')).toBe('button')

    wrapper.unmount()
  })

  it('falls back to a disabled button when href is empty', async () => {
    const onClick = vi.fn()
    const wrapper = mount(LinkButton, {
      props: {
        href: '',
        disabled: true,
      },
      attrs: { onClick },
    })

    expect(wrapper.element.tagName).toBe('BUTTON')
    expect(wrapper.attributes('disabled')).toBeDefined()

    await wrapper.trigger('click')

    expect(onClick).not.toHaveBeenCalled()
    expect(wrapper.emitted('click')).toBeUndefined()

    wrapper.unmount()
  })

  it('emits click when clicked', async () => {
    const wrapper = mount(LinkButton, {
      props: {
        href: '/settings',
      },
      slots: {
        default: 'Settings',
      },
    })

    await wrapper.trigger('click')

    expect(wrapper.emitted('click')).toHaveLength(1)

    wrapper.unmount()
  })

  it('blocks clicks and navigation when disabled', async () => {
    const navigate = vi.fn()
    const wrapper = mount(LinkButton, {
      props: {
        href: '/settings',
        disabled: true,
      },
    })

    wrapper.element.addEventListener('click', navigate)

    await wrapper.trigger('click')

    expect(wrapper.emitted('click')).toBeUndefined()
    expect(navigate).not.toHaveBeenCalled()
    expect(wrapper.attributes('aria-disabled')).toBe('true')
    expect(wrapper.attributes('tabindex')).toBe('-1')

    wrapper.unmount()
  })

  it('blocks navigation when a router link is disabled', async () => {
    const navigate = vi.fn()
    const RouterLink = defineComponent({
      props: {
        to: String,
      },
      setup:
        (linkProps, { attrs }) =>
        () =>
          h(
            'a',
            mergeProps({ 'data-router-link': '', href: linkProps.to, onClick: navigate }, attrs),
          ),
    })

    const wrapper = mount(LinkButton, {
      props: {
        href: '/settings',
        disabled: true,
      },
      global: {
        components: {
          RouterLink,
        },
      },
    })

    await wrapper.find('[data-router-link]').trigger('click')

    expect(wrapper.emitted('click')).toBeUndefined()
    expect(navigate).not.toHaveBeenCalled()

    wrapper.unmount()
  })

  it('blocks clicks and navigation while loading', async () => {
    const navigate = vi.fn()
    const wrapper = mount(LinkButton, {
      props: {
        href: 'https://vuejs.org/',
        target: '_blank',
        loading: true,
      },
    })

    wrapper.element.addEventListener('click', navigate)

    await wrapper.trigger('click')

    expect(wrapper.emitted('click')).toBeUndefined()
    expect(navigate).not.toHaveBeenCalled()
    expect(wrapper.attributes('aria-disabled')).toBe('true')
    expect(wrapper.find('[data-button-loading]').exists()).toBe(true)

    wrapper.unmount()
  })

  it('inherits a disabled button group', async () => {
    const wrapper = mount(ButtonGroup, {
      props: {
        disabled: true,
      },
      slots: {
        default: () => h(LinkButton, { href: '/settings' }, () => 'Settings'),
      },
    })

    const link = wrapper.findComponent(LinkButton)

    await link.trigger('click')

    expect(link.emitted('click')).toBeUndefined()
    expect(link.attributes('aria-disabled')).toBe('true')

    wrapper.unmount()
  })

  it('inherits the variant of a button group', () => {
    const wrapper = mount(ButtonGroup, {
      props: {
        variant: 'primary',
      },
      slots: {
        default: () => h(LinkButton, { href: '/settings' }, () => 'Settings'),
      },
    })

    expect(wrapper.findComponent(LinkButton).attributes('data-variant')).toBe('primary')

    wrapper.unmount()
  })

  it('applies the variant to the link button', () => {
    const wrapper = mount(LinkButton, {
      props: {
        href: '/settings',
        variant: 'primary',
      },
    })

    expect(wrapper.attributes('data-variant')).toBe('primary')

    wrapper.unmount()
  })

  it('passes attrs through to the root element', () => {
    const wrapper = mount(LinkButton, {
      props: {
        href: '/settings',
      },
      attrs: {
        'aria-label': 'Settings',
        class: 'custom',
      },
    })

    expect(wrapper.attributes('aria-label')).toBe('Settings')
    expect(wrapper.classes()).toContain('custom')
    expect(wrapper.classes()).toContain('pxd-link-button')

    wrapper.unmount()
  })
})

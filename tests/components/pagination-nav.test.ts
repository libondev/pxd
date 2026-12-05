import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import PaginationNav from '../../src/components/pagination-nav/index.vue'

describe('pagination-nav', () => {
  it('should render properly', () => {
    const wrapper = mount(PaginationNav, {
      props: {
        prev: {
          label: 'Prev',
          href: '#',
        },
        next: {
          label: 'Next',
          href: '#',
        },
      },
      global: {
        stubs: {
          RouterLink: RouterLinkStub,
        },
      },
    })

    expect(wrapper.find('.pxd-pagination-nav--label.prev').text()).toBe('Prev')
    expect(wrapper.find('.pxd-pagination-nav--label.next').text()).toBe('Next')

    wrapper.unmount()
  })

  it('should render default slot', () => {
    const wrapper = mount(PaginationNav, {
      slots: {
        default: 'test',
      },
      global: {
        stubs: {
          RouterLink: RouterLinkStub,
        },
      },
    })

    expect(wrapper.find('.pxd-pagination-nav--children').text()).toBe('test')

    wrapper.unmount()
  })

  it('should render svg icons', () => {
    const wrapper = mount(PaginationNav, {
      props: {
        prev: {
          label: 'Prev',
          href: '#',
        },
        next: {
          label: 'Next',
          href: '#',
        },
      },
      global: {
        stubs: {
          RouterLink: RouterLinkStub,
        },
      },
    })

    expect(wrapper.find('.pxd-pagination-nav--label.prev svg').exists()).toBe(true)
    expect(wrapper.find('.pxd-pagination-nav--label.next svg').exists()).toBe(true)

    wrapper.unmount()
  })
})

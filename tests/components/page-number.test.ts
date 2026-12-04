import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import PageNumber from '../../src/components/page-number/index.vue'

describe('page-number', () => {
  it('renders pages calculated from total and pageSize', () => {
    const wrapper = mount(PageNumber, {
      props: {
        total: 100,
        pageSize: 20,
      },
    })

    expect(wrapper.findAll('.pxd-page-number--item')).toHaveLength(5)
    expect(wrapper.find('[aria-current="page"]').text()).toBe('1')

    wrapper.unmount()
  })

  it('collapses long page ranges around the current page', () => {
    const wrapper = mount(PageNumber, {
      props: {
        modelValue: 10,
        total: 200,
        pageSize: 10,
      },
    })

    expect(wrapper.findAll('.pxd-page-number--ellipsis')).toHaveLength(2)
    expect(wrapper.find('[aria-label="Page 1"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="Page 9"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="Page 10"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="Page 11"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="Page 20"]').exists()).toBe(true)

    wrapper.unmount()
  })

  it('renders pages from pageCount without total', () => {
    const wrapper = mount(PageNumber, {
      props: {
        pageCount: 3,
      },
    })

    expect(wrapper.findAll('.pxd-page-number--item')).toHaveLength(3)
    expect(wrapper.find('[aria-label="Page 3"]').exists()).toBe(true)

    wrapper.unmount()
  })

  it('prefers pageCount over total and pageSize', () => {
    const wrapper = mount(PageNumber, {
      props: {
        pageCount: 3,
        total: 1000,
        pageSize: 10,
      },
    })

    expect(wrapper.findAll('.pxd-page-number--item')).toHaveLength(3)
    expect(wrapper.find('[aria-label="Page 4"]').exists()).toBe(false)

    wrapper.unmount()
  })

  it('clamps an out-of-range modelValue to the last page', async () => {
    const wrapper = mount(PageNumber, {
      props: {
        modelValue: 20,
        total: 100,
        pageSize: 10,
      },
    })

    expect(wrapper.find('[aria-current="page"]').text()).toBe('10')
    expect(wrapper.find('[aria-label="Page 20"]').exists()).toBe(false)
    expect(wrapper.find('[aria-label="Next page"]').attributes('disabled')).toBeDefined()

    await wrapper.find('[aria-label="Previous page"]').trigger('click')

    expect(wrapper.emitted('update:model-value')).toEqual([[9]])

    wrapper.unmount()
  })

  it('corrects the page when the page count shrinks', async () => {
    const wrapper = mount(PageNumber, {
      props: {
        modelValue: 15,
        total: 200,
        pageSize: 10,
      },
    })

    await wrapper.setProps({ total: 20 })

    expect(wrapper.emitted('update:model-value')).toEqual([[2]])

    wrapper.unmount()
  })

  it('keeps a one-page gap as a page instead of an ellipsis', () => {
    const wrapper = mount(PageNumber, {
      props: {
        modelValue: 5,
        pageCount: 8,
      },
    })

    expect(wrapper.find('[aria-label="Page 7"]').exists()).toBe(true)
    expect(wrapper.findAll('.pxd-page-number--ellipsis')).toHaveLength(1)

    wrapper.unmount()
  })

  it('slides the page window at the start and end', async () => {
    const wrapper = mount(PageNumber, {
      props: {
        modelValue: 1,
        pageCount: 20,
      },
    })

    expect(wrapper.findAll('.pxd-page-number--item')).toHaveLength(6)
    expect(wrapper.find('[aria-label="Page 5"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="Page 20"]').exists()).toBe(true)

    await wrapper.setProps({ modelValue: 20 })

    expect(wrapper.find('[aria-label="Page 1"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="Page 16"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="Page 20"]').exists()).toBe(true)

    wrapper.unmount()
  })

  it('emits the selected page', async () => {
    const wrapper = mount(PageNumber, {
      props: {
        total: 100,
        pageSize: 20,
      },
    })

    await wrapper.find('[aria-label="Page 3"]').trigger('click')

    expect(wrapper.emitted('update:model-value')).toEqual([[3]])

    wrapper.unmount()
  })

  it('disables previous and next controls at range boundaries', async () => {
    const wrapper = mount(PageNumber, {
      props: {
        total: 100,
        pageSize: 20,
      },
    })

    expect(wrapper.find('[aria-label="Previous page"]').attributes('disabled')).toBeDefined()

    await wrapper.find('[aria-label="Next page"]').trigger('click')

    expect(wrapper.emitted('update:model-value')).toEqual([[2]])

    await wrapper.setProps({ modelValue: 5 })

    expect(wrapper.find('[aria-label="Next page"]').attributes('disabled')).toBeDefined()

    wrapper.unmount()
  })

  it('disables all page controls', async () => {
    const wrapper = mount(PageNumber, {
      props: {
        disabled: true,
        showQuickJumper: true,
        total: 100,
        pageSize: 20,
      },
    })

    expect(
      wrapper.findAll('button').every((button) => button.attributes('disabled') !== undefined),
    ).toBe(true)
    expect(wrapper.find('.pxd-page-number--jumper').attributes('disabled')).toBeDefined()

    await wrapper.find('[aria-label="Page 2"]').trigger('click')

    expect(wrapper.emitted('update:model-value')).toBeUndefined()

    wrapper.unmount()
  })

  it('jumps to the entered page when the quick jumper is shown', async () => {
    const wrapper = mount(PageNumber, {
      props: {
        showQuickJumper: true,
        total: 200,
        pageSize: 10,
      },
    })

    const input = wrapper.find('.pxd-page-number--jumper')
    await input.setValue('12')
    await input.trigger('keydown', { key: 'Enter' })

    expect(wrapper.emitted('update:model-value')).toEqual([[12]])

    wrapper.unmount()
  })

  it('should ignore Enter in the quick jumper while composing', async () => {
    const wrapper = mount(PageNumber, {
      props: {
        showQuickJumper: true,
        total: 200,
        pageSize: 10,
      },
    })

    const input = wrapper.find('.pxd-page-number--jumper')

    await input.setValue('12')

    const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    Object.assign(event, { isComposing: true })

    input.element.dispatchEvent(event)

    expect(wrapper.emitted('update:model-value')).toBeUndefined()

    wrapper.unmount()
  })

  it('limits quick-jumper pages to the available range', async () => {
    const wrapper = mount(PageNumber, {
      props: {
        showQuickJumper: true,
        total: 100,
        pageSize: 20,
      },
    })

    const input = wrapper.find('.pxd-page-number--jumper')
    await input.setValue('20')
    await input.trigger('blur')

    expect(wrapper.emitted('update:model-value')).toEqual([[5]])
    expect((input.element as HTMLInputElement).value).toBe('5')

    wrapper.unmount()
  })

  it('renders the collapsed range as a non-submitting button', () => {
    const wrapper = mount(PageNumber, {
      props: {
        modelValue: 10,
        total: 200,
        pageSize: 10,
      },
    })
    const ellipsis = wrapper.findAll('.pxd-page-number--ellipsis')

    expect(ellipsis.length).toBeGreaterThan(0)
    expect(ellipsis.every((button) => button.attributes('type') === 'button')).toBe(true)

    wrapper.unmount()
  })
})

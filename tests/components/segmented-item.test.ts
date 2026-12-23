import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import { h } from 'vue'
import SegmentedItem from '../../src/components/segmented-item/index.vue'
import Segmented from '../../src/components/segmented/index.vue'

const options = [
  { label: 'Tab 1', value: '1' },
  { label: 'Tab 2', value: '2' },
]

describe('segmented-item', () => {
  it('renders options and updates the group model', async () => {
    const wrapper = mount(Segmented, {
      props: {
        modelValue: '1',
        options,
      },
    })

    const items = wrapper.findAllComponents(SegmentedItem)
    expect(items).toHaveLength(2)
    expect(wrapper.text()).toContain('Tab 1')
    expect(wrapper.text()).toContain('Tab 2')
    expect(wrapper.find('[role="radiogroup"]').exists()).toBe(true)

    await items[1]!.find('input').setValue(true)
    expect(wrapper.emitted('update:model-value')).toEqual([['2']])

    wrapper.unmount()
  })

  it('should render radio inputs reflecting the group model', () => {
    const wrapper = mount(Segmented, {
      props: {
        modelValue: '1',
        options,
      },
    })

    const items = wrapper.findAllComponents(SegmentedItem)
    expect(items[0]!.find('input').attributes('type')).toBe('radio')
    expect(items[0]!.find('input').attributes('checked')).toBe('')
    expect(items[1]!.find('input').attributes('checked')).toBeUndefined()
    expect(items[0]!.attributes('role')).toBeUndefined()

    wrapper.unmount()
  })

  it('should disable all items when the group is disabled', () => {
    const wrapper = mount(Segmented, {
      props: {
        disabled: true,
        options,
      },
    })

    for (const item of wrapper.findAllComponents(SegmentedItem)) {
      expect(item.find('input').attributes('disabled')).toBe('')
    }

    wrapper.unmount()
  })

  it('should keep every item read-only when the group is read-only', async () => {
    const wrapper = mount(Segmented, {
      props: {
        modelValue: '1',
        readonly: true,
        options,
      },
    })

    const items = wrapper.findAllComponents(SegmentedItem)

    expect(wrapper.find('[role="radiogroup"]').attributes('aria-readonly')).toBe('true')
    expect(items[0]!.find('input').attributes('aria-readonly')).toBe('true')
    expect(items[0]!.attributes('data-readonly')).toBe('true')

    await items[1]!.find('input').setValue(true)
    await items[1]!.find('input').trigger('keydown', { key: 'ArrowDown' })
    await items[1]!.find('.pxd-segmented-item--label').trigger('focusin')

    expect(wrapper.emitted('update:model-value')).toBeUndefined()

    wrapper.unmount()
  })

  it('should disable a single item via options', () => {
    const wrapper = mount(Segmented, {
      props: {
        options: [
          { label: 'Tab 1', value: '1' },
          { label: 'Tab 2', value: '2', disabled: true },
        ],
      },
    })

    const items = wrapper.findAllComponents(SegmentedItem)
    expect(items[0]!.find('input').attributes('disabled')).toBeUndefined()
    expect(items[1]!.find('input').attributes('disabled')).toBe('')
    expect(items[1]!.attributes('data-disabled')).toBe('true')

    wrapper.unmount()
  })

  it('should select an item on focus', async () => {
    const wrapper = mount(Segmented, {
      props: {
        modelValue: '1',
        options,
      },
    })

    const items = wrapper.findAllComponents(SegmentedItem)
    await items[1]!.find('.pxd-segmented-item--label').trigger('focusin')

    expect(wrapper.emitted('update:model-value')).toEqual([['2']])

    wrapper.unmount()
  })

  it('should render the default slot label', () => {
    const wrapper = mount(Segmented, {
      slots: {
        default: () => h(SegmentedItem, { value: '1' }, () => 'Custom Label'),
      },
    })

    expect(wrapper.text()).toContain('Custom Label')

    wrapper.unmount()
  })

  it('should truncate long labels inside a flex-auto item without putting truncate on the flex container', () => {
    const wrapper = mount(Segmented, {
      props: {
        modelValue: '1',
        size: 'sm',
        options,
      },
    })

    const root = wrapper.find('[data-segmented]')
    const item = wrapper.find('[data-segmented-item]')
    const label = item.find('.pxd-segmented-item--label')
    const content = label.find('span')

    expect(root.classes()).toContain('max-w-full')
    expect(root.classes()).toContain('p-0.5')
    expect(item.classes()).toContain('flex-auto')
    expect(item.classes()).toContain('min-w-0')
    expect(label.classes()).not.toContain('truncate')
    expect(content.classes()).toContain('min-w-0')
    expect(content.classes()).toContain('truncate')

    wrapper.unmount()
  })
})

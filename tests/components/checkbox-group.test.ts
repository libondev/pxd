import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import CheckboxGroup from '../../src/components/checkbox-group/index.vue'
import { changePayloads } from '../helpers/changes'

const options = [
  { label: 'Option A', value: 'a' },
  { label: 'Option B', value: 'b' },
]

describe('checkbox-group', () => {
  it('renders properly', () => {
    const wrapper = mount(CheckboxGroup, {
      props: {
        modelValue: [],
      },
    })

    expect(wrapper.classes()).toContain('pxd-checkbox-group')
    expect(wrapper.attributes('role')).toBe('group')
    expect(wrapper.attributes('aria-label')).toBe('Checkbox Group')
    expect(wrapper.attributes('aria-multiselectable')).toBe('true')

    wrapper.unmount()
  })

  it('should render options as checkboxes', () => {
    const wrapper = mount(CheckboxGroup, {
      props: {
        options,
        modelValue: [],
      },
    })

    const inputs = wrapper.findAll('input')
    expect(inputs).toHaveLength(2)
    expect(inputs[0].attributes('value')).toBe('a')
    expect(inputs[1].attributes('value')).toBe('b')
    expect(wrapper.text()).toContain('Option A')
    expect(wrapper.text()).toContain('Option B')

    wrapper.unmount()
  })

  it('should render the default slot instead of options', () => {
    const wrapper = mount(CheckboxGroup, {
      props: {
        options,
        modelValue: [],
      },
      slots: {
        default: '<span>custom content</span>',
      },
    })

    expect(wrapper.find('input').exists()).toBe(false)
    expect(wrapper.text()).toContain('custom content')

    wrapper.unmount()
  })

  it('should select options included in modelValue', () => {
    const wrapper = mount(CheckboxGroup, {
      props: {
        options,
        modelValue: ['a'],
      },
    })

    const inputs = wrapper.findAll('input')
    expect(inputs[0].attributes('checked')).toBe('')
    expect(inputs[1].attributes('checked')).toBeUndefined()

    wrapper.unmount()
  })

  it('should emit update:model-value and change when unchecking an option', async () => {
    const wrapper = mount(CheckboxGroup, {
      props: {
        options,
        modelValue: ['a', 'b'],
      },
    })

    await wrapper.findAll('input')[0].setValue(false)

    expect(wrapper.emitted('update:model-value')?.[0]).toEqual([['b']])
    expect(changePayloads(wrapper)?.[0]).toEqual(['b'])

    wrapper.unmount()
  })

  it('should emit update:model-value when checking an option', async () => {
    const wrapper = mount(CheckboxGroup, {
      props: {
        options,
        modelValue: ['a'],
      },
    })

    await wrapper.findAll('input')[1].setValue(true)

    expect(wrapper.emitted('update:model-value')?.[0]).toEqual([['a', 'b']])

    wrapper.unmount()
  })

  it('should disable all checkboxes when the group is disabled', () => {
    const wrapper = mount(CheckboxGroup, {
      props: {
        options,
        modelValue: [],
        disabled: true,
      },
    })

    for (const input of wrapper.findAll('input')) {
      expect(input.attributes('disabled')).toBe('')
    }

    wrapper.unmount()
  })

  it('should select every enabled option with selectAll', () => {
    const wrapper = mount(CheckboxGroup, {
      props: {
        options,
        modelValue: ['a'],
      },
    })

    wrapper.vm.selectAll()

    expect(wrapper.emitted('update:model-value')?.[0]).toEqual([['a', 'b']])
    expect(changePayloads(wrapper)?.[0]).toEqual(['a', 'b'])

    const details = wrapper.emitted('change')?.[0]?.[1] as { reason?: string }
    expect(details.reason).toBe('api')

    wrapper.unmount()
  })

  it('should keep disabled values and skip disabled options in selectAll', () => {
    const wrapper = mount(CheckboxGroup, {
      props: {
        options: [
          { label: 'Option A', value: 'a' },
          { label: 'Option B', value: 'b', disabled: true },
          { label: 'Option C', value: 'c' },
        ],
        modelValue: ['b'],
      },
    })

    wrapper.vm.selectAll()

    expect(wrapper.emitted('update:model-value')?.[0]).toEqual([['b', 'a', 'c']])

    wrapper.unmount()
  })

  it('should not emit when every enabled option is already selected', () => {
    const wrapper = mount(CheckboxGroup, {
      props: {
        options,
        modelValue: ['a', 'b'],
      },
    })

    wrapper.vm.selectAll()

    expect(wrapper.emitted('update:model-value')).toBeUndefined()
    expect(wrapper.emitted('change')).toBeUndefined()

    wrapper.unmount()
  })

  it('should do nothing when selectAll is called on a disabled group', () => {
    const wrapper = mount(CheckboxGroup, {
      props: {
        options,
        modelValue: [],
        disabled: true,
      },
    })

    wrapper.vm.selectAll()

    expect(wrapper.emitted('update:model-value')).toBeUndefined()

    wrapper.unmount()
  })

  it('should report whether every enabled option is selected', async () => {
    const wrapper = mount(CheckboxGroup, {
      props: {
        options,
        modelValue: ['a'],
      },
    })

    expect(wrapper.vm.isAllSelected()).toBe(false)

    await wrapper.setProps({ modelValue: ['a', 'b'] })

    expect(wrapper.vm.isAllSelected()).toBe(true)

    wrapper.unmount()
  })

  it('should ignore disabled options when checking isAllSelected', () => {
    const wrapper = mount(CheckboxGroup, {
      props: {
        options: [
          { label: 'Option A', value: 'a' },
          { label: 'Option B', value: 'b', disabled: true },
          { label: 'Option C', value: 'c' },
        ],
        modelValue: ['a', 'c'],
      },
    })

    expect(wrapper.vm.isAllSelected()).toBe(true)

    wrapper.unmount()
  })

  it('should return false when there are no enabled options', () => {
    const wrapper = mount(CheckboxGroup, {
      props: {
        options: [{ label: 'Option A', value: 'a', disabled: true }],
        modelValue: ['a'],
      },
    })

    expect(wrapper.vm.isAllSelected()).toBe(false)

    wrapper.unmount()
  })

  it('should keep every checkbox read-only when the group is read-only', async () => {
    const wrapper = mount(CheckboxGroup, {
      props: {
        options,
        modelValue: ['a'],
        readonly: true,
      },
    })

    const group = wrapper.find('[data-checkbox-group]')

    expect(group.attributes('aria-readonly')).toBe('true')
    expect(wrapper.findAll('input')[0].attributes('aria-readonly')).toBe('true')

    await wrapper.findAll('input')[1].setValue(true)

    expect(wrapper.emitted('update:model-value')).toBeUndefined()

    wrapper.unmount()
  })

  it('should mark the group invalid', () => {
    const wrapper = mount(CheckboxGroup, {
      props: {
        invalid: true,
        options,
      },
    })

    expect(wrapper.find('[data-checkbox-group]').attributes('aria-invalid')).toBe('true')

    wrapper.unmount()
  })
})

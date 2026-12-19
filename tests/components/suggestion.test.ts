import IconSparkles from '@tabler/icons-vue/icons/IconSparkles'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import { markRaw } from 'vue'
import Suggestion from '../../src/components/suggestion/index.vue'

describe('suggestion', () => {
  it('renders properly', () => {
    const wrapper = mount(Suggestion, {
      props: {
        options: ['Summarize this document'],
      },
    })

    expect(wrapper.find('[data-suggestion]').exists()).toBe(true)

    wrapper.unmount()
  })

  it('renders string and object options', () => {
    const wrapper = mount(Suggestion, {
      props: {
        options: [
          'Summarize this document',
          { value: 'explain', label: 'Explain this code', description: 'Line by line' },
          { value: 'refactor' },
        ],
      },
    })

    const items = wrapper.findAll('[data-suggestion-item]')

    expect(items).toHaveLength(3)
    expect(items[0].text()).toBe('Summarize this document')
    expect(items[1].text()).toContain('Explain this code')
    expect(items[1].text()).toContain('Line by line')
    expect(items[2].text()).toBe('refactor')

    wrapper.unmount()
  })

  it('renders icon and description', () => {
    const wrapper = mount(Suggestion, {
      props: {
        options: [
          {
            value: 'summarize',
            label: 'Summarize',
            description: 'Pull out the key points',
            icon: markRaw(IconSparkles),
          },
        ],
      },
    })

    expect(wrapper.find('.pxd-suggestion--icon').exists()).toBe(true)
    expect(wrapper.find('.pxd-suggestion--description').text()).toBe('Pull out the key points')

    wrapper.unmount()
  })

  it('emits select with the chosen option', async () => {
    const wrapper = mount(Suggestion, {
      props: {
        options: ['Summarize this document', { value: 'explain', label: 'Explain' }],
      },
    })

    const items = wrapper.findAll('[data-suggestion-item]')

    await items[0].trigger('click')

    expect(wrapper.emitted('select')).toEqual([
      [{ value: 'Summarize this document', label: 'Summarize this document' }],
    ])

    await items[1].trigger('click')

    expect(wrapper.emitted('select')?.[1]).toEqual([{ value: 'explain', label: 'Explain' }])

    wrapper.unmount()
  })

  it('does not emit for a disabled option', async () => {
    const wrapper = mount(Suggestion, {
      props: {
        options: [
          { value: 'summarize', label: 'Summarize', disabled: true },
          { value: 'explain', label: 'Explain' },
        ],
      },
    })

    const items = wrapper.findAll('[data-suggestion-item]')

    expect(items[0].attributes('aria-disabled')).toBe('true')
    expect(items[0].attributes('disabled')).toBeUndefined()

    await items[0].trigger('click')

    expect(wrapper.emitted('select')).toBeUndefined()

    await items[1].trigger('click')

    expect(wrapper.emitted('select')).toHaveLength(1)

    wrapper.unmount()
  })

  it('disables every item when the group is disabled', async () => {
    const wrapper = mount(Suggestion, {
      props: {
        options: ['Summarize this document'],
        disabled: true,
      },
    })

    const items = wrapper.findAll('[data-suggestion-item]')

    expect(wrapper.find('[data-suggestion]').attributes('aria-disabled')).toBe('true')
    expect(items[0].attributes('aria-disabled')).toBe('true')

    await items[0].trigger('click')

    expect(wrapper.emitted('select')).toBeUndefined()

    wrapper.unmount()
  })

  it('names the group by its heading', () => {
    const wrapper = mount(Suggestion, {
      props: {
        heading: 'Continue with',
        options: ['Summarize this document'],
      },
    })

    const root = wrapper.find('[data-suggestion]')
    const heading = wrapper.find('.pxd-suggestion--heading')

    expect(root.attributes('role')).toBe('group')
    expect(heading.text()).toBe('Continue with')
    expect(root.attributes('aria-labelledby')).toBe(heading.attributes('id'))

    wrapper.unmount()
  })

  it('omits the heading and its label when neither is given', () => {
    const wrapper = mount(Suggestion, {
      props: {
        options: ['Summarize this document'],
      },
    })

    expect(wrapper.find('.pxd-suggestion--heading').exists()).toBe(false)
    expect(wrapper.find('[data-suggestion]').attributes('aria-labelledby')).toBeUndefined()

    wrapper.unmount()
  })

  it('renders heading and item slots', () => {
    const wrapper = mount({
      components: { Suggestion },
      template: `
        <Suggestion :options="options">
          <template #heading>
            <span>Custom heading</span>
          </template>

          <template #item="{ item, index }">
            <span class="custom-item">{{ index }}:{{ item.value }}</span>
          </template>
        </Suggestion>
      `,
      setup: () => ({
        options: [
          { value: 'summarize', label: 'Summarize' },
          { value: 'explain', label: 'Explain' },
        ],
      }),
    })

    expect(wrapper.find('.pxd-suggestion--heading').text()).toBe('Custom heading')
    expect(wrapper.findAll('.custom-item').map((item) => item.text())).toEqual([
      '0:summarize',
      '1:explain',
    ])

    wrapper.unmount()
  })

  it('stacks the items when direction is vertical', () => {
    const wrapper = mount(Suggestion, {
      props: {
        options: ['Summarize this document', 'Explain this code'],
        direction: 'vertical',
      },
    })

    expect(wrapper.find('.pxd-suggestion--list').classes()).toContain('flex-col')

    wrapper.unmount()
  })

  it('forwards attributes to the root element', () => {
    const wrapper = mount(Suggestion, {
      props: {
        options: ['Summarize this document'],
      },
      attrs: {
        class: 'custom-suggestion',
        'aria-label': 'Starters',
      },
    })

    const root = wrapper.find('[data-suggestion]')

    expect(root.classes()).toContain('custom-suggestion')
    expect(root.attributes('aria-label')).toBe('Starters')

    wrapper.unmount()
  })
})

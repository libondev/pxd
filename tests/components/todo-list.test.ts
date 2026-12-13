import type { TodoListItem } from '../../src/components/todo-list/types'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vite-plus/test'
import { h, nextTick, ref } from 'vue'
import TodoList from '../../src/components/todo-list/index.vue'

const ITEMS: TodoListItem[] = [
  { label: 'Rewrite types.d.ts', status: 'in_progress' },
  { label: 'Delete legacy components', status: 'pending' },
  { label: 'Sync docs', status: 'completed' },
]

async function mountTodoList(props: Record<string, unknown> = {}, slots?: Record<string, any>) {
  const wrapper = mount(TodoList, {
    props: { data: ITEMS, ...props },
    slots,
    global: {
      mocks: {
        // The default locale is enUS; the header text depends on it.
      },
    },
  })

  await nextTick()

  return wrapper
}

describe('todo-list', () => {
  it('renders every item with its label', async () => {
    const wrapper = await mountTodoList({ expand: true })

    expect(wrapper.findAll('.pxd-todo-list--item')).toHaveLength(3)
    expect(wrapper.text()).toContain('Rewrite types.d.ts')
    expect(wrapper.text()).toContain('Sync docs')

    wrapper.unmount()
  })

  it('renders an item description', async () => {
    const wrapper = await mountTodoList({
      expand: true,
      data: [{ label: 'Task', description: 'Extra detail' }],
    })

    expect(wrapper.find('.pxd-todo-list--description').text()).toBe('Extra detail')

    wrapper.unmount()
  })

  it('exposes the resolved status on each row', async () => {
    const wrapper = await mountTodoList({ expand: true })
    const items = wrapper.findAll('.pxd-todo-list--item')

    expect(items[0]?.attributes('data-status')).toBe('in_progress')
    expect(items[1]?.attributes('data-status')).toBe('pending')
    expect(items[2]?.attributes('data-status')).toBe('completed')

    wrapper.unmount()
  })

  it('falls back to pending when an item has no status', async () => {
    const wrapper = await mountTodoList({ expand: true, data: [{ label: 'Task' }] })

    expect(wrapper.find('.pxd-todo-list--item').attributes('data-status')).toBe('pending')

    wrapper.unmount()
  })

  it('renders the indicator and the body in every row', async () => {
    const wrapper = await mountTodoList({ expand: true })

    for (const item of wrapper.findAll('.pxd-todo-list--item')) {
      expect(item.find('.pxd-todo-list--indicator').exists()).toBe(true)
      expect(item.find('.pxd-todo-list--body').exists()).toBe(true)
    }

    wrapper.unmount()
  })

  it('renders one marker per item and an icon for the finished states', async () => {
    const wrapper = await mountTodoList({
      expand: true,
      data: [
        { label: 'A', status: 'pending' },
        { label: 'B', status: 'completed' },
        { label: 'C', status: 'canceled' },
      ],
    })
    const markers = wrapper.findAll('.pxd-todo-list--marker')

    expect(markers).toHaveLength(3)

    // Only the running state draws the spinner itself; the rest share one box.
    expect(markers[0]?.find('svg').exists()).toBe(false)
    expect(markers[1]?.find('svg').exists()).toBe(true)
    expect(markers[2]?.find('svg').exists()).toBe(true)

    wrapper.unmount()
  })

  it('summarises progress in the header', async () => {
    const wrapper = await mountTodoList({ heading: 'Tasks' })

    expect(wrapper.find('.pxd-todo-list--title').text()).toBe('Tasks')
    expect(wrapper.find('.pxd-todo-list--summary').text()).toBe('1/3')

    wrapper.unmount()
  })

  it('excludes canceled items from the progress summary', async () => {
    const wrapper = await mountTodoList({
      data: [
        { label: 'A', status: 'pending' },
        { label: 'B', status: 'completed' },
        { label: 'C', status: 'canceled' },
      ],
    })

    expect(wrapper.find('.pxd-todo-list--summary').text()).toBe('1/2')

    wrapper.unmount()
  })

  it('uses a custom header heading', async () => {
    const wrapper = await mountTodoList({ heading: 'Plan' })

    expect(wrapper.find('.pxd-todo-list--title').text()).toBe('Plan')

    wrapper.unmount()
  })

  it('omits the summary for an empty list', async () => {
    const wrapper = await mountTodoList({ data: [] })

    expect(wrapper.find('.pxd-todo-list--summary').exists()).toBe(false)
    expect(wrapper.find('.pxd-todo-list--empty').text()).toBe('No data available')

    wrapper.unmount()
  })

  it('uses a custom empty text', async () => {
    const wrapper = await mountTodoList({ data: [], empty: 'Nothing here' })

    expect(wrapper.find('.pxd-todo-list--empty').text()).toBe('Nothing here')

    wrapper.unmount()
  })

  it('cycles the status forward when an indicator is clicked', async () => {
    const wrapper = await mountTodoList({ expand: true })

    await wrapper.findAll('.pxd-todo-list--indicator')[1]?.trigger('click')
    await nextTick()

    expect(wrapper.emitted('change')?.[0]?.[0]).toMatchObject({
      index: 1,
      status: 'in_progress',
      prevStatus: 'pending',
    })
    expect(wrapper.emitted('update:model-value')?.[0]?.[0]).toEqual([
      ITEMS[0],
      { label: 'Delete legacy components', status: 'in_progress' },
      ITEMS[2],
    ])

    wrapper.unmount()
  })

  it('reopens a completed item', async () => {
    const wrapper = await mountTodoList({ expand: true })

    await wrapper.findAll('.pxd-todo-list--indicator')[2]?.trigger('click')
    await nextTick()

    expect(wrapper.emitted('change')?.[0]?.[0]).toMatchObject({
      index: 2,
      status: 'pending',
      prevStatus: 'completed',
    })

    wrapper.unmount()
  })

  it('reopens a canceled item', async () => {
    const wrapper = await mountTodoList({
      expand: true,
      data: [{ label: 'A', status: 'canceled' }],
    })

    await wrapper.find('.pxd-todo-list--indicator').trigger('click')
    await nextTick()

    expect(wrapper.emitted('change')?.[0]?.[0]).toMatchObject({
      status: 'pending',
      prevStatus: 'canceled',
    })

    wrapper.unmount()
  })

  it('updates internal state when uncontrolled', async () => {
    const wrapper = await mountTodoList({ expand: true })

    await wrapper.findAll('.pxd-todo-list--indicator')[1]?.trigger('click')
    await nextTick()

    expect(wrapper.findAll('.pxd-todo-list--item')[1]?.attributes('data-status')).toBe(
      'in_progress',
    )

    wrapper.unmount()
  })

  it('keeps the local status when the same items arrive in a new array', async () => {
    const wrapper = await mountTodoList({ expand: true })

    await wrapper.findAll('.pxd-todo-list--indicator')[1]?.trigger('click')
    await wrapper.setProps({ data: ITEMS.map((item) => ({ ...item })) })
    await nextTick()

    expect(wrapper.findAll('.pxd-todo-list--item')[1]?.attributes('data-status')).toBe(
      'in_progress',
    )

    wrapper.unmount()
  })

  it('keeps rendering the bound modelValue', async () => {
    const modelValue = ref(ITEMS)
    const wrapper = mount(TodoList, {
      props: { data: [], modelValue: modelValue.value, expand: true },
    })

    await nextTick()
    await wrapper.findAll('.pxd-todo-list--indicator')[1]?.trigger('click')
    await nextTick()

    expect(wrapper.findAll('.pxd-todo-list--item')).toHaveLength(3)
    expect(wrapper.findAll('.pxd-todo-list--item')[1]?.attributes('data-status')).toBe('pending')

    wrapper.unmount()
  })

  it('ignores clicks when readonly', async () => {
    const wrapper = await mountTodoList({ expand: true, readonly: true })

    expect(wrapper.findAll('.pxd-todo-list--indicator')[0]?.attributes('disabled')).toBeDefined()

    await wrapper.find('.pxd-todo-list--item').trigger('click')
    await nextTick()

    expect(wrapper.emitted('change')).toBeUndefined()
    expect(wrapper.emitted('update:model-value')).toBeUndefined()

    wrapper.unmount()
  })

  it('ignores clicks on a disabled item', async () => {
    const wrapper = await mountTodoList({
      expand: true,
      data: [{ label: 'A', disabled: true }],
    })

    await wrapper.find('.pxd-todo-list--item').trigger('click')
    await nextTick()

    expect(wrapper.emitted('change')).toBeUndefined()

    wrapper.unmount()
  })

  it('folds and unfolds from the trigger', async () => {
    const wrapper = await mountTodoList()

    await wrapper.find('summary').trigger('click')
    await nextTick()

    expect(wrapper.find('details').attributes('open')).toBeUndefined()

    await wrapper.find('summary').trigger('click')
    await nextTick()

    expect(wrapper.find('details').attributes('open')).toBeDefined()

    wrapper.unmount()
  })

  it('follows expand whenever it changes', async () => {
    const wrapper = await mountTodoList({ expand: false })

    expect(wrapper.find('details').attributes('open')).toBeUndefined()

    await wrapper.setProps({ expand: true })
    await nextTick()

    expect(wrapper.find('details').attributes('open')).toBeDefined()

    await wrapper.setProps({ expand: false })
    await nextTick()

    expect(wrapper.find('details').attributes('open')).toBeUndefined()

    wrapper.unmount()
  })

  it('keeps folding itself after expand changes', async () => {
    const wrapper = await mountTodoList({ expand: false })

    await wrapper.setProps({ expand: true })
    await nextTick()
    await wrapper.find('summary').trigger('click')
    await nextTick()

    expect(wrapper.find('details').attributes('open')).toBeUndefined()

    wrapper.unmount()
  })

  it('starts expanded by default', async () => {
    const wrapper = await mountTodoList()

    expect(wrapper.find('details').attributes('open')).toBeDefined()

    wrapper.unmount()
  })

  it('toggles folding from the header toggle button', async () => {
    const wrapper = await mountTodoList()
    const toggle = wrapper.find('.pxd-todo-list--toggle')

    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(toggle.attributes('aria-label')).toBe('Collapse')

    await toggle.trigger('click')
    await nextTick()

    expect(wrapper.find('details').attributes('open')).toBeUndefined()
    expect(wrapper.find('.pxd-todo-list--toggle').attributes('aria-label')).toBe('Expand')

    await wrapper.find('.pxd-todo-list--toggle').trigger('click')
    await nextTick()

    expect(wrapper.find('details').attributes('open')).toBeDefined()

    wrapper.unmount()
  })

  it('still folds from a click on the heading text', async () => {
    const wrapper = await mountTodoList({ heading: 'Tasks' })

    await wrapper.find('.pxd-todo-list--title').trigger('click')
    await nextTick()

    expect(wrapper.find('details').attributes('open')).toBeUndefined()

    wrapper.unmount()
  })

  it('drives the status through the exposed methods', async () => {
    const wrapper = await mountTodoList({
      expand: true,
      data: [{ id: 'a', label: 'A' }],
    })
    const vm = wrapper.vm as any

    vm.start('a')
    await nextTick()
    expect(wrapper.find('.pxd-todo-list--item').attributes('data-status')).toBe('in_progress')

    vm.complete('a')
    await nextTick()
    expect(wrapper.find('.pxd-todo-list--item').attributes('data-status')).toBe('completed')

    vm.cancel('a')
    await nextTick()
    expect(wrapper.find('.pxd-todo-list--item').attributes('data-status')).toBe('canceled')

    vm.reset('a')
    await nextTick()
    expect(wrapper.find('.pxd-todo-list--item').attributes('data-status')).toBe('pending')

    wrapper.unmount()
  })

  it('resolves an exposed method argument as an index', async () => {
    const wrapper = await mountTodoList({ expand: true })

    ;(wrapper.vm as any).complete(1)
    await nextTick()

    expect(wrapper.findAll('.pxd-todo-list--item')[1]?.attributes('data-status')).toBe('completed')

    wrapper.unmount()
  })

  it('ignores exposed status changes when readonly', async () => {
    const wrapper = await mountTodoList({ expand: true, readonly: true })

    ;(wrapper.vm as any).complete(0)
    await nextTick()

    expect(wrapper.emitted('update:model-value')).toBeUndefined()

    wrapper.unmount()
  })

  it('shows a clear control in the header only when clearable and non-empty', async () => {
    const wrapper = await mountTodoList()

    expect(wrapper.find('.pxd-todo-list--clear').exists()).toBe(false)

    await wrapper.setProps({ clearable: true })
    await nextTick()

    expect(wrapper.find('.pxd-todo-list--clear').exists()).toBe(true)
    expect(wrapper.find('.pxd-todo-list--clear').attributes('aria-label')).toBe('Clear')

    await wrapper.setProps({ data: [] })
    await nextTick()

    expect(wrapper.find('.pxd-todo-list--clear').exists()).toBe(false)

    wrapper.unmount()
  })

  it('shows the clear control in the simple variant when clearable', async () => {
    const wrapper = await mountTodoList({ variant: 'simple', clearable: true })

    expect(wrapper.find('.pxd-todo-list--clear').exists()).toBe(true)

    wrapper.unmount()
  })

  it('ignores clear() when not clearable', async () => {
    const wrapper = await mountTodoList()

    ;(wrapper.vm as any).clear()
    await nextTick()

    expect(wrapper.findAll('.pxd-todo-list--item')).toHaveLength(ITEMS.length)
    expect(wrapper.emitted('clear')).toBeUndefined()

    wrapper.unmount()
  })

  it('clears every item from the header button without folding the list', async () => {
    const wrapper = await mountTodoList({ clearable: true })
    const details = wrapper.find('details')

    await wrapper.find('.pxd-todo-list--clear').trigger('click')
    await nextTick()

    expect(wrapper.findAll('.pxd-todo-list--item')).toHaveLength(0)
    expect(wrapper.emitted('clear')?.[0]?.[0]).toEqual(ITEMS)
    expect(wrapper.emitted('update:model-value')?.[0]?.[0]).toEqual([])
    expect(wrapper.emitted('change')?.[0]?.[0]).toMatchObject({
      item: { label: 'Rewrite types.d.ts', status: 'in_progress' },
      index: 0,
      status: 'in_progress',
      prevStatus: 'in_progress',
      prevItems: ITEMS,
      items: [],
    })
    expect(wrapper.emitted('change')?.[0]?.[1]).toMatchObject({ reason: 'cleared' })
    expect(details.attributes('open')).toBeDefined()

    wrapper.unmount()
  })

  it('clears every item through the exposed method', async () => {
    const wrapper = await mountTodoList({ clearable: true })

    ;(wrapper.vm as any).clear()
    await nextTick()

    expect(wrapper.findAll('.pxd-todo-list--item')).toHaveLength(0)
    expect(wrapper.emitted('clear')?.[0]?.[0]).toEqual(ITEMS)
    expect(wrapper.emitted('update:model-value')?.[0]?.[0]).toEqual([])

    wrapper.unmount()
  })

  it('does nothing on clear when the list is already empty', async () => {
    const wrapper = await mountTodoList({ clearable: true, data: [] })

    ;(wrapper.vm as any).clear()
    await nextTick()

    expect(wrapper.emitted('clear')).toBeUndefined()
    expect(wrapper.emitted('change')).toBeUndefined()
    expect(wrapper.emitted('update:model-value')).toBeUndefined()

    wrapper.unmount()
  })

  it('hides the clear control and ignores clear() when readonly', async () => {
    const wrapper = await mountTodoList({ clearable: true, readonly: true })

    expect(wrapper.find('.pxd-todo-list--clear').exists()).toBe(false)

    ;(wrapper.vm as any).clear()
    await nextTick()

    expect(wrapper.findAll('.pxd-todo-list--item')).toHaveLength(ITEMS.length)
    expect(wrapper.emitted('clear')).toBeUndefined()
    expect(wrapper.emitted('change')).toBeUndefined()
    expect(wrapper.emitted('update:model-value')).toBeUndefined()

    wrapper.unmount()
  })

  it('exposes the running counts', async () => {
    const wrapper = await mountTodoList()

    expect((wrapper.vm as any).stats).toEqual({
      pending: 1,
      inProgress: 1,
      completed: 1,
      canceled: 0,
      total: 3,
    })

    wrapper.unmount()
  })

  it('follows a replaced data array', async () => {
    const wrapper = mount(TodoList, { props: { data: ITEMS, expand: true } })

    await nextTick()
    await wrapper.setProps({ data: [{ label: 'New task' }] })
    await nextTick()

    expect(wrapper.findAll('.pxd-todo-list--item')).toHaveLength(1)
    expect(wrapper.text()).toContain('New task')

    wrapper.unmount()
  })

  it('replaces the row through the item slot', async () => {
    const wrapper = await mountTodoList(
      { expand: true },
      { item: '<p class="custom-row">custom</p>' },
    )

    expect(wrapper.findAll('.pxd-todo-list--item')).toHaveLength(3)
    expect(wrapper.find('.custom-row').exists()).toBe(true)
    expect(wrapper.find('.pxd-todo-list--indicator').exists()).toBe(false)

    wrapper.unmount()
  })

  it('replaces the text through the item-content slot', async () => {
    const wrapper = await mountTodoList(
      { expand: true },
      {
        'item-content': (params: any) => h('p', { class: 'custom-text' }, `${params.item.label}!`),
      },
    )

    expect(wrapper.find('.pxd-todo-list--indicator').exists()).toBe(true)
    expect(wrapper.find('.custom-text').text()).toBe('Rewrite types.d.ts!')

    wrapper.unmount()
  })

  it('renders the heading and summary without a header slot', async () => {
    const wrapper = await mountTodoList({ expand: true, heading: 'Tasks' })

    expect(wrapper.find('.pxd-todo-list--title').text()).toBe('Tasks')
    expect(wrapper.find('.pxd-todo-list--summary').text()).toBe('1/3')

    wrapper.unmount()
  })
})

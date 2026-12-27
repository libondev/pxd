import type {
  SubagentsAgent,
  SubagentsAxisScope,
  SubagentsFooterScope,
  SubagentsHandoff,
  SubagentsHeaderScope,
  SubagentsLaneScope,
  SubagentsTask,
  SubagentsTaskScope,
} from '../../src/components/subagents/types'
import type { ChangeDetails } from '../../src/types/shared/change'
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vite-plus/test'
import { h, nextTick } from 'vue'
import { createAgent } from '../../src/agent'
import Subagents from '../../src/components/subagents/index.vue'

const SCALE = 0.75

const agents: SubagentsAgent[] = [
  { id: 'control', label: 'Orchestrator', role: 'orchestrator' },
  { id: 'worker', label: 'Worker', role: 'agent' },
]

const tasks: SubagentsTask[] = [
  { id: 'a', agent: 'control', label: 'Plan', start: 0, duration: 200, status: 'completed' },
  {
    id: 'b',
    agent: 'worker',
    label: 'Build',
    start: 100,
    duration: 400,
    from: 'a',
    status: 'running',
  },
  {
    id: 'c',
    agent: 'worker',
    label: 'Review',
    start: 550,
    duration: 250,
    from: 'b',
    status: 'pending',
  },
]

function taskButton(wrapper: ReturnType<typeof mount>, id: string) {
  return wrapper
    .findAll('.pxd-subagents--task')
    .find((button) => button.attributes('data-task') === id)!
}

describe('subagents', () => {
  it('renders lanes and task bars from the data, with pixel geometry', () => {
    const wrapper = mount(Subagents, { props: { agents, data: tasks, pxPerMs: SCALE } })

    expect(wrapper.find('[data-subagents]').exists()).toBe(true)
    expect(wrapper.findAll('.pxd-subagents--lane-mark')).toHaveLength(2)
    expect(wrapper.findAll('.pxd-subagents--lane-name').map((lane) => lane.text())).toEqual([
      'Orchestrator',
      'Worker',
    ])
    expect(wrapper.findAll('.pxd-subagents--task')).toHaveLength(3)

    const plan = taskButton(wrapper, 'a')

    expect(plan.attributes('style')).toContain('left: 0px')
    expect(plan.attributes('style')).toContain('top: 6px')
    expect(plan.attributes('style')).toContain('width: 150px')
    expect(plan.attributes('style')).toContain('height: 28px')
    expect(plan.attributes('aria-pressed')).toBe('false')
    expect(plan.text()).toBe('Plan')

    const build = taskButton(wrapper, 'b')

    expect(build.attributes('style')).toContain('left: 75px')
    expect(build.attributes('style')).toContain('top: 46px')
    expect(build.attributes('style')).toContain('width: 300px')

    wrapper.unmount()
  })

  it('keeps a fixed time scale and lets the scroller overflow horizontally', () => {
    const wrapper = mount(Subagents, { props: { agents, data: tasks, pxPerMs: 2 } })

    expect(wrapper.find('.pxd-subagents--content').attributes('style')).toContain('width: 1616px')
    expect(taskButton(wrapper, 'a').attributes('style')).toContain('width: 400px')
    expect(taskButton(wrapper, 'b').attributes('style')).toContain('width: 800px')
    expect(taskButton(wrapper, 'c').attributes('style')).toContain('width: 500px')
    expect(wrapper.find('.pxd-subagents--scroller').classes()).toContain('overflow-x-auto')
    expect(wrapper.find('.pxd-subagents--scroller').classes()).toContain('scrollbar-none')

    wrapper.unmount()
  })

  it('appends a lane a task names but agents omits', () => {
    const wrapper = mount(Subagents, {
      props: {
        agents: [{ id: 'control', label: 'Orchestrator' }],
        data: [{ id: 'x', agent: 'worker', label: 'Work', start: 0, duration: 100 }],
      },
    })

    expect(wrapper.findAll('.pxd-subagents--lane-mark')).toHaveLength(2)
    expect(wrapper.findAll('.pxd-subagents--lane-name').map((lane) => lane.text())).toEqual([
      'Orchestrator',
      'worker',
    ])

    wrapper.unmount()
  })

  it('shows the empty slot or text when data holds no task', () => {
    const wrapper = mount(Subagents, { props: { data: [], emptyText: 'No handoffs yet' } })

    expect(wrapper.find('.pxd-subagents--frame').exists()).toBe(false)
    expect(wrapper.find('.pxd-subagents--empty').text()).toBe('No handoffs yet')

    const slotted = mount(Subagents, {
      props: { data: [] },
      slots: { empty: () => h('span', { 'data-empty': '' }, 'Nothing here') },
    })

    expect(slotted.find('[data-empty]').text()).toBe('Nothing here')

    wrapper.unmount()
    slotted.unmount()
  })

  it('draws derived handoffs and names each for a screen reader', () => {
    const wrapper = mount(Subagents, { props: { agents, data: tasks, pxPerMs: SCALE } })
    const handoffs = wrapper.findAll('.pxd-subagents--handoff')

    expect(handoffs.map((edge) => edge.attributes('data-kind'))).toEqual(['spawn', 'delivery'])
    expect(handoffs[0].find('.pxd-subagents--edge-hit').attributes('aria-label')).toBe(
      'Handoff from Plan to Build',
    )
    expect(handoffs[1].find('.pxd-subagents--edge-hit').attributes('aria-label')).toBe(
      'Handoff from Build to Review',
    )
    expect(handoffs[0].find('.pxd-subagents--edge-base').attributes('d')).toContain('Q')
    expect(wrapper.findAll('.pxd-subagents--edges .pxd-subagents--port')).toHaveLength(0)
    expect(wrapper.findAll('.pxd-subagents--ports .pxd-subagents--port')).toHaveLength(2)

    const plot = wrapper.find('.pxd-subagents--plot').element
    const edges = plot.querySelector('.pxd-subagents--edges')!
    const firstTask = plot.querySelector('.pxd-subagents--task')!

    expect(edges.compareDocumentPosition(firstTask) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    wrapper.unmount()
  })

  it('selects a task on press, with a cancelable change and a click event', async () => {
    const wrapper = mount(Subagents, { props: { agents, data: tasks } })
    const build = taskButton(wrapper, 'b')

    await build.trigger('click')

    expect(wrapper.emitted('update:model-value')).toEqual([['b']])

    const [value, details] = wrapper.emitted('change')![0] as [unknown, ChangeDetails]

    expect(value).toBe('b')
    expect(details).toMatchObject({ source: 'user', reason: 'item-press', canceled: false })
    expect(build.attributes('aria-pressed')).toBe('true')
    expect(wrapper.emitted('task-click')?.[0]?.[0]).toMatchObject({ id: 'b' })

    const clickEvent = wrapper.emitted('task-click')?.[0]?.[1] as Event

    expect(clickEvent.type).toBe('click')

    await build.trigger('click')

    expect(wrapper.emitted('update:model-value')).toHaveLength(1)
    expect(wrapper.emitted('change')).toHaveLength(1)
    expect(wrapper.emitted('task-click')).toHaveLength(2)

    wrapper.unmount()
  })

  it('keeps the selection when a change handler cancels it', async () => {
    const wrapper = mount(Subagents, {
      props: {
        agents,
        data: tasks,
        onChange: (_value: unknown, details: ChangeDetails) => details.cancel?.(),
      },
    })

    await taskButton(wrapper, 'b').trigger('click')

    expect(wrapper.emitted('update:model-value')).toBeUndefined()

    const details = wrapper.emitted('change')?.[0]?.[1] as ChangeDetails

    expect(details.canceled).toBe(true)
    expect(taskButton(wrapper, 'b').attributes('aria-pressed')).toBe('false')

    wrapper.unmount()
  })

  it('centers the selected time in the viewport and dims what the cursor has not passed', () => {
    const wrapper = mount(Subagents, {
      props: { agents, data: tasks, pxPerMs: SCALE, defaultCurrentTime: 200 },
    })
    const cursor = wrapper.find('[role="slider"]')
    const scroller = wrapper.find('.pxd-subagents--scroller').element as HTMLElement

    expect(cursor.exists()).toBe(true)
    expect(cursor.attributes('aria-valuemin')).toBe('0')
    expect(cursor.attributes('aria-valuemax')).toBe('800')
    expect(cursor.attributes('aria-valuenow')).toBe('200')
    expect(cursor.attributes('aria-valuetext')).toBe('200ms')
    expect(cursor.attributes('aria-label')).toBe('Time cursor')

    expect(wrapper.find('.pxd-subagents--content').attributes('style')).toContain('width: 1216px')
    expect(wrapper.find('.pxd-subagents--timeline').attributes('style')).toContain('left: 308px')
    expect(scroller.scrollLeft).toBe(158)

    expect(taskButton(wrapper, 'a').find('.pxd-subagents--task-scrim').exists()).toBe(false)
    expect(
      taskButton(wrapper, 'b').find('.pxd-subagents--task-scrim').attributes('style'),
    ).toContain('inset(0 0 0 25%)')
    expect(taskButton(wrapper, 'c').find('.pxd-subagents--task-scrim').exists()).toBe(true)
    expect(
      taskButton(wrapper, 'c').find('.pxd-subagents--task-scrim').attributes('style'),
    ).toBeUndefined()

    wrapper.unmount()
  })

  it('hides the cursor without a time and when current-time is null', () => {
    const plain = mount(Subagents, { props: { agents, data: tasks, pxPerMs: SCALE } })

    expect(plain.find('[role="slider"]').exists()).toBe(false)
    expect(plain.find('.pxd-subagents--content').attributes('style')).toContain('width: 616px')

    const hidden = mount(Subagents, {
      props: {
        agents,
        data: tasks,
        pxPerMs: SCALE,
        defaultCurrentTime: 200,
        currentTime: null,
      },
    })

    expect(hidden.find('.pxd-subagents--cursor').exists()).toBe(false)
    expect(hidden.find('.pxd-subagents--content').attributes('style')).toContain('width: 616px')

    plain.unmount()
    hidden.unmount()
  })

  it('moves the cursor with the keyboard and scrolls the timeline to match', async () => {
    const wrapper = mount(Subagents, {
      props: { agents, data: tasks, pxPerMs: SCALE, defaultCurrentTime: 200 },
    })
    const cursor = wrapper.find('[role="slider"]')
    const scroller = wrapper.find('.pxd-subagents--scroller').element as HTMLElement

    await cursor.trigger('keydown', { key: 'ArrowRight' })

    expect(wrapper.emitted('update:current-time')).toEqual([[400]])
    expect(wrapper.emitted('time-change')?.[0]).toMatchObject([
      400,
      { source: 'user', reason: 'step-key' },
    ])
    expect(scroller.scrollLeft).toBe(308)

    await cursor.trigger('keydown', { key: 'End' })
    await cursor.trigger('keydown', { key: 'Home' })

    expect(wrapper.emitted('update:current-time')).toEqual([[400], [800], [0]])
    expect(scroller.scrollLeft).toBe(8)

    wrapper.unmount()
  })

  it('scrolls the content while dragging the fixed cursor', async () => {
    const wrapper = mount(Subagents, {
      props: { agents, data: tasks, pxPerMs: SCALE, defaultCurrentTime: 200 },
    })
    const cursor = wrapper.find('.pxd-subagents--cursor')
    const scroller = wrapper.find('.pxd-subagents--scroller').element as HTMLElement
    const capture = vi.fn()

    ;(cursor.element as HTMLElement).setPointerCapture = capture

    await cursor.trigger('pointerdown', { clientX: 500, pointerId: 1 })

    expect(capture).toHaveBeenCalledWith(1)
    expect(wrapper.find('[data-subagents]').attributes('data-scrubbing')).toBe('true')
    expect(wrapper.emitted('update:current-time')).toBeUndefined()
    expect(scroller.scrollLeft).toBe(158)

    await cursor.trigger('pointermove', { clientX: 620, pointerId: 1 })

    const moved = scroller.scrollLeft
    const movedTime = Math.round((moved - 8) / SCALE)

    expect(moved).toBeGreaterThanOrEqual(158 + 120)
    expect(moved).toBeLessThanOrEqual(608)
    expect(wrapper.emitted('update:current-time')).toEqual([[movedTime]])
    expect(wrapper.emitted('time-change')?.[0]).toMatchObject([
      movedTime,
      { source: 'user', reason: 'drag' },
    ])

    await cursor.trigger('pointerup', { clientX: 620, pointerId: 1 })

    expect(wrapper.emitted('update:current-time')).toEqual([[movedTime]])

    await nextTick()

    expect(wrapper.find('[data-subagents]').attributes('data-scrubbing')).toBeUndefined()

    wrapper.unmount()
  })

  it('scrolls horizontally with the wheel and keeps the page scroll at the edges', async () => {
    const wrapper = mount(Subagents, { props: { agents, data: tasks, pxPerMs: 2 } })
    const scroller = wrapper.find('.pxd-subagents--scroller')
    const el = scroller.element as HTMLElement

    Object.defineProperty(el, 'scrollWidth', { configurable: true, value: 1600 })
    Object.defineProperty(el, 'clientWidth', { configurable: true, value: 600 })

    const event = new WheelEvent('wheel', { deltaY: 120, cancelable: true, bubbles: true })

    el.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(true)
    expect(el.scrollLeft).toBe(120)

    el.scrollLeft = 1000

    const edge = new WheelEvent('wheel', { deltaY: 120, cancelable: true, bubbles: true })

    el.dispatchEvent(edge)

    expect(edge.defaultPrevented).toBe(false)
    expect(el.scrollLeft).toBe(1000)

    wrapper.unmount()
  })

  it('scrolls the timeline by the wheel while a cursor follows the center', () => {
    const wrapper = mount(Subagents, {
      props: { agents, data: tasks, pxPerMs: SCALE, defaultCurrentTime: 200 },
    })
    const el = wrapper.find('.pxd-subagents--scroller').element as HTMLElement

    Object.defineProperty(el, 'scrollWidth', { configurable: true, value: 1200 })
    Object.defineProperty(el, 'clientWidth', { configurable: true, value: 600 })

    const event = new WheelEvent('wheel', { deltaY: 150, cancelable: true, bubbles: true })

    el.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(true)
    expect(el.scrollLeft).toBe(308)
    expect(wrapper.emitted('update:current-time')).toEqual([[400]])
    expect(wrapper.emitted('time-change')?.[0]).toMatchObject([
      400,
      { source: 'user', reason: 'drag' },
    ])

    wrapper.unmount()
  })

  it('updates the time when the scroller is moved by hand', async () => {
    const wrapper = mount(Subagents, {
      props: { agents, data: tasks, pxPerMs: SCALE, defaultCurrentTime: 200 },
    })
    const scroller = wrapper.find('.pxd-subagents--scroller')

    ;(scroller.element as HTMLElement).scrollLeft = 308

    await scroller.trigger('scroll')

    expect(wrapper.emitted('update:current-time')).toEqual([[400]])
    expect(wrapper.emitted('time-change')?.[0]).toMatchObject([
      400,
      { source: 'user', reason: 'drag' },
    ])

    await scroller.trigger('scroll')

    expect(wrapper.emitted('update:current-time')).toEqual([[400]])

    wrapper.unmount()
  })

  it('follows a controlled current-time into the scroll position', async () => {
    const wrapper = mount(Subagents, {
      props: { agents, data: tasks, pxPerMs: SCALE, currentTime: 200 },
    })
    const scroller = wrapper.find('.pxd-subagents--scroller').element as HTMLElement

    expect(scroller.scrollLeft).toBe(158)

    await wrapper.setProps({ currentTime: 400 })

    expect(scroller.scrollLeft).toBe(308)

    wrapper.unmount()
  })

  it('turns scrubbing off when scrubbable is false', async () => {
    const wrapper = mount(Subagents, {
      props: {
        agents,
        data: tasks,
        pxPerMs: SCALE,
        defaultCurrentTime: 200,
        scrubbable: false,
      },
    })

    expect(wrapper.find('[role="slider"]').exists()).toBe(false)

    await wrapper.find('.pxd-subagents--cursor').trigger('pointerdown', { clientX: 500 })
    await wrapper.find('.pxd-subagents--cursor').trigger('keydown', { key: 'ArrowRight' })

    expect(wrapper.emitted('update:current-time')).toBeUndefined()

    wrapper.unmount()
  })

  it('highlights the chain of the selected task, and of the hovered one while hovering', async () => {
    const chainTasks: SubagentsTask[] = [
      { id: 'root', agent: 'control', label: 'Root', start: 0, duration: 1000 },
      { id: 'a', agent: 'w1', label: 'A', start: 100, duration: 200, from: 'root' },
      { id: 'b', agent: 'w2', label: 'B', start: 100, duration: 200, from: 'root' },
      { id: 'c', agent: 'control', label: 'C', start: 1200, duration: 100, from: ['a', 'b'] },
      { id: 'd', agent: 'w1', label: 'D', start: 1200, duration: 100, from: 'a' },
    ]
    const wrapper = mount(Subagents, {
      props: {
        agents: [{ id: 'control' }, { id: 'w1' }, { id: 'w2' }],
        data: chainTasks,
        defaultValue: 'a',
      },
    })

    expect(wrapper.find('.pxd-subagents--plot').attributes('data-chained')).toBe('true')
    expect(taskButton(wrapper, 'root').attributes('data-highlighted')).toBe('true')
    expect(taskButton(wrapper, 'a').attributes('data-highlighted')).toBe('true')
    expect(taskButton(wrapper, 'c').attributes('data-highlighted')).toBe('true')
    expect(taskButton(wrapper, 'd').attributes('data-highlighted')).toBe('true')
    expect(taskButton(wrapper, 'b').attributes('data-highlighted')).toBeUndefined()
    expect(
      wrapper
        .findAll('.pxd-subagents--handoff')
        .filter((edge) => edge.attributes('data-highlighted') === 'true'),
    ).toHaveLength(3)

    await taskButton(wrapper, 'b').trigger('pointerenter')

    expect(taskButton(wrapper, 'b').attributes('data-highlighted')).toBe('true')
    expect(taskButton(wrapper, 'a').attributes('data-highlighted')).toBeUndefined()
    expect(taskButton(wrapper, 'd').attributes('data-highlighted')).toBeUndefined()
    expect(
      wrapper
        .findAll('.pxd-subagents--handoff')
        .filter((edge) => edge.attributes('data-highlighted') === 'true'),
    ).toHaveLength(2)

    await taskButton(wrapper, 'b').trigger('pointerleave')

    expect(taskButton(wrapper, 'a').attributes('data-highlighted')).toBe('true')
    expect(taskButton(wrapper, 'b').attributes('data-highlighted')).toBeUndefined()

    wrapper.unmount()
  })

  it('walks and selects tasks with the arrow keys', async () => {
    const wrapper = mount(Subagents, { props: { agents, data: tasks } })
    const buttons = wrapper.findAll('.pxd-subagents--task')
    const focusSpy = vi.spyOn(buttons[1].element as HTMLElement, 'focus')

    await buttons[0].trigger('keydown', { key: 'ArrowRight' })

    expect(wrapper.emitted('update:model-value')).toEqual([['b']])
    expect(wrapper.emitted('change')?.[0]).toMatchObject([
      'b',
      { reason: 'item-press', source: 'user' },
    ])
    expect(focusSpy).toHaveBeenCalled()

    await buttons[1].trigger('keydown', { key: 'End' })

    expect(wrapper.emitted('update:model-value')).toEqual([['b'], ['c']])

    await buttons[2].trigger('keydown', { key: 'Home' })

    expect(wrapper.emitted('update:model-value')).toEqual([['b'], ['c'], ['a']])

    await buttons[0].trigger('keydown', { key: 'ArrowLeft' })

    expect(wrapper.emitted('update:model-value')).toHaveLength(3)

    wrapper.unmount()
  })

  it('emits handoff-click from a press and from Enter', async () => {
    const wrapper = mount(Subagents, { props: { agents, data: tasks } })
    const hits = wrapper.findAll('.pxd-subagents--edge-hit')

    await hits[0].trigger('click')

    const [pressed, clickEvent] = wrapper.emitted('handoff-click')![0] as [SubagentsHandoff, Event]

    expect(pressed).toMatchObject({ kind: 'spawn' })
    expect(pressed.from.id).toBe('a')
    expect(pressed.to.id).toBe('b')
    expect(clickEvent.type).toBe('click')

    await hits[1].trigger('keydown', { key: 'Enter' })

    const [keyed, keyEvent] = wrapper.emitted('handoff-click')![1] as [SubagentsHandoff, Event]

    expect(keyed).toMatchObject({ kind: 'delivery' })
    expect(keyEvent.type).toBe('keydown')

    await hits[1].trigger('keydown', { key: 'a' })

    expect(wrapper.emitted('handoff-click')).toHaveLength(2)

    wrapper.unmount()
  })

  it('passes slot scopes for the header, axis, lane, task and footer', async () => {
    const wrapper = mount(Subagents, {
      props: { agents, data: tasks, pxPerMs: SCALE, defaultCurrentTime: 200 },
      slots: {
        header: (scope: SubagentsHeaderScope) =>
          h('div', { 'data-test-header': '' }, `${scope.ticks.length}:${scope.range[1]}`),
        axis: (scope: SubagentsAxisScope) =>
          h('span', { 'data-test-axis': '' }, scope.ticks.map((tick) => tick.label).join(',')),
        lane: (scope: SubagentsLaneScope) =>
          h('span', { 'data-test-lane': '' }, `${scope.index}:${scope.agent.id}`),
        task: (scope: SubagentsTaskScope) =>
          h(
            'span',
            { 'data-test-task': '' },
            `${scope.task.id}:${scope.selected}:${scope.highlighted}:${scope.progress}`,
          ),
        footer: (scope: SubagentsFooterScope) =>
          h(
            'div',
            { 'data-test-footer': '' },
            `${scope.stats.total}/${scope.stats.handoffs}/${scope.stats.completed}/${scope.stats.running}/${scope.stats.pending}/${scope.stats.error}:${scope.selectedTask?.id ?? ''}:${scope.currentTime}`,
          ),
      },
    })

    expect(wrapper.find('[data-test-header]').text()).toBe('4:800')
    expect(wrapper.find('[data-test-axis]').text()).toBe('0ms,200ms,400ms,600ms')
    expect(wrapper.findAll('[data-test-lane]').map((lane) => lane.text())).toEqual([
      '0:control',
      '1:worker',
    ])
    expect(wrapper.findAll('[data-test-task]').map((task) => task.text())).toEqual([
      'a:false:false:1',
      'b:false:false:0.25',
      'c:false:false:0',
    ])
    expect(wrapper.find('[data-test-footer]').text()).toBe('3/2/1/1/1/0::200')

    wrapper.unmount()
  })

  it('exposes focus, selectTask, setCurrentTime and getHandoffs', () => {
    const wrapper = mount(Subagents, {
      props: { agents, data: tasks, pxPerMs: SCALE, defaultCurrentTime: 200 },
    })
    const cursorFocus = vi.spyOn(wrapper.find('[role="slider"]').element as HTMLElement, 'focus')

    wrapper.vm.selectTask('b')

    expect(wrapper.emitted('update:model-value')).toEqual([['b']])
    expect(wrapper.emitted('change')?.[0]).toMatchObject([
      'b',
      { reason: 'api', source: 'programmatic' },
    ])

    wrapper.vm.setCurrentTime(9999)

    expect(wrapper.emitted('update:current-time')).toEqual([[800]])
    expect(wrapper.emitted('time-change')?.[0]).toMatchObject([
      800,
      { reason: 'api', source: 'programmatic' },
    ])

    wrapper.vm.selectTask('missing')

    expect(wrapper.emitted('change')).toHaveLength(1)

    const handoffs = wrapper.vm.getHandoffs() as SubagentsHandoff[]

    expect(handoffs.map((handoff) => handoff.kind)).toEqual(['spawn', 'delivery'])

    wrapper.vm.focus()

    expect(cursorFocus).toHaveBeenCalled()

    wrapper.unmount()
  })

  it('fits the whole range in overview mode and positions the cursor by time', () => {
    const wrapper = mount(Subagents, {
      props: {
        agents,
        data: tasks,
        pxPerMs: SCALE,
        mode: 'overview',
        defaultCurrentTime: 200,
      },
    })
    const cursor = wrapper.find('[role="slider"]')
    const scroller = wrapper.find('.pxd-subagents--scroller').element as HTMLElement

    expect(wrapper.find('.pxd-subagents--content').attributes('style')).toContain('width: 600px')
    expect(wrapper.find('.pxd-subagents--timeline').attributes('style')).toContain('left: 8px')
    expect(scroller.scrollLeft).toBe(0)
    expect(taskButton(wrapper, 'a').attributes('style')).toContain('width: 146px')
    expect(taskButton(wrapper, 'b').attributes('style')).toContain('left: 73px')
    expect(taskButton(wrapper, 'b').attributes('style')).toContain('width: 292px')
    expect(cursor.classes()).not.toContain('left-1/2')
    expect(cursor.attributes('style')).toContain('left: 154px')

    wrapper.unmount()
  })

  it('drags the overview cursor directly by time', async () => {
    const wrapper = mount(Subagents, {
      props: {
        agents,
        data: tasks,
        mode: 'overview',
        defaultCurrentTime: 200,
      },
    })
    const cursor = wrapper.find('.pxd-subagents--cursor')
    const scroller = wrapper.find('.pxd-subagents--scroller').element as HTMLElement

    await cursor.trigger('pointerdown', { clientX: 500, pointerId: 1 })
    await cursor.trigger('pointermove', { clientX: 573, pointerId: 1 })

    expect(wrapper.emitted('update:current-time')).toEqual([[300]])
    expect(wrapper.emitted('time-change')?.[0]).toMatchObject([
      300,
      { source: 'user', reason: 'drag' },
    ])
    expect(cursor.attributes('style')).toContain('left: 227px')
    expect(scroller.scrollLeft).toBe(0)

    wrapper.unmount()
  })

  it('switches between overview and scroll modes', async () => {
    const wrapper = mount(Subagents, {
      props: {
        agents,
        data: tasks,
        pxPerMs: SCALE,
        defaultCurrentTime: 200,
      },
    })
    const scroller = wrapper.find('.pxd-subagents--scroller').element as HTMLElement

    expect(scroller.scrollLeft).toBe(158)
    expect(wrapper.find('.pxd-subagents--cursor').classes()).toContain('left-1/2')

    await wrapper.setProps({ mode: 'overview' })
    await nextTick()

    expect(scroller.scrollLeft).toBe(0)
    expect(wrapper.find('.pxd-subagents--content').attributes('style')).toContain('width: 600px')
    expect(wrapper.find('.pxd-subagents--cursor').classes()).not.toContain('left-1/2')
    expect(wrapper.find('.pxd-subagents--cursor').attributes('style')).toContain('left: 154px')

    await wrapper.setProps({ mode: 'scroll' })
    await nextTick()

    expect(scroller.scrollLeft).toBe(158)
    expect(wrapper.find('.pxd-subagents--cursor').classes()).toContain('left-1/2')

    wrapper.unmount()
  })

  it('turns animation off with animated false', () => {
    const wrapper = mount(Subagents, { props: { agents, data: tasks, animated: false } })

    expect(wrapper.find('[data-subagents]').attributes('data-animated')).toBe('false')

    wrapper.unmount()
  })

  it('can be found and driven through the agent bridge', async () => {
    const wrapper = mount(Subagents, {
      props: { agents, data: tasks },
      attrs: { 'aria-label': 'Handoffs' },
    })
    const agent = createAgent()
    const before = agent.snapshot().find((entry) => entry.component === 'subagents')

    expect(before).toMatchObject({
      label: 'Handoffs',
      value: null,
      actions: ['setValue', 'setCurrentTime', 'focus'],
      items: [
        { label: 'Plan', value: 'a' },
        { label: 'Build', value: 'b' },
        { label: 'Review', value: 'c' },
      ],
    })

    const selected = await agent.act({
      steps: [{ ref: 'Handoffs', action: 'setValue', args: ['b'] }],
    })

    expect(selected.ok).toBe(true)
    expect(wrapper.emitted('update:model-value')).toEqual([['b']])
    expect(wrapper.emitted('change')?.[0]?.[1]).toMatchObject({ source: 'agent' })
    expect(agent.snapshot().find((entry) => entry.component === 'subagents')).toMatchObject({
      value: 'b',
      items: [
        { label: 'Plan', value: 'a' },
        { label: 'Build', value: 'b', selected: true },
        { label: 'Review', value: 'c' },
      ],
    })

    const moved = await agent.act({
      steps: [{ ref: 'Handoffs', action: 'setCurrentTime', args: [300] }],
    })

    expect(moved.ok).toBe(true)
    expect(wrapper.emitted('update:current-time')).toEqual([[300]])
    expect(wrapper.emitted('time-change')?.[0]?.[1]).toMatchObject({
      source: 'agent',
      reason: 'api',
    })
    expect(wrapper.find('[role="slider"]').attributes('aria-valuenow')).toBe('300')

    const cursorFocus = vi.spyOn(wrapper.find('[role="slider"]').element as HTMLElement, 'focus')
    const focused = await agent.act({ steps: [{ ref: 'Handoffs', action: 'focus' }] })

    expect(focused.ok).toBe(true)
    expect(cursorFocus).toHaveBeenCalled()

    wrapper.unmount()
  })
})

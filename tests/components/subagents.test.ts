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
import { defineComponent, h, nextTick } from 'vue'
import { createAgent } from '../../src/agent'
import ConfigProvider from '../../src/components/config-provider/index.vue'
import Subagents from '../../src/components/subagents/index.vue'
import zhCN from '../../src/locales/zh-cn.js'
import { subagentsLayout } from '../../src/utils/_internal/subagents-layout'

const FakeIcon = defineComponent({
  name: 'FakeIcon',
  render: () => h('svg', { class: 'fake-icon' }),
})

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
  it('renders lanes and task bars from the data without built-in icons', () => {
    const wrapper = mount(Subagents, { props: { agents, data: tasks } })

    expect(wrapper.find('[data-subagents]').exists()).toBe(true)
    expect(wrapper.findAll('.pxd-subagents--lane-mark')).toHaveLength(2)
    expect(wrapper.findAll('.pxd-subagents--lane-name').map((lane) => lane.text())).toEqual([
      'Orchestrator',
      'Worker',
    ])
    expect(wrapper.findAll('.pxd-subagents--task')).toHaveLength(3)
    expect(wrapper.find('.pxd-subagents--header svg').exists()).toBe(false)
    expect(wrapper.find('.pxd-subagents--lane-icon').exists()).toBe(false)
    expect(wrapper.findAll('.pxd-subagents--lane-dot')).toHaveLength(2)

    const plan = taskButton(wrapper, 'a')

    expect(plan.attributes('aria-pressed')).toBe('false')
    expect(plan.attributes('title')).toBe('Plan')
    expect(plan.text()).toBe('Plan')
    expect(taskButton(wrapper, 'b').attributes('title')).toBe('Build')
    expect(taskButton(wrapper, 'b').text()).toBe('Build')

    wrapper.unmount()
  })

  it('renders default header with heading, running count and range badge, localized in zh-cn', () => {
    const wrapper = mount(Subagents, { props: { agents, data: tasks } })

    expect(wrapper.find('.pxd-subagents--header-title').text()).toBe('Agents')
    expect(wrapper.find('.pxd-subagents--header-status').text()).toBe('1 running')
    expect(wrapper.find('.pxd-subagents--header-range').text()).toBe('800ms')

    const localized = mount({
      components: { ConfigProvider, Subagents },
      setup: () => ({ locale: zhCN, agents, data: tasks }),
      template:
        '<ConfigProvider :locale="locale"><Subagents :agents="agents" :data="data" /></ConfigProvider>',
    })

    expect(localized.find('.pxd-subagents--header-title').text()).toBe('智能体')
    expect(localized.find('.pxd-subagents--header-status').text()).toBe('1 运行中')

    const hidden = mount(Subagents, { props: { agents, data: tasks, heading: '' } })

    expect(hidden.find('.pxd-subagents--header').exists()).toBe(false)

    wrapper.unmount()
    localized.unmount()
    hidden.unmount()
  })

  it('renders lane description, custom icons and dot fallback', () => {
    const richAgents: SubagentsAgent[] = [
      { id: 'user', label: 'You', role: 'user' },
      { id: 'lead', label: 'Lead Agent', description: 'Opus 5.5', icon: FakeIcon },
      { id: 'writer', label: 'Writer', description: 'Sonnet 5.5', icon: '/writer.png' },
    ]
    const richTasks: SubagentsTask[] = [
      { id: 't1', agent: 'lead', label: 'Draft', start: 0, duration: 1000, status: 'running' },
      {
        id: 't2',
        agent: 'writer',
        label: 'Edit',
        start: 1000,
        duration: 1000,
        status: 'completed',
      },
    ]
    const wrapper = mount(Subagents, { props: { agents: richAgents, data: richTasks } })

    expect(wrapper.findAll('.pxd-subagents--lane-description').map((el) => el.text())).toEqual([
      'Opus 5.5',
      'Sonnet 5.5',
    ])
    expect(wrapper.find('.fake-icon').exists()).toBe(true)
    expect(wrapper.find('img.pxd-subagents--lane-icon').attributes('src')).toBe('/writer.png')
    expect(wrapper.findAll('.pxd-subagents--lane-dot')).toHaveLength(1)

    wrapper.unmount()
  })

  it('renders multiple task icons when icon is an array', () => {
    const wrapper = mount(Subagents, {
      props: {
        agents: [{ id: 'worker', label: 'Worker' }],
        data: [
          {
            id: 'multi',
            agent: 'worker',
            label: 'Sync',
            start: 0,
            duration: 1000,
            icon: ['/a.svg', FakeIcon],
          },
        ],
      },
    })
    const icons = wrapper.find('.pxd-subagents--task-icons')

    expect(icons.find('img').attributes('src')).toBe('/a.svg')
    expect(icons.find('.fake-icon').exists()).toBe(true)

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

    expect(wrapper.find('.pxd-subagents--header').exists()).toBe(false)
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

  it('draws derived handoff curves behind task bars and names each for a screen reader', () => {
    const wrapper = mount(Subagents, { props: { agents, data: tasks } })
    const handoffs = wrapper.findAll('.pxd-subagents--handoff')

    expect(handoffs.map((edge) => edge.attributes('data-kind'))).toEqual(['spawn', 'delivery'])
    expect(handoffs[0].find('.pxd-subagents--edge-hit').attributes('aria-label')).toBe(
      'Handoff from Plan to Build',
    )
    expect(handoffs[1].find('.pxd-subagents--edge-hit').attributes('aria-label')).toBe(
      'Handoff from Build to Review',
    )
    expect(handoffs[0].find('.pxd-subagents--edge').attributes('d')).toContain('C')
    expect(handoffs[1].find('.pxd-subagents--edge').attributes('d')).toMatch(/^M .+ L .+$/)

    const plot = wrapper.find('.pxd-subagents--plot').element
    const edges = plot.querySelector('.pxd-subagents--edges')!
    const firstTask = plot.querySelector('.pxd-subagents--task')!

    expect(edges.compareDocumentPosition(firstTask) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    wrapper.unmount()
  })

  it('marks handoffs targeting pending or running tasks with data-progress', () => {
    const wrapper = mount(Subagents, {
      props: {
        agents,
        data: [
          ...tasks,
          {
            id: 'd',
            agent: 'control',
            label: 'Done',
            start: 850,
            duration: 100,
            from: 'c',
            status: 'completed',
          },
          {
            id: 'e',
            agent: 'control',
            label: 'Fail',
            start: 850,
            duration: 100,
            from: 'c',
            status: 'error',
          },
          { id: 'f', agent: 'control', label: 'Plain', start: 850, duration: 100, from: 'c' },
        ],
      },
    })
    const handoffs = wrapper.findAll('.pxd-subagents--handoff')

    expect(handoffs.map((edge) => edge.attributes('data-progress'))).toEqual([
      'true',
      'true',
      undefined,
      undefined,
      undefined,
    ])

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

  it('centers the selected time and exposes the cursor value', () => {
    const wrapper = mount(Subagents, {
      props: { agents, data: tasks, defaultCurrentTime: 200 },
    })
    const cursor = wrapper.find('[role="slider"]')
    const scroller = wrapper.find('.pxd-subagents--scroller').element as HTMLElement

    expect(cursor.exists()).toBe(true)
    expect(cursor.attributes('aria-valuemin')).toBe('0')
    expect(cursor.attributes('aria-valuemax')).toBe('800')
    expect(cursor.attributes('aria-valuenow')).toBe('200')
    expect(cursor.attributes('aria-valuetext')).toBe('200ms')
    expect(cursor.attributes('aria-label')).toBe('Time cursor')
    expect(scroller.scrollLeft).toBe(154)

    wrapper.unmount()
  })

  it('hides the cursor without a time and when current-time is null', () => {
    const plain = mount(Subagents, { props: { agents, data: tasks } })

    expect(plain.find('[role="slider"]').exists()).toBe(false)

    const hidden = mount(Subagents, {
      props: {
        agents,
        data: tasks,
        defaultCurrentTime: 200,
        currentTime: null,
      },
    })

    expect(hidden.find('.pxd-subagents--cursor').exists()).toBe(false)

    plain.unmount()
    hidden.unmount()
  })

  it('folds idle gaps by default, maps the scroll position and marks each fold', () => {
    const folded: SubagentsTask[] = [
      { id: 'first', agent: 'control', label: 'First', start: 0, duration: 100 },
      { id: 'second', agent: 'control', label: 'Second', start: 500, duration: 100 },
    ]
    const wrapper = mount(Subagents, {
      props: {
        agents: [{ id: 'control' }],
        data: folded,
        defaultCurrentTime: 300,
      },
    })
    const scroller = wrapper.find('.pxd-subagents--scroller').element as HTMLElement
    const fold = wrapper.find('.pxd-subagents--fold')
    const timeline = wrapper.find('.pxd-subagents--timeline').element as HTMLElement

    expect(fold.exists()).toBe(true)
    expect(fold.text()).toBe('400ms')
    expect(fold.attributes('aria-label')).toBe('400ms idle')
    expect(fold.attributes('title')).toBe('400ms idle')
    expect(fold.classes()).not.toContain('pointer-events-none')
    expect(timeline.style.width).toBe('584px')
    expect(scroller.scrollLeft).toBe(300)

    wrapper.unmount()
  })

  it('aligns the task scrim with the cursor position in folded layouts', () => {
    const folded: SubagentsTask[] = [
      { id: 'first', agent: 'control', label: 'First', start: 0, duration: 100 },
      { id: 'second', agent: 'control', label: 'Second', start: 500, duration: 100 },
    ]
    const currentTime = 25
    const expectedLayout = subagentsLayout({
      agents: [{ id: 'control' }],
      data: folded,
      range: [0, 600],
      width: 584,
      foldGaps: true,
      laneHeight: 44,
      maxTicks: 5,
    })
    const firstBox = expectedLayout.tasks.find((item) => item.task.id === 'first')!
    const cursorX = expectedLayout.xForTime(currentTime)
    const expectedProgress = (cursorX - firstBox.x) / firstBox.width

    const wrapper = mount(Subagents, {
      props: {
        agents: [{ id: 'control' }],
        data: folded,
        defaultCurrentTime: currentTime,
      },
    })
    const scrim = taskButton(wrapper, 'first').find('.pxd-subagents--task-scrim')

    expect(scrim.exists()).toBe(true)
    expect((scrim.element as HTMLElement).style.clipPath).toBe(
      `inset(0 0 0 ${expectedProgress * 100}%)`,
    )

    wrapper.unmount()
  })

  it('layers the fold band above edges and tasks, below the cursor, and keeps adjacent handoffs clickable', async () => {
    const wrapper = mount(Subagents, {
      props: {
        agents: [{ id: 'control' }],
        data: [
          { id: 'a', agent: 'control', label: 'A', start: 0, duration: 100 },
          { id: 'b', agent: 'control', label: 'B', start: 500, duration: 100, from: 'a' },
        ],
        defaultCurrentTime: 500,
      },
    })
    const hit = wrapper.find('.pxd-subagents--edge-hit')
    const fold = wrapper.find('.pxd-subagents--fold')
    const plot = wrapper.find('.pxd-subagents--plot').element
    const children = Array.from(plot.children)

    expect(fold.attributes('role')).toBe('img')
    expect((fold.element as HTMLElement).style.width).toBe('28px')
    expect(children.indexOf(fold.element)).toBeGreaterThan(
      children.indexOf(plot.querySelector('.pxd-subagents--edges')!),
    )
    expect(children.indexOf(fold.element)).toBeGreaterThan(
      children.indexOf(plot.querySelector('.pxd-subagents--task')!),
    )

    const zOf = (el: ReturnType<typeof wrapper.find>) => {
      const token = el.classes().find((name) => /^z-\d+$/.test(name))

      return token ? Number(token.slice(2)) : 0
    }
    const cursor = wrapper.find('.pxd-subagents--cursor')

    expect(zOf(cursor)).toBeGreaterThan(zOf(fold))

    await fold.trigger('click')

    expect(wrapper.emitted('handoff-click')).toBeUndefined()

    await hit.trigger('click')

    expect(wrapper.emitted('handoff-click')).toHaveLength(1)

    wrapper.unmount()
  })

  it('formats a sub-second folded gap in milliseconds, also under the zh-cn locale', () => {
    const tasks: SubagentsTask[] = [
      { id: 'a', agent: 'control', label: 'A', start: 0, duration: 1000 },
      { id: 'b', agent: 'control', label: 'B', start: 1400, duration: 2100 },
    ]
    const wrapper = mount(Subagents, {
      props: { agents: [{ id: 'control' }], data: tasks },
    })
    const fold = wrapper.find('.pxd-subagents--fold')

    expect(fold.text()).toBe('400ms')
    expect(fold.attributes('aria-label')).toBe('400ms idle')
    expect(fold.attributes('title')).toBe('400ms idle')

    const localized = mount({
      components: { ConfigProvider, Subagents },
      setup: () => ({ locale: zhCN, agents: [{ id: 'control' }], data: tasks }),
      template:
        '<ConfigProvider :locale="locale"><Subagents :agents="agents" :data="data" /></ConfigProvider>',
    })
    const zhFold = localized.find('.pxd-subagents--fold')

    expect(zhFold.text()).toBe('400ms')
    expect(zhFold.attributes('aria-label')).toBe('空闲 400ms')
    expect(zhFold.attributes('title')).toBe('空闲 400ms')

    wrapper.unmount()
    localized.unmount()
  })

  it('keeps the linear scale when fold-gaps is false', () => {
    const folded: SubagentsTask[] = [
      { id: 'first', agent: 'control', label: 'First', start: 0, duration: 100 },
      { id: 'second', agent: 'control', label: 'Second', start: 500, duration: 100 },
    ]
    const wrapper = mount(Subagents, {
      props: {
        agents: [{ id: 'control' }],
        data: folded,
        foldGaps: false,
        defaultCurrentTime: 300,
      },
    })
    const scroller = wrapper.find('.pxd-subagents--scroller').element as HTMLElement
    const timeline = wrapper.find('.pxd-subagents--timeline').element as HTMLElement

    expect(wrapper.findAll('.pxd-subagents--fold')).toHaveLength(0)
    expect(timeline.style.width).toBe('584px')
    expect(scroller.scrollLeft).toBe(300)

    wrapper.unmount()
  })

  it('keeps overview width and minimum bar width for a zero-span point task', () => {
    for (const foldGaps of [true, false]) {
      const wrapper = mount(Subagents, {
        props: {
          agents: [{ id: 'A' }],
          data: [{ id: 'point', agent: 'A', label: 'Point', start: 500, duration: 0 }],
          mode: 'overview',
          foldGaps,
        },
      })
      const timeline = wrapper.find('.pxd-subagents--timeline').element as HTMLElement
      const task = wrapper.find('.pxd-subagents--task').element as HTMLElement

      expect(timeline.style.width).toBe('584px')
      expect(task.style.width).toBe('10px')

      wrapper.unmount()
    }
  })

  it('places and drags the overview cursor through folded segments', async () => {
    const folded: SubagentsTask[] = [
      { id: 'first', agent: 'control', label: 'First', start: 0, duration: 100 },
      { id: 'second', agent: 'control', label: 'Second', start: 500, duration: 100 },
    ]
    const wrapper = mount(Subagents, {
      props: {
        agents: [{ id: 'control' }],
        data: folded,
        mode: 'overview',
        defaultCurrentTime: 300,
      },
    })
    const cursor = wrapper.find('.pxd-subagents--cursor')

    expect((cursor.element as HTMLElement).style.left).toBe('300px')

    await cursor.trigger('pointerdown', { clientX: 500, pointerId: 1 })
    await cursor.trigger('pointermove', { clientX: 510, pointerId: 1 })

    const emitted = wrapper.emitted('update:current-time')?.[0]?.[0] as number

    expect(emitted).toBeGreaterThan(300)

    wrapper.unmount()
  })

  it('moves the cursor with the keyboard and scrolls the timeline to match', async () => {
    const wrapper = mount(Subagents, {
      props: { agents, data: tasks, defaultCurrentTime: 200 },
    })
    const cursor = wrapper.find('[role="slider"]')
    const scroller = wrapper.find('.pxd-subagents--scroller').element as HTMLElement

    await cursor.trigger('keydown', { key: 'ArrowRight' })

    expect(wrapper.emitted('update:current-time')).toEqual([[400]])
    expect(wrapper.emitted('time-change')?.[0]).toMatchObject([
      400,
      { source: 'user', reason: 'step-key' },
    ])
    expect(scroller.scrollLeft).toBe(300)

    await cursor.trigger('keydown', { key: 'End' })
    await cursor.trigger('keydown', { key: 'Home' })

    expect(wrapper.emitted('update:current-time')).toEqual([[400], [800], [0]])
    expect(scroller.scrollLeft).toBe(8)

    wrapper.unmount()
  })

  it('scrolls the content while dragging the fixed cursor', async () => {
    const wrapper = mount(Subagents, {
      props: { agents, data: tasks, defaultCurrentTime: 200 },
    })
    const cursor = wrapper.find('.pxd-subagents--cursor')
    const scroller = wrapper.find('.pxd-subagents--scroller').element as HTMLElement
    const capture = vi.fn()

    ;(cursor.element as HTMLElement).setPointerCapture = capture

    await cursor.trigger('pointerdown', { clientX: 500, pointerId: 1 })

    expect(capture).toHaveBeenCalledWith(1)
    expect(wrapper.find('[data-subagents]').attributes('data-scrubbing')).toBe('true')
    expect(wrapper.emitted('update:current-time')).toBeUndefined()
    expect(scroller.scrollLeft).toBe(154)

    await cursor.trigger('pointermove', { clientX: 620, pointerId: 1 })

    const moved = scroller.scrollLeft
    const movedTime = Math.round(((moved - 8) / 584) * 800)

    expect(moved).toBeGreaterThanOrEqual(154 + 120)
    expect(moved).toBeLessThanOrEqual(592)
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

  it('clears the selection on empty plot click, Escape and selectTask(null)', async () => {
    const wrapper = mount(Subagents, {
      props: { agents, data: tasks, defaultValue: 'b' },
    })

    await wrapper.find('.pxd-subagents--plot').trigger('click')

    expect(wrapper.emitted('update:model-value')).toEqual([[null]])
    expect(wrapper.emitted('change')?.[0]?.[1]).toMatchObject({
      source: 'user',
      reason: 'outside-press',
    })

    await taskButton(wrapper, 'a').trigger('click')
    await wrapper.find('[data-subagents]').trigger('keydown', { key: 'Escape' })

    expect(wrapper.emitted('update:model-value')).toEqual([[null], ['a'], [null]])
    expect(wrapper.emitted('change')?.[2]?.[1]).toMatchObject({
      source: 'user',
      reason: 'escape-key',
    })

    wrapper.vm.selectTask('c')
    wrapper.vm.selectTask(null)

    expect(wrapper.emitted('update:model-value')).toEqual([[null], ['a'], [null], ['c'], [null]])
    expect(wrapper.emitted('change')?.[4]?.[1]).toMatchObject({
      source: 'programmatic',
      reason: 'api',
    })

    wrapper.unmount()
  })

  it('jumps currentTime when clicking the axis', async () => {
    const wrapper = mount(Subagents, {
      props: { agents, data: tasks, mode: 'overview', defaultCurrentTime: 0 },
    })
    const axis = wrapper.find('.pxd-subagents--axis')

    vi.spyOn(axis.element, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      top: 0,
      right: 684,
      bottom: 32,
      width: 584,
      height: 32,
      x: 100,
      y: 0,
      toJSON: () => ({}),
    })

    await axis.trigger('click', { clientX: 392 })

    expect(wrapper.emitted('update:current-time')).toEqual([[400]])
    expect(wrapper.emitted('time-change')?.[0]).toMatchObject([
      400,
      { source: 'user', reason: 'item-press' },
    ])

    await wrapper.setProps({ scrubbable: false })
    await axis.trigger('click', { clientX: 200 })

    expect(wrapper.emitted('update:current-time')).toHaveLength(1)

    wrapper.unmount()
  })

  it('updates the time when the scroller is moved by hand', async () => {
    const wrapper = mount(Subagents, {
      props: { agents, data: tasks, defaultCurrentTime: 200 },
    })
    const scroller = wrapper.find('.pxd-subagents--scroller')

    ;(scroller.element as HTMLElement).scrollLeft = 300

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

  it('does not overwrite scrollLeft on post-flush after a user scroll', async () => {
    const wrapper = mount(Subagents, {
      props: { agents, data: tasks, defaultCurrentTime: 200 },
    })
    const scroller = wrapper.find('.pxd-subagents--scroller')
    const el = scroller.element as HTMLElement

    el.scrollLeft = 300
    await scroller.trigger('scroll')

    // Simulate momentum scrolling advancing further before the post-flush watcher runs
    el.scrollLeft = 340
    await nextTick()

    expect(el.scrollLeft).toBe(340)

    wrapper.unmount()
  })

  it('follows a controlled current-time into the scroll position', async () => {
    const wrapper = mount(Subagents, {
      props: { agents, data: tasks, currentTime: 200 },
    })
    const scroller = wrapper.find('.pxd-subagents--scroller').element as HTMLElement

    expect(scroller.scrollLeft).toBe(154)

    await wrapper.setProps({ currentTime: 400 })

    expect(scroller.scrollLeft).toBe(300)

    wrapper.unmount()
  })

  it('turns scrubbing off when scrubbable is false', async () => {
    const wrapper = mount(Subagents, {
      props: {
        agents,
        data: tasks,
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

  it('highlights the chain of the selected task without shifting on hover', async () => {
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
    expect(taskButton(wrapper, 'root').attributes('data-selected')).toBeUndefined()
    expect(taskButton(wrapper, 'a').attributes('data-highlighted')).toBe('true')
    expect(taskButton(wrapper, 'a').attributes('data-selected')).toBe('true')
    expect(taskButton(wrapper, 'c').attributes('data-highlighted')).toBe('true')
    expect(taskButton(wrapper, 'c').attributes('data-selected')).toBeUndefined()
    expect(taskButton(wrapper, 'd').attributes('data-highlighted')).toBe('true')
    expect(taskButton(wrapper, 'd').attributes('data-selected')).toBeUndefined()
    expect(taskButton(wrapper, 'b').attributes('data-highlighted')).toBeUndefined()
    expect(
      wrapper
        .findAll('.pxd-subagents--handoff')
        .filter((edge) => edge.attributes('data-highlighted') === 'true'),
    ).toHaveLength(3)

    await taskButton(wrapper, 'b').trigger('pointerenter')
    await taskButton(wrapper, 'b').trigger('focus')

    expect(taskButton(wrapper, 'a').attributes('data-highlighted')).toBe('true')
    expect(taskButton(wrapper, 'd').attributes('data-highlighted')).toBe('true')
    expect(taskButton(wrapper, 'b').attributes('data-highlighted')).toBeUndefined()
    expect(
      wrapper
        .findAll('.pxd-subagents--handoff')
        .filter((edge) => edge.attributes('data-highlighted') === 'true'),
    ).toHaveLength(3)

    await taskButton(wrapper, 'b').trigger('pointerleave')
    await taskButton(wrapper, 'b').trigger('blur')

    expect(taskButton(wrapper, 'a').attributes('data-highlighted')).toBe('true')
    expect(taskButton(wrapper, 'b').attributes('data-highlighted')).toBeUndefined()

    wrapper.vm.selectTask(null)
    await nextTick()
    await taskButton(wrapper, 'b').trigger('pointerenter')

    expect(wrapper.find('.pxd-subagents--plot').attributes('data-chained')).toBeUndefined()
    expect(taskButton(wrapper, 'b').attributes('data-highlighted')).toBeUndefined()
    expect(
      wrapper
        .findAll('.pxd-subagents--handoff')
        .filter((edge) => edge.attributes('data-highlighted') === 'true'),
    ).toHaveLength(0)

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

  it('passes slot scopes for the header, axis, lane, task and footer', () => {
    const wrapper = mount(Subagents, {
      props: { agents, data: tasks, defaultCurrentTime: 200 },
      slots: {
        header: (scope: SubagentsHeaderScope) =>
          h(
            'div',
            { 'data-test-header': '' },
            `${scope.stats.running}:${scope.ticks.length}:${scope.range[1]}`,
          ),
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

    expect(wrapper.find('[data-test-header]').text()).toBe('1:4:800')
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
      props: { agents, data: tasks, defaultCurrentTime: 200 },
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

  it('keeps the overview timeline unscrolled and drags the cursor directly by time', async () => {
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

    expect(scroller.scrollLeft).toBe(0)
    expect(cursor.attributes('aria-valuenow')).toBe('200')

    await cursor.trigger('pointerdown', { clientX: 500, pointerId: 1 })
    await cursor.trigger('pointermove', { clientX: 573, pointerId: 1 })

    expect(wrapper.emitted('update:current-time')).toEqual([[300]])
    expect(wrapper.emitted('time-change')?.[0]).toMatchObject([
      300,
      { source: 'user', reason: 'drag' },
    ])
    expect(scroller.scrollLeft).toBe(0)

    wrapper.unmount()
  })

  it('switches between overview and scroll modes', async () => {
    const manyTasks: SubagentsTask[] = Array.from({ length: 6 }, (_, index) => ({
      id: `t${index}`,
      agent: index % 2 === 0 ? 'control' : 'worker',
      label: `Task ${index}`,
      start: index * 200,
      duration: 200,
    }))
    const wrapper = mount(Subagents, {
      props: {
        agents,
        data: manyTasks,
        defaultCurrentTime: 300,
      },
    })
    const scroller = wrapper.find('.pxd-subagents--scroller').element as HTMLElement
    const timeline = wrapper.find('.pxd-subagents--timeline').element as HTMLElement

    expect(timeline.style.width).toBe('960px')
    expect(scroller.scrollLeft).toBe(248)

    await wrapper.setProps({ mode: 'overview' })
    await nextTick()

    expect(timeline.style.width).toBe('584px')
    expect(scroller.scrollLeft).toBe(0)

    await wrapper.setProps({ mode: 'scroll' })
    await nextTick()

    expect(timeline.style.width).toBe('960px')
    expect(scroller.scrollLeft).toBe(248)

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

  it('stacks parallel overlapping tasks on sub-rows and aligns lane labels to the first row', () => {
    const wrapper = mount(Subagents, {
      props: {
        agents: [
          { id: 'worker', label: 'Worker' },
          { id: 'after', label: 'After' },
        ],
        data: [
          { id: 'p1', agent: 'worker', label: 'Task A', start: 0, duration: 200 },
          { id: 'p2', agent: 'worker', label: 'Task B', start: 0, duration: 200 },
          { id: 'n1', agent: 'after', label: 'Next', start: 0, duration: 100 },
        ],
      },
    })
    const first = taskButton(wrapper, 'p1').element as HTMLElement
    const second = taskButton(wrapper, 'p2').element as HTMLElement
    const marks = wrapper.findAll('.pxd-subagents--lane-mark')
    const anchors = wrapper.findAll('.pxd-subagents--lane-anchor')
    const laneLine = wrapper.find('.pxd-subagents--lane-line').element as HTMLElement
    const plot = wrapper.find('.pxd-subagents--plot').element as HTMLElement

    expect(first.style.left).toBe(second.style.left)
    expect(first.style.width).toBe(second.style.width)
    expect(first.style.top).not.toBe(second.style.top)
    expect((marks[0].element as HTMLElement).style.height).toBe('78px')
    expect((anchors[0].element as HTMLElement).style.height).toBe('44px')
    expect((marks[1].element as HTMLElement).style.height).toBe('44px')
    expect(laneLine.style.top).toBe('78px')
    expect(plot.style.height).toBe('122px')

    wrapper.unmount()
  })
})

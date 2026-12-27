import { describe, expect, it } from 'vite-plus/test'
import {
  formatSubagentsTime,
  roundedOrthogonalPath,
  subagentsChain,
  subagentsHandoffs,
  subagentsLayout,
  subagentsRange,
  subagentsStats,
  subagentsTicks,
  taskEnd,
  taskProgress,
} from '../../src/utils/_internal/subagents-layout'

describe('taskEnd', () => {
  it('uses end when given, even beside a duration', () => {
    expect(taskEnd({ start: 100, end: 400, duration: 50 })).toBe(400)
  })

  it('adds duration when end is absent', () => {
    expect(taskEnd({ start: 100, duration: 250 })).toBe(350)
  })

  it('never ends before it starts', () => {
    expect(taskEnd({ start: 100, duration: -50 })).toBe(100)
    expect(taskEnd({ start: 100, end: 40 })).toBe(100)
    expect(taskEnd({ start: 100 })).toBe(100)
  })
})

describe('subagentsRange', () => {
  it('spans the earliest start and the latest end', () => {
    expect(
      subagentsRange([
        { id: 'a', agent: 'x', start: 120, duration: 80 },
        { id: 'b', agent: 'y', start: 40, end: 260 },
      ]),
    ).toEqual([40, 260])
  })

  it('is empty without tasks', () => {
    expect(subagentsRange([])).toEqual([0, 0])
  })
})

describe('subagentsHandoffs', () => {
  it('derives an edge for one source and for a list, skipping invalid ones', () => {
    const tasks = [
      { id: 'root', agent: 'control', start: 0, duration: 100 },
      { id: 'a', agent: 'w1', start: 20, duration: 50, from: 'root' },
      { id: 'b', agent: 'w2', start: 30, duration: 50, from: ['root', 'a', 'a', 'missing', 'b'] },
      {
        id: 'end',
        agent: 'control',
        start: 200,
        duration: 50,
        from: ['a', 'b'],
      },
    ]

    const handoffs = subagentsHandoffs(tasks)

    expect(handoffs.map(({ from, to }) => [from.id, to.id])).toEqual([
      ['root', 'a'],
      ['root', 'b'],
      ['a', 'b'],
      ['a', 'end'],
      ['b', 'end'],
    ])
  })

  it('calls a connection arriving before the source ends a spawn, otherwise a delivery', () => {
    const tasks = [
      { id: 's', agent: 'a', start: 100, duration: 200 },
      { id: 'mid', agent: 'b', start: 299, duration: 10, from: 's' },
      { id: 'after', agent: 'b', start: 300, duration: 10, from: 's' },
      { id: 'late', agent: 'b', start: 400, duration: 10, from: 's' },
    ]

    const kinds = subagentsHandoffs(tasks).map(({ to, kind }) => [to.id, kind])

    expect(kinds).toEqual([
      ['mid', 'spawn'],
      ['after', 'delivery'],
      ['late', 'delivery'],
    ])
  })
})

describe('formatSubagentsTime', () => {
  it('reads milliseconds under a second step', () => {
    expect(formatSubagentsTime(400, 200)).toBe('400ms')
    expect(formatSubagentsTime(0, 100)).toBe('0ms')
  })

  it('reads m:ss from a second step up', () => {
    expect(formatSubagentsTime(0, 1000)).toBe('0:00')
    expect(formatSubagentsTime(30_000, 5000)).toBe('0:30')
    expect(formatSubagentsTime(65_000, 1000)).toBe('1:05')
  })

  it('reads h:mm:ss past an hour and keeps a minus sign', () => {
    expect(formatSubagentsTime(3_661_000, 1000)).toBe('1:01:01')
    expect(formatSubagentsTime(-65_000, 1000)).toBe('-1:05')
  })
})

describe('subagentsTicks', () => {
  it('places round ticks inside the range and labels them in m:ss', () => {
    const ticks = subagentsTicks([0, 30_000], 5)

    expect(ticks.map((tick) => tick.label)).toEqual(['0:00', '0:05', '0:10', '0:15', '0:20'])
    expect(ticks[0]).toMatchObject({ time: 0, position: 0 })
    expect(ticks[2].position).toBeCloseTo(33.3333, 3)
  })

  it('labels in milliseconds for a sub-second span', () => {
    const ticks = subagentsTicks([0, 500], 5)

    expect(ticks.map((tick) => tick.label)).toEqual(['0ms', '100ms', '200ms', '300ms', '400ms'])
  })

  it('uses a caller format when one is given', () => {
    const ticks = subagentsTicks([0, 20], 2, (time) => `${time}s`)

    expect(ticks.map((tick) => tick.label)).toEqual(['0s', '10s'])
  })
})

describe('roundedOrthogonalPath', () => {
  it('draws a straight segment through two points', () => {
    expect(
      roundedOrthogonalPath(
        [
          { x: 0, y: 0 },
          { x: 10, y: 0 },
        ],
        4,
      ),
    ).toBe('M 0 0 L 10 0')
  })

  it('drops repeated points', () => {
    expect(
      roundedOrthogonalPath(
        [
          { x: 0, y: 0 },
          { x: 0, y: 0 },
          { x: 10, y: 0 },
        ],
        4,
      ),
    ).toBe('M 0 0 L 10 0')
  })

  it('rounds a corner by the radius it can spend', () => {
    expect(
      roundedOrthogonalPath(
        [
          { x: 0, y: 0 },
          { x: 0, y: 20 },
          { x: 20, y: 20 },
        ],
        8,
      ),
    ).toBe('M 0 0 L 0 12 Q 0 20 8 20 L 20 20')
  })

  it('clamps the radius to half the shorter segment beside a corner', () => {
    expect(
      roundedOrthogonalPath(
        [
          { x: 0, y: 0 },
          { x: 0, y: 20 },
          { x: 4, y: 20 },
        ],
        8,
      ),
    ).toBe('M 0 0 L 0 18 Q 0 20 2 20 L 4 20')
  })

  it('is empty for no point at all', () => {
    expect(roundedOrthogonalPath([], 8)).toBe('')
  })
})

describe('subagentsLayout', () => {
  it('resolves lanes from agents and appends the ones tasks name', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'user', role: 'user' }, { id: 'control', color: 'green' }, { id: 'control' }],
      data: [
        { id: 't1', agent: 'control', start: 0, duration: 100 },
        { id: 't2', agent: 'worker', start: 100, duration: 100 },
      ],
      range: [0, 200],
      width: 200,
      laneHeight: 44,
    })

    expect(layout.lanes.map((lane) => lane.agent.id)).toEqual(['user', 'control', 'worker'])
    expect(layout.lanes.map((lane) => lane.color)).toEqual(['blue', 'green', 'teal'])
    expect(layout.lanes[2].agent).toMatchObject({ id: 'worker', label: 'worker', role: 'agent' })
  })

  it('keeps overlapping tasks in one lane on a single row', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'control' }, { id: 'worker' }, { id: 'review' }],
      data: [
        { id: 'plan', agent: 'control', start: 0, duration: 200 },
        { id: 'one', agent: 'worker', start: 100, duration: 300 },
        { id: 'two', agent: 'worker', start: 200, duration: 200 },
        { id: 'check', agent: 'review', start: 500, duration: 300 },
      ],
      range: [0, 800],
      width: 400,
      laneHeight: 44,
    })

    expect(layout.lanes.map((lane) => [lane.top, lane.height])).toEqual([
      [0, 44],
      [44, 44],
      [88, 44],
    ])
    expect(layout.height).toBe(132)
    expect(layout.tasks.map((task) => [task.task.id, task.y, task.centerY])).toEqual([
      ['plan', 8, 22],
      ['one', 52, 66],
      ['two', 52, 66],
      ['check', 96, 110],
    ])
    expect(layout.tasks.map((task) => [task.x, task.width])).toEqual([
      [0, 100],
      [50, 150],
      [202, 100],
      [250, 150],
    ])
  })

  it('keeps a minimum gap between neighbouring tasks in one lane', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'worker' }],
      data: [
        { id: 'a', agent: 'worker', start: 0, duration: 100 },
        { id: 'b', agent: 'worker', start: 100, duration: 100 },
        { id: 'c', agent: 'worker', start: 200, duration: 100 },
      ],
      range: [0, 400],
      width: 400,
      laneHeight: 44,
    })

    expect(layout.tasks.map((task) => [task.task.id, task.x, task.width])).toEqual([
      ['a', 0, 100],
      ['b', 102, 100],
      ['c', 204, 100],
    ])
  })

  it('keeps tasks that only touch on one row', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'worker' }],
      data: [
        { id: 'a', agent: 'worker', start: 0, duration: 100 },
        { id: 'b', agent: 'worker', start: 100, duration: 100 },
      ],
      range: [0, 200],
      width: 200,
      laneHeight: 44,
    })

    expect(layout.lanes[0].height).toBe(44)
    expect(layout.tasks.map((task) => task.y)).toEqual([8, 8])
  })

  it('gives a task its own colour or the lane colour', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'worker', color: 'teal' }],
      data: [
        { id: 'a', agent: 'worker', start: 0, duration: 100 },
        { id: 'b', agent: 'worker', start: 100, duration: 100, color: 'red' },
      ],
      range: [0, 200],
      width: 200,
      laneHeight: 44,
    })

    expect(layout.tasks.map((task) => task.color)).toEqual(['teal', 'red'])
  })

  it('routes a spawn from the source edge to the target left port, curving into it', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'top' }, { id: 'bottom' }],
      data: [
        { id: 's', agent: 'top', start: 100, duration: 300 },
        { id: 't', agent: 'bottom', start: 250, duration: 200, from: 's' },
      ],
      range: [0, 1000],
      width: 1000,
      laneHeight: 44,
    })

    const [handoff] = layout.handoffs

    expect(handoff.kind).toBe('spawn')
    expect(handoff.from).toEqual({ x: 242, y: 36 })
    expect(handoff.to).toEqual({ x: 250, y: 66 })
    expect(handoff.points).toEqual([
      { x: 242, y: 36 },
      { x: 242, y: 66 },
      { x: 250, y: 66 },
    ])
    expect(handoff.path).toBe('M 242 36 L 242 62 Q 242 66 246 66 L 250 66')
  })

  it('leaves the source top edge when the target lane sits above', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'top' }, { id: 'bottom' }],
      data: [
        { id: 's', agent: 'bottom', start: 100, duration: 300 },
        { id: 't', agent: 'top', start: 250, duration: 200, from: 's' },
      ],
      range: [0, 1000],
      width: 1000,
      laneHeight: 44,
    })

    const [handoff] = layout.handoffs

    expect(handoff.kind).toBe('spawn')
    expect(handoff.from).toEqual({ x: 242, y: 52 })
    expect(handoff.to).toEqual({ x: 250, y: 22 })
    expect(handoff.points[1]).toEqual({ x: 242, y: 22 })
  })

  it('clamps a spawn port inside the source bar when the target starts to its left', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'top' }, { id: 'bottom' }],
      data: [
        { id: 's', agent: 'bottom', start: 500, duration: 300 },
        { id: 't', agent: 'top', start: 100, duration: 200, from: 's' },
      ],
      range: [0, 1000],
      width: 1000,
      laneHeight: 44,
    })

    const [handoff] = layout.handoffs

    expect(handoff.kind).toBe('spawn')
    expect(handoff.from).toEqual({ x: 508, y: 52 })
    expect(handoff.to).toEqual({ x: 100, y: 22 })
    expect(handoff.points).toEqual([
      { x: 508, y: 52 },
      { x: 508, y: 22 },
      { x: 100, y: 22 },
    ])
  })

  it('keeps a same-lane overlapping spawn on the lane row', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'worker' }],
      data: [
        { id: 's', agent: 'worker', start: 100, duration: 500 },
        { id: 't', agent: 'worker', start: 200, duration: 200, from: 's' },
      ],
      range: [0, 1000],
      width: 1000,
      laneHeight: 44,
    })

    const [handoff] = layout.handoffs

    expect(handoff.kind).toBe('spawn')
    expect(handoff.from).toEqual({ x: 600, y: 22 })
    expect(handoff.to).toEqual({ x: 602, y: 22 })
    expect(handoff.points).toEqual([
      { x: 600, y: 22 },
      { x: 602, y: 22 },
    ])
  })

  it('draws a same-lane delivery straight from the source right edge to the target left edge', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'worker' }],
      data: [
        { id: 'a', agent: 'worker', start: 0, duration: 200 },
        { id: 'b', agent: 'worker', start: 300, duration: 200, from: 'a' },
      ],
      range: [0, 500],
      width: 500,
      laneHeight: 44,
    })

    const [handoff] = layout.handoffs

    expect(handoff.kind).toBe('delivery')
    expect(handoff.points).toEqual([
      { x: 200, y: 22 },
      { x: 300, y: 22 },
    ])
    expect(handoff.path).toBe('M 200 22 L 300 22')
  })

  it('merges cross-lane deliveries to one target onto a shared trunk', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'control' }, { id: 'worker' }],
      data: [
        { id: 'a', agent: 'worker', start: 0, duration: 200 },
        { id: 'b', agent: 'worker', start: 250, duration: 150 },
        { id: 't', agent: 'control', start: 500, duration: 200, from: ['a', 'b'] },
      ],
      range: [0, 700],
      width: 700,
      laneHeight: 44,
    })

    expect(layout.handoffs.map((handoff) => handoff.kind)).toEqual(['delivery', 'delivery'])
    expect(layout.handoffs.map((handoff) => handoff.points)).toEqual([
      [
        { x: 200, y: 66 },
        { x: 450, y: 66 },
        { x: 450, y: 22 },
        { x: 500, y: 22 },
      ],
      [
        { x: 400, y: 66 },
        { x: 450, y: 66 },
        { x: 450, y: 22 },
        { x: 500, y: 22 },
      ],
    ])
  })

  it('routes a cramped cross-lane delivery through the source edge instead of the target edge', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'control' }, { id: 'worker' }],
      data: [
        { id: 'source', agent: 'worker', start: 0, duration: 500 },
        { id: 'target', agent: 'control', start: 508, duration: 100, from: 'source' },
      ],
      range: [0, 1000],
      width: 1000,
      laneHeight: 44,
    })

    const [handoff] = layout.handoffs

    expect(handoff.kind).toBe('delivery')
    expect(handoff.from).toEqual({ x: 492, y: 52 })
    expect(handoff.to).toEqual({ x: 508, y: 22 })
    expect(handoff.points).toEqual([
      { x: 492, y: 52 },
      { x: 492, y: 22 },
      { x: 508, y: 22 },
    ])
  })

  it('links side-by-side overlapping bars straight from edge to edge', () => {
    const MINUTE = 60_000
    const layout = subagentsLayout({
      agents: [{ id: 'top' }, { id: 'bottom' }],
      data: [
        { id: 'source', agent: 'top', start: 0, duration: 5 * MINUTE },
        {
          id: 'target',
          agent: 'bottom',
          start: 5 * MINUTE,
          duration: 60 * MINUTE,
          from: 'source',
        },
      ],
      range: [0, 24 * 60 * MINUTE],
      width: 1440,
      laneHeight: 44,
    })

    const [handoff] = layout.handoffs

    expect(layout.tasks.map((task) => [task.x, task.width])).toEqual([
      [0, 8],
      [5, 60],
    ])
    expect(handoff.kind).toBe('delivery')
    expect(handoff.points).toEqual([
      { x: 6.5, y: 36 },
      { x: 6.5, y: 52 },
    ])
    expect(handoff.path).toBe('M 6.5 36 L 6.5 52')
  })

  it('clamps a task outside the range to the edge, keeping the minimum width', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'worker' }],
      data: [
        { id: 'before', agent: 'worker', start: -100, duration: 50 },
        { id: 'middle', agent: 'worker', start: 20, duration: 30 },
        { id: 'after', agent: 'worker', start: 300, duration: 50 },
      ],
      range: [0, 100],
      width: 100,
      laneHeight: 44,
    })

    expect(layout.tasks.map((task) => [task.x, task.width])).toEqual([
      [0, 8],
      [20, 30],
      [92, 8],
    ])
  })

  it('keeps a minimum width of 8px, pulling a bar near the end back inside the axis', () => {
    const HOUR = 3_600_000
    const layout = subagentsLayout({
      agents: [{ id: 'worker' }],
      data: [
        { id: 'hour', agent: 'worker', start: 0, duration: HOUR },
        { id: 'short', agent: 'worker', start: 12 * HOUR, duration: 10_000 },
        { id: 'last', agent: 'worker', start: 23 * HOUR + 56 * 60_000, duration: 60_000 },
      ],
      range: [0, 24 * HOUR],
      width: 600,
      laneHeight: 44,
    })

    expect(layout.tasks.map((task) => [task.x, task.width])).toEqual([
      [0, 25],
      [300, 8],
      [592, 8],
    ])
  })

  it('stays empty but keeps its lanes when no task arrives', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'user', role: 'user' }, { id: 'control' }],
      data: [],
      range: [0, 0],
      width: 100,
      laneHeight: 44,
    })

    expect(layout.tasks).toEqual([])
    expect(layout.handoffs).toEqual([])
    expect(layout.height).toBe(88)
    expect(layout.lanes.map((lane) => lane.height)).toEqual([44, 44])
  })
})

describe('subagentsChain', () => {
  const layout = subagentsLayout({
    agents: [{ id: 'control' }, { id: 'w1' }, { id: 'w2' }],
    data: [
      { id: 'root', agent: 'control', start: 0, duration: 1000 },
      { id: 'a', agent: 'w1', start: 100, duration: 200, from: 'root' },
      { id: 'b', agent: 'w2', start: 100, duration: 200, from: 'root' },
      { id: 'c', agent: 'control', start: 1200, duration: 100, from: ['a', 'b'] },
      { id: 'd', agent: 'w1', start: 1200, duration: 100, from: 'a' },
    ],
    range: [0, 1300],
    width: 1300,
    laneHeight: 44,
  })

  const ids = (ids: Set<unknown>) => [...ids].map(String).sort((a, b) => a.localeCompare(b))

  it('holds the ancestors and descendants of the task, and the edges between them', () => {
    const chain = subagentsChain(layout.handoffs, 'a')

    expect(ids(chain.tasks)).toEqual(['a', 'c', 'd', 'root'])
    expect([...chain.handoffs].sort((a, b) => a - b)).toEqual([0, 2, 4])
  })

  it('reaches every task and edge from the root', () => {
    const chain = subagentsChain(layout.handoffs, 'root')

    expect(ids(chain.tasks)).toEqual(['a', 'b', 'c', 'd', 'root'])
    expect(chain.handoffs.size).toBe(layout.handoffs.length)
  })

  it('walks up from a merge target but not into a sibling branch', () => {
    const chain = subagentsChain(layout.handoffs, 'c')

    expect(ids(chain.tasks)).toEqual(['a', 'b', 'c', 'root'])
    expect([...chain.handoffs].sort((a, b) => a - b)).toEqual([0, 1, 2, 3])
  })

  it('is empty without a key', () => {
    const chain = subagentsChain(layout.handoffs, null)

    expect(chain.tasks.size).toBe(0)
    expect(chain.handoffs.size).toBe(0)
  })
})

describe('taskProgress', () => {
  it('runs from 0 to 1 across the task and clamps outside it', () => {
    expect(taskProgress(100, 300, 100)).toBe(0)
    expect(taskProgress(100, 300, 200)).toBe(0.5)
    expect(taskProgress(100, 300, 400)).toBe(1)
    expect(taskProgress(100, 300, 50)).toBe(0)
  })

  it('is 0 without a cursor or for an empty task', () => {
    expect(taskProgress(100, 300, null)).toBe(0)
    expect(taskProgress(100, 300, undefined)).toBe(0)
    expect(taskProgress(100, 100, 150)).toBe(0)
  })
})

describe('subagentsStats', () => {
  const layout = subagentsLayout({
    agents: [{ id: 'control' }],
    data: [
      { id: 'p', agent: 'control', start: 100, duration: 50, status: 'pending' },
      { id: 'r1', agent: 'control', start: 200, duration: 50, status: 'running' },
      { id: 'r2', agent: 'control', start: 300, duration: 50, status: 'running', from: 'r1' },
      { id: 'done', agent: 'control', start: 400, duration: 50, status: 'completed', from: 'r2' },
      { id: 'bad', agent: 'control', start: 450, duration: 50, status: 'error', from: 'done' },
      { id: 'plain', agent: 'control', start: 450, duration: 50 },
    ],
    range: [100, 500],
    width: 400,
    laneHeight: 44,
  })

  it('counts tasks by status and sums the handoffs', () => {
    const stats = subagentsStats(layout)

    expect(stats).toMatchObject({
      total: 6,
      handoffs: 3,
      pending: 1,
      running: 2,
      completed: 1,
      error: 1,
      duration: 400,
      elapsed: 400,
    })
  })

  it('measures the elapsed range up to the cursor, clamped', () => {
    expect(subagentsStats(layout, 300).elapsed).toBe(200)
    expect(subagentsStats(layout, 0).elapsed).toBe(0)
    expect(subagentsStats(layout, 900).elapsed).toBe(400)
  })
})

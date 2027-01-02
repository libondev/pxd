import { describe, expect, it } from 'vite-plus/test'
import {
  formatSubagentsTime,
  subagentsChain,
  subagentsHandoffs,
  subagentsLayout,
  subagentsRange,
  subagentsStats,
  subagentsTicks,
  taskEnd,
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
      { id: 'end', agent: 'control', start: 200, duration: 50, from: ['a', 'b'] },
    ]

    expect(subagentsHandoffs(tasks).map(({ from, to }) => [from.id, to.id])).toEqual([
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

    expect(subagentsHandoffs(tasks).map(({ to, kind }) => [to.id, kind])).toEqual([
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

describe('subagentsLayout', () => {
  it('resolves lanes from agents, skips duplicates and appends the ones tasks name', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'user', role: 'user' }, { id: 'control', color: 'green' }, { id: 'control' }],
      data: [
        { id: 't1', agent: 'control', start: 0, duration: 100 },
        { id: 't2', agent: 'worker', start: 100, duration: 100 },
      ],
      range: [0, 200],
      width: 200,
      laneHeight: 44,
      foldGaps: false,
    })

    expect(layout.lanes.map((lane) => lane.agent.id)).toEqual(['user', 'control', 'worker'])
    expect(layout.lanes.map((lane) => lane.color)).toEqual(['blue', 'green', 'teal'])
    expect(layout.lanes.map((lane) => [lane.top, lane.height])).toEqual([
      [0, 44],
      [44, 44],
      [88, 44],
    ])
    expect(layout.height).toBe(132)
    expect(layout.tasks.map((task) => [task.task.id, task.y, task.height, task.centerY])).toEqual([
      ['t1', 52, 28, 66],
      ['t2', 96, 28, 110],
    ])
  })

  it('scales bar height up at roomier lane heights', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'control' }],
      data: [{ id: 't1', agent: 'control', start: 0, duration: 100 }],
      range: [0, 100],
      width: 200,
      laneHeight: 56,
      foldGaps: false,
    })

    expect(layout.tasks[0]).toMatchObject({ y: 12, height: 32, centerY: 28 })
  })

  it('stacks partial and fully overlapping tasks on sub-rows at their true positions and shifts following lanes', () => {
    const partial = subagentsLayout({
      agents: [{ id: 'control' }, { id: 'after' }],
      data: [
        { id: 'a', agent: 'control', start: 0, duration: 100 },
        { id: 'b', agent: 'control', start: 50, duration: 100 },
        { id: 'c', agent: 'after', start: 0, duration: 50 },
      ],
      range: [0, 250],
      width: 250,
      laneHeight: 44,
      foldGaps: false,
    })

    expect(partial.lanes[0]).toMatchObject({ top: 0, height: 78, rows: 2 })
    expect(partial.lanes[1]).toMatchObject({ top: 78, height: 44, rows: 1 })
    expect(partial.height).toBe(122)
    expect(partial.tasks[0]).toMatchObject({ row: 0, x: 0, width: 100, y: 8 })
    expect(partial.tasks[1]).toMatchObject({ row: 1, x: 50, width: 100, y: 42 })
    expect(partial.tasks[2]).toMatchObject({ row: 0, x: 0, width: 50, y: 86 })

    const exact = subagentsLayout({
      agents: [{ id: 'control' }],
      data: [
        { id: 'a', agent: 'control', start: 0, duration: 200 },
        { id: 'b', agent: 'control', start: 0, duration: 200 },
      ],
      range: [0, 200],
      width: 200,
      laneHeight: 44,
      foldGaps: false,
    })

    expect(exact.lanes[0]).toMatchObject({ height: 78, rows: 2 })
    expect(exact.tasks[0]).toMatchObject({ row: 0, x: 0, width: 200, y: 8 })
    expect(exact.tasks[1]).toMatchObject({ row: 1, x: 0, width: 200, y: 42 })
  })

  it('reuses existing sub-rows for later waves of parallel tasks', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'control' }],
      data: [
        { id: 'w1a', agent: 'control', start: 0, duration: 100 },
        { id: 'w1b', agent: 'control', start: 20, duration: 100 },
        { id: 'w2a', agent: 'control', start: 150, duration: 100 },
        { id: 'w2b', agent: 'control', start: 160, duration: 100 },
      ],
      range: [0, 300],
      width: 300,
      laneHeight: 44,
      foldGaps: false,
    })

    expect(layout.lanes[0]).toMatchObject({ rows: 2, height: 78 })
    expect(layout.tasks.map((task) => task.row)).toEqual([0, 1, 0, 1])
  })

  it('keeps sequential short tasks and back-to-back edge tasks on a single row', () => {
    const short = subagentsLayout({
      agents: [{ id: 'control' }],
      data: [
        { id: 'a', agent: 'control', start: 0, duration: 2 },
        { id: 'b', agent: 'control', start: 2, duration: 2 },
      ],
      range: [0, 200],
      width: 200,
      laneHeight: 44,
      foldGaps: false,
    })

    expect(short.lanes[0]).toMatchObject({ rows: 1, height: 44 })
    expect(short.tasks[0]).toMatchObject({ row: 0, x: 0, width: 10 })
    expect(short.tasks[1]).toMatchObject({ row: 0, x: 12, width: 10 })

    const backToBack = subagentsLayout({
      agents: [{ id: 'control' }],
      data: [
        { id: 'a', agent: 'control', start: 0, duration: 100 },
        { id: 'b', agent: 'control', start: 100, duration: 100 },
      ],
      range: [0, 200],
      width: 200,
      laneHeight: 44,
      foldGaps: false,
    })

    expect(backToBack.lanes[0]).toMatchObject({ rows: 1, height: 44 })
    expect(backToBack.tasks[0]).toMatchObject({ row: 0, x: 0, width: 100 })
    expect(backToBack.tasks[1]).toMatchObject({ row: 0, x: 102, width: 98 })
    expect(backToBack.tasks[1].x + backToBack.tasks[1].width).toBe(200)
  })

  it('wraps sequential tasks to a new sub-row when they cannot fit before the edge or a fold band', () => {
    const rightEdge = subagentsLayout({
      agents: [{ id: 'control' }],
      data: [
        { id: 'a', agent: 'control', start: 195, duration: 2 },
        { id: 'b', agent: 'control', start: 198, duration: 2 },
      ],
      range: [0, 200],
      width: 200,
      laneHeight: 44,
      foldGaps: false,
    })

    expect(rightEdge.lanes[0]).toMatchObject({ rows: 2, height: 78 })
    expect(rightEdge.tasks.map((task) => task.row)).toEqual([0, 1])

    const beforeFold = subagentsLayout({
      agents: [{ id: 'control' }],
      data: [
        { id: 'a', agent: 'control', start: 0, duration: 20 },
        { id: 'b', agent: 'control', start: 20, duration: 20 },
        { id: 'c', agent: 'control', start: 500, duration: 100 },
      ],
      range: [0, 600],
      width: 100,
      laneHeight: 44,
      foldGaps: true,
    })
    const fold = beforeFold.segments.find((segment) => segment.folded)!

    expect(beforeFold.lanes[0].rows).toBe(2)
    expect(beforeFold.tasks[0].row).toBe(0)
    expect(beforeFold.tasks[1].row).toBe(1)
    expect(beforeFold.tasks[0].x + beforeFold.tasks[0].width).toBeLessThanOrEqual(fold.x)
    expect(beforeFold.tasks[1].x + beforeFold.tasks[1].width).toBeLessThanOrEqual(fold.x)
  })

  it('draws a curve for same-lane handoffs across different sub-rows', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'a' }],
      data: [
        { id: 'one', agent: 'a', start: 0, duration: 150 },
        { id: 'two', agent: 'a', start: 50, duration: 100, from: 'one' },
      ],
      range: [0, 200],
      width: 200,
      laneHeight: 44,
      foldGaps: false,
    })

    expect(layout.tasks[0].row).toBe(0)
    expect(layout.tasks[1].row).toBe(1)
    expect(layout.handoffs[0].path).toContain('C')
  })

  it('gives a task its own colour or falls back to the lane colour', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'a', color: 'purple' }],
      data: [
        { id: 't1', agent: 'a', start: 0, duration: 100 },
        { id: 't2', agent: 'a', start: 100, duration: 100, color: 'amber' },
      ],
      range: [0, 200],
      width: 200,
      laneHeight: 44,
      foldGaps: false,
    })

    expect(layout.tasks.map((task) => task.color)).toEqual(['purple', 'amber'])
  })

  it('draws a straight line for same-lane handoffs', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'a' }],
      data: [
        { id: 'one', agent: 'a', start: 0, duration: 100 },
        { id: 'two', agent: 'a', start: 200, duration: 100, from: 'one' },
      ],
      range: [0, 300],
      width: 300,
      laneHeight: 44,
      foldGaps: false,
    })

    expect(layout.handoffs[0].path).toBe('M 100 22 L 200 22')
  })

  it('draws a smooth horizontal cubic Bézier for cross-lane deliveries', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'a' }, { id: 'b' }],
      data: [
        { id: 'one', agent: 'a', start: 0, duration: 100 },
        { id: 'two', agent: 'b', start: 200, duration: 100, from: 'one' },
      ],
      range: [0, 300],
      width: 300,
      laneHeight: 44,
      foldGaps: false,
    })

    expect(layout.handoffs[0].kind).toBe('delivery')
    expect(layout.handoffs[0].path).toBe('M 100 22 C 150 22, 150 66, 200 66')
  })

  it('draws a vertical S-curve between facing edges for overlapping cross-lane spawns', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'a' }, { id: 'b' }],
      data: [
        { id: 'parent', agent: 'a', start: 0, duration: 200 },
        { id: 'child', agent: 'b', start: 60, duration: 100, from: 'parent' },
      ],
      range: [0, 300],
      width: 300,
      laneHeight: 44,
      foldGaps: false,
    })

    expect(layout.handoffs[0].kind).toBe('spawn')
    expect(layout.handoffs[0].from.y).toBe(36)
    expect(layout.handoffs[0].to.y).toBe(52)
    expect(layout.handoffs[0].path).toMatch(/^M .+ 36 C .+ 44, .+ 44, .+ 52$/)
  })

  it('routes touching and tight-gap cross-lane deliveries between facing edges', () => {
    const fast = subagentsLayout({
      agents: [{ id: 'a' }, { id: 'b' }],
      data: [
        { id: 'one', agent: 'a', start: 0, duration: 2 },
        { id: 'two', agent: 'b', start: 2, duration: 2, from: 'one' },
      ],
      range: [0, 200],
      width: 200,
      laneHeight: 44,
      foldGaps: false,
    })

    expect(fast.tasks[0].width).toBe(10)
    expect(fast.tasks[1].width).toBe(10)
    expect(fast.handoffs[0].from.y).toBe(36)
    expect(fast.handoffs[0].to.y).toBe(52)
    expect(fast.handoffs[0].path).toMatch(/^M .+ 36 C .+ 44, .+ 44, .+ 52$/)

    const tight = subagentsLayout({
      agents: [{ id: 'a' }, { id: 'b' }],
      data: [
        { id: 'one', agent: 'a', start: 0, duration: 100 },
        { id: 'two', agent: 'b', start: 112, duration: 100, from: 'one' },
      ],
      range: [0, 300],
      width: 300,
      laneHeight: 44,
      foldGaps: false,
    })

    expect(tight.handoffs[0].from.y).toBe(36)
    expect(tight.handoffs[0].to.y).toBe(52)
  })

  it('uses midpoint control points for moderate-gap cross-lane deliveries without overshoot', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'a' }, { id: 'b' }],
      data: [
        { id: 'one', agent: 'a', start: 0, duration: 100 },
        { id: 'two', agent: 'b', start: 120, duration: 100, from: 'one' },
      ],
      range: [0, 300],
      width: 300,
      laneHeight: 44,
      foldGaps: false,
    })

    expect(layout.handoffs[0].path).toBe('M 100 22 C 110 22, 110 66, 120 66')
  })

  it('anchors narrow source deliveries to earlier wide targets without pulling backwards', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'a' }, { id: 'b' }],
      data: [
        { id: 'one', agent: 'a', start: 100, duration: 2 },
        { id: 'two', agent: 'b', start: 0, duration: 200, from: 'one' },
      ],
      range: [0, 200],
      width: 200,
      laneHeight: 44,
      foldGaps: false,
    })

    expect(layout.handoffs[0].from.x).toBe(105)
    expect(layout.handoffs[0].to.x).toBe(105)
    expect(layout.handoffs[0].from.y).toBe(36)
    expect(layout.handoffs[0].to.y).toBe(52)
  })

  it('folds gaps over 10% of the range by default with padded bands and maps times across segments', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'control' }],
      data: [
        { id: 'first', agent: 'control', start: 0, duration: 100 },
        { id: 'second', agent: 'control', start: 500, duration: 100 },
      ],
      range: [0, 600],
      width: 244,
      laneHeight: 44,
    })

    expect(layout.width).toBe(244)
    expect(layout.segments).toEqual([
      { from: 0, to: 100, x: 0, width: 100, folded: false },
      { from: 100, to: 500, x: 108, width: 28, folded: true },
      { from: 500, to: 600, x: 144, width: 100, folded: false },
    ])
    expect(layout.xForTime(0)).toBe(0)
    expect(layout.xForTime(100)).toBe(100)
    expect(layout.xForTime(500)).toBe(144)
    expect(layout.xForTime(600)).toBe(244)
    expect(layout.xToTime(layout.xForTime(300))).toBeCloseTo(300, 6)
  })

  it('keeps the plain linear scale when foldGaps is false', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'control' }],
      data: [
        { id: 'first', agent: 'control', start: 0, duration: 100 },
        { id: 'second', agent: 'control', start: 500, duration: 100 },
      ],
      range: [0, 600],
      width: 600,
      foldGaps: false,
      laneHeight: 44,
    })

    expect(layout.segments.every((segment) => !segment.folded)).toBe(true)
    expect(layout.width).toBe(600)
  })

  it('folds gaps strictly longer than a numeric threshold', () => {
    const data = [
      { id: 'a', agent: 'control', start: 0, duration: 100 },
      { id: 'b', agent: 'control', start: 300, duration: 100 },
    ]
    const equal = subagentsLayout({
      agents: [{ id: 'control' }],
      data,
      range: [0, 400],
      width: 400,
      foldGaps: 200,
      laneHeight: 44,
    })
    const shorter = subagentsLayout({
      agents: [{ id: 'control' }],
      data,
      range: [0, 400],
      width: 400,
      foldGaps: 199,
      laneHeight: 44,
    })

    expect(equal.segments.some((segment) => segment.folded)).toBe(false)
    expect(shorter.segments.some((segment) => segment.folded)).toBe(true)
  })

  it('fits the viewport width in overview mode with folded gaps removed from active time', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'control' }],
      data: [
        { id: 'first', agent: 'control', start: 0, duration: 100 },
        { id: 'second', agent: 'control', start: 500, duration: 100 },
      ],
      range: [0, 600],
      width: 500,
      laneHeight: 44,
    })

    expect(layout.width).toBe(500)
    expect(layout.segments.filter((segment) => segment.folded)).toHaveLength(1)
    expect(layout.xToTime(layout.xForTime(250))).toBeCloseTo(250, 6)
  })

  it('keeps gaps beside an isolated point task unfolded', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'control' }],
      data: [
        { id: 'point', agent: 'control', start: 0, duration: 0 },
        { id: 'end', agent: 'control', start: 500, duration: 100 },
      ],
      range: [0, 600],
      width: 600,
      laneHeight: 44,
    })

    expect(layout.segments.some((segment) => segment.folded)).toBe(false)
  })

  it('degrades overview folding when fold bands do not fit', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'control' }],
      data: [
        { id: 'first', agent: 'control', start: 0, duration: 100 },
        { id: 'second', agent: 'control', start: 500, duration: 100 },
      ],
      range: [0, 600],
      width: 40,
      laneHeight: 44,
    })

    expect(layout.segments.some((segment) => segment.folded)).toBe(false)
    expect(layout.width).toBe(40)
  })

  it('degrades folding when the range has no positive active duration', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'control' }],
      data: [{ id: 'point', agent: 'control', start: 500, duration: 0 }],
      range: [500, 500],
      width: 300,
      laneHeight: 44,
    })

    expect(layout.segments.some((segment) => segment.folded)).toBe(false)
    expect(layout.width).toBe(300)
    expect(layout.tasks[0].width).toBe(10)
  })

  it('stays empty but keeps its lanes when no task arrives', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'a' }, { id: 'b' }],
      data: [],
      range: [0, 0],
      width: 200,
      laneHeight: 44,
    })

    expect(layout.tasks).toEqual([])
    expect(layout.handoffs).toEqual([])
    expect(layout.lanes).toHaveLength(2)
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
    width: 600,
    laneHeight: 44,
    foldGaps: false,
  })

  it('holds ancestors and descendants without sibling branches', () => {
    const chain = subagentsChain(layout.handoffs, 'a')

    expect([...chain.tasks].sort((a, b) => String(a).localeCompare(String(b)))).toEqual([
      'a',
      'c',
      'd',
      'root',
    ])
    expect(chain.handoffs.size).toBe(3)
  })

  it('is empty without a key', () => {
    const chain = subagentsChain(layout.handoffs, null)

    expect(chain.tasks.size).toBe(0)
    expect(chain.handoffs.size).toBe(0)
  })
})

describe('subagentsStats', () => {
  it('counts tasks by status, sums handoffs and clamps elapsed time', () => {
    const layout = subagentsLayout({
      agents: [{ id: 'control' }],
      data: [
        { id: 'a', agent: 'control', start: 100, duration: 100, status: 'completed' },
        { id: 'b', agent: 'control', start: 200, duration: 100, from: 'a', status: 'running' },
        { id: 'c', agent: 'control', start: 300, duration: 100, from: 'b', status: 'pending' },
        { id: 'd', agent: 'control', start: 400, duration: 100, status: 'error' },
      ],
      range: [100, 500],
      width: 400,
      laneHeight: 44,
      foldGaps: false,
    })

    expect(subagentsStats(layout)).toEqual({
      total: 4,
      handoffs: 2,
      pending: 1,
      running: 1,
      completed: 1,
      error: 1,
      duration: 400,
      elapsed: 400,
    })
    expect(subagentsStats(layout, 250).elapsed).toBe(150)
    expect(subagentsStats(layout, 999).elapsed).toBe(400)
    expect(subagentsStats(layout, 0).elapsed).toBe(0)
  })
})

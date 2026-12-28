import type {
  SubagentsAgent,
  SubagentsAgents,
  SubagentsColor,
  SubagentsData,
  SubagentsHandoff,
  SubagentsHandoffKind,
  SubagentsStats,
  SubagentsTask,
  SubagentsTick,
} from '../../components/subagents/types'
import type { ComponentValue } from '../../types/shared/props'
import { percentAt, tickStep, tickTimes } from '../../composables/_internal/trace-time.js'
import { clampValue } from '../format.js'

const SUBAGENTS_LANE_COLORS: readonly SubagentsColor[] = [
  'blue',
  'purple',
  'teal',
  'green',
  'amber',
  'pink',
  'red',
  'gray',
]

const CORNER_RADIUS = 8
const CRAMPED_CORNER_RADIUS = 2
const GUTTER_OFFSET = 2
const TIP_GAP = 1
const ARROW_LENGTH = 5
const ARROW_HALF_WIDTH = 2.5
const MIN_BAR_WIDTH = 8
const MIN_TASK_GAP = 2

interface SubagentsPoint {
  x: number
  y: number
}

const roundCoord = (value: number) => Math.round(value * 100) / 100

export interface SubagentsLaneLayout {
  agent: SubagentsAgent
  index: number
  color: SubagentsColor
  top: number
  height: number
}

export interface SubagentsTaskLayout {
  task: SubagentsTask
  index: number
  laneIndex: number
  agent: SubagentsAgent
  color: SubagentsColor
  start: number
  end: number
  x: number
  y: number
  width: number
  height: number
  centerY: number
}

export interface SubagentsHandoffLayout {
  handoff: SubagentsHandoff
  index: number
  kind: SubagentsHandoffKind
  color: SubagentsColor
  from: SubagentsPoint
  to: SubagentsPoint
  points: readonly SubagentsPoint[]
  path: string
  /** Stroke path: ends at the arrow base so the round cap cannot poke past the tip. */
  line: string
  port: boolean
  arrow: string | null
}

interface SubagentsLayout {
  range: readonly [number, number]
  width: number
  height: number
  step: number
  lanes: readonly SubagentsLaneLayout[]
  tasks: readonly SubagentsTaskLayout[]
  handoffs: readonly SubagentsHandoffLayout[]
  ticks: readonly SubagentsTick[]
}

interface SubagentsLayoutOptions {
  agents?: SubagentsAgents
  data: SubagentsData
  range: readonly [number, number]
  width: number
  laneHeight: number
  maxTicks?: number
  timeFormat?: (time: number) => string
}

export function taskEnd(task: Pick<SubagentsTask, 'start' | 'end' | 'duration'>): number {
  if (task.end !== undefined) {
    return Math.max(task.start, task.end)
  }

  return task.start + Math.max(0, task.duration ?? 0)
}

export function subagentsRange(tasks: SubagentsData): [number, number] {
  let start = Infinity

  let end = -Infinity

  for (const task of tasks) {
    start = Math.min(start, task.start)
    end = Math.max(end, taskEnd(task))
  }

  return Number.isFinite(start) ? [start, end] : [0, 0]
}

export function subagentsHandoffs(tasks: SubagentsData): SubagentsHandoff[] {
  const byId = new Map<ComponentValue, SubagentsTask>()

  for (const task of tasks) {
    if (!byId.has(task.id)) {
      byId.set(task.id, task)
    }
  }

  const result: SubagentsHandoff[] = []
  const seen = new Set<string>()

  for (const target of tasks) {
    const list: readonly ComponentValue[] =
      target.from == null ? [] : Array.isArray(target.from) ? target.from : [target.from]

    for (const fromId of list) {
      if (fromId === target.id) {
        continue
      }

      const source = byId.get(fromId)

      if (!source) {
        continue
      }

      const key = `${String(fromId)}\u0000${String(target.id)}`

      if (seen.has(key)) {
        continue
      }

      seen.add(key)
      result.push({
        from: source,
        to: target,
        kind: target.start < taskEnd(source) ? 'spawn' : 'delivery',
      })
    }
  }

  return result
}

export function formatSubagentsTime(time: number, step: number): string {
  if (step < 1000) {
    return `${Math.round(time)}ms`
  }

  const totalSeconds = Math.round(time / 1000)
  const sign = totalSeconds < 0 ? '-' : ''
  const abs = Math.abs(totalSeconds)
  const hours = Math.floor(abs / 3600)
  const minutes = Math.floor((abs % 3600) / 60)
  const seconds = String(abs % 60).padStart(2, '0')

  return hours > 0
    ? `${sign}${hours}:${String(minutes).padStart(2, '0')}:${seconds}`
    : `${sign}${minutes}:${seconds}`
}

export function subagentsTicks(
  range: readonly [number, number],
  max: number,
  format?: (time: number) => string,
): SubagentsTick[] {
  const ordered: readonly [number, number] = range[0] <= range[1] ? range : [range[1], range[0]]
  const step = tickStep(ordered[1] - ordered[0], max)

  return tickTimes(ordered, max).map((time) => ({
    time,
    label: format ? format(time) : formatSubagentsTime(time, step),
    position: percentAt(time, ordered),
  }))
}

export function taskProgress(
  start: number,
  end: number,
  currentTime: number | null | undefined,
): number {
  if (currentTime == null || !(end > start)) {
    return 0
  }

  return clampValue((currentTime - start) / (end - start), 0, 1)
}

export function roundedOrthogonalPath(points: readonly SubagentsPoint[], radius: number): string {
  const clean: SubagentsPoint[] = []

  for (const point of points) {
    const last = clean[clean.length - 1]

    if (!last || last.x !== point.x || last.y !== point.y) {
      clean.push(point)
    }
  }

  if (clean.length === 0) {
    return ''
  }

  let path = `M ${roundCoord(clean[0].x)} ${roundCoord(clean[0].y)}`

  for (let index = 1; index < clean.length - 1; index++) {
    const prev = clean[index - 1]
    const corner = clean[index]
    const next = clean[index + 1]
    const inLength = Math.hypot(corner.x - prev.x, corner.y - prev.y)
    const outLength = Math.hypot(next.x - corner.x, next.y - corner.y)
    // Half the shorter segment keeps the corner from eating a neighbouring one.
    const r = Math.min(radius, inLength / 2, outLength / 2)

    if (!(r > 0)) {
      path += ` L ${roundCoord(corner.x)} ${roundCoord(corner.y)}`

      continue
    }

    const inX = corner.x - ((corner.x - prev.x) / inLength) * r
    const inY = corner.y - ((corner.y - prev.y) / inLength) * r
    const outX = corner.x + ((next.x - corner.x) / outLength) * r
    const outY = corner.y + ((next.y - corner.y) / outLength) * r

    path += ` L ${roundCoord(inX)} ${roundCoord(inY)} Q ${roundCoord(corner.x)} ${roundCoord(corner.y)} ${roundCoord(outX)} ${roundCoord(outY)}`
  }

  const last = clean[clean.length - 1]

  return `${path} L ${roundCoord(last.x)} ${roundCoord(last.y)}`
}

function arrowHead(
  points: readonly SubagentsPoint[],
): { path: string; base: SubagentsPoint } | null {
  let tipIndex = points.length - 1

  while (
    tipIndex > 0 &&
    points[tipIndex - 1].x === points[tipIndex].x &&
    points[tipIndex - 1].y === points[tipIndex].y
  ) {
    tipIndex--
  }

  if (tipIndex === 0) {
    return null
  }

  const tip = points[tipIndex]
  const prev = points[tipIndex - 1]
  const dx = tip.x - prev.x
  const dy = tip.y - prev.y
  const length = Math.hypot(dx, dy)

  if (!(length > 0)) {
    return null
  }

  const size = Math.min(ARROW_LENGTH, length)
  const ux = dx / length
  const uy = dy / length
  const baseX = tip.x - ux * size
  const baseY = tip.y - uy * size
  const wing = (ARROW_HALF_WIDTH * size) / ARROW_LENGTH
  const wingX = -uy * wing
  const wingY = ux * wing

  return {
    path: `M ${roundCoord(tip.x)} ${roundCoord(tip.y)} L ${roundCoord(baseX + wingX)} ${roundCoord(baseY + wingY)} L ${roundCoord(baseX - wingX)} ${roundCoord(baseY - wingY)} Z`,
    base: { x: baseX, y: baseY },
  }
}

interface LaneBase {
  agent: SubagentsAgent
  index: number
  color: SubagentsColor
}

interface PackedTask {
  task: SubagentsTask
  index: number
  laneIndex: number
  start: number
  end: number
}

function resolveLanes(agents: SubagentsAgents | undefined, data: SubagentsData): LaneBase[] {
  const list: SubagentsAgent[] = []
  const seen = new Set<string>()

  for (const agent of agents ?? []) {
    if (seen.has(agent.id)) {
      continue
    }

    seen.add(agent.id)
    list.push(agent)
  }

  for (const task of data) {
    if (seen.has(task.agent)) {
      continue
    }

    seen.add(task.agent)
    list.push({ id: task.agent, label: task.agent, role: 'agent' })
  }

  return list.map((agent, index) => ({
    agent,
    index,
    color: agent.color ?? SUBAGENTS_LANE_COLORS[index % SUBAGENTS_LANE_COLORS.length],
  }))
}

function normalizeRange(range: readonly [number, number]): readonly [number, number] {
  return range[0] <= range[1] ? [range[0], range[1]] : [range[1], range[0]]
}

export function subagentsLayout(options: SubagentsLayoutOptions): SubagentsLayout {
  const width = Math.max(0, options.width)
  const laneHeight = Math.max(1, options.laneHeight)
  const range = normalizeRange(options.range)
  const lanes = resolveLanes(options.agents, options.data)
  const laneIndexOf = new Map(lanes.map((lane) => [lane.agent.id, lane.index] as const))
  const packed: PackedTask[] = []

  options.data.forEach((task, index) => {
    const laneIndex = laneIndexOf.get(task.agent) ?? 0

    packed.push({
      task,
      index,
      laneIndex,
      start: task.start,
      end: taskEnd(task),
    })
  })

  const laneLayouts: SubagentsLaneLayout[] = []

  let height = 0

  lanes.forEach((lane) => {
    laneLayouts.push({
      agent: lane.agent,
      index: lane.index,
      color: lane.color,
      top: height,
      height: laneHeight,
    })

    height += laneHeight
  })

  const taskHeight = Math.min(28, Math.max(12, laneHeight - 12))
  const [rangeStart, rangeEnd] = range
  const toX = (time: number) => {
    if (!(rangeEnd > rangeStart)) {
      return 0
    }

    return clampValue((time - rangeStart) / (rangeEnd - rangeStart), 0, 1) * width
  }
  const minBarWidth = Math.min(MIN_BAR_WIDTH, width)

  const boxes = packed.map((item) => {
    const lane = laneLayouts[item.laneIndex]
    const startX = toX(item.start)
    const endX = toX(item.end)
    const barWidth = Math.max(endX - startX, minBarWidth)
    const x = Math.max(0, Math.min(startX, width - barWidth))
    const y = lane.top + (laneHeight - taskHeight) / 2

    return { item, lane, x, y, width: barWidth }
  })

  const laneBoxes = laneLayouts.map(() => [] as typeof boxes)

  for (const box of boxes) {
    laneBoxes[box.item.laneIndex].push(box)
  }

  for (const list of laneBoxes) {
    list.sort((a, b) => a.x - b.x || a.item.index - b.item.index)

    let cursor = 0

    for (const box of list) {
      const maxX = Math.max(0, width - box.width)

      box.x = Math.min(Math.max(box.x, cursor), maxX)
      cursor = box.x + box.width + MIN_TASK_GAP
    }
  }

  const taskLayouts: SubagentsTaskLayout[] = boxes.map(({ item, lane, x, y, width: barWidth }) => ({
    task: item.task,
    index: item.index,
    laneIndex: item.laneIndex,
    agent: lane.agent,
    color: item.task.color ?? lane.color,
    start: item.start,
    end: item.end,
    x,
    y,
    width: barWidth,
    height: taskHeight,
    centerY: y + taskHeight / 2,
  }))

  const byId = new Map<ComponentValue, SubagentsTaskLayout>()

  for (const layout of taskLayouts) {
    if (!byId.has(layout.task.id)) {
      byId.set(layout.task.id, layout)
    }
  }

  const handoffs = subagentsHandoffs(options.data)
  const deliveryEndsByTarget = new Map<number, number[]>()

  for (const handoff of handoffs) {
    if (handoff.kind !== 'delivery') {
      continue
    }

    const source = byId.get(handoff.from.id)
    const target = byId.get(handoff.to.id)

    if (!source || !target || source.laneIndex === target.laneIndex) {
      continue
    }

    if (target.x - (source.x + source.width) < CORNER_RADIUS * 2) {
      continue
    }

    const ends = deliveryEndsByTarget.get(target.index) ?? []

    ends.push(source.x + source.width)
    deliveryEndsByTarget.set(target.index, ends)
  }

  const handoffLayouts: SubagentsHandoffLayout[] = handoffs.map((handoff, index) => {
    const source = byId.get(handoff.from.id)!
    const target = byId.get(handoff.to.id)!
    let from: SubagentsPoint
    let to: SubagentsPoint
    let points: SubagentsPoint[]
    let port = true
    let arrow: string | null = null
    let line: string | null = null
    let radius = CORNER_RADIUS

    // A cross-lane spawn, or a cross-lane delivery with less than a corner's clearance,
    // connects the facing edges: entering the target's left centre would hide the corner
    // behind the target bar and leave a stray stub.
    const cramped =
      source.laneIndex !== target.laneIndex &&
      (handoff.kind === 'spawn' || target.x - (source.x + source.width) < CORNER_RADIUS * 2)

    if (cramped) {
      const down = target.centerY >= source.centerY
      const sourceEdgeY = down ? source.y + source.height : source.y
      const targetEdgeY = down ? target.y : target.y + target.height
      const edgeGap = Math.abs(targetEdgeY - sourceEdgeY)
      const tipGap = Math.min(TIP_GAP, edgeGap / 2)
      const tipY = targetEdgeY + (down ? -tipGap : tipGap)
      const sourceInset = Math.min(CORNER_RADIUS, source.width / 2)
      const targetInset = Math.min(CORNER_RADIUS, target.width / 2)
      const overlapStart = Math.max(source.x + sourceInset, target.x + targetInset)
      const overlapEnd = Math.min(
        source.x + source.width - sourceInset,
        target.x + target.width - targetInset,
      )

      if (sourceEdgeY !== targetEdgeY && overlapEnd > overlapStart) {
        const x = clampValue(target.x, overlapStart, overlapEnd)

        points = [
          { x, y: sourceEdgeY },
          { x, y: tipY },
        ]
      } else {
        const offset = Math.min(GUTTER_OFFSET, edgeGap / 2)
        // Offset the trunk toward the source so the arrow head sits on a straight stem.
        const gutterY = sourceEdgeY + (down ? offset : -offset)
        const facingRight = target.x >= source.x
        const fromX = facingRight ? source.x + source.width - sourceInset : source.x + sourceInset
        const toX = facingRight ? target.x + targetInset : target.x + target.width - targetInset

        points = [
          { x: fromX, y: sourceEdgeY },
          { x: fromX, y: gutterY },
          { x: toX, y: gutterY },
          { x: toX, y: tipY },
        ]
      }

      from = points[0]
      to = points[points.length - 1]
      port = false
      radius = CRAMPED_CORNER_RADIUS

      const head = arrowHead(points)

      if (head) {
        arrow = head.path
        line = roundedOrthogonalPath([...points.slice(0, -1), head.base], radius)
      }
    } else {
      from = { x: source.x + source.width, y: source.centerY }
      to = { x: target.x, y: target.centerY }

      const ends = deliveryEndsByTarget.get(target.index)

      if (source.laneIndex === target.laneIndex || !ends || source.centerY === target.centerY) {
        points = [from, to]
      } else {
        const mergeX = Math.min((Math.max(...ends) + target.x) / 2, target.x)

        points = [from, { x: mergeX, y: from.y }, { x: mergeX, y: to.y }, to]
      }
    }

    const path = roundedOrthogonalPath(points, radius)

    return {
      handoff,
      index,
      kind: handoff.kind,
      color: source.color,
      from,
      to,
      points,
      path,
      line: line ?? path,
      port,
      arrow,
    }
  })

  const maxTicks = options.maxTicks ?? 5

  return {
    range,
    width,
    height,
    step: tickStep(range[1] - range[0], maxTicks),
    lanes: laneLayouts,
    tasks: taskLayouts,
    handoffs: handoffLayouts,
    ticks: subagentsTicks(range, maxTicks, options.timeFormat),
  }
}

interface SubagentsChainLayout {
  tasks: Set<ComponentValue>
  handoffs: Set<number>
}

export function subagentsChain(
  handoffs: readonly SubagentsHandoffLayout[],
  key: ComponentValue | null | undefined,
): SubagentsChainLayout {
  const tasks = new Set<ComponentValue>()
  const edges = new Set<number>()

  if (key == null) {
    return { tasks, handoffs: edges }
  }

  const outgoing = new Map<ComponentValue, SubagentsHandoffLayout[]>()
  const incoming = new Map<ComponentValue, SubagentsHandoffLayout[]>()

  for (const edge of handoffs) {
    const from = outgoing.get(edge.handoff.from.id) ?? []

    from.push(edge)
    outgoing.set(edge.handoff.from.id, from)

    const to = incoming.get(edge.handoff.to.id) ?? []

    to.push(edge)
    incoming.set(edge.handoff.to.id, to)
  }

  const collect = (
    edgesFor: Map<ComponentValue, SubagentsHandoffLayout[]>,
    nextOf: (edge: SubagentsHandoffLayout) => ComponentValue,
  ): Set<ComponentValue> => {
    const seen = new Set<ComponentValue>([key])
    const stack: ComponentValue[] = [key]

    while (stack.length > 0) {
      const id = stack.pop()!

      for (const edge of edgesFor.get(id) ?? []) {
        const next = nextOf(edge)

        if (!seen.has(next)) {
          seen.add(next)
          stack.push(next)
        }
      }
    }

    return seen
  }

  // Walk upstream and downstream apart: a sibling sharing an ancestor is not on this chain.
  for (const id of collect(incoming, (edge) => edge.handoff.from.id)) {
    tasks.add(id)
  }

  for (const id of collect(outgoing, (edge) => edge.handoff.to.id)) {
    tasks.add(id)
  }

  for (const edge of handoffs) {
    if (tasks.has(edge.handoff.from.id) && tasks.has(edge.handoff.to.id)) {
      edges.add(edge.index)
    }
  }

  return { tasks, handoffs: edges }
}

export function subagentsStats(
  layout: Pick<SubagentsLayout, 'tasks' | 'handoffs' | 'range'>,
  currentTime: number | null = null,
): SubagentsStats {
  const stats: SubagentsStats = {
    total: layout.tasks.length,
    handoffs: layout.handoffs.length,
    pending: 0,
    running: 0,
    completed: 0,
    error: 0,
    duration: Math.max(0, layout.range[1] - layout.range[0]),
    elapsed: 0,
  }

  for (const { task } of layout.tasks) {
    if (task.status === 'pending') {
      stats.pending++
    } else if (task.status === 'running') {
      stats.running++
    } else if (task.status === 'completed') {
      stats.completed++
    } else if (task.status === 'error') {
      stats.error++
    }
  }

  stats.elapsed =
    currentTime == null
      ? stats.duration
      : clampValue(currentTime - layout.range[0], 0, stats.duration)

  return stats
}

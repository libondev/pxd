import type {
  SubagentsAgent,
  SubagentsAgents,
  SubagentsColor,
  SubagentsData,
  SubagentsHandoff,
  SubagentsHandoffKind,
  SubagentsSegment,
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

const MIN_BAR_WIDTH = 10
const MIN_TASK_GAP = 2
const SUBROW_GAP = 6
const CRAMPED_HANDOFF_GAP = 16
const FOLD_WIDTH = 28
const FOLD_PAD = 8
const FOLD_RATE = 0.1

interface SubagentsPoint {
  x: number
  y: number
}

interface LayoutPiece {
  from: number
  to: number
  gap: boolean
}

interface InternalSegment {
  from: number
  to: number
  folded: boolean
  padLeft: number
  padRight: number
  segX: number
  segWidth: number
}

export interface SubagentsLaneLayout {
  agent: SubagentsAgent
  index: number
  color: SubagentsColor
  top: number
  height: number
  rows: number
}

export interface SubagentsTaskLayout {
  task: SubagentsTask
  index: number
  laneIndex: number
  row: number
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
  path: string
}

interface SubagentsLayout {
  range: readonly [number, number]
  width: number
  height: number
  step: number
  segments: readonly SubagentsSegment[]
  xForTime: (time: number) => number
  xToTime: (x: number) => number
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
  foldGaps?: boolean | number
  laneHeight: number
  maxTicks?: number
  timeFormat?: (time: number) => string
}

interface SubagentsChainLayout {
  tasks: Set<ComponentValue>
  handoffs: Set<number>
}

const roundCoord = (value: number) => Math.round(value * 100) / 100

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

function resolveLanes(
  agents: SubagentsAgents | undefined,
  data: SubagentsData,
  laneHeight: number,
): SubagentsLaneLayout[] {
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
    top: index * laneHeight,
    height: laneHeight,
    rows: 1,
  }))
}

function buildPieces(data: SubagentsData, range: readonly [number, number]): LayoutPiece[] {
  const [rangeStart, rangeEnd] = range
  const intervals: [number, number][] = []

  for (const task of data) {
    const start = Math.max(rangeStart, task.start)
    const end = Math.min(rangeEnd, taskEnd(task))

    if (start <= end) {
      intervals.push([start, end])
    }
  }

  intervals.sort((a, b) => a[0] - b[0] || a[1] - b[1])

  const merged: [number, number][] = []

  for (const [start, end] of intervals) {
    const last = merged[merged.length - 1]

    if (last && start <= last[1]) {
      last[1] = Math.max(last[1], end)
    } else {
      merged.push([start, end])
    }
  }

  const pieces: LayoutPiece[] = []
  let cursor = rangeStart

  for (const [start, end] of merged) {
    if (start > cursor) {
      pieces.push({ from: cursor, to: start, gap: true })
    }

    pieces.push({ from: start, to: end, gap: false })
    cursor = Math.max(cursor, end)
  }

  if (rangeEnd > cursor) {
    pieces.push({ from: cursor, to: rangeEnd, gap: true })
  }

  return pieces
}

function buildSegments(
  pieces: readonly LayoutPiece[],
  foldedFlags: readonly boolean[],
): InternalSegment[] {
  const segments: InternalSegment[] = []

  for (let index = 0; index < pieces.length; index++) {
    const piece = pieces[index]

    if (foldedFlags[index]) {
      segments.push({
        from: piece.from,
        to: piece.to,
        folded: true,
        padLeft: 0,
        padRight: 0,
        segX: 0,
        segWidth: 0,
      })

      continue
    }

    const last = segments[segments.length - 1]

    if (last && !last.folded) {
      last.to = piece.to
    } else {
      segments.push({
        from: piece.from,
        to: piece.to,
        folded: false,
        padLeft: 0,
        padRight: 0,
        segX: 0,
        segWidth: 0,
      })
    }
  }

  segments.forEach((segment, index) => {
    if (!segment.folded) {
      return
    }

    segment.padLeft = index > 0 ? FOLD_PAD : 0
    segment.padRight = index < segments.length - 1 ? FOLD_PAD : 0
  })

  return segments
}

function handoffCurve(
  source: SubagentsTaskLayout,
  target: SubagentsTaskLayout,
): { from: SubagentsPoint; to: SubagentsPoint; path: string } {
  if (source.laneIndex === target.laneIndex && source.row === target.row) {
    const from = { x: source.x + source.width, y: source.centerY }
    const to = { x: target.x, y: target.centerY }

    return {
      from,
      to,
      path: `M ${roundCoord(from.x)} ${roundCoord(from.y)} L ${roundCoord(to.x)} ${roundCoord(to.y)}`,
    }
  }

  const gap = target.x - (source.x + source.width)

  if (gap < CRAMPED_HANDOFF_GAP) {
    const down = target.centerY >= source.centerY
    const fromY = down ? source.y + source.height : source.y
    const toY = down ? target.y : target.y + target.height
    const sourceInset = Math.min(8, source.width / 2)
    const targetInset = Math.min(8, target.width / 2)
    const anchor = Math.max(source.x + sourceInset, target.x + Math.min(12, target.width / 2))
    const fromX = clampValue(anchor, source.x + sourceInset, source.x + source.width - sourceInset)
    const toX = clampValue(anchor, target.x + targetInset, target.x + target.width - targetInset)
    const cy = (fromY + toY) / 2
    const from = { x: fromX, y: fromY }
    const to = { x: toX, y: toY }

    return {
      from,
      to,
      path: `M ${roundCoord(fromX)} ${roundCoord(fromY)} C ${roundCoord(fromX)} ${roundCoord(cy)}, ${roundCoord(toX)} ${roundCoord(cy)}, ${roundCoord(toX)} ${roundCoord(toY)}`,
    }
  }

  const from = { x: source.x + source.width, y: source.centerY }
  const to = { x: target.x, y: target.centerY }
  const dx = gap * 0.5

  return {
    from,
    to,
    path: `M ${roundCoord(from.x)} ${roundCoord(from.y)} C ${roundCoord(from.x + dx)} ${roundCoord(from.y)}, ${roundCoord(to.x - dx)} ${roundCoord(to.y)}, ${roundCoord(to.x)} ${roundCoord(to.y)}`,
  }
}

export function subagentsLayout(options: SubagentsLayoutOptions): SubagentsLayout {
  const laneHeight = Math.max(1, options.laneHeight)
  const range: readonly [number, number] =
    options.range[0] <= options.range[1]
      ? [options.range[0], options.range[1]]
      : [options.range[1], options.range[0]]
  const [rangeStart, rangeEnd] = range
  const span = Math.max(0, rangeEnd - rangeStart)
  const lanes = resolveLanes(options.agents, options.data, laneHeight)
  const laneIndexOf = new Map(lanes.map((lane) => [lane.agent.id, lane.index] as const))
  const taskHeight =
    laneHeight >= 48 ? Math.min(32, laneHeight - 20) : Math.min(28, Math.max(12, laneHeight - 12))

  const foldOption = options.foldGaps ?? true
  const threshold =
    foldOption === true ? span * FOLD_RATE : typeof foldOption === 'number' ? foldOption : Infinity
  const pieces = buildPieces(options.data, range)
  const foldedFlags = pieces.map((piece, index) => {
    if (!piece.gap || foldOption === false || piece.to - piece.from <= threshold) {
      return false
    }

    const prev = pieces[index - 1]
    const next = pieces[index + 1]

    if (
      (prev && !prev.gap && prev.to <= prev.from) ||
      (next && !next.gap && next.to <= next.from)
    ) {
      return false
    }

    return true
  })

  const availableWidth = Math.max(0, options.width)
  let segments = buildSegments(pieces, foldedFlags)
  let hasFolds = segments.some((segment) => segment.folded)

  if (hasFolds) {
    const activeSegments = segments.filter((segment) => !segment.folded)
    const totalActiveDuration = activeSegments.reduce(
      (sum, segment) => sum + Math.max(0, segment.to - segment.from),
      0,
    )
    const foldTotalWidth = segments.reduce(
      (sum, segment) =>
        sum + (segment.folded ? FOLD_WIDTH + segment.padLeft + segment.padRight : 0),
      0,
    )
    const cramped = availableWidth <= foldTotalWidth + activeSegments.length * MIN_BAR_WIDTH

    if (!(totalActiveDuration > 0) || cramped) {
      foldedFlags.fill(false)
      segments = buildSegments(pieces, foldedFlags)
      hasFolds = false
    }
  }

  let layoutWidth = 0

  if (!hasFolds) {
    const scale = span > 0 ? availableWidth / span : 0

    segments.forEach((segment, index) => {
      const width = span === 0 && index === 0 ? availableWidth : (segment.to - segment.from) * scale

      segment.segX = layoutWidth
      segment.segWidth = width
      layoutWidth += width
    })

    if (span === 0) {
      layoutWidth = availableWidth
    }
  } else {
    const activeSegments = segments.filter((segment) => !segment.folded)
    const totalActiveDuration = activeSegments.reduce(
      (sum, segment) => sum + Math.max(0, segment.to - segment.from),
      0,
    )
    const foldTotalWidth = segments.reduce(
      (sum, segment) =>
        sum + (segment.folded ? FOLD_WIDTH + segment.padLeft + segment.padRight : 0),
      0,
    )
    const budget = availableWidth - foldTotalWidth
    const extra = Math.max(0, budget - activeSegments.length * MIN_BAR_WIDTH)

    for (const segment of segments) {
      const width = segment.folded
        ? FOLD_WIDTH + segment.padLeft + segment.padRight
        : MIN_BAR_WIDTH + ((segment.to - segment.from) / totalActiveDuration) * extra

      segment.segX = layoutWidth
      segment.segWidth = width
      layoutWidth += width
    }
  }

  const xForTime = hasFolds
    ? (time: number): number => {
        const target = clampValue(time, rangeStart, rangeEnd)
        let lo = 0
        let hi = segments.length - 1

        while (lo < hi) {
          const mid = (lo + hi) >> 1

          if (segments[mid].to >= target) {
            hi = mid
          } else {
            lo = mid + 1
          }
        }

        const segment = segments[lo]
        const duration = segment.to - segment.from

        return duration > 0
          ? segment.segX + ((target - segment.from) / duration) * segment.segWidth
          : segment.segX
      }
    : (time: number): number => {
        if (!(span > 0) || !(layoutWidth > 0)) {
          return 0
        }

        return ((clampValue(time, rangeStart, rangeEnd) - rangeStart) / span) * layoutWidth
      }

  const xToTime = hasFolds
    ? (x: number): number => {
        const target = clampValue(x, 0, layoutWidth)
        let lo = 0
        let hi = segments.length - 1

        while (lo < hi) {
          const mid = (lo + hi) >> 1

          if (segments[mid].segX + segments[mid].segWidth >= target) {
            hi = mid
          } else {
            lo = mid + 1
          }
        }

        const segment = segments[lo]

        return segment.segWidth > 0
          ? segment.from +
              ((target - segment.segX) / segment.segWidth) * (segment.to - segment.from)
          : segment.to
      }
    : (x: number): number => {
        if (!(span > 0) || !(layoutWidth > 0)) {
          return rangeStart
        }

        return rangeStart + (clampValue(x, 0, layoutWidth) / layoutWidth) * span
      }

  const minBarWidth = Math.min(MIN_BAR_WIDTH, layoutWidth || MIN_BAR_WIDTH)
  const boxes = options.data.map((task, index) => {
    const laneIndex = laneIndexOf.get(task.agent) ?? 0
    const lane = lanes[laneIndex]
    const start = task.start
    const end = taskEnd(task)
    const startX = xForTime(start)
    const endX = xForTime(end)
    const width = Math.max(endX - startX, minBarWidth)
    let limitRight = layoutWidth
    let x = clampValue(startX, 0, Math.max(0, layoutWidth - width))

    if (hasFolds) {
      const seg = segments.find(
        (segment) => !segment.folded && start >= segment.from && start <= segment.to,
      )

      if (seg && seg.segWidth >= width) {
        limitRight = seg.segX + seg.segWidth
        x = clampValue(startX, seg.segX, limitRight - width)
      }
    }

    return { task, index, laneIndex, lane, start, end, x, y: 0, width, row: 0, limitRight }
  })

  const laneBoxes = lanes.map(() => [] as typeof boxes)

  for (const box of boxes) {
    laneBoxes[box.laneIndex].push(box)
  }

  const padY = (laneHeight - taskHeight) / 2
  const rowGap = Math.min(SUBROW_GAP, Math.max(2, Math.round(padY)))
  let currentTop = 0

  for (let laneIndex = 0; laneIndex < lanes.length; laneIndex++) {
    const lane = lanes[laneIndex]
    const list = laneBoxes[laneIndex]

    list.sort((a, b) => a.start - b.start || a.x - b.x || a.index - b.index)

    const rows: { lastEnd: number; lastRight: number }[] = []

    for (const box of list) {
      let placed = false

      for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
        const row = rows[rowIndex]

        if (box.start < row.lastEnd) {
          continue
        }

        const candidateX = Math.max(box.x, row.lastRight + MIN_TASK_GAP)

        if (candidateX + minBarWidth > box.limitRight) {
          continue
        }

        box.x = candidateX
        box.width = Math.min(box.width, box.limitRight - candidateX)
        box.row = rowIndex
        row.lastEnd = Math.max(row.lastEnd, box.end)
        row.lastRight = box.x + box.width
        placed = true
        break
      }

      if (!placed) {
        box.row = rows.length
        rows.push({ lastEnd: box.end, lastRight: box.x + box.width })
      }
    }

    const rowCount = Math.max(1, rows.length)
    const computedHeight =
      rowCount === 1 ? laneHeight : laneHeight + (rowCount - 1) * (taskHeight + rowGap)

    lane.top = currentTop
    lane.height = computedHeight
    lane.rows = rowCount

    for (const box of list) {
      box.y = currentTop + padY + box.row * (taskHeight + rowGap)
    }

    currentTop += computedHeight
  }

  const height = currentTop

  const taskLayouts: SubagentsTaskLayout[] = boxes.map((box) => ({
    task: box.task,
    index: box.index,
    laneIndex: box.laneIndex,
    row: box.row,
    agent: box.lane.agent,
    color: box.task.color ?? box.lane.color,
    start: box.start,
    end: box.end,
    x: box.x,
    y: box.y,
    width: box.width,
    height: taskHeight,
    centerY: box.y + taskHeight / 2,
  }))

  const byId = new Map<ComponentValue, SubagentsTaskLayout>()

  for (const item of taskLayouts) {
    if (!byId.has(item.task.id)) {
      byId.set(item.task.id, item)
    }
  }

  const handoffLayouts: SubagentsHandoffLayout[] = subagentsHandoffs(options.data).map(
    (handoff, index) => {
      const source = byId.get(handoff.from.id)!
      const target = byId.get(handoff.to.id)!
      const curve = handoffCurve(source, target)

      return {
        handoff,
        index,
        kind: handoff.kind,
        color: source.color,
        from: curve.from,
        to: curve.to,
        path: curve.path,
      }
    },
  )

  const maxTicks = options.maxTicks ?? 5
  const step = tickStep(rangeEnd - rangeStart, maxTicks)
  const ticks: SubagentsTick[] = tickTimes(range, maxTicks)
    .filter(
      (time) =>
        !segments.some((segment) => segment.folded && time > segment.from && time < segment.to),
    )
    .map((time) => ({
      time,
      label: options.timeFormat ? options.timeFormat(time) : formatSubagentsTime(time, step),
      position: percentAt(xForTime(time), [0, layoutWidth]),
    }))

  return {
    range,
    width: layoutWidth,
    height,
    step,
    segments: segments.map((segment) =>
      segment.folded
        ? {
            from: segment.from,
            to: segment.to,
            x: segment.segX + segment.padLeft,
            width: FOLD_WIDTH,
            folded: true,
          }
        : {
            from: segment.from,
            to: segment.to,
            x: segment.segX,
            width: segment.segWidth,
            folded: false,
          },
    ),
    xForTime,
    xToTime,
    lanes,
    tasks: taskLayouts,
    handoffs: handoffLayouts,
    ticks,
  }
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

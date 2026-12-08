/**
 * The time axis of a trace: where a span falls on it, which ticks it carries, and how
 * durations read. Pure, so the server and the tests can run it without a DOM.
 */
import { clampValue } from '../../utils/format.js'

export type TraceRange = readonly [number, number]

/** The units a duration reads in: under a second, under a minute, or minutes. */
export type TraceUnit = 'ms' | 's' | 'min'

/** The text the axis reads with, from `configProvider.locale.trace`. */
export interface TraceFormats {
  /** How each unit reads right after its number, like `ms`, `s`, `min`. */
  unit: Record<TraceUnit, string>
  /** The sentence a bar says, with `{start}` and `{duration}` filled in. */
  barLabel: string
}

/** A moment as its own text, for an axis that must not depend on the runtime's locale data. */
export type TraceTimeFormat = (time: number) => string

export interface TraceSpanLike {
  start: number
  duration: number
  children?: readonly TraceSpanLike[]
}

/** One tick of the axis: its moment, the text it shows, and where it sits from 0 to 100. */
export interface TraceTick {
  time: number
  label: string
  position: number
}

/** A span's bar as a share of the axis, both from 0 to 100. */
export interface TracePlacement {
  start: number
  size: number
}

const round = (percent: number) => Math.round(percent * 1e4) / 1e4

/** The earliest start and the latest end of every span, or `[0, 0]` for none. */
export function spanRange(spans: readonly TraceSpanLike[]): [number, number] {
  let start = Infinity
  let end = -Infinity

  const visit = (list: readonly TraceSpanLike[]) => {
    for (const span of list) {
      start = Math.min(start, span.start)
      end = Math.max(end, span.start + Math.max(0, span.duration))

      if (span.children) {
        visit(span.children)
      }
    }
  }

  visit(spans)

  return Number.isFinite(start) ? [start, end] : [0, 0]
}

/** Where a moment sits between the range's ends, from 0 to 100, clamped. */
export function percentAt(time: number, [start, end]: TraceRange): number {
  return end > start ? round(((clampValue(time, start, end) - start) / (end - start)) * 100) : 0
}

/** The stretch of the axis a span covers, both from 0 to 100; zero wide outside the range. */
export function spanPlacement(span: TraceSpanLike, range: TraceRange): TracePlacement {
  const [start, end] = range[1] < range[0] ? [range[1], range[0]] : range
  const from = percentAt(span.start, [start, end])
  const to = percentAt(span.start + Math.max(0, span.duration), [start, end])

  return { start: from, size: round(to - from) }
}

/**
 * The smallest step of 1, 2 or 5 times a power of ten that fits `max` ticks, each with a
 * step of room after it.
 */
export function tickStep(span: number, max: number): number {
  // A reversed or empty range has no step to divide: one tick is all it carries.
  if (!(Math.abs(span) > 0) || max < 1) {
    return 1
  }

  const rough = Math.abs(span) / (max + 1)
  const power = 10 ** Math.floor(Math.log10(rough))

  for (const factor of [1, 2, 5, 10]) {
    if (factor * power >= rough) {
      return factor * power
    }
  }

  return 10 * power
}

/** The decimals a step needs, like 1 for 0.1, so ticks a step apart read differently. */
export function stepDigits(step: number): number {
  return Math.min(6, Math.max(0, Math.ceil(-Math.log10(step) - 1e-9)))
}

/**
 * The moments of the ticks: round steps, at most `max` of them, inside the range. A label
 * sits after its tick, in the step before the next, so the last tick needs a step of room
 * before the end too.
 */
export function tickTimes([start, end]: TraceRange, max: number): number[] {
  if (!(end > start) || max < 1) {
    return [start]
  }

  const step = tickStep(end - start, max)
  const digits = stepDigits(step)
  const times: number[] = []

  for (
    let time = Math.ceil(start / step) * step;
    time <= end - step + step * 1e-9 && times.length < max;
    time += step
  ) {
    // Steps like 0.1 add up float error, so each tick is rounded to the step's precision.
    times.push(Number(time.toFixed(digits)))
  }

  const first = Number((Math.ceil(start / step) * step).toFixed(digits))

  return times.length === 0 && first <= end ? [first] : times
}

/**
 * The unit every value of an axis reads in, picked once from the range's scale so ticks and
 * bars never mix units.
 */
export function pickUnit(scale: number): { unit: TraceUnit; size: number; digits: number } {
  const size = Math.abs(scale)

  if (size < 1000) {
    return { unit: 'ms', size: 1, digits: 1 }
  }

  if (size < 60_000) {
    return { unit: 's', size: 1000, digits: 2 }
  }

  return { unit: 'min', size: 60_000, digits: 1 }
}

/** A number as short as it can read: trailing zeros dropped, at most `digits` kept. */
export function trimNumber(value: number, digits: number): string {
  return String(Number(value.toFixed(digits)))
}

/**
 * A moment as a number plus the axis's unit. A `step` adds the decimals a tick a step away
 * needs in that unit, so two neighbouring ticks never read the same.
 */
export function formatTime(
  time: number,
  formats: TraceFormats,
  scale = time,
  step?: number,
): string {
  const { size, digits, unit } = pickUnit(scale)
  const kept = step === undefined ? digits : Math.max(digits, stepDigits(step / size))

  return `${trimNumber(time / size, kept)}${formats.unit[unit]}`
}

/**
 * A duration that reads as its own length rather than as a share of an axis: a 3ms span
 * stays `3ms` inside a 10s trace instead of collapsing to `0s`.
 */
export function formatDuration(duration: number, formats: TraceFormats, range: TraceRange): string {
  const own = Math.abs(duration)
  const axis = Math.max(Math.abs(range[0]), Math.abs(range[1]))

  // The axis's unit only when it can show this duration without rounding it away.
  return formatTime(duration, formats, own >= pickUnit(axis).size ? axis : own)
}

/** The ticks of an axis over `range`, at round times, at most `max` of them. */
export function traceTicks(
  range: TraceRange,
  max: number,
  formats: TraceFormats,
  format?: TraceTimeFormat,
): TraceTick[] {
  const scale = Math.max(Math.abs(range[0]), Math.abs(range[1]))
  const step = tickStep(range[1] - range[0], max)

  return tickTimes(range, max).map((time) => ({
    time,
    label: format ? format(time) : formatTime(time, formats, scale, step),
    position: percentAt(time, range),
  }))
}

/** The sentence a bar says, with its start and duration already formatted. */
export function barLabelText(formats: TraceFormats, start: string, duration: string): string {
  return formats.barLabel.replace('{start}', start).replace('{duration}', duration)
}

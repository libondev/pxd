import type { ChangeDetails, ChangeReason } from '../../types/shared/change'
import type { ComponentClass, ComponentText, ComponentValue } from '../../types/shared/props'

/** Why a trace's selection changed. */
export type TraceChangeReason = Extract<ChangeReason, 'item-press' | 'api'>

/** One span: a request, a function call, or any step with a start and a duration. */
export interface TraceSpan {
  /** Identifies the span. Unique within the trace. */
  value: ComponentValue
  /** What its row shows, and what typeahead matches. */
  label?: ComponentText
  /** When it starts, in milliseconds, on the same clock as every other span. */
  start: number
  /** How long it lasts, in milliseconds. */
  duration: number
  /** The spans it started. */
  children?: readonly TraceSpan[]
  /** Any other field a `#cell` slot reads, like a status or a size. */
  [key: string]: any
}

export type TraceSpans = readonly TraceSpan[]

/** A column between the span's name and the time axis. */
export interface TraceColumn {
  /** Identifies the column, passed to the `#cell` slot. */
  key: string
  label?: ComponentText
  /** Its width, as any CSS track. Defaults to `minmax(0, auto)`. */
  width?: string
}

/** What a span's bar says to a screen reader, its start and duration already formatted. */
export interface TraceBarLabelDetails {
  /** When the span starts, like `120ms`. */
  start: string
  /** How long it lasts, like `340ms`. */
  duration: string
}

/** The moment a row's bar starts at, and how much of the axis it covers, both from 0 to 100. */
export interface TracePlacement {
  start: number
  size: number
}

export interface TraceProps {
  /** The spans. Nested ones show only while their parent is expanded. */
  data?: TraceSpans
  /** The columns between a span's name and the time axis. */
  columns?: readonly TraceColumn[]
  /** The selected span. Pass it to control the selection. */
  modelValue?: ComponentValue | null
  /** The span selected at first, when uncontrolled. */
  defaultValue?: ComponentValue | null
  /** The spans whose children show. Pass it to control them. */
  expandedKeys?: ComponentValue[]
  /** The spans expanded at first, when uncontrolled. */
  defaultExpandedKeys?: ComponentValue[]
  /** The stretch of time the axis shows, as `[start, end]` in milliseconds. Defaults to the
   *  range of every span. */
  range?: [number, number]
  /** The most ticks the axis shows. Ticks fall on round times, so it may show fewer. */
  maxTicks?: number
  /** How times read, when they need a format of their own. Its output goes into server markup
   *  unchanged, so pass something the server and the browser agree on. */
  timeFormat?: (time: number) => string
  /** What a span's bar says to a screen reader. */
  barLabel?: (span: TraceSpan, details: TraceBarLabelDetails) => string
  /** The name of the first column, above the spans' names. */
  nameLabel?: ComponentText
  /** Render only the rows in view. */
  virtual?: boolean
  /** The height each row is estimated at, before it is measured. */
  itemSize?: number
  /** How many rows beyond the viewport stay rendered. */
  overScan?: number
  /** The height of the scrolling area. Required by `virtual`. */
  height?: number | string
  /** Whether the spans are being fetched. */
  loading?: boolean
  /** Shown when the trace holds no span. */
  emptyText?: ComponentText
  /** Merged onto every row. */
  rowClass?: ComponentClass
  /** Merged onto every cell, the name cell included. */
  cellClass?: ComponentClass
}

export interface TraceEmits {
  'update:model-value': [ComponentValue | null]
  'update:expanded-keys': [ComponentValue[]]
  change: [ComponentValue | null, details: ChangeDetails<TraceChangeReason>]
  /** Emitted when a span opens, from its arrow or `expand()`. */
  expand: [TraceSpan]
  /** Emitted when a span closes, from its arrow or `collapse()`. */
  collapse: [TraceSpan]
  /** Emitted when a row is chosen, by a press or by `setValue()`. */
  'row-click': [TraceSpan, MouseEvent]
}

/** What the `#cell` slot receives. */
export interface TraceCellScope {
  /** The column it renders, or undefined for the time axis. */
  column?: TraceColumn
  span: TraceSpan
  row: TraceRowScope
}

/** What a row-scoped slot receives. */
export interface TraceRowScope {
  /** Its depth, 1 at the top level. */
  level: number
  /** Whether it has children. */
  hasChildren: boolean
  /** Whether its children show. */
  expanded: boolean
  /** Whether it is the selected span. */
  selected: boolean
}

/** What the `#axis` slot receives. */
export interface TraceAxisScope {
  /** The ticks it carries, in order. */
  ticks: readonly TraceTick[]
  /** The stretch of time the axis shows. */
  range: readonly [number, number]
}

/** One tick of the axis. */
export interface TraceTick {
  /** The moment it marks, in milliseconds. */
  time: number
  /** The time as the trace shows it. */
  label: string
  /** Where it sits between the range's ends, from 0 to 100. */
  position: number
}

import type { ChangeDetails, ChangeReason } from '../../types/shared/change'
import type { ComponentText, ComponentValue } from '../../types/shared/props'
import type { Component } from 'vue'

export type SubagentsAgentRole = 'user' | 'orchestrator' | 'agent'

export type SubagentsColor =
  | 'blue'
  | 'purple'
  | 'teal'
  | 'green'
  | 'amber'
  | 'red'
  | 'pink'
  | 'gray'

export interface SubagentsAgent {
  id: string
  label?: ComponentText
  description?: ComponentText
  icon?: string | Component
  role?: SubagentsAgentRole
  color?: SubagentsColor
  [key: string]: any
}

export type SubagentsAgents = readonly SubagentsAgent[]

export type SubagentsTaskStatus = 'pending' | 'running' | 'completed' | 'error'

export type SubagentsMode = 'scroll' | 'overview'

export interface SubagentsTask {
  id: ComponentValue
  agent: string
  label?: ComponentText
  start: number
  /** Wins over `duration` when both are given. */
  end?: number
  duration?: number
  /** One source id, or a list that merges several into this task. */
  from?: ComponentValue | readonly ComponentValue[]
  status?: SubagentsTaskStatus
  color?: SubagentsColor
  icon?: string | Component | readonly (string | Component)[]
  [key: string]: any
}

export type SubagentsData = readonly SubagentsTask[]

export type SubagentsModelValue = ComponentValue | null

export type SubagentsHandoffKind = 'spawn' | 'delivery'

export interface SubagentsHandoff {
  from: SubagentsTask
  to: SubagentsTask
  /** `spawn` when the target starts before the source ends; `delivery` after it ends. */
  kind: SubagentsHandoffKind
}

export type SubagentsChangeReason = Extract<
  ChangeReason,
  'item-press' | 'escape-key' | 'outside-press' | 'api'
>

export type SubagentsTimeChangeReason = Extract<
  ChangeReason,
  'item-press' | 'drag' | 'step-key' | 'api'
>

export interface SubagentsStats {
  total: number
  handoffs: number
  pending: number
  running: number
  completed: number
  error: number
  duration: number
  /** Up to the cursor, or the whole range without one. */
  elapsed: number
}

export interface SubagentsTick {
  time: number
  label: string
  position: number
}

export interface SubagentsSegment {
  from: number
  to: number
  x: number
  width: number
  folded: boolean
}

export interface SubagentsAxisScope {
  ticks: readonly SubagentsTick[]
  range: readonly [number, number]
  currentTime: number | null
}

export interface SubagentsHeaderScope {
  stats: SubagentsStats
  ticks: readonly SubagentsTick[]
  range: readonly [number, number]
  currentTime: number | null
}

export interface SubagentsLaneScope {
  agent: SubagentsAgent
  index: number
}

export interface SubagentsTaskScope {
  task: SubagentsTask
  agent: SubagentsAgent
  selected: boolean
  /** On the chain of the selected or hovered task. */
  highlighted: boolean
  /** Share of the task bar's rendered width the cursor has passed, 0 to 1. */
  progress: number
}

export interface SubagentsFooterScope {
  stats: SubagentsStats
  range: readonly [number, number]
  currentTime: number | null
  selectedTask: SubagentsTask | null
}

export interface SubagentsProps {
  /** Lanes in stacking order; a lane a task names but this omits is appended. */
  agents?: SubagentsAgents
  data?: SubagentsData
  heading?: ComponentText
  modelValue?: SubagentsModelValue
  defaultValue?: SubagentsModelValue
  /** `undefined` leaves the cursor uncontrolled, `null` hides it. */
  currentTime?: number | null
  defaultCurrentTime?: number | null
  scrubbable?: boolean
  /** Defaults to the range of every task. */
  range?: readonly [number, number]
  foldGaps?: boolean | number
  mode?: SubagentsMode
  maxTicks?: number
  timeFormat?: (time: number) => string
  laneHeight?: number
  animated?: boolean
  emptyText?: ComponentText
}

export interface SubagentsEmits {
  'update:model-value': [value: SubagentsModelValue]
  'update:current-time': [value: number | null]
  change: [value: SubagentsModelValue, details: ChangeDetails<SubagentsChangeReason>]
  'time-change': [value: number | null, details: ChangeDetails<SubagentsTimeChangeReason>]
  'task-click': [task: SubagentsTask, event: MouseEvent]
  'handoff-click': [handoff: SubagentsHandoff, event: Event]
}

import type { ChangeDetails, ChangeReason } from '../../types/shared/change'
import type { ComponentDateTimeValue } from '../../types/shared/props'

export type CalendarChangeReason = Extract<ChangeReason, 'item-press'>

export type CalendarMode = 'single' | 'range' | 'multiple'

export type CalendarValue = ComponentDateTimeValue | ComponentDateTimeValue[] | null

export type CalendarDateInput = Exclude<ComponentDateTimeValue, null>

export interface CalendarDateDisabledMatcherObject {
  /** Inclusive lower bound. */
  from?: CalendarDateInput
  /** Inclusive upper bound. */
  to?: CalendarDateInput
  /** Days of the week to disable, zero is Sunday. */
  weekday?: number[]
  /** Dates before this one. */
  before?: CalendarDateInput
  /** Dates after this one. */
  after?: CalendarDateInput
}

export type CalendarDateDisabledMatcher =
  | CalendarDateInput
  | CalendarDateDisabledMatcherObject
  | ((timestamp: number) => boolean)

export type CalendarDateDisabled = CalendarDateDisabledMatcher | CalendarDateDisabledMatcher[]

export interface CalendarPanelInfo {
  year: number
  month: number
}

export interface CalendarDay {
  key: string
  timestamp: number
  year: number
  month: number
  date: number
  isCurrentMonth: boolean
  isToday: boolean
  isDisabled: boolean
  /** A day of the other visible month, rendered as an empty cell to keep each date once. */
  isDuplicate: boolean
}

export interface CalendarProps {
  mode?: CalendarMode
  compact?: boolean
  months?: 1 | 2
  pageBy?: 'month' | 'page'
  min?: CalendarDateInput
  max?: CalendarDateInput
  minDays?: number
  maxDays?: number
  deselectable?: boolean
  modelValue?: CalendarValue
  defaultValue?: CalendarValue
  valueFormat?: string
  dateDisabled?: CalendarDateDisabled
}

export interface CalendarEmits {
  'panel-change': [info: CalendarPanelInfo]
  change: [CalendarValue, details: ChangeDetails<CalendarChangeReason>]
  'update:model-value': [CalendarValue]
}

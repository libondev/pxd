import type { ChangeDetails, ChangeReason } from '../../types/shared/change'
import type { ComponentDateTimeValue, ComponentSize, ComponentText } from '../../types/shared/props'
import type { CalendarDateDisabled, CalendarDateInput } from '../calendar/types'

export type DatePickerChangeReason = Extract<
  ChangeReason,
  'api' | 'cleared' | 'item-press' | 'typed'
>

export type DatePickerRangeValue = [CalendarDateInput, CalendarDateInput] | null

export type DatePickerValue = ComponentDateTimeValue | DatePickerRangeValue

export interface DatePickerPreset {
  label: ComponentText
  /** One date in single mode, a pair in range mode. */
  value: CalendarDateInput | [CalendarDateInput, CalendarDateInput]
}

export interface DatePickerProps {
  mode?: 'single' | 'range'
  size?: ComponentSize
  id?: string
  invalid?: boolean
  disabled?: boolean
  clearable?: boolean
  closeOnSelect?: boolean
  presets?: DatePickerPreset[]
  modelValue?: DatePickerValue
  suffixIcon?: boolean
  placeholder?: string
  labelFormat?: string
  valueFormat?: string
  dateDisabled?: CalendarDateDisabled
}

export interface DatePickerEmits {
  change: [DatePickerValue, details: ChangeDetails<DatePickerChangeReason>]
  'update:model-value': [DatePickerValue]
}

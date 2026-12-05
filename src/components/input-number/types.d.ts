import type { ChangeDetails, ChangeReason } from '../../types/shared/change'

export type InputNumberChangeReason = Extract<ChangeReason, 'api' | 'cleared' | 'typed'>

export interface InputNumberProps {
  min?: number
  max?: number
  step?: number
  readonly?: boolean
  disabled?: boolean
  invalid?: boolean
  controls?: boolean
  precision?: number
  thousands?: boolean
  scientific?: boolean
  clearValue?: number | null
  modelValue?: number | null
  controlsPosition?: 'sides' | 'right'
  thousandsSeparator?: string
}

export interface InputNumberEmits {
  blur: [FocusEvent]
  focus: [FocusEvent]
  change: [InputNumberProps['modelValue'], details: ChangeDetails<InputNumberChangeReason>]
  'update:model-value': [InputNumberProps['modelValue']]
}

export interface InputNumberData {
  currentValue: number | null
  userInput: string | null
}

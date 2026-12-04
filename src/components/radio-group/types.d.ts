import type { ChangeDetails, ChangeReason } from '../../types/shared/change'
import type { ComponentOption, ComponentValue } from '../../types/shared/props'

export type RadioGroupChangeReason = Extract<ChangeReason, 'api' | 'item-press'>

export interface RadioGroupProps {
  disabled?: boolean
  readonly?: boolean
  id?: string
  invalid?: boolean
  modelValue?: ComponentValue
  options?: ComponentOption[]
}

export type RadioGroupChangeValue = ComponentValue

export interface RadioGroupEmits {
  change: [RadioGroupChangeValue, details: ChangeDetails<RadioGroupChangeReason>]
  'update:model-value': [RadioGroupChangeValue]
}

import type { ChangeDetails, ChangeReason } from '../../types/shared/change'
import type { ComponentSize } from '../../types/shared/props'

export type ColorPickerChangeReason = Extract<ChangeReason, 'api' | 'item-press'>

export interface ColorPickerProps {
  size?: ComponentSize
  colors?: string[]
  modelValue?: string
}

export type ColorPickerChangeValue = string

export interface ColorPickerEmits {
  change: [ColorPickerChangeValue, details: ChangeDetails<ColorPickerChangeReason>]
  'update:model-value': [ColorPickerChangeValue]
}

import type { ChangeDetails, ChangeReason } from '../../types/shared/change'
import type { ComponentBeforeChange, ComponentSize } from '../../types/shared/props'

export type SwitchChangeReason = Extract<ChangeReason, 'api' | 'trigger-press'>

export type SwitchValueType = boolean | number | string | undefined

export interface SwitchProps {
  size?: ComponentSize
  loading?: boolean
  disabled?: boolean
  readonly?: boolean
  modelValue?: SwitchValueType
  activeValue?: SwitchValueType
  inactiveValue?: SwitchValueType
  beforeChange?: ComponentBeforeChange<SwitchValueType>
  activeColor?: string
  inactiveColor?: string
  activeLabel?: string
  inactiveLabel?: string
}

export type SwitchChangeValue = boolean | number | string

export interface SwitchEmits {
  change: [SwitchChangeValue, details: ChangeDetails<SwitchChangeReason>]
  'update:model-value': [SwitchChangeValue]
}

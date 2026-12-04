import type { ChangeDetails, ChangeReason } from '../../types/shared/change'
import type { ComponentSizeWithXs } from '../../types/shared/props'

export type PinInputChangeReason = Extract<ChangeReason, 'api' | 'typed'>

export type PinInputMode =
  | 'numeric'
  | 'alphabetic'
  | 'alphanumeric'
  | 'numeric-password'
  | 'alphabetic-password'
  | 'alphanumeric-password'

export interface PinInputProps {
  size?: ComponentSizeWithXs
  id?: string
  invalid?: boolean
  length?: number
  readonly?: boolean
  disabled?: boolean
  required?: boolean
  modelValue?: string
  placeholder?: string
  mode?: PinInputMode
  pattern?: string
}

export type PinInputChangeValue = string

export interface PinInputEmits {
  change: [PinInputChangeValue, details: ChangeDetails<PinInputChangeReason>]
  'update:model-value': [PinInputChangeValue]
  complete: [value: PinInputChangeValue]
}

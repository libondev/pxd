import type { ChangeDetails, ChangeReason } from '../../types/shared/change'
import type { ComponentSizeWithXs } from '../../types/shared/props'

export type InputOtpChangeReason = Extract<ChangeReason, 'api' | 'typed'>

export type InputOtpMode =
  | 'numeric'
  | 'alphabetic'
  | 'alphanumeric'
  | 'numeric-password'
  | 'alphabetic-password'
  | 'alphanumeric-password'

export interface InputOtpProps {
  size?: ComponentSizeWithXs
  id?: string
  invalid?: boolean
  length?: number
  readonly?: boolean
  disabled?: boolean
  required?: boolean
  modelValue?: string
  placeholder?: string
  mode?: InputOtpMode
  pattern?: string
}

export type InputOtpChangeValue = string

export interface InputOtpEmits {
  change: [InputOtpChangeValue, details: ChangeDetails<InputOtpChangeReason>]
  'update:model-value': [InputOtpChangeValue]
  complete: [value: InputOtpChangeValue]
}

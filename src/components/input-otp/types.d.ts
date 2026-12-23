import type { ChangeDetails, ChangeReason } from '../../types/shared/change'
import type { ComponentSizeWithXs } from '../../types/shared/props'

export type InputOtpChangeReason = Extract<ChangeReason, 'api' | 'typed'>

export type InputOtpMode = 'numeric' | 'alphabetic' | 'alphanumeric'

export interface InputOtpProps {
  size?: ComponentSizeWithXs
  id?: string
  invalid?: boolean
  length?: number
  readonly?: boolean
  disabled?: boolean
  required?: boolean
  name?: string
  autofocus?: boolean
  modelValue?: string
  placeholder?: string
  mode?: InputOtpMode
  pattern?: string
  mask?: boolean | string
  pasteTransformer?: (text: string) => string
}

export type InputOtpChangeValue = string

export interface InputOtpEmits {
  change: [value: InputOtpChangeValue, details: ChangeDetails<InputOtpChangeReason>]
  'update:model-value': [value: InputOtpChangeValue]
  complete: [value: InputOtpChangeValue]
  focus: [event: FocusEvent]
  blur: [event: FocusEvent]
  keydown: [event: KeyboardEvent]
}

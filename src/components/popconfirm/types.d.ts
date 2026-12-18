import type { ButtonVariant } from '../../types/components/button'
import type {
  ComponentBeforeAction,
  ComponentClass,
  ComponentPosition,
  ComponentText,
} from '../../types/shared/props'

export type PopconfirmBeforeConfirm = ComponentBeforeAction

export interface PopconfirmProps {
  modelValue?: boolean
  heading?: ComponentText
  description?: ComponentText
  confirmText?: ComponentText
  cancelText?: ComponentText
  confirmVariant?: ButtonVariant
  position?: ComponentPosition
  disabled?: boolean
  contentClass?: ComponentClass
  triggerSelector?: string
  beforeConfirm?: PopconfirmBeforeConfirm
}

export interface PopconfirmEmits {
  confirm: []
  cancel: []
  'update:model-value': [visible: boolean]
}

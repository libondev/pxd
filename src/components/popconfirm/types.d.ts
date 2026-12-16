import type { ButtonVariant } from '../../types/components/button'
import type { ComponentClass, ComponentPosition, ComponentText } from '../../types/shared/props'
import type { Awaitable } from '../../types/shared/utils'

export type PopconfirmBeforeConfirm = () => Awaitable<boolean | void>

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

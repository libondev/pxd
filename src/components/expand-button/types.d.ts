import type { ChangeDetails, ChangeReason } from '../../types/shared/change'
import type { ComponentText } from '../../types/shared/props'

export type ExpandButtonChangeReason = Extract<ChangeReason, 'api' | 'trigger-press'>

export interface ExpandButtonProps {
  moreText?: ComponentText
  lessText?: ComponentText
  modelValue?: boolean
}

export type ExpandButtonChangeValue = boolean

export interface ExpandButtonEmits {
  change: [ExpandButtonChangeValue, details: ChangeDetails<ExpandButtonChangeReason>]
  'update:model-value': [ExpandButtonChangeValue]
}

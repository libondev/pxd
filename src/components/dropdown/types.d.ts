import type { ChangeDetails, ChangeReason } from '../../types/shared/change'
import type { ComponentPosition } from '../../types/shared/props'
import type { ListModelValue, ListOptions } from '../list/types'

export type DropdownChangeReason = Extract<ChangeReason, 'item-press'>

export interface DropdownProps {
  options?: ListOptions
  virtual?: boolean
  disabled?: boolean
  multiple?: boolean
  position?: ComponentPosition
  modelValue?: ListModelValue
}

export interface DropdownEmits {
  change: [ListModelValue, details: ChangeDetails<DropdownChangeReason>]
  'update:model-value': [ListModelValue]
}

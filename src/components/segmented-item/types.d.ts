import type { ChangeDetails, ChangeReason } from '../../types/shared/change'
import type { ComponentText } from '../../types/shared/props'

export type SegmentedItemChangeReason = Extract<ChangeReason, 'item-press'>

export interface SegmentedItemProps {
  label?: ComponentText
  value: string | number
  disabled?: boolean
  readonly?: boolean
  modelValue?: string | number
}

export type SegmentedItemChangeValue = string | number

export interface SegmentedItemEmits {
  change: [SegmentedItemChangeValue, details: ChangeDetails<SegmentedItemChangeReason>]
  'update:model-value': [SegmentedItemChangeValue]
}

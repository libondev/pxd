import type { ChangeDetails, ChangeReason } from '../../types/shared/change'
import type {
  ComponentBeforeChange,
  ComponentOption,
  ComponentSize,
} from '../../types/shared/props'

export type SegmentedChangeReason = Extract<ChangeReason, 'api' | 'item-press'>

export interface SegmentedProps {
  disabled?: boolean
  readonly?: boolean
  id?: string
  invalid?: boolean
  fullWidth?: boolean
  size?: ComponentSize
  options?: ComponentOption[]
  modelValue?: string | number
  beforeChange?: ComponentBeforeChange<SegmentedChangeValue>
}

export type SegmentedChangeValue = string | number

export interface SegmentedEmits {
  change: [SegmentedChangeValue, details: ChangeDetails<SegmentedChangeReason>]
  'update:model-value': [SegmentedChangeValue]
}

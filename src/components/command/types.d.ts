import type { OverlayCloseReason } from '../../composables/_internal/use-dialog-layer'
import type { ChangeDetails, ChangeReason } from '../../types/shared/change'
import type {
  ListFilterMethodFn,
  ListOptions,
  ListOptionSelected,
  ListRemoteFilterFn,
} from '../list/types'

export type CommandCloseReason = Extract<ChangeReason, OverlayCloseReason | 'item-press'>

export type CommandChangeReason = CommandCloseReason | 'trigger-press' | 'api'

export interface CommandProps {
  width?: string | number
  virtual?: boolean
  options?: ListOptions
  modelValue?: boolean
  placeholder?: string
  closeOnSelect?: boolean
  closeOnPressEscape?: boolean
  closeOnOutsideClick?: boolean
  filterMethod?: ListFilterMethodFn
  remoteFilter?: ListRemoteFilterFn
}

export interface CommandEmits {
  'update:model-value': [boolean]
  change: [boolean, details: ChangeDetails<CommandChangeReason>]
  select: [item: ListOptionSelected]
  close: [reason: CommandCloseReason]
  show: []
  hide: []
}

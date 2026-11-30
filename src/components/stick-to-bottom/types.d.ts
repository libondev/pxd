import type { ChangeDetails, ChangeReason } from '../../types/shared/change'
import type { ComponentClass, ComponentDirection } from '../../types/shared/props'

export type StickToBottomChangeReason = Extract<ChangeReason, 'sync'>

export interface StickToBottomProps {
  anchor?: boolean
  disabled?: boolean
  threshold?: number
  fader?: boolean
  faderColor?: string
  faderDimension?: number
  faderDirection?: ComponentDirection | 'both'
  contentClass?: ComponentClass
  wrapperClass?: ComponentClass
}

export interface StickToBottomEmits {
  change: [isAtBottom: boolean, details: ChangeDetails<StickToBottomChangeReason>]
}

import type { ChangeDetails, ChangeReason } from '../../types/shared/change'
import type { ComponentDirection } from '../../types/shared/props'

export type SplitterChangeReason = Extract<
  ChangeReason,
  'api' | 'settle' | 'step' | 'trigger-press'
>

export type SplitterDblclickAction = 'reset' | 'fold'

export interface SplitterProps {
  direction?: ComponentDirection
  unit?: 'percent' | 'px'
  reverse?: boolean
  minSize?: number[]
  collapsed?: boolean | null
  dblclickAction?: SplitterDblclickAction
  handle?: boolean
  disabled?: boolean
  defaultValue?: number[]
  modelValue?: number[] | null
}

export interface SplitterEmits {
  change: [number[], details: ChangeDetails<SplitterChangeReason>]
  reset: [number[]]
  'update:collapsed': [boolean]
  'update:model-value': [number[]]
}

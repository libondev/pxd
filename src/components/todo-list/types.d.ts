import type { ChangeDetails, ChangeReason } from '../../types/shared/change'
import type { ComponentText, ComponentSize } from '../../types/shared/props'

export type TodoListChangeReason = Extract<ChangeReason, 'cleared' | 'item-press'>

export type TodoListStatus = 'pending' | 'in_progress' | 'completed' | 'canceled'
export type TodoListVariant = 'default' | 'simple'

export type TodoListItemKey = string | number

export interface TodoListItem {
  id?: TodoListItemKey
  label?: ComponentText
  description?: ComponentText
  status?: TodoListStatus
  disabled?: boolean
}

export interface TodoListChangeDetail {
  item: TodoListItem
  index: number
  status: TodoListStatus
  prevStatus: TodoListStatus
  items: TodoListItem[]
  prevItems?: TodoListItem[]
}

export interface TodoListStats {
  pending: number
  inProgress: number
  completed: number
  canceled: number
  total: number
}

export interface TodoListProps {
  variant?: TodoListVariant
  size?: ComponentSize
  data?: TodoListItem[]
  modelValue?: TodoListItem[]
  defaultValue?: TodoListItem[]
  readonly?: boolean
  clearable?: boolean
  expand?: boolean
  heading?: ComponentText
  emptyText?: ComponentText
}

export interface TodoListEmits {
  clear: [TodoListItem[]]
  change: [TodoListChangeDetail, details: ChangeDetails<TodoListChangeReason>]
  'update:model-value': [TodoListItem[]]
  'update:expand': [open: boolean]
}

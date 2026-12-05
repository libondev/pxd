import type { ComponentSize } from '../../types/shared/props'

export interface PaginationProps {
  /** page */
  modelValue?: number
  pageSize?: number
  /** Total pages, used instead of deriving them from `total` and `pageSize`. */
  pageCount?: number
  size?: ComponentSize
  total?: number
  disabled?: boolean
  showPageSize?: boolean
  showQuickJumper?: boolean
  pageSizeOptions?: number[]
}

export interface PaginationEmits {
  'update:page-size': [page: number]
  'update:model-value': [page: number]
}

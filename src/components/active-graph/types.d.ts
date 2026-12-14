import type { ChangeDetails, ChangeReason } from '../../types/shared/change'

export type ActiveGraphChangeReason = Extract<ChangeReason, 'api' | 'item-press'>

interface FieldNames {
  date: string
  count: string
}

export interface ActiveGraphProps {
  data?: readonly Record<string, any>[]
  legend?: boolean
  colors?: Record<string, string>
  startDate?: string | Date
  endDate?: string | Date
  tooltip?: boolean
  graphOnly?: boolean
  transpose?: boolean
  fieldNames?: FieldNames
  itemRadius?: string | number
  defaultSelect?: string
  modelValue?: string
}

export interface ActiveGraphEmits {
  change: [string, details: ChangeDetails<ActiveGraphChangeReason>]
  'update:model-value': [string]
}

export interface ActiveGraphCellData {
  hidden?: boolean
  count: number
  color?: string
  date?: string
}

export interface ActiveGraphRowData extends Array<ActiveGraphCellData> {
  isMonthFirstRow?: boolean
  monthName?: string
  headerText: string
  rowKey?: string
}

export interface ActiveGraphTooltipInfo {
  date: string
  count: number
  left: number
  top: number
}

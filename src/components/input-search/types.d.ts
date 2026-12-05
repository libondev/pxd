import type { InputProps } from '../input/types'

export interface InputSearchProps extends Pick<
  InputProps,
  'modelValue' | 'disabled' | 'readonly' | 'clearable'
> {
  loading?: boolean
}

export interface InputSearchEmits {
  search: [string]
  'update:model-value': [string]
}

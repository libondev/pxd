import type { ComponentClass } from '../../types/shared/props'

export type DisclosureVariant = 'default' | 'simple' | 'plain'

export interface DisclosureProps {
  variant?: DisclosureVariant
  expand?: boolean
  unmount?: boolean
  summaryClass?: ComponentClass
  contentClass?: ComponentClass
}

export interface DisclosureEmits {
  'update:expand': [open: boolean]
}

import type { ComponentVariantWithDefault } from '../shared/props'

export type ButtonVariant =
  | ComponentVariantWithDefault
  | 'ghost'
  | 'simple'
  | 'link'
  | 'error-subtle'
  | 'warning-subtle'
  | 'success-subtle'

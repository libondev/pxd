import type { ComponentText, ComponentVariant } from '../../types/shared/props'

export interface BadgeProps {
  dimension?: number | string
  inset?: boolean
  label?: ComponentText
  variant?: ComponentVariant | 'secondary'
}

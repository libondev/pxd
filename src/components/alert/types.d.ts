import type { ComponentText, ComponentSize } from '../../types/shared/props'

export type AlertVariant =
  | 'success'
  | 'error'
  | 'warning'
  | 'default'
  | 'primary'
  | 'violet'
  | 'cyan'
  | 'ghost'

export interface AlertProps {
  variant?: AlertVariant
  size?: ComponentSize
  fill?: boolean
  text?: ComponentText
  label?: ComponentText
  showLabel?: boolean
}

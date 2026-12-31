import type { ButtonVariant } from '../../types/components/button'
import type {
  ComponentAlign,
  ComponentShape,
  ComponentSizeWithXxs,
  ComponentText,
} from '../../types/shared/props'

export interface ButtonProps {
  variant?: ButtonVariant
  text?: ComponentText
  size?: ComponentSizeWithXxs
  shape?: ComponentShape
  align?: ComponentAlign
  iconOnly?: boolean
  loading?: boolean
  disabled?: boolean
  fullWidth?: boolean
}

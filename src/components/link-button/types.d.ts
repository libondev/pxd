import type { ButtonProps } from '../button/types'

export interface LinkButtonProps extends Omit<ButtonProps, 'as' | 'align'> {
  href: string
  align?: 'left' | 'center' | 'right'
  target?: '_blank' | '_self' | '_parent' | '_top'
  externalIcon?: boolean
}

export interface LinkButtonEmits {
  click: [MouseEvent]
}

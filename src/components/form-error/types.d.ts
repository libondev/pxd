import type { ComponentText, ComponentSizeWithXs } from '../../types/shared/props'

export interface FormErrorType {
  link?: string
  label?: string
  action?: string
  message: string
}

export interface FormErrorProps {
  size?: ComponentSizeWithXs
  label?: ComponentText
  error?: FormErrorType
  variant?: 'default' | 'card'
}

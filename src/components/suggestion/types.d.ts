import type {
  ComponentDirection,
  ComponentOptionWithDescription,
  ComponentSize,
  ComponentText,
} from '../../types/shared/props'
import type { Component } from 'vue'

export interface SuggestionOption extends ComponentOptionWithDescription {
  label?: ComponentOptionWithDescription['label']
  icon?: string | Component
}

export type SuggestionOptions = Array<SuggestionOption | string>

export interface SuggestionProps {
  options: SuggestionOptions
  heading?: ComponentText
  direction?: ComponentDirection
  size?: ComponentSize
  disabled?: boolean
}

export interface SuggestionEmits {
  select: [option: SuggestionOption]
}

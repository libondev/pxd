import type { ComponentSize } from '../../types/shared/props'

export interface BackTopProps {
  size?: ComponentSize
  appendToBody?: boolean
  visibleThreshold?: number
  scrollTarget?: 'top' | 'bottom'
  scrollBehavior?: ScrollBehavior
  scrollContainer?: HTMLElement | null
}

export interface BackTopEmits {
  click: [PointerEvent]
}

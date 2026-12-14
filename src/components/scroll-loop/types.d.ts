import type {
  ComponentAs,
  ComponentClass,
  ComponentDirection,
  ComponentText,
} from '../../types/shared/props'

export type ScrollLoopItem = ComponentText | { label?: ComponentText; [key: string]: any }

export type ScrollLoopData = ScrollLoopItem[]

export interface ScrollLoopProps {
  as?: ComponentAs
  data?: ScrollLoopData
  direction?: ComponentDirection
  reverse?: boolean
  speed?: number
  pauseOnHover?: boolean
  contentClass?: ComponentClass
}

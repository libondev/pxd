import type {
  ComponentAs,
  ComponentShape,
  ComponentSize,
  ComponentSizeWithXs,
} from '../../types/shared/props'

export type TagVariant =
  | 'pill'
  | 'primary'
  | 'secondary'
  | 'gray'
  | 'blue'
  | 'purple'
  | 'amber'
  | 'red'
  | 'pink'
  | 'green'
  | 'teal'
  | 'gray-subtle'
  | 'blue-subtle'
  | 'purple-subtle'
  | 'amber-subtle'
  | 'red-subtle'
  | 'pink-subtle'
  | 'green-subtle'
  | 'teal-subtle'
  | 'inverted'
  | 'vue'
  | 'trial'
  | 'turborepo'

export interface TagProps {
  as?: ComponentAs
  size?: ComponentSizeWithXs
  shape?: ComponentShape
  variant?: TagVariant
  closeable?: boolean
}

export interface TagEmits {
  close: [Event]
}

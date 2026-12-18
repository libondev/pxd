import type {
  SegmentedChangeValue,
  SegmentedEmits,
  SegmentedProps,
} from '../components/segmented/types'
import type { EmitFn } from 'vue'
import { createContext } from '../utils/_internal/context.js'

export interface SegmentedContext {
  name: string
  props: SegmentedProps
  emits: EmitFn<SegmentedEmits>
  disabled?: boolean
  readonly?: boolean
  allowChange: (next: SegmentedChangeValue) => boolean | Promise<boolean>
}

export const [provideSegmentedContext, useSegmentedContext] =
  createContext<SegmentedContext>('Segmented')

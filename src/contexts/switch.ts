import type { SwitchEmits, SwitchProps } from '../components/switch/types'
import type { EmitFn } from 'vue'
import { createContext } from '../utils/_internal/context.js'

export interface SwitchContext {
  name: string
  props: SwitchProps
  emits: EmitFn<SwitchEmits>
  disabled?: boolean
  readonly?: boolean
}

export const [provideSwitchContext, useSwitchContext] = createContext<SwitchContext>('Switch')

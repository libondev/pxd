import type { RadioGroupEmits, RadioGroupProps } from '../components/radio-group/types'
import type { EmitFn } from 'vue'
import { createContext } from '../utils/_internal/context.js'

export interface RadioGroupContext {
  name: string
  props: RadioGroupProps
  emits: EmitFn<RadioGroupEmits>
  disabled?: boolean
  readonly?: boolean
}

export const [provideRadioGroupContext, useRadioGroupContext] = createContext<RadioGroupContext>(
  'RadioGroup',
  null,
)

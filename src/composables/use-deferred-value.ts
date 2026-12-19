import type { Ref, MaybeRefOrGetter } from 'vue'
import { ref, watch, toValue } from 'vue'
import { useDelayChange } from './use-delay-change.js'

interface Options<T> {
  deep?: boolean
  delay?: number
  valueChange?: (v: T) => void
}

interface Results<T> {
  value: Ref<T>
  deferred: Ref<T>
}

export function useDeferredValue<T>(
  defaultValue: MaybeRefOrGetter<T>,
  options: Options<T> = {},
): Results<T> {
  const { deep, delay = 300, valueChange } = options

  const syncValue = ref(toValue(defaultValue)) as Ref<T>
  const { value: deferredValue, setValue } = useDelayChange<T>(syncValue, { delay, valueChange })

  watch(syncValue, (v) => setValue(v), { deep })

  return {
    value: syncValue,
    deferred: deferredValue,
  }
}

import type { ComponentSizeWithXs } from '../../types/shared/props'
import type { MaybeRefOrGetter } from 'vue'
import { computed, getCurrentScope, onScopeDispose, toValue } from 'vue'
import { useFormContext } from '../../contexts/form.js'
import { useFormItem } from '../use-form-item.js'

interface FormControlInputs {
  id?: MaybeRefOrGetter<string | undefined>
  fallbackId?: MaybeRefOrGetter<string | undefined>
  invalid?: MaybeRefOrGetter<boolean | undefined>
  disabled?: MaybeRefOrGetter<boolean | undefined>
  readonly?: MaybeRefOrGetter<boolean | undefined>
  required?: MaybeRefOrGetter<boolean | undefined>
  size?: MaybeRefOrGetter<ComponentSizeWithXs | undefined>
}

export function useFormControl(inputs: FormControlInputs = {}) {
  const form = useFormContext(null)
  const item = useFormItem()
  const claimToken =
    inputs.fallbackId !== undefined && toValue(inputs.id) == null ? Symbol('form-control') : null

  if (claimToken && item) {
    item.claimId(claimToken)

    if (getCurrentScope()) {
      onScopeDispose(() => item.releaseId(claimToken))
    }
  }

  const id = computed(
    () =>
      toValue(inputs.id) ??
      (item && (!claimToken || item.idOwner === claimToken) ? item.id : undefined) ??
      toValue(inputs.fallbackId) ??
      '',
  )
  const invalid = computed(() => Boolean(toValue(inputs.invalid)) || Boolean(item?.invalid))
  const disabled = computed(
    () => Boolean(toValue(inputs.disabled)) || Boolean(item?.disabled ?? form?.disabled),
  )
  const readonly = computed(
    () => Boolean(toValue(inputs.readonly)) || Boolean(item?.readonly ?? form?.readonly),
  )
  const required = computed(() => Boolean(toValue(inputs.required)) || Boolean(item?.required))
  const size = computed(() => toValue(inputs.size) ?? item?.size ?? form?.size)
  const describedBy = computed(() => item?.describedBy)
  const labelId = computed(() => item?.labelId)

  return { id, invalid, disabled, readonly, required, size, describedBy, labelId }
}

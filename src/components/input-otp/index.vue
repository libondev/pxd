<script lang="ts" setup>
import type { InputOtpChangeReason, InputOtpEmits, InputOtpProps } from './types'
import { computed, shallowRef, watch } from 'vue'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { useFormControl } from '../../composables/_internal/use-form-control.js'
import { useModelValue } from '../../composables/_internal/use-model-value.js'
import { useTailwindVariant } from '../../composables/_internal/use-tailwind-variant.js'
import { BASIC_HEIGHTS, SIZE_TEXT_CLASS } from '../../constants/size.js'
import { useConfigProvider } from '../../contexts/config-provider.js'
import { getUniqueId } from '../../utils/helper.js'
import { isUndefined } from '../../utils/is.js'

defineOptions({
  name: 'PInputOtp',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<InputOtpProps>(), {
  length: 4,
  modelValue: '',
  mode: 'numeric',
  placeholder: '○',
})

const emits = defineEmits<InputOtpEmits>()

const NUMERIC_REGEX = /^\d+$/
const ALPHABETIC_REGEX = /^[a-z]+$/i
const ALPHANUMERIC_REGEX = /^[0-9a-z]+$/i
const fallbackId = getUniqueId('p-input-otp')

const patternRegex = computed(() => {
  if (!props.pattern) {
    return null
  }

  try {
    return new RegExp(`^(?:${props.pattern})$`)
  } catch {
    return null
  }
})

const inputsRef = shallowRef<HTMLInputElement[]>([])
const inputMode = computed(() => {
  return props.mode.startsWith('numeric') ? 'numeric' : 'text'
})
const inputType = computed(() => {
  if (props.mode.includes('password')) {
    return 'password'
  }

  return 'text'
})

const {
  id: controlId,
  invalid: isInvalid,
  disabled: isDisabled,
  readonly: isReadonly,
  required: isRequired,
  size: controlSize,
  describedBy,
} = useFormControl({
  id: () => props.id,
  fallbackId,
  invalid: () => props.invalid,
  disabled: () => props.disabled,
  readonly: () => props.readonly,
  required: () => props.required,
  size: () => props.size,
})

const configProvider = useConfigProvider()
const { modelValue, change } = useModelValue(props, emits)

let localValue: string = modelValue.value

const { classes } = useTailwindVariant(
  {
    base: 'pxd-input--border rounded-md motion-safe:transition-appearance',
    variants: {
      size: {
        xs: `${BASIC_HEIGHTS.xs} ${SIZE_TEXT_CLASS.xs}`,
        sm: `${BASIC_HEIGHTS.sm} ${SIZE_TEXT_CLASS.sm}`,
        md: `${BASIC_HEIGHTS.md} ${SIZE_TEXT_CLASS.md}`,
        lg: `${BASIC_HEIGHTS.lg} ${SIZE_TEXT_CLASS.lg}`,
      },
      invalid: {
        true: 'is-error',
      },
      disabled: {
        true: 'is-disabled',
      },
    },
  },
  {
    mergeAttrsClass: false,
    selection: () => ({
      size: controlSize.value || configProvider.size,
      invalid: isInvalid.value,
      disabled: isDisabled.value,
    }),
  },
)

useAgentNode({
  name: 'input-otp',
  state: () => ({ value: modelValue.value ?? '', length: props.length }),
  actions: {
    setValue: (value) => {
      commitValue(String(value ?? ''), 'api')
    },
  },
})

function replaceCharAt(str: string, index: number, char: string) {
  return str.substring(0, index) + char + str.substring(index + 1)
}

function commitValue(value: string, reason: InputOtpChangeReason) {
  const accepted = change(value, { reason })

  if (accepted && value.length === props.length) {
    emits('complete', value)
  }
}

function setInputValue(value: string, index?: number) {
  if (isUndefined(index)) {
    localValue = value
  } else {
    inputsRef.value[index]!.value = value
    localValue = replaceCharAt(localValue, index, value)
  }

  commitValue(localValue, 'typed')
}

function focusInputField(dir: 'next' | 'prev', index: number): void
function focusInputField(dir: 'first' | 'last', index?: number): void
function focusInputField(dir: 'next' | 'prev' | 'first' | 'last', index?: number): void {
  let correctIndex = -1

  if (dir === 'next') {
    correctIndex = index! + 1
  } else if (dir === 'prev') {
    correctIndex = index! - 1
  } else if (dir === 'first') {
    correctIndex = 0
  } else if (dir === 'last') {
    correctIndex = props.length - 1
  }

  if (correctIndex < 0 || correctIndex >= props.length) {
    return
  }

  inputsRef.value[correctIndex]!.select()
}

function getFirstEmptyIndex() {
  const length = localValue.length

  if (length === props.length) {
    return localValue.split('').findIndex((value) => !value)
  }

  return length
}

function onInputElFocus(ev: FocusEvent) {
  const inputEl = ev.target as HTMLInputElement
  inputEl.select?.()
}

function onContainerClick(ev: MouseEvent) {
  const input = ev.target as HTMLInputElement

  if (input.tagName !== 'INPUT') {
    return
  }

  const index = Number(input.dataset.index)
  const firstEmptyIndex = getFirstEmptyIndex()

  if (index === firstEmptyIndex || firstEmptyIndex >= props.length) {
    return
  }

  inputsRef.value[firstEmptyIndex]?.select()
}
// Triggered when the IME composition finishes.
function onCompositionEnd(ev: CompositionEvent) {
  const input = ev.target as HTMLInputElement
  const index = Number(input.dataset.index)
  const value = ev.data

  if (validateInputValue(value)) {
    setInputValue(value)

    return
  }

  setInputValue('', index)
}
function validateInputValue(value: string) {
  if (!value) {
    return false
  }

  if (patternRegex.value) {
    return [...value].every((character) => patternRegex.value!.test(character))
  }

  const { mode } = props

  if (mode.startsWith('numeric')) {
    return NUMERIC_REGEX.test(value)
  } else if (mode.startsWith('alphabetic')) {
    return ALPHABETIC_REGEX.test(value)
  } else if (mode.startsWith('alphanumeric')) {
    return ALPHANUMERIC_REGEX.test(value)
  }

  return false
}
// Move focus between inputs when arrow keys are pressed.
function onContainerKeydown(ev: KeyboardEvent) {
  const index = Number((ev.target as HTMLInputElement).dataset.index)
  const key = ev.key

  if (key === 'ArrowLeft') {
    ev.preventDefault()
    focusInputField('prev', index)
  } else if (key === 'ArrowRight') {
    ev.preventDefault()
    focusInputField('next', index)
  }
}

function onBeforeInputValue(ev: Event) {
  const event = ev as InputEvent

  if (event.isComposing) {
    ev.preventDefault()
    return
  }

  const input = event.target as HTMLInputElement
  const index = Number(input.dataset.index)
  const value = event.data || ''

  if (event.inputType === 'deleteContentBackward') {
    ev.preventDefault()
    setInputValue('', index)
    focusInputField('prev', index)
  } else if (event.inputType === 'deleteContentForward') {
    ev.preventDefault()
    setInputValue('', index)
  } else if (event.inputType === 'insertCompositionText') {
    ev.preventDefault()
  } else if (event.inputType === 'insertText') {
    ev.preventDefault()

    if (validateInputValue(value)) {
      setInputValue(value, index)
      focusInputField('next', index)
    }
  }
}

function onInputPastedValue(ev: ClipboardEvent) {
  ev.preventDefault()
  const text = ev.clipboardData?.getData('text')

  if (!text) {
    return
  }

  const slicedText = text.slice(0, props.length)

  if (validateInputValue(slicedText)) {
    setInputValue(slicedText)
  }
}

function focus() {
  focusInputField('first')
}

function blur() {
  inputsRef.value.forEach((input) => input.blur())
}

watch(
  () => props.modelValue,
  (newValue) => {
    if (newValue === localValue) {
      return
    }

    localValue = newValue
  },
)

defineExpose({
  focus,
  blur,
})
</script>

<template>
  <label
    data-input-otp
    v-bind="$attrs"
    class="pxd-input-otp gap-1.5 flex size-max items-center"
    @keydown="onContainerKeydown"
    @compositionend="onCompositionEnd"
    @focusin="onInputElFocus"
    @click="onContainerClick"
  >
    <div v-for="(n, i) of length" :key="n" :class="classes">
      <input
        ref="inputsRef"
        :id="i === 0 ? controlId : controlId + '-' + (i + 1)"
        :value="modelValue[i]"
        :aria-label="`pin code ${n} of ${length}`"
        :type="inputType"
        :data-index="i"
        class="aspect-square size-full appearance-none rounded-inherit border-none bg-transparent text-center font-inherit outline-none placeholder:text-gray-600 placeholder:select-none focus:placeholder:opacity-0 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-700 disabled:placeholder:text-gray-400 motion-safe:transition-appearance"
        minlength="1"
        maxlength="1"
        autocorrect="off"
        autocomplete="off"
        autocapitalize="off"
        data-form-type="other"
        data-1p-ignore
        data-lpignore="true"
        data-bwignore
        data-protonpass-ignore
        :readonly="isReadonly"
        :disabled="isDisabled"
        :aria-disabled="isDisabled"
        :aria-invalid="isInvalid || undefined"
        :aria-required="isRequired || undefined"
        :aria-describedby="describedBy || undefined"
        :placeholder="placeholder"
        :inputmode="inputMode"
        @paste="onInputPastedValue"
        @beforeinput="onBeforeInputValue"
      />
    </div>
  </label>
</template>

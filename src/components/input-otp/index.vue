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

defineOptions({
  name: 'PInputOtp',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<InputOtpProps>(), {
  length: 4,
  mode: 'numeric',
  placeholder: '',
})

const emits = defineEmits<InputOtpEmits>()

const NUMERIC_REGEX = /\d/
const ALPHABETIC_REGEX = /[a-z]/i
const ALPHANUMERIC_REGEX = /[0-9a-z]/i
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
  return props.mode === 'numeric' ? 'numeric' : 'text'
})
const maskChar = computed(() => {
  if (!props.mask) {
    return ''
  }

  return typeof props.mask === 'string' ? props.mask : '•'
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
const { modelValue, change } = useModelValue(props, emits, { defaultValue: '' })
const cells = shallowRef(
  Array.from({ length: props.length }, (_, index) => modelValue.value?.[index] ?? ''),
)
const currentValue = computed(() => cells.value.join(''))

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
  state: () => ({ value: currentValue.value, length: props.length }),
  actions: {
    setValue: (next) => {
      commitValue(String(next ?? ''), 'api')
    },
  },
})

function toCells(input: string) {
  return Array.from({ length: props.length }, (_, index) => input[index] ?? '')
}

function getCellDisplay(index: number) {
  const char = cells.value[index] ?? ''

  return char && maskChar.value ? maskChar.value : char
}

function getFirstEmptyIndex() {
  return cells.value.findIndex((char) => !char)
}

function commitCells(next: string[], reason: InputOtpChangeReason) {
  const nextValue = next.join('')

  if (nextValue === currentValue.value) {
    return false
  }

  const accepted = change(nextValue, { reason })

  if (!accepted) {
    return false
  }

  cells.value = next

  if (nextValue.length === props.length) {
    emits('complete', nextValue)
  }

  return true
}

function commitValue(next: string, reason: InputOtpChangeReason) {
  return commitCells(toCells(next), reason)
}

function getIndex(ev: Event) {
  return Number((ev.target as HTMLInputElement).dataset.index)
}

function focusInput(index: number) {
  const input = inputsRef.value[index]

  if (!input) {
    return
  }

  input.focus()
  input.select()
}

function fillFrom(index: number, text: string) {
  const next = [...cells.value]

  for (const [offset, char] of [...text].entries()) {
    const position = index + offset

    if (position >= props.length) {
      break
    }

    next[position] = char
  }

  return next
}

function clearBox(index: number) {
  if (!cells.value[index]) {
    return
  }

  const next = [...cells.value]

  next[index] = ''
  commitCells(next, 'typed')
}

function isValidChar(char: string) {
  if (patternRegex.value) {
    return patternRegex.value.test(char)
  }

  if (props.mode === 'numeric') {
    return NUMERIC_REGEX.test(char)
  }

  if (props.mode === 'alphabetic') {
    return ALPHABETIC_REGEX.test(char)
  }

  return ALPHANUMERIC_REGEX.test(char)
}

function validateInputValue(input: string) {
  return input.length > 0 && [...input].every(isValidChar)
}

function onInputElFocus(ev: FocusEvent) {
  const input = ev.target as HTMLInputElement

  input.select()
}

function onFocusIn(ev: FocusEvent) {
  const root = ev.currentTarget as HTMLElement
  const related = ev.relatedTarget

  if (!(related instanceof Node) || !root.contains(related)) {
    emits('focus', ev)
  }

  onInputElFocus(ev)
}

function onFocusOut(ev: FocusEvent) {
  const root = ev.currentTarget as HTMLElement
  const related = ev.relatedTarget

  if (related instanceof Node && root.contains(related)) {
    return
  }

  emits('blur', ev)
}

function onContainerClick(ev: MouseEvent) {
  const target = ev.target as HTMLElement
  const index = target.tagName === 'INPUT' ? getIndex(ev) : -1
  const firstEmptyIndex = getFirstEmptyIndex()

  if (firstEmptyIndex === -1 || index === firstEmptyIndex) {
    return
  }

  focusInput(firstEmptyIndex)
}

function onContainerKeydown(ev: KeyboardEvent) {
  const index = getIndex(ev)

  if (ev.key === 'ArrowLeft') {
    ev.preventDefault()
    focusInput(index - 1)
  } else if (ev.key === 'ArrowRight') {
    ev.preventDefault()
    focusInput(index + 1)
  } else if (ev.key === 'Home') {
    ev.preventDefault()
    focusInput(0)
  } else if (ev.key === 'End') {
    ev.preventDefault()
    focusInput(props.length - 1)
  }

  emits('keydown', ev)
}

function onBoxBeforeInput(ev: Event) {
  const event = ev as InputEvent

  if (event.isComposing || isReadonly.value) {
    ev.preventDefault()
    return
  }

  const index = getIndex(event)
  const type = event.inputType

  if (type === 'deleteContentBackward') {
    ev.preventDefault()
    clearBox(index)
    focusInput(index - 1)
  } else if (type === 'deleteContentForward') {
    ev.preventDefault()
    clearBox(index)
  } else if (type === 'insertCompositionText') {
    ev.preventDefault()
  } else if (type === 'insertText' || type === 'insertReplacementText') {
    ev.preventDefault()
    const text = event.data ?? ''

    if (validateInputValue(text)) {
      commitCells(fillFrom(index, text), 'typed')
      focusInput(index + [...text].length)
    }
  }
}

function onBoxCompositionEnd(ev: CompositionEvent) {
  const index = getIndex(ev)
  const text = ev.data

  if (validateInputValue(text)) {
    commitCells(fillFrom(index, text), 'typed')
    return
  }

  clearBox(index)
}

function onBoxPaste(ev: ClipboardEvent) {
  ev.preventDefault()

  if (isReadonly.value) {
    return
  }

  const raw = ev.clipboardData?.getData('text') ?? ''
  const transformed = props.pasteTransformer ? props.pasteTransformer(raw) : raw.replace(/\s+/g, '')
  const text = transformed.slice(0, props.length)

  if (text && validateInputValue(text)) {
    commitValue(text, 'typed')
  }
}

function focus() {
  const firstEmptyIndex = getFirstEmptyIndex()

  focusInput(firstEmptyIndex === -1 ? 0 : firstEmptyIndex)
}

function blur() {
  inputsRef.value.forEach((input) => input.blur())
}

watch(
  () => props.length,
  () => {
    cells.value = toCells(currentValue.value)
  },
)

watch(
  () => props.modelValue,
  (newValue) => {
    const next = newValue ?? ''

    if (next === currentValue.value) {
      return
    }

    cells.value = toCells(next)
  },
)

defineExpose({
  focus,
  blur,
})
</script>

<template>
  <div
    data-input-otp
    role="group"
    v-bind="$attrs"
    class="pxd-input-otp gap-1.5 flex size-max items-center"
    @keydown="onContainerKeydown"
    @click="onContainerClick"
    @focusin="onFocusIn"
    @focusout="onFocusOut"
    @beforeinput="onBoxBeforeInput"
    @compositionend="onBoxCompositionEnd"
    @paste="onBoxPaste"
  >
    <div v-for="(n, i) of length" :key="n" :class="classes">
      <input
        ref="inputsRef"
        :id="i === 0 ? controlId : controlId + '-' + (i + 1)"
        :value="getCellDisplay(i)"
        :aria-label="`pin code ${n} of ${length}`"
        type="text"
        :data-index="i"
        class="aspect-square size-full appearance-none rounded-inherit border-none bg-transparent text-center font-inherit slashed-zero outline-none placeholder:text-gray-600 placeholder:select-none focus:placeholder:opacity-0 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-700 disabled:placeholder:text-gray-400 motion-safe:transition-appearance"
        maxlength="1"
        autocorrect="off"
        autocomplete="one-time-code"
        autocapitalize="off"
        spellcheck="false"
        data-form-type="other"
        data-1p-ignore
        data-lpignore="true"
        data-bwignore
        data-protonpass-ignore
        :autofocus="autofocus && i === 0"
        :readonly="isReadonly"
        :disabled="isDisabled"
        :aria-disabled="isDisabled"
        :aria-invalid="isInvalid || undefined"
        :aria-required="isRequired || undefined"
        :aria-describedby="describedBy || undefined"
        :placeholder="placeholder"
        :inputmode="inputMode"
      />
    </div>

    <input v-if="name" type="hidden" :name="name" :value="currentValue" />
  </div>
</template>

<script lang="ts" setup>
import type { SwitchEmits, SwitchProps } from './types'
import IconLoader from '@tabler/icons-vue/icons/IconLoader'
import { computed } from 'vue'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { useFormControl } from '../../composables/_internal/use-form-control.js'
import { useModelValue } from '../../composables/_internal/use-model-value.js'
import { SIZE_TEXT_CLASS } from '../../constants/size.js'
import { useConfigProvider } from '../../contexts/config-provider.js'
import { runBeforeAction } from '../../utils/_internal/before-action.js'
import { getUniqueId } from '../../utils/helper.js'

defineOptions({
  name: 'PSwitch',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<SwitchProps>(), {
  activeValue: true,
  inactiveValue: false,
})

const emits = defineEmits<SwitchEmits>()

const SIZES = {
  sm: 'w-7 h-4',
  md: 'w-9 h-5',
  lg: 'w-11 h-6',
}

const uniqueId = getUniqueId()

const { disabled: isFormDisabled } = useFormControl({
  disabled: () => props.disabled,
})

const isDisabled = computed(() => isFormDisabled.value || props.loading)

const configProvider = useConfigProvider()

const resolvedSize = computed(() => (props.size ?? configProvider.size) as keyof typeof SIZES)
const computedSize = computed(() => SIZES[resolvedSize.value] ?? SIZES.md)
const labelTextClass = computed(() => SIZE_TEXT_CLASS[resolvedSize.value] ?? SIZE_TEXT_CLASS.md)

const { modelValue, change } = useModelValue(props, emits)

const isChecked = computed(() => modelValue.value === props.activeValue)

useAgentNode({
  name: 'switch',
  state: () => ({
    value: modelValue.value,
    checked: modelValue.value === props.activeValue,
    disabled: isDisabled.value,
    readonly: props.readonly ?? false,
  }),
  actions: {
    setValue: async (value) => {
      if (props.loading) {
        return
      }

      if (props.beforeChange) {
        const allowed = await runBeforeAction(props.beforeChange, value, modelValue.value)

        if (!allowed) {
          return
        }
      }

      change(value, { reason: 'api' })
    },
  },
})

function onInputClick(event: MouseEvent) {
  if (props.readonly) {
    event.preventDefault()
  }
}

async function onCheckboxChange(e: Event) {
  if (props.loading) {
    return
  }

  const input = e.target as HTMLInputElement
  const rawValue = input.checked

  if (props.readonly) {
    input.checked = isChecked.value
    return
  }

  const changedValue = rawValue ? props.activeValue : props.inactiveValue

  if (props.beforeChange) {
    input.checked = !rawValue
    const isAllowed = await runBeforeAction(props.beforeChange, changedValue, modelValue.value)

    if (!isAllowed) {
      return
    }
  }

  change(changedValue, { reason: 'trigger-press', event: e })
}
</script>

<template>
  <label
    data-switch
    :data-readonly="readonly"
    :for="uniqueId"
    class="pxd-switch group/switch relative inline-flex cursor-pointer touch-manipulation items-center select-none data-[readonly=true]:cursor-default"
    v-bind="$attrs"
  >
    <input
      :id="uniqueId"
      type="checkbox"
      role="switch"
      :disabled="isDisabled"
      :checked="isChecked"
      :aria-checked="isChecked"
      :aria-readonly="readonly || undefined"
      :aria-label="isChecked ? activeLabel : inactiveLabel"
      class="pxd-switch--input peer visually-hidden"
      @change.prevent="onCheckboxChange"
      @click="onInputClick"
    />

    <span
      v-if="inactiveLabel"
      class="pxd-switch--label me-1.5 ps-0.5 leading-none opacity-100 peer-checked:opacity-50 motion-safe:transition-opacity"
      :class="labelTextClass"
      >{{ inactiveLabel }}</span
    >

    <div
      class="pxd-switch--handle rounded-full border bg-(--switch-inactive-color) p-px peer-focus-ring [--tx:0] peer-checked:border-transparent peer-checked:bg-(--switch-active-color) peer-checked:[--tx:100%] peer-disabled:cursor-not-allowed peer-checked:peer-disabled:bg-gray-500 motion-safe:transition-appearance"
      :class="computedSize"
      :style="{
        '--switch-active-color': activeColor,
        '--switch-inactive-color': inactiveColor,
      }"
    >
      <div
        :data-checked="isChecked"
        :data-disabled="isDisabled"
        class="pxd-switch--handle-icon shadow-sm dark:bg-white relative flex aspect-square h-full translate-x-(--tx) transform-gpu items-center justify-center overflow-hidden rounded-full bg-background-100 text-[0.625rem] text-foreground-secondary motion-safe:transition-appearance dark:data-[checked=true]:bg-background-100 dark:data-[disabled=true]:bg-gray-900 dark:data-[disabled=true]:text-gray-500"
      >
        <div
          class="pxd-switch--icon-stack inset-0 absolute grid place-items-center *:col-start-1 *:row-start-1"
        >
          <Transition name="pxd-transition--fade">
            <IconLoader
              aria-hidden="true"
              v-if="loading"
              class="motion-safe:animate-spin size-em"
            />
            <slot v-else-if="isChecked" name="checked" />
            <slot v-else name="unchecked" />
          </Transition>
        </div>
      </div>
    </div>

    <span
      v-if="activeLabel"
      class="pxd-switch--label ms-1.5 pe-0.5 leading-none opacity-50 peer-checked:opacity-100 motion-safe:transition-opacity"
      :class="labelTextClass"
      >{{ activeLabel }}</span
    >
  </label>
</template>

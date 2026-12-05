<script lang="ts" setup>
import type { ColorPickerEmits, ColorPickerProps } from './types'
import { optionItems } from '../../agent/items.js'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { useModelValue } from '../../composables/_internal/use-model-value.js'
import { useTailwindVariant } from '../../composables/_internal/use-tailwind-variant.js'
import { useConfigProvider } from '../../contexts/config-provider.js'
import { getUniqueId } from '../../utils/helper.js'

defineOptions({
  name: 'PColorPicker',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<ColorPickerProps>(), {
  colors: () => ['#000000', '#FFFFFF', '#FF0000', '#00FF00', '#0000FF'],
})
const emits = defineEmits<ColorPickerEmits>()

const uniqueName = getUniqueId('color-picker')

const configProvider = useConfigProvider()
const { modelValue, change } = useModelValue(props, emits)

useAgentNode({
  name: 'color-picker',
  items: () =>
    optionItems(
      props.colors?.map((color) => ({ label: color, value: color })),
      modelValue.value,
    ),
  state: () => ({ value: modelValue.value ?? null }),
  actions: {
    setValue: (value) => {
      change(String(value ?? ''), { reason: 'api' })
    },
  },
})

const { classes } = useTailwindVariant(
  {
    base: 'pxd-color-picker--item size-5 cursor-pointer appearance-none rounded-full border-2 border-transparent bg-current self-focus-ring checked:border-current checked:shadow-[inset_0_0_0_2px_var(--color-background-100)] active:scale-97 motion-safe:transition-appearance',
    variants: {
      size: {
        sm: 'size-4',
        md: 'size-5',
        lg: 'size-6',
      },
    },
  },
  {
    mergeAttrsClass: false,
    selection: () => ({
      size: props.size || configProvider.size,
    }),
  },
)
function onColorChange(event: Event) {
  change((event.target as HTMLInputElement).value, { reason: 'item-press', event })
}
</script>

<template>
  <div data-color-picker role="radiogroup" class="pxd-color-picker gap-2 flex" v-bind="$attrs">
    <input
      v-for="color in colors"
      :key="color"
      type="radio"
      :name="uniqueName"
      :value="color"
      :style="{ color }"
      :class="classes"
      :checked="modelValue === color"
      :tabindex="modelValue === color ? 0 : -1"
      @change="onColorChange"
    />
  </div>
</template>

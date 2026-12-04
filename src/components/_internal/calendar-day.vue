<script lang="ts" setup>
import type { ChangeDetails } from '../../types/shared/change'
import type { CalendarDay } from '../calendar/types'
import { changeDetailsFor } from '../../composables/_internal/use-change-details.js'
import { useTailwindVariant } from '../../composables/_internal/use-tailwind-variant.js'

defineOptions({
  name: 'PCalendarDay',
  inheritAttrs: false,
})

const props = withDefaults(
  defineProps<{
    day: CalendarDay
    selected: boolean
    compact: boolean
    inRange?: boolean
    rangeInvalid?: boolean
  }>(),
  {
    inRange: false,
    rangeInvalid: false,
  },
)

const emits = defineEmits<{
  change: [day: CalendarDay, details: ChangeDetails<'item-press'>]
  preview: [day: CalendarDay]
}>()

const { attrs, classes: cellClasses } = useTailwindVariant(
  {
    base: 'pxd-calendar--grid-cell shrink-0 self-focus-ring outline-none motion-safe:transition-colors',
    variants: {
      compact: {
        true: 'min-h-8 sm:text-sm flex aspect-square items-center justify-center justify-self-center rounded-md',
        false: 'min-h-14 p-2 border-r border-b text-left',
      },
      selected: {
        true: 'bg-primary text-primary-foreground',
      },
      hoverable: {
        true: 'hover:bg-background-hover active:bg-background-active',
      },
      inRange: {
        true: 'bg-background-active',
      },
      rangeInvalid: {
        true: 'cursor-not-allowed',
      },
      disabled: {
        true: 'cursor-not-allowed',
        false: 'cursor-pointer',
      },
    },
  },
  {
    mergeAttrsClass: false,
    selection: () => ({
      compact: props.compact,
      selected: props.selected,
      hoverable: !props.selected && !props.inRange && !props.rangeInvalid,
      inRange: props.inRange,
      rangeInvalid: props.rangeInvalid,
      disabled: props.day.isDisabled,
    }),
  },
)

const { classes: dateClasses } = useTailwindVariant(
  {
    base: 'min-w-8 min-h-8 inline-flex items-center justify-center rounded-md',
    variants: {
      today: {
        true: 'bg-background-active',
      },
      outsideMonth: {
        true: 'text-foreground-secondary opacity-60',
      },
      disabled: {
        true: 'line-through opacity-40',
      },
      rangeInvalid: {
        true: 'opacity-40',
      },
    },
  },
  {
    mergeAttrsClass: false,
    selection: () => ({
      today: props.day.isToday && !props.selected,
      outsideMonth: !props.day.isCurrentMonth && !props.selected,
      disabled: props.day.isDisabled,
      rangeInvalid: props.rangeInvalid,
    }),
  },
)

function selectDate() {
  if (props.day.isDisabled || props.rangeInvalid) {
    return
  }

  emits('change', props.day, changeDetailsFor({ reason: 'item-press' }))
}

function previewDate() {
  emits('preview', props.day)
}
</script>

<template>
  <button
    data-calendar-day
    :data-date="day.key"
    type="button"
    role="gridcell"
    :class="cellClasses"
    :aria-current="day.isToday ? 'date' : undefined"
    :aria-selected="selected || inRange"
    :aria-disabled="day.isDisabled || rangeInvalid || undefined"
    :data-in-range="inRange || undefined"
    :data-range-invalid="rangeInvalid || undefined"
    :disabled="day.isDisabled"
    v-bind="attrs"
    @click="selectDate"
    @focus="previewDate"
    @mouseenter="previewDate"
  >
    <span :class="dateClasses">
      <slot v-bind="day" :is-selected="selected" :in-range="inRange" :range-invalid="rangeInvalid">
        {{ day.date }}
      </slot>
    </span>
  </button>
</template>

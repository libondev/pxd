<script lang="ts" setup>
import type { ChangeAt } from '../../types/shared/change'
import type { ComponentDateTimeValue } from '../../types/shared/props'
import type { CalendarDateInput, CalendarValue } from '../calendar/types'
import type {
  DatePickerChangeReason,
  DatePickerEmits,
  DatePickerPreset,
  DatePickerProps,
  DatePickerValue,
} from './types'
import IconCalendar from '@tabler/icons-vue/icons/IconCalendar'
import { computed, shallowRef, watch } from 'vue'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { useFieldAttrs } from '../../composables/_internal/use-field-attrs.js'
import { useFormControl } from '../../composables/_internal/use-form-control.js'
import { useModelValue } from '../../composables/_internal/use-model-value.js'
import { PRESET_MEDIA_QUERIES, useMediaQuery } from '../../composables/use-media-query.js'
import { POPOVER_PANEL_CLASS } from '../../constants/popover-panel.js'
import { dayjs } from '../../utils/date.js'
import { getElement } from '../../utils/dom.js'
import { isNil } from '../../utils/is.js'
import PButton from '../button/index.vue'
import PCalendar from '../calendar/index.vue'
import PInput from '../input/index.vue'
import PPopover from '../popover/index.vue'

defineOptions({
  name: 'PDatePicker',
  inheritAttrs: false,
})
const props = withDefaults(defineProps<DatePickerProps>(), {
  mode: 'single',
  suffixIcon: true,
  closeOnSelect: true,
  presets: () => [],
  labelFormat: 'YYYY-MM-DD',
  valueFormat: 'YYYY-MM-DD',
})

const emits = defineEmits<DatePickerEmits>()

const DATE_FORMAT_TOKEN_RE = /(YYYY|YY|MM|DD|M|D)/
const YEAR_FORMAT_TOKEN_RE = /YYYY|YY/
const RANGE_SEPARATOR = ' - '

const popoverVisible = shallowRef(false)
const fieldRef = shallowRef<InstanceType<typeof PInput>>()
const draftInput = shallowRef<string | null>(null)
const dayjsDateTime = shallowRef<dayjs.Dayjs | null>(null)
const dayjsRange = shallowRef<[dayjs.Dayjs, dayjs.Dayjs] | null>(null)
const calendarModelValue = computed<CalendarValue>(() => {
  if (props.mode === 'range') {
    const range = dayjsRange.value

    return range ? [range[0].valueOf(), range[1].valueOf()] : null
  }

  return dayjsDateTime.value?.valueOf() ?? null
})

const isSheet = useMediaQuery(PRESET_MEDIA_QUERIES.IS_XS)
const { fieldAttrs, popoverAttrs } = useFieldAttrs()
const { disabled: isDisabled } = useFormControl({
  disabled: () => props.disabled,
})
const { modelValue, change } = useModelValue(props, emits, {
  get() {
    if (draftInput.value !== null) {
      return draftInput.value
    }

    if (props.mode === 'range') {
      const range = dayjsRange.value

      return range
        ? `${range[0].format(props.labelFormat)}${RANGE_SEPARATOR}${range[1].format(props.labelFormat)}`
        : ''
    }

    return dayjsDateTime.value ? dayjsDateTime.value.format(props.labelFormat) : ''
  },
})
useAgentNode({
  name: 'date-picker',
  namedBy: 'field',
  el: () => getElement(fieldRef),
  state: () => ({ value: modelValue.value ?? null, open: popoverVisible.value }),
  actions: {
    setValue: (value) => {
      if (props.mode === 'range') {
        if (Array.isArray(value)) {
          const range = parseRangeValue(value)

          if (range) {
            commitRange(range, { reason: 'api' })
          }
        }

        return
      }

      const date = parseIncomingValue(value as ComponentDateTimeValue)

      if (date) {
        commitDate(date, { reason: 'api' })
      }
    },
    setOpen: (open) => {
      togglePopoverVisible(Boolean(open))
    },
  },
})

function togglePopoverVisible(visible: boolean) {
  popoverVisible.value = visible
}

function formatEmittedValue(date: dayjs.Dayjs): CalendarDateInput {
  if (props.valueFormat === 'timestamp') {
    return date.valueOf()
  }

  return date.format(props.valueFormat)
}

function isSameCommittedDate(date: dayjs.Dayjs | null) {
  if (date === null || dayjsDateTime.value === null) {
    return date === dayjsDateTime.value
  }

  return date.isSame(dayjsDateTime.value, 'day')
}
function commitDate(date: dayjs.Dayjs | null, at: ChangeAt<DatePickerChangeReason>) {
  const shouldEmit = !isSameCommittedDate(date)

  dayjsDateTime.value = date
  draftInput.value = null

  if (!shouldEmit) {
    return
  }

  change(date ? formatEmittedValue(date) : null, at)
}

function sortRange(start: dayjs.Dayjs, end: dayjs.Dayjs): [dayjs.Dayjs, dayjs.Dayjs] {
  return start.isAfter(end, 'day') ? [end, start] : [start, end]
}

function isSameCommittedRange(range: [dayjs.Dayjs, dayjs.Dayjs] | null) {
  const current = dayjsRange.value

  if (range === null || current === null) {
    return range === current
  }

  return range[0].isSame(current[0], 'day') && range[1].isSame(current[1], 'day')
}

function commitRange(
  range: [dayjs.Dayjs, dayjs.Dayjs] | null,
  at: ChangeAt<DatePickerChangeReason>,
) {
  const next = range ? sortRange(range[0], range[1]) : null
  const shouldEmit = !isSameCommittedRange(next)

  dayjsRange.value = next
  draftInput.value = null

  if (!shouldEmit) {
    return
  }

  change(next ? [formatEmittedValue(next[0]), formatEmittedValue(next[1])] : null, at)
}

function parseRangeValue(
  value: CalendarValue | DatePickerValue | undefined,
): [dayjs.Dayjs, dayjs.Dayjs] | null {
  if (!Array.isArray(value)) {
    return null
  }

  const start = parseIncomingValue(value[0])
  const end = parseIncomingValue(value[1])

  if (!start || !end) {
    return null
  }

  return sortRange(start, end)
}

function parseIncomingValue(value: ComponentDateTimeValue | undefined): dayjs.Dayjs | null {
  if (isNil(value) || value === '') {
    return null
  }

  if (typeof value === 'number' || value instanceof Date) {
    const date = dayjs(value)
    return date.isValid() ? date : null
  }

  if (props.valueFormat === 'timestamp') {
    const date = dayjs(Number(value))
    return date.isValid() ? date : null
  }

  return parseDateString(value, props.valueFormat) ?? parseDateString(value, props.labelFormat)
}

function parseDateString(input: string, format: string): dayjs.Dayjs | null {
  const restInput = input.trim()
  if (!restInput) {
    return null
  }

  const tokens = format.split(DATE_FORMAT_TOKEN_RE).filter(Boolean)
  const parsed: { year?: number; month?: number; date?: number } = {}
  let rest = restInput

  for (const token of tokens) {
    if (!rest) {
      break
    }

    if (!DATE_FORMAT_TOKEN_RE.test(token)) {
      if (rest.startsWith(token)) {
        rest = rest.slice(token.length)
        continue
      }

      break
    }

    const matched = consumeDateToken(token, rest)
    if (!matched) {
      break
    }

    if (token === 'YYYY' || token === 'YY') {
      parsed.year = matched.value
    } else if (token === 'MM' || token === 'M') {
      parsed.month = matched.value
    } else {
      parsed.date = matched.value
    }

    rest = rest.slice(matched.length)
  }

  if (rest) {
    return null
  }

  if (YEAR_FORMAT_TOKEN_RE.test(format) && parsed.year == null) {
    return null
  }

  if (parsed.year == null && parsed.month == null && parsed.date == null) {
    return null
  }

  const year = parsed.year ?? dayjs().year()
  const month = parsed.month ?? 1
  const date = parsed.date ?? 1
  const result = dayjs(new Date(year, month - 1, date))

  if (result.year() !== year || result.month() !== month - 1 || result.date() !== date) {
    return null
  }

  return result
}

function consumeDateToken(token: string, input: string): { value: number; length: number } | null {
  if (token === 'YYYY') {
    const match = input.match(/^\d{4}/)
    return match ? { value: Number(match[0]), length: match[0].length } : null
  }

  if (token === 'YY') {
    const match = input.match(/^\d{2}/)
    if (!match) {
      return null
    }

    const year = Number(match[0])
    return { value: year + (year > 68 ? 1900 : 2000), length: match[0].length }
  }

  if (token === 'MM' || token === 'M' || token === 'DD' || token === 'D') {
    const match = input.match(/^\d{1,2}/)
    return match ? { value: Number(match[0]), length: match[0].length } : null
  }

  return null
}

function tryCommitInput(value: string): boolean {
  if (value === '') {
    if (props.mode === 'range') {
      commitRange(null, { reason: 'cleared' })
    } else {
      commitDate(null, { reason: 'cleared' })
    }

    return true
  }

  if (props.mode === 'range') {
    const parts = value.split(RANGE_SEPARATOR)

    if (parts.length !== 2) {
      return false
    }

    const start = parseDateString(parts[0], props.labelFormat)
    const end = parseDateString(parts[1], props.labelFormat)

    if (!start || !end) {
      return false
    }

    commitRange([start, end], { reason: 'typed' })
    return true
  }

  const parsed = parseDateString(value, props.labelFormat)
  if (!parsed) {
    return false
  }

  commitDate(parsed, { reason: 'typed' })
  return true
}

function onDraftInput(value: string) {
  draftInput.value = value
}

function onInputValueChange(value: string) {
  if (tryCommitInput(value) && (props.mode !== 'range' || props.closeOnSelect)) {
    togglePopoverVisible(false)
  }
}

function onCalendarChange(value: CalendarValue) {
  if (props.mode === 'range') {
    if (!Array.isArray(value)) {
      return
    }

    const range = parseRangeValue(value)

    if (!range) {
      return
    }

    commitRange(range, { reason: 'item-press' })

    if (props.closeOnSelect) {
      togglePopoverVisible(false)
    }

    return
  }

  if (Array.isArray(value)) {
    return
  }

  const date = parseIncomingValue(value)
  if (!date) {
    return
  }

  commitDate(date, { reason: 'item-press' })
  togglePopoverVisible(false)
}

function onOutsideClick() {
  if (draftInput.value === null) {
    return
  }

  if (!tryCommitInput(draftInput.value)) {
    draftInput.value = null
  }
}

function selectPreset(preset: DatePickerPreset) {
  if (props.mode === 'range') {
    if (!Array.isArray(preset.value)) {
      return
    }

    const start = parseIncomingValue(preset.value[0])
    const end = parseIncomingValue(preset.value[1])

    if (!start || !end) {
      return
    }

    commitRange([start, end], { reason: 'item-press' })

    if (props.closeOnSelect) {
      togglePopoverVisible(false)
    }

    return
  }

  if (Array.isArray(preset.value)) {
    return
  }

  const date = parseIncomingValue(preset.value)

  if (!date) {
    return
  }

  commitDate(date, { reason: 'item-press' })
  togglePopoverVisible(false)
}

function updateDayjsState(value: DatePickerValue | undefined) {
  if (props.mode === 'range') {
    dayjsRange.value = parseRangeValue(value)
    dayjsDateTime.value = null
    return
  }

  dayjsDateTime.value = Array.isArray(value) ? null : parseIncomingValue(value)
  dayjsRange.value = null
}

watch([() => props.modelValue, () => props.mode], ([value]) => updateDayjsState(value), {
  immediate: true,
})
</script>

<template>
  <PPopover
    data-date-picker
    as-child
    :aria-target="fieldRef?.input"
    v-model="popoverVisible"
    class="pxd-date-picker w-full"
    trigger="click"
    :disabled="isDisabled"
    v-bind="popoverAttrs"
    :toggle-on-trigger="false"
    :content-class="POPOVER_PANEL_CLASS"
    @outside-click="onOutsideClick"
  >
    <PInput
      ref="fieldRef"
      :id="id"
      :size="size"
      :invalid="invalid"
      :disabled="isDisabled"
      :readonly="isSheet"
      :clearable="clearable"
      :model-value="modelValue"
      :placeholder="placeholder"
      :default-suffix-style="false"
      :input-attrs="fieldAttrs"
      :data-focusing="popoverVisible"
      @update:model-value="onDraftInput"
      @clear="onInputValueChange"
      @change="onInputValueChange"
    >
      <template #suffix>
        <slot name="suffix">
          <IconCalendar aria-hidden="true" v-if="suffixIcon" class="me-(--input-ip) size-em" />
        </slot>
      </template>
    </PInput>

    <template #content>
      <div v-if="presets.length" class="gap-1 p-2 flex flex-wrap border-b">
        <PButton
          v-for="preset in presets"
          :key="String(preset.label)"
          size="xs"
          variant="ghost"
          :data-preset="String(preset.label)"
          @click="selectPreset(preset)"
        >
          {{ preset.label }}
        </PButton>
      </div>

      <PCalendar
        compact
        class="p-3"
        :mode="mode === 'range' ? 'range' : 'single'"
        :value-format="valueFormat"
        :model-value="calendarModelValue"
        :date-disabled="dateDisabled"
        @change="onCalendarChange"
      />
    </template>
  </PPopover>
</template>

<script lang="ts" setup>
import type { ComponentDateTimeValue } from '../../types/shared/props'
import type {
  CalendarDateDisabled,
  CalendarDateDisabledMatcher,
  CalendarDateInput,
  CalendarDay,
  CalendarEmits,
  CalendarPanelInfo,
  CalendarProps,
  CalendarValue,
} from './types'
import IconChevronRight from '@tabler/icons-vue/icons/IconChevronRight'
import IconChevronsLeft from '@tabler/icons-vue/icons/IconChevronsLeft'
import IconChevronsRight from '@tabler/icons-vue/icons/IconChevronsRight'
import { computed, nextTick, shallowRef, watch } from 'vue'
import { useAgentChange } from '../../composables/_internal/use-agent-change.js'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { changeDetailsFor } from '../../composables/_internal/use-change-details.js'
import { useConfigProvider } from '../../contexts/config-provider.js'
import { dayjs } from '../../utils/date.js'
import { isNil, isUndefined } from '../../utils/is.js'
import PCalendarDay from '../_internal/calendar-day.vue'
import PButton from '../button/index.vue'

interface CalendarMonthPanel {
  key: string
  info: CalendarPanelInfo
  days: CalendarDay[]
}

defineOptions({
  name: 'PCalendar',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<CalendarProps>(), {
  mode: 'single',
  months: 1,
  pageBy: 'month',
  deselectable: false,
  defaultValue: null,
  compact: false,
  valueFormat: 'YYYY-MM-DD',
})

const emits = defineEmits<CalendarEmits>()

const today = dayjs()
const todayKey = today.format('YYYY-MM-DD')

const uncontrolledValue = shallowRef<CalendarValue>(props.defaultValue)
const rangeStartKey = shallowRef<string | null>(null)
const previewKey = shallowRef<string | null>(null)

const selectedValue = computed<CalendarValue>(() => {
  return isUndefined(props.modelValue) ? uncontrolledValue.value : props.modelValue
})

const panelDate = shallowRef(dayjs(firstDateOf(selectedValue.value) ?? today.valueOf()))

const monthPanels = computed<CalendarMonthPanel[]>(() => {
  const panels = Array.from({ length: props.months }, (_, index) => {
    const date = panelDate.value.add(index, 'month')

    return {
      key: date.format('YYYY-MM'),
      info: { year: date.year(), month: date.month() + 1 },
      days: buildCalendarDays(date),
    }
  })

  if (panels.length > 1) {
    const visibleMonths = new Set(panels.map((panel) => panel.key))

    for (const panel of panels) {
      for (const day of panel.days) {
        day.isDuplicate = !day.isCurrentMonth && visibleMonths.has(day.key.slice(0, 7))
      }
    }
  }

  return panels
})

const panelInfo = computed<CalendarPanelInfo>(() => {
  return (
    monthPanels.value[0]?.info ?? {
      year: panelDate.value.year(),
      month: panelDate.value.month() + 1,
    }
  )
})

const singleDateKey = computed(() => {
  if (props.mode !== 'single') {
    return null
  }

  const value = selectedValue.value

  return Array.isArray(value) ? null : keyOf(value ?? null)
})

const multipleDateKeys = computed(() => {
  if (props.mode !== 'multiple') {
    return new Set<string>()
  }

  return new Set(
    valuesOf(selectedValue.value)
      .map(keyOf)
      .filter((key): key is string => key !== null),
  )
})

const activeRange = computed<{ start: string; end: string } | null>(() => {
  if (props.mode !== 'range') {
    return null
  }

  if (rangeStartKey.value) {
    return sortedRange(rangeStartKey.value, previewKey.value ?? rangeStartKey.value)
  }

  const keys = valuesOf(selectedValue.value)
    .map(keyOf)
    .filter((key): key is string => key !== null)
    .sort()

  if (keys.length < 2) {
    return null
  }

  return sortedRange(keys[0], keys[keys.length - 1])
})

const monthStep = computed(() => (props.pageBy === 'page' ? props.months : 1))

const notify = useAgentChange(emits)
const configProvider = useConfigProvider()

const weekDays = computed(() => {
  const days = configProvider.locale.date.day
  return [...days.slice(1), days[0]]
})

useAgentNode({
  name: 'calendar',
  state: () => ({
    value: selectedValue.value ?? null,
    month: panelDate.value.format('YYYY-MM'),
    mode: props.mode,
  }),
  actions: {
    setValue: (value) => setAgentValue(value),
    selectToday,
  },
})

function toDate(value: ComponentDateTimeValue | null | undefined): dayjs.Dayjs | null {
  if (isNil(value) || value === '') {
    return null
  }

  const date = dayjs(value)

  return date.isValid() ? date : null
}

function valuesOf(value: CalendarValue | undefined): ComponentDateTimeValue[] {
  if (Array.isArray(value)) {
    return value
  }

  return isNil(value) ? [] : [value]
}

function firstDateOf(value: CalendarValue | undefined): dayjs.Dayjs | null {
  for (const item of valuesOf(value)) {
    const date = toDate(item)

    if (date) {
      return date
    }
  }

  return null
}

function keyOf(value: ComponentDateTimeValue): string | null {
  return toDate(value)?.format('YYYY-MM-DD') ?? null
}

function isDateInput(value: CalendarDateDisabledMatcher): value is CalendarDateInput {
  return typeof value === 'string' || typeof value === 'number' || value instanceof Date
}

function matchesDateDisabled(
  date: dayjs.Dayjs,
  matcher: CalendarDateDisabled | undefined,
): boolean {
  if (isUndefined(matcher)) {
    return false
  }

  if (Array.isArray(matcher)) {
    return matcher.some((item) => matchesDateDisabled(date, item))
  }

  if (typeof matcher === 'function') {
    return matcher(date.valueOf())
  }

  if (isDateInput(matcher)) {
    const target = toDate(matcher)

    return !!target && date.isSame(target, 'day')
  }

  const conditions: boolean[] = []

  if (!isUndefined(matcher.from)) {
    const from = toDate(matcher.from)

    if (from) {
      conditions.push(!date.isBefore(from, 'day'))
    }
  }

  if (!isUndefined(matcher.to)) {
    const to = toDate(matcher.to)

    if (to) {
      conditions.push(!date.isAfter(to, 'day'))
    }
  }

  if (!isUndefined(matcher.before)) {
    const before = toDate(matcher.before)

    if (before) {
      conditions.push(date.isBefore(before, 'day'))
    }
  }

  if (!isUndefined(matcher.after)) {
    const after = toDate(matcher.after)

    if (after) {
      conditions.push(date.isAfter(after, 'day'))
    }
  }

  if (!isUndefined(matcher.weekday)) {
    conditions.push(matcher.weekday.includes(date.day()))
  }

  return conditions.length > 0 && conditions.every(Boolean)
}

function isDateDisabled(date: dayjs.Dayjs): boolean {
  const min = toDate(props.min)

  if (min && date.isBefore(min, 'day')) {
    return true
  }

  const max = toDate(props.max)

  if (max && date.isAfter(max, 'day')) {
    return true
  }

  return matchesDateDisabled(date, props.dateDisabled)
}

function canGoPrevious(step: number): boolean {
  const min = toDate(props.min)

  if (!min) {
    return true
  }

  const start = panelDate.value.subtract(step, 'month').startOf('month')
  const lastVisible = start.add(props.months - 1, 'month').startOf('month')

  return !lastVisible.isBefore(min.startOf('month'))
}

function canGoNext(step: number): boolean {
  const max = toDate(props.max)

  if (!max) {
    return true
  }

  const start = panelDate.value.add(step, 'month').startOf('month')

  return !start.isAfter(max.startOf('month'))
}

function buildCalendarDays(monthDate: dayjs.Dayjs): CalendarDay[] {
  const firstDayOfMonth = monthDate.startOf('month')
  const startOffset = (firstDayOfMonth.day() + 6) % 7
  const firstCalendarDay = firstDayOfMonth.subtract(startOffset, 'day')
  const currentMonthKey = monthDate.format('YYYY-MM')

  return Array.from({ length: 42 }, (_, index) => {
    const date = firstCalendarDay.add(index, 'day')
    const key = date.format('YYYY-MM-DD')
    const timestamp = date.valueOf()

    return {
      key,
      timestamp,
      year: date.year(),
      month: date.month() + 1,
      date: date.date(),
      isCurrentMonth: key.slice(0, 7) === currentMonthKey,
      isToday: key === todayKey,
      isDisabled: isDateDisabled(date),
      isDuplicate: false,
    }
  })
}

function sortedRange(start: string, end: string): { start: string; end: string } {
  return start <= end ? { start, end } : { start: end, end: start }
}

function rangeLength(start: string, end: string): number {
  return Math.abs(dayjs(start).diff(dayjs(end), 'day')) + 1
}

function isSelected(day: CalendarDay): boolean {
  if (props.mode === 'multiple') {
    return multipleDateKeys.value.has(day.key)
  }

  if (props.mode === 'range') {
    const range = activeRange.value

    return range?.start === day.key || range?.end === day.key
  }

  return singleDateKey.value === day.key
}

function isInRange(day: CalendarDay): boolean {
  const range = activeRange.value

  return !!range && range.start < day.key && day.key < range.end
}

function isRangeInvalid(day: CalendarDay): boolean {
  if (
    props.mode !== 'range' ||
    !rangeStartKey.value ||
    day.key === rangeStartKey.value ||
    day.isDisabled
  ) {
    return false
  }

  const length = rangeLength(rangeStartKey.value, day.key)

  return (
    (!isUndefined(props.minDays) && length < props.minDays) ||
    (!isUndefined(props.maxDays) && length > props.maxDays)
  )
}

function findDay(key: string): CalendarDay | null {
  for (const panel of monthPanels.value) {
    const day = panel.days.find((item) => item.key === key && !item.isDuplicate)

    if (day) {
      return day
    }
  }

  return null
}

function emitPanelChange() {
  emits('panel-change', panelInfo.value)
}

function setPanelDate(date: dayjs.Dayjs) {
  if (date.year() === panelDate.value.year() && date.month() === panelDate.value.month()) {
    return
  }

  panelDate.value = date
  emitPanelChange()
}

function changeMonth(offset: number) {
  const step = monthStep.value

  if ((offset < 0 && !canGoPrevious(step)) || (offset > 0 && !canGoNext(step))) {
    return
  }

  setPanelDate(panelDate.value.add(offset * step, 'month'))
}

function changeYear(offset: number) {
  if ((offset < 0 && !canGoPrevious(12)) || (offset > 0 && !canGoNext(12))) {
    return
  }

  setPanelDate(panelDate.value.add(offset, 'year'))
}

function formatModelValue(timestamp: number) {
  if (props.valueFormat === 'timestamp') {
    return timestamp
  }

  return dayjs(timestamp).format(props.valueFormat)
}

function emitValue(value: CalendarValue) {
  if (isUndefined(props.modelValue)) {
    uncontrolledValue.value = value
  }

  notify(value, changeDetailsFor({ reason: 'item-press' }))
  emits('update:model-value', value)
}

function selectDate(day: CalendarDay) {
  if (day.isDisabled) {
    return
  }

  if (props.mode === 'multiple') {
    selectMultipleDate(day)
    return
  }

  if (props.mode === 'range') {
    selectRangeDate(day)
    return
  }

  selectSingleDate(day)
}

function selectSingleDate(day: CalendarDay) {
  if (props.deselectable && singleDateKey.value === day.key) {
    emitValue(null)
    return
  }

  emitValue(formatModelValue(day.timestamp))
}

function selectMultipleDate(day: CalendarDay) {
  const current = valuesOf(selectedValue.value)
    .map((value) => toDate(value))
    .filter((date): date is dayjs.Dayjs => date !== null)
    .map((date) => formatModelValue(date.valueOf()))
  const keys = current.map(keyOf)
  const exists = keys.includes(day.key)
  const next = exists
    ? current.filter((_, index) => keys[index] !== day.key)
    : [...current, formatModelValue(day.timestamp)]

  next.sort((a, b) => (toDate(a)?.valueOf() ?? 0) - (toDate(b)?.valueOf() ?? 0))

  emitValue(next)
}

function selectRangeDate(day: CalendarDay) {
  if (!rangeStartKey.value) {
    rangeStartKey.value = day.key
    previewKey.value = null
    return
  }

  const length = rangeLength(rangeStartKey.value, day.key)

  if (
    (!isUndefined(props.minDays) && length < props.minDays) ||
    (!isUndefined(props.maxDays) && length > props.maxDays)
  ) {
    return
  }

  const range = sortedRange(rangeStartKey.value, day.key)

  rangeStartKey.value = null
  previewKey.value = null
  emitValue([
    formatModelValue(dayjs(range.start).valueOf()),
    formatModelValue(dayjs(range.end).valueOf()),
  ])
}

function previewDay(day: CalendarDay) {
  if (props.mode !== 'range' || !rangeStartKey.value || day.isDisabled) {
    return
  }

  if (isRangeInvalid(day)) {
    previewKey.value = null
    return
  }

  previewKey.value = day.key
}

function clearPreview() {
  previewKey.value = null
}

function cancelRange() {
  rangeStartKey.value = null
  previewKey.value = null
}

function onGridFocusOut(event: FocusEvent) {
  const next = event.relatedTarget as Node | null

  if (next && (event.currentTarget as HTMLElement).contains(next)) {
    return
  }

  clearPreview()
}

function selectToday() {
  setPanelDate(today)

  const todayDate = findDay(todayKey)

  if (todayDate) {
    selectDate(todayDate)
  }
}

async function setAgentValue(value: unknown) {
  if (props.mode === 'multiple' && Array.isArray(value)) {
    const next = value
      .map((item) => toDate(item as ComponentDateTimeValue))
      .filter((item): item is dayjs.Dayjs => item !== null)
      .sort((a, b) => a.valueOf() - b.valueOf())
      .map((item) => formatModelValue(item.valueOf()))

    emitValue(next)
    return
  }

  if (props.mode === 'range' && Array.isArray(value)) {
    const dates = value
      .map((item) => toDate(item as ComponentDateTimeValue))
      .filter((item): item is dayjs.Dayjs => item !== null)
      .sort((a, b) => a.valueOf() - b.valueOf())

    if (dates.length < 2) {
      return
    }

    emitValue([
      formatModelValue(dates[0].valueOf()),
      formatModelValue(dates[dates.length - 1].valueOf()),
    ])
    return
  }

  const date = toDate(value as ComponentDateTimeValue)

  if (!date) {
    return
  }

  const key = date.format('YYYY-MM-DD')
  const dayInPanel = () => findDay(key)
  const day = dayInPanel()

  if (day) {
    selectDate(day)

    return
  }

  setPanelDate(date)
  await nextTick()

  const moved = dayInPanel()

  if (moved) {
    selectDate(moved)
  }
}

watch(
  () => props.modelValue,
  (value) => {
    const date = firstDateOf(value)

    if (date) {
      setPanelDate(date)
    }
  },
)

watch(
  () => props.mode,
  () => cancelRange(),
)
</script>

<template>
  <div
    data-calendar
    class="pxd-calendar w-full max-w-full text-foreground"
    v-bind="$attrs"
    @keydown.esc="cancelRange"
  >
    <div class="gap-0.5 mbe-2 flex items-center">
      <div
        v-if="months === 1"
        class="pxd-calendar--date min-w-0 ps-1 me-2 flex-1 truncate"
        :class="{ 'font-medium': !compact }"
      >
        <slot name="header" v-bind="panelInfo">
          {{ panelInfo.year }} {{ configProvider.locale.date.month[panelInfo.month - 1] }}
        </slot>
      </div>
      <div v-else class="flex-1" />

      <PButton
        icon-only
        size="xs"
        variant="ghost"
        class="text-foreground-secondary"
        aria-label="Previous year"
        :disabled="!canGoPrevious(12)"
        @click="changeYear(-1)"
      >
        <IconChevronsLeft class="size-em" aria-hidden="true" />
      </PButton>
      <PButton
        icon-only
        size="xs"
        variant="ghost"
        class="text-foreground-secondary"
        aria-label="Previous month"
        :disabled="!canGoPrevious(monthStep)"
        @click="changeMonth(-1)"
      >
        <IconChevronRight class="size-em rotate-180" aria-hidden="true" />
      </PButton>

      <PButton
        size="xs"
        variant="ghost"
        :text="configProvider.locale.date.today"
        @click="selectToday"
      />

      <PButton
        icon-only
        size="xs"
        variant="ghost"
        class="text-foreground-secondary"
        aria-label="Next month"
        :disabled="!canGoNext(monthStep)"
        @click="changeMonth(1)"
      >
        <IconChevronRight class="size-em" aria-hidden="true" />
      </PButton>
      <PButton
        icon-only
        size="xs"
        variant="ghost"
        class="text-foreground-secondary"
        aria-label="Next year"
        :disabled="!canGoNext(12)"
        @click="changeYear(1)"
      >
        <IconChevronsRight class="size-em" aria-hidden="true" />
      </PButton>
    </div>

    <div :class="months === 2 ? 'gap-4 sm:grid-cols-2 grid' : ''">
      <div v-for="panel in monthPanels" :key="panel.key" class="pxd-calendar--month min-w-0">
        <div v-if="months === 2" class="pxd-calendar--month-header mbe-2 font-medium truncate">
          <slot name="header" v-bind="panel.info">
            {{ panel.info.year }} {{ configProvider.locale.date.month[panel.info.month - 1] }}
          </slot>
        </div>

        <div
          class="pxd-calendar--grid grid grid-cols-7 select-none"
          :class="compact ? 'gap-1' : 'border-t border-l'"
          role="grid"
          @focusout="onGridFocusOut"
          @mouseleave="clearPreview"
        >
          <div
            v-for="weekDay in weekDays"
            :key="weekDay"
            class="pxd-calendar--grid-head text-xs font-medium text-gray-800"
            :class="compact ? 'py-1 text-center' : 'p-2 border-r border-b text-right'"
            role="columnheader"
          >
            {{ weekDay }}
          </div>

          <template v-for="day in panel.days" :key="day.key">
            <div
              v-if="day.isDuplicate"
              class="pxd-calendar--grid-cell shrink-0"
              :class="compact ? 'min-h-8 aspect-square' : 'min-h-14 p-2 border-r border-b'"
              aria-hidden="true"
            />
            <PCalendarDay
              v-else-if="$slots.item"
              :day="day"
              :compact="compact"
              :selected="isSelected(day)"
              :in-range="isInRange(day)"
              :range-invalid="isRangeInvalid(day)"
              @change="selectDate"
              @preview="previewDay"
            >
              <template #default="slotProps">
                <slot name="item" v-bind="slotProps" />
              </template>
            </PCalendarDay>
            <!-- A cell without the caller's slot stays slot-free, so a day whose props did not
                 change is skipped instead of re-rendered with the rest of the grid. -->
            <PCalendarDay
              v-else
              :day="day"
              :compact="compact"
              :selected="isSelected(day)"
              :in-range="isInRange(day)"
              :range-invalid="isRangeInvalid(day)"
              @change="selectDate"
              @preview="previewDay"
            />
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

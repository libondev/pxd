<script lang="ts" setup>
import type {
  ActiveGraphCellData,
  ActiveGraphEmits,
  ActiveGraphProps,
  ActiveGraphRowData,
  ActiveGraphTooltipInfo,
} from './types'
import { computed, onBeforeUnmount, shallowRef, watch } from 'vue'
import { useAgentChange } from '../../composables/_internal/use-agent-change.js'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { changeDetailsFor } from '../../composables/_internal/use-change-details.js'
import { useDelayChange } from '../../composables/use-delay-change.js'
import { useConfigProvider } from '../../contexts/config-provider.js'
import { getAllDatesBetween } from '../../utils/date.js'
import { scheduleByRaf } from '../../utils/event.js'
import { getCssUnitValue } from '../../utils/format.js'
import { getColorByThreshold } from '../../utils/helper.js'
import { isUndefined } from '../../utils/is.js'

interface DateInfo {
  year: number
  month: number
  day: number
  weekday: number
}

defineOptions({
  name: 'PActiveGraph',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<ActiveGraphProps>(), {
  legend: true,
  tooltip: true,
  data: () => [],
})

const emits = defineEmits<ActiveGraphEmits>()

const CELL_GAP = 3
const CELL_SIZE = 12
let colorsSource: Record<string, string> | undefined
let colorsCache: Record<string, string> | undefined
let dateCountData: readonly Record<string, any>[] | undefined
let dateCountNames: { date: string; count: string } | undefined
let dateCountMapCache: Record<string, number> | undefined
const scheduleRefreshTableBodyList = scheduleByRaf(refreshTableBodyList)

const itemRadiusStyle = computed(() => {
  return {
    '--active-graph-item-radius': getCssUnitValue(props.itemRadius),
  }
})

const selectedDate = shallowRef(props.defaultSelect)
const computedColors = computed(() => {
  if (props.colors) {
    if (
      !isUndefined(colorsCache) &&
      !isUndefined(colorsSource) &&
      isShallowEqualObject(props.colors, colorsSource)
    ) {
      return colorsCache
    }

    colorsSource = props.colors
    colorsCache = { ...props.colors }
    return colorsCache
  }

  colorsSource = undefined
  colorsCache = undefined

  return {
    0: '',
    5: 'var(--color-green-300)',
    10: 'var(--color-green-500)',
    15: 'var(--color-green-700)',
    20: 'var(--color-green-900)',
  }
})
const dateCountMap = computed(() => {
  const fieldNames = props.fieldNames || { date: 'date', count: 'count' }

  const namesUnchanged =
    fieldNames === dateCountNames ||
    (!isUndefined(dateCountNames) && isShallowEqualObject(fieldNames, dateCountNames))

  if (isUndefined(dateCountMapCache) || props.data !== dateCountData || !namesUnchanged) {
    dateCountData = props.data
    dateCountNames = fieldNames
    dateCountMapCache = props.data.reduce(
      (acc, cur) => {
        acc[cur[fieldNames.date]] = (acc[cur[fieldNames.date]] || 0) + cur[fieldNames.count]
        return acc
      },
      {} as Record<string, number>,
    )
  }

  return dateCountMapCache
})
const tableHeadList = computed(() => {
  // transpose mode: table head is day of week
  if (props.transpose) {
    return Array.from({ length: 7 }, (_, i) => {
      return [1, 3, 5].includes(i) ? getLocalizedDay(i) : ''
    })
  }

  // non-transpose mode: table head is month
  return createMonthHeaders()
})
const tableBodyList = shallowRef<ActiveGraphRowData[]>([])

const notify = useAgentChange(emits)
const configProvider = useConfigProvider()
useAgentNode({
  name: 'active-graph',
  state: () => ({ selected: selectedDate.value ?? '' }),
  actions: {
    setValue: (value) => {
      const next = value == null ? '' : String(value)

      if (next === (selectedDate.value ?? '')) {
        return
      }

      selectedDate.value = next
      notify(next, changeDetailsFor({ reason: 'api' }))
    },
  },
})

const getDefaultStartDate = () => {
  const date = new Date()
  date.setFullYear(date.getFullYear() - 1)

  while (date.getDay() !== 0) {
    date.setDate(date.getDate() - 1)
  }

  return date
}

const getDefaultEndDate = () => {
  return new Date()
}

const rangedDates = computed(() =>
  getAllDatesBetween(
    props.startDate || getDefaultStartDate(),
    props.endDate || getDefaultEndDate(),
  ),
)
const dateInfoList = computed<DateInfo[]>(() =>
  rangedDates.value.dates.map((dateStr) => {
    // a bare 'YYYY-MM-DD' string is parsed as UTC by `new Date()`, so the local
    // getters below would return the previous day in negative-offset timezones
    const date = new Date(`${dateStr}T00:00:00`)

    return {
      year: date.getFullYear(),
      month: date.getMonth(),
      day: date.getDate(),
      weekday: date.getDay(),
    }
  }),
)

function isShallowEqualObject(a: object, b: object): boolean {
  const keys = Object.keys(a)

  if (keys.length !== Object.keys(b).length) {
    return false
  }

  return keys.every(
    (key) => (a as Record<string, unknown>)[key] === (b as Record<string, unknown>)[key],
  )
}
// get localized day of week
function getLocalizedDay(dayIndex: number) {
  return configProvider.locale.date.day[dayIndex]
}
// check if should mark as month header
function shouldMarkAsMonthHeader(
  currentMonth: number,
  newMonth: number,
  dayOfMonth: number,
): boolean {
  return currentMonth !== newMonth && dayOfMonth === 1
}

function createMonthHeaders() {
  const dates = rangedDates.value.dates
  const columnsCount = Math.ceil(dates.length / 7)
  const monthHeaders = Array.from({ length: columnsCount }, () => '')

  const firstInfo = dateInfoList.value[0]!
  let trackedMonth = firstInfo.month

  for (let col = 0; col < columnsCount; col++) {
    for (let dayInWeek = 0; dayInWeek < 7; dayInWeek++) {
      const dateIndex = col * 7 + dayInWeek

      if (dateIndex < dates.length) {
        const currentInfo = dateInfoList.value[dateIndex]!

        // check if is the first day of the new month
        if (shouldMarkAsMonthHeader(trackedMonth, currentInfo.month, currentInfo.day)) {
          trackedMonth = currentInfo.month
          monthHeaders[col] = configProvider.locale.date.month[currentInfo.month]
        }
      }
    }
  }

  // The first month's 1st can be before the range, so it needs a label of its own. A label is
  // wider than one column, so it only fits on column 0 when the next header is at least three
  // columns away; a 1st landing in column 1 or 2 would overlap it.
  if (monthHeaders[0] === '' && monthHeaders[1] === '' && monthHeaders[2] === '') {
    monthHeaders[0] = configProvider.locale.date.month[firstInfo.month]
  }

  return monthHeaders
}
function refreshTableBodyList() {
  tableBodyList.value = props.transpose ? createTransposedTableData() : createStandardTableData()
}
// create transposed table data (rows are dates, columns are days of week)
function createTransposedTableData(): ActiveGraphRowData[] {
  const dataMap = dateCountMap.value
  const dateList = rangedDates.value.dates
  const dateListLength = dateList.length

  const monthRows: ActiveGraphRowData[] = []
  let currentRow: ActiveGraphCellData[] | null = null

  for (let i = 0; i < dateListLength; i++) {
    const dateStr = dateList[i]!
    const dateInfo = dateInfoList.value[i]!
    const count = dataMap[dateStr] || 0

    // create new row
    if (currentRow === null) {
      currentRow = []

      // only the first row needs to fill empty cells
      if (i === 0) {
        for (let j = 0; j < dateInfo.weekday; j++) {
          currentRow.push({
            hidden: true,
            date: undefined,
            count: 0,
            color: undefined,
          })
        }
      }
    }

    // add current date cell
    currentRow.push({
      hidden: false,
      date: dateStr,
      count,
      color: getColorByThreshold(count, computedColors.value),
    })

    const isLastItem = i === dateListLength - 1
    const isRowFull = currentRow.length >= 7

    // row is full or last item, add to result
    if (isRowFull || isLastItem) {
      // fill the last row
      if (currentRow.length < 7 && isLastItem) {
        while (currentRow.length < 7) {
          currentRow.push({
            hidden: true,
            date: undefined,
            count: 0,
            color: undefined,
          })
        }
      }

      const row = [...currentRow] as ActiveGraphRowData
      row.rowKey = currentRow.find((cell) => cell.date)?.date
      monthRows.push(row)
      currentRow = null
    }
  }

  return markMonthRows(monthRows)
}
// create standard table data (rows are days of week, columns are dates)
function createStandardTableData(): ActiveGraphRowData[] {
  const dataMap = dateCountMap.value
  const dateList = rangedDates.value.dates
  const dateListLength = dateList.length
  const firstDayOfWeek = rangedDates.value.weeks[0]!

  // initialize 7 rows (represents days of week)
  const result: ActiveGraphRowData[] = Array.from({ length: 7 }, (_, i) => {
    const row: ActiveGraphCellData[] = []

    // fill empty cells if the first week is not complete
    if (i < firstDayOfWeek) {
      row.push({
        hidden: true,
        date: undefined,
        count: 0,
        color: undefined,
      })
    }

    // add headerText attribute
    const rowWithHeader = row as ActiveGraphRowData
    rowWithHeader.headerText = [1, 3, 5].includes(i) ? getLocalizedDay(i) : ' '

    return rowWithHeader
  })

  // fill all date data
  for (let i = 0; i < dateListLength; i++) {
    const dateStr = dateList[i]!
    const count = dataMap[dateStr] || 0
    const dayOfWeek = dateInfoList.value[i]!.weekday

    result[dayOfWeek]!.push({
      hidden: false,
      date: dateStr,
      count,
      color: getColorByThreshold(count, computedColors.value),
    })
  }

  return result
}
// mark month rows
function markMonthRows(rows: ActiveGraphRowData[]): ActiveGraphRowData[] {
  const monthMap = {} as Record<string, boolean>

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!
    const firstValidCell = row.find((cell) => !cell.hidden && cell.date)

    if (firstValidCell) {
      const date = new Date(`${firstValidCell.date}T00:00:00`)
      const month = date.getMonth()
      const year = date.getFullYear()
      const day = date.getDate()
      const key = `${year}-${month}`

      // mark month first row
      if (!monthMap[key] || day === 1) {
        monthMap[key] = true
        row.isMonthFirstRow = true
        row.monthName = configProvider.locale.date.month[month]
        row.headerText = row.monthName!
      }
    }
  }

  return rows
}

refreshTableBodyList()

let tbodyRect: DOMRect | null = null
const pendingTooltip = {
  target: null as HTMLTableCellElement | null,
  date: '',
}

const tbodyRef = shallowRef<HTMLTableSectionElement>()
const tooltipInfo = shallowRef<ActiveGraphTooltipInfo>({} as ActiveGraphTooltipInfo)

const { value: showTooltip, setValue: setShowTooltip } = useDelayChange(false, { delay: 500 })

const scheduleTooltipUpdate = scheduleByRaf(() => {
  const { target, date } = pendingTooltip

  if (!target || !date) {
    return
  }

  // on mobile, the pointerover event is triggered before the pointerenter event,
  // and the position information may change after scrolling
  // so getting it before using it can ensure the correct position information
  if (!tbodyRect) {
    tbodyRect = tbodyRef.value!.getBoundingClientRect()
  }

  setShowTooltip(true, true)
  const rect = target.getBoundingClientRect()
  let top = rect.top - tbodyRect.top - CELL_SIZE

  // if only the graph is displayed, the tooltip position needs to be reduced by one cell height, because the title is hidden and the position will be above
  if (props.graphOnly) {
    top -= CELL_SIZE
  }

  tooltipInfo.value = {
    date,
    count: dateCountMap.value[date] || 0,
    left: rect.left - tbodyRect.left + CELL_GAP,
    top,
  }
})

function onCellClick(event: MouseEvent) {
  const target = event.target as HTMLElement
  const date = target.dataset.date

  if (!date) {
    return
  }

  selectedDate.value = selectedDate.value === date ? '' : date

  notify(date, changeDetailsFor({ reason: 'item-press' }))
}
// when pointer leaves the table area, hide the tooltip
function onPointerLeave() {
  pendingTooltip.target = null
  pendingTooltip.date = ''
  scheduleTooltipUpdate.cancel()
  setShowTooltip(false, true)
  tooltipInfo.value = {} as ActiveGraphTooltipInfo
  tbodyRect = null
}
// when pointer hovers over a cell, show the tooltip
function onPointerOver(ev: MouseEvent) {
  if (!props.tooltip) {
    return
  }

  const targetEl = ev.target as HTMLTableCellElement

  if (targetEl.tagName !== 'TD') {
    if (showTooltip.value) {
      setShowTooltip(false)
    }
    return
  }

  const date = targetEl.dataset.date

  // if there is no date data, hide the tooltip
  if (!date) {
    setShowTooltip(false, true)
    return
  }

  pendingTooltip.target = targetEl
  pendingTooltip.date = date
  scheduleTooltipUpdate()
}

watch(
  () => [
    dateCountMap.value,
    rangedDates.value,
    props.transpose,
    computedColors.value,
    configProvider.locale.date.day,
    configProvider.locale.date.month,
  ],
  scheduleRefreshTableBodyList,
  { flush: 'post' },
)

onBeforeUnmount(() => {
  scheduleRefreshTableBodyList.cancel()
  onPointerLeave()
})
</script>

<template>
  <div
    data-active-graph
    class="pxd-active-graph relative"
    :class="[graphOnly ? 'py-0.75 pe-0.75' : 'pe-5']"
    v-bind="$attrs"
  >
    <table
      role="grid"
      aria-readonly="true"
      class="table-fixed border-separate"
      style="border-spacing: 0.1875rem"
      @pointerleave="onPointerLeave"
    >
      <thead v-if="!graphOnly" class="text-xs">
        <tr class="h-3">
          <th class="pxd-active-graph--label w-8 min-w-8" />

          <th
            v-for="(col, i) in tableHeadList"
            :key="col + i"
            class="font-normal relative text-foreground-secondary"
          >
            <span class="-top-1 left-0 absolute whitespace-nowrap">{{ col }}</span>
          </th>
        </tr>
      </thead>

      <tbody
        ref="tbodyRef"
        class="text-xs"
        :style="itemRadiusStyle"
        @click="onCellClick"
        @pointerover.capture="onPointerOver"
      >
        <tr v-for="(row, i) of tableBodyList" :key="row.rowKey || i" class="h-3">
          <td
            class="pxd-active-graph--label relative overflow-hidden leading-none text-foreground-secondary"
          >
            <span class="top-0 right-1 absolute">
              {{ row.headerText }}
            </span>
          </td>

          <td
            v-for="(col, colIndex) of row"
            :key="col.date ?? `hidden-${i}-${colIndex}`"
            class="pxd-active-graph--item max-w-3 min-w-3 rounded-(--active-graph-item-radius) border border-transparent bg-gray-alpha-100 hover:border-primary motion-safe:transition-colors"
            :data-date="col.date"
            :class="{
              'pointer-events-none invisible': col.hidden,
              'opacity-30': selectedDate && col.date !== selectedDate,
              'border-primary!': selectedDate && col.date === selectedDate,
            }"
            :style="{ background: col.color }"
          />
        </tr>

        <template v-if="legend">
          <tr class="pxd-active-graph--placeholder h-0.5 pointer-events-none" />
          <tr class="pxd-active-graph--legend pointer-events-none">
            <td class="h-3 relative text-foreground-secondary">
              <span class="right-1 absolute top-1/2 -translate-y-1/2">
                {{ configProvider.locale.compare.less }}
              </span>
            </td>

            <td
              v-for="(color, colorIndex) in computedColors"
              :key="colorIndex"
              class="w-3 h-3 rounded-(--active-graph-item-radius) bg-gray-alpha-100 motion-safe:transition-colors"
              :style="`background-color: ${color}`"
            />

            <td class="h-3 w-3 relative text-foreground-secondary">
              <span class="absolute top-1/2 left-px -translate-y-1/2">
                {{ configProvider.locale.compare.more }}
              </span>
            </td>
          </tr>
        </template>
      </tbody>
    </table>

    <Transition v-if="tooltip" name="pxd-transition--graph-tooltip" appear>
      <div
        v-if="showTooltip"
        class="pxd-active-graph--tooltip left-0 top-0 px-2 py-1 shadow-lg text-xs pointer-events-none absolute z-1 w-max rounded-sm bg-gray-1000 text-gray-100"
        :style="`transform: translate(${tooltipInfo.left}px, ${tooltipInfo.top}px);`"
      >
        <slot name="tooltip" :data="tooltipInfo"
          >{{ tooltipInfo.count }} - {{ tooltipInfo.date }}</slot
        >
      </div>
    </Transition>
  </div>
</template>

<style>
.pxd-transition--graph-tooltip-enter-active,
.pxd-transition--graph-tooltip-leave-active {
  transition-property: opacity, translate;
  transition-duration: calc(var(--default-transition-duration) * 0.75);
  transition-timing-function: var(--default-transition-timing-function);
}

.pxd-transition--graph-tooltip-enter-from,
.pxd-transition--graph-tooltip-leave-to {
  opacity: 0;
  translate: 0 4px;
}
</style>

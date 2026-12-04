import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vite-plus/test'
import { h } from 'vue'
import Calendar from '../../src/components/calendar/index.vue'
import { dayjs } from '../../src/utils/date'
import { changePayloads } from '../helpers/changes'

const august15 = new Date(2024, 7, 15).getTime()
const august20 = '2024-08-20'

function findDateCell(wrapper: ReturnType<typeof mount>, date: number) {
  const cell = wrapper
    .findAll('[role="gridcell"]')
    .find((item) => item.text().trim() === String(date))

  expect(cell).toBeDefined()
  return cell!
}

function findTodayButton(wrapper: ReturnType<typeof mount>) {
  const button = wrapper.findAll('button').find((item) => item.text() === 'Today')

  expect(button).toBeDefined()
  return button!
}

describe('calendar', () => {
  it('renders a six-week grid and selects the provided model value', () => {
    const wrapper = mount(Calendar, {
      props: {
        modelValue: august15,
      },
    })

    expect(wrapper.findAll('[role="gridcell"]')).toHaveLength(42)
    expect(wrapper.findAll('[aria-selected="true"]')).toHaveLength(1)
    expect(wrapper.find('[aria-selected="true"]').text()).toBe('15')

    wrapper.unmount()
  })

  it('updates the uncontrolled selection and emits date information', async () => {
    const wrapper = mount(Calendar, {
      props: {
        defaultValue: august15,
      },
    })

    await findDateCell(wrapper, 20).trigger('click')

    expect(wrapper.find('[aria-selected="true"]').text()).toBe('20')
    expect(changePayloads(wrapper)).toEqual([august20])
    expect(wrapper.emitted('update:model-value')).toEqual([[august20]])

    wrapper.unmount()
  })

  it('emits formatted values when value-format is a dayjs pattern', async () => {
    const wrapper = mount(Calendar, {
      props: {
        defaultValue: august15,
        valueFormat: 'YYYY-MM-DD',
      },
    })

    await findDateCell(wrapper, 20).trigger('click')

    expect(wrapper.find('[aria-selected="true"]').text()).toBe('20')
    expect(changePayloads(wrapper)).toEqual(['2024-08-20'])
    expect(wrapper.emitted('update:model-value')).toEqual([['2024-08-20']])

    wrapper.unmount()
  })

  it('does not select disabled dates', async () => {
    const dateDisabled = (timestamp: number) => dayjs(timestamp).date() === 20
    const wrapper = mount(Calendar, {
      props: {
        modelValue: august15,
        dateDisabled,
      },
    })

    const disabledCell = findDateCell(wrapper, 20)

    expect(disabledCell.attributes('disabled')).toBeDefined()
    expect(disabledCell.find('span').classes()).toContain('line-through')

    await disabledCell.trigger('click')

    expect(wrapper.emitted('change')).toBeUndefined()
    expect(wrapper.emitted('update:model-value')).toBeUndefined()

    wrapper.unmount()
  })

  it('disables dates matched by weekday, range, and array matchers', () => {
    const weekday = mount(Calendar, {
      props: {
        modelValue: august15,
        dateDisabled: { weekday: [0] },
      },
    })

    expect(weekday.find('[data-date="2024-08-11"]').attributes('disabled')).toBeDefined()
    expect(weekday.find('[data-date="2024-08-12"]').attributes('disabled')).toBeUndefined()
    weekday.unmount()

    const range = mount(Calendar, {
      props: {
        modelValue: august15,
        dateDisabled: { from: '2024-08-10', to: '2024-08-15' },
      },
    })

    expect(range.find('[data-date="2024-08-09"]').attributes('disabled')).toBeUndefined()
    expect(range.find('[data-date="2024-08-10"]').attributes('disabled')).toBeDefined()
    expect(range.find('[data-date="2024-08-15"]').attributes('disabled')).toBeDefined()
    expect(range.find('[data-date="2024-08-16"]').attributes('disabled')).toBeUndefined()
    range.unmount()

    const list = mount(Calendar, {
      props: {
        modelValue: august15,
        dateDisabled: [{ before: '2024-08-10' }, { after: '2024-08-20' }],
      },
    })

    expect(list.find('[data-date="2024-08-09"]').attributes('disabled')).toBeDefined()
    expect(list.find('[data-date="2024-08-10"]').attributes('disabled')).toBeUndefined()
    expect(list.find('[data-date="2024-08-20"]').attributes('disabled')).toBeUndefined()
    expect(list.find('[data-date="2024-08-21"]').attributes('disabled')).toBeDefined()
    list.unmount()
  })

  it('applies min and max to dates and navigation', async () => {
    const wrapper = mount(Calendar, {
      props: {
        modelValue: august15,
        min: '2024-08-10',
        max: '2024-09-10',
      },
    })

    expect(wrapper.find('[data-date="2024-08-09"]').attributes('disabled')).toBeDefined()
    expect(wrapper.find('[data-date="2024-08-10"]').attributes('disabled')).toBeUndefined()
    expect(wrapper.find('[aria-label="Previous month"]').attributes('disabled')).toBeDefined()
    expect(wrapper.find('[aria-label="Next month"]').attributes('disabled')).toBeUndefined()

    await wrapper.find('[aria-label="Next month"]').trigger('click')

    expect(wrapper.emitted('panel-change')).toEqual([[{ year: 2024, month: 9 }]])
    expect(wrapper.find('[aria-label="Next month"]').attributes('disabled')).toBeDefined()

    wrapper.unmount()
  })

  it('emits panel changes when navigating months', async () => {
    const wrapper = mount(Calendar, {
      props: {
        modelValue: august15,
      },
    })

    await wrapper.find('[aria-label="Next month"]').trigger('click')
    await wrapper.find('[aria-label="Previous month"]').trigger('click')

    expect(wrapper.emitted('panel-change')).toEqual([
      [{ year: 2024, month: 9 }],
      [{ year: 2024, month: 8 }],
    ])

    wrapper.unmount()
  })

  it('selects today and emits the current panel information', async () => {
    const wrapper = mount(Calendar, {
      props: {
        modelValue: august15,
      },
    })

    await findTodayButton(wrapper).trigger('click')

    const emittedValue = wrapper.emitted('update:model-value')?.[0]?.[0]
    const panelChanges = wrapper.emitted('panel-change')
    const latestPanel = panelChanges?.[panelChanges.length - 1]?.[0] as {
      year: number
      month: number
    }

    expect(dayjs(emittedValue as number).isSame(dayjs(), 'day')).toBe(true)
    expect(latestPanel).toEqual({ year: dayjs().year(), month: dayjs().month() + 1 })

    wrapper.unmount()
  })

  it('renders custom header and date content slots', () => {
    const wrapper = mount(Calendar, {
      props: {
        modelValue: august15,
      },
      slots: {
        item: ({ date, isSelected }: { date: number; isSelected: boolean }) =>
          h('span', { class: 'custom-date', 'data-selected': isSelected }, String(date)),
        header: ({ year, month }: { year: number; month: number }) =>
          h('span', { class: 'custom-header' }, `${year}-${month}`),
      },
    })

    expect(wrapper.find('.custom-header').text()).toBe('2024-8')
    expect(wrapper.findAll('.custom-date')).toHaveLength(42)
    expect(wrapper.find('[aria-selected="true"] .custom-date').attributes('data-selected')).toBe(
      'true',
    )

    wrapper.unmount()
  })

  it('does not recalculate disabled dates for same-month selection changes', async () => {
    const dateDisabled = vi.fn(() => false)
    const wrapper = mount(Calendar, {
      props: {
        defaultValue: august15,
        dateDisabled,
      },
    })

    expect(dateDisabled).toHaveBeenCalledTimes(42)

    await findDateCell(wrapper, 20).trigger('click')

    expect(dateDisabled).toHaveBeenCalledTimes(42)

    wrapper.unmount()
  })

  it('does not recalculate disabled dates for controlled same-month updates', async () => {
    const dateDisabled = vi.fn(() => false)
    const wrapper = mount(Calendar, {
      props: {
        modelValue: august15,
        dateDisabled,
      },
    })

    expect(dateDisabled).toHaveBeenCalledTimes(42)

    await wrapper.setProps({ modelValue: new Date(2024, 7, 20).getTime() })

    expect(dateDisabled).toHaveBeenCalledTimes(42)
    expect(wrapper.emitted('panel-change')).toBeUndefined()

    wrapper.unmount()
  })

  it('selects a date range and previews the unfinished range', async () => {
    const wrapper = mount(Calendar, {
      props: {
        mode: 'range',
        defaultValue: august15,
      },
    })

    await wrapper.find('[data-date="2024-08-20"]').trigger('click')

    expect(wrapper.emitted('update:model-value')).toBeUndefined()

    await wrapper.find('[data-date="2024-08-25"]').trigger('mouseenter')

    const inRange = wrapper.find('[data-date="2024-08-22"]')

    expect(inRange.attributes('data-in-range')).toBe('true')
    expect(inRange.classes()).toContain('bg-background-active')
    expect(inRange.classes()).not.toContain('hover:bg-background-hover')
    expect(wrapper.find('[data-date="2024-08-30"]').classes()).toContain(
      'hover:bg-background-hover',
    )

    await wrapper.find('[data-date="2024-08-25"]').trigger('click')

    expect(changePayloads(wrapper)).toEqual([['2024-08-20', '2024-08-25']])
    expect(wrapper.findAll('[aria-selected="true"]')).toHaveLength(6)
    expect(wrapper.find('[data-date="2024-08-22"]').attributes('data-in-range')).toBe('true')

    wrapper.unmount()
  })

  it('sorts a range picked backwards', async () => {
    const wrapper = mount(Calendar, {
      props: {
        mode: 'range',
        defaultValue: august15,
      },
    })

    await wrapper.find('[data-date="2024-08-25"]').trigger('click')
    await wrapper.find('[data-date="2024-08-20"]').trigger('click')

    expect(changePayloads(wrapper)).toEqual([['2024-08-20', '2024-08-25']])

    wrapper.unmount()
  })

  it('cancels an unfinished range on escape', async () => {
    const wrapper = mount(Calendar, {
      props: {
        mode: 'range',
        defaultValue: august15,
      },
    })

    await wrapper.find('[data-date="2024-08-20"]').trigger('click')
    await wrapper.find('[data-calendar]').trigger('keydown', { key: 'Escape' })
    await wrapper.find('[data-date="2024-08-25"]').trigger('mouseenter')

    expect(wrapper.find('[data-date="2024-08-22"]').attributes('data-in-range')).toBeUndefined()

    await wrapper.find('[data-date="2024-08-25"]').trigger('click')

    expect(wrapper.emitted('change')).toBeUndefined()

    wrapper.unmount()
  })

  it('toggles multiple dates and sorts the value', async () => {
    const wrapper = mount(Calendar, {
      props: {
        mode: 'multiple',
        defaultValue: [august15],
      },
    })

    await wrapper.find('[data-date="2024-08-20"]').trigger('click')
    await wrapper.find('[data-date="2024-08-10"]').trigger('click')
    await wrapper.find('[data-date="2024-08-20"]').trigger('click')

    expect(changePayloads(wrapper)).toEqual([
      ['2024-08-15', '2024-08-20'],
      ['2024-08-10', '2024-08-15', '2024-08-20'],
      ['2024-08-10', '2024-08-15'],
    ])

    wrapper.unmount()
  })

  it('clears a single date on a second press when deselectable', async () => {
    const wrapper = mount(Calendar, {
      props: {
        defaultValue: august15,
        deselectable: true,
      },
    })

    await wrapper.find('[data-date="2024-08-15"]').trigger('click')

    expect(changePayloads(wrapper)).toEqual([null])
    expect(wrapper.findAll('[aria-selected="true"]')).toHaveLength(0)

    wrapper.unmount()
  })

  it('keeps range selection inside minDays and maxDays', async () => {
    const wrapper = mount(Calendar, {
      props: {
        mode: 'range',
        defaultValue: august15,
        minDays: 3,
        maxDays: 5,
      },
    })

    await wrapper.find('[data-date="2024-08-10"]').trigger('click')

    const invalid = wrapper.find('[data-date="2024-08-11"]')

    expect(invalid.attributes('data-range-invalid')).toBe('true')
    expect(invalid.classes()).not.toContain('opacity-40')
    expect(invalid.find('span').classes()).toContain('opacity-40')
    expect(
      wrapper.find('[data-date="2024-08-13"]').attributes('data-range-invalid'),
    ).toBeUndefined()

    await wrapper.find('[data-date="2024-08-11"]').trigger('click')

    expect(wrapper.emitted('change')).toBeUndefined()

    await wrapper.find('[data-date="2024-08-13"]').trigger('click')

    expect(changePayloads(wrapper)).toEqual([['2024-08-10', '2024-08-13']])

    wrapper.unmount()
  })

  it('renders two months and shows each date once', () => {
    const wrapper = mount(Calendar, {
      props: {
        modelValue: august15,
        months: 2,
      },
    })

    expect(wrapper.findAll('[role="grid"]')).toHaveLength(2)
    expect(wrapper.findAll('[data-date="2024-08-15"]')).toHaveLength(1)
    expect(wrapper.findAll('[data-date="2024-08-26"]')).toHaveLength(1)
    expect(wrapper.findAll('[data-date="2024-09-01"]')).toHaveLength(1)

    wrapper.unmount()
  })

  it('pages by one month or by the number of visible months', async () => {
    const monthly = mount(Calendar, {
      props: {
        modelValue: august15,
        months: 2,
      },
    })

    await monthly.find('[aria-label="Next month"]').trigger('click')

    expect(monthly.emitted('panel-change')).toEqual([[{ year: 2024, month: 9 }]])
    monthly.unmount()

    const paged = mount(Calendar, {
      props: {
        modelValue: august15,
        months: 2,
        pageBy: 'page',
      },
    })

    await paged.find('[aria-label="Next month"]').trigger('click')

    expect(paged.emitted('panel-change')).toEqual([[{ year: 2024, month: 10 }]])
    paged.unmount()
  })

  it('selects a range across two visible months', async () => {
    const wrapper = mount(Calendar, {
      props: {
        mode: 'range',
        defaultValue: august15,
        months: 2,
      },
    })

    await wrapper.find('[data-date="2024-08-20"]').trigger('click')
    await wrapper.find('[data-date="2024-09-05"]').trigger('click')

    expect(changePayloads(wrapper)).toEqual([['2024-08-20', '2024-09-05']])

    wrapper.unmount()
  })

  it('renders compact mode and keeps date selection working', async () => {
    const wrapper = mount(Calendar, {
      props: {
        defaultValue: august15,
        compact: true,
      },
    })

    const cells = wrapper.findAll('[role="gridcell"]')
    const firstCellClasses = cells[0]!.classes()

    expect(cells).toHaveLength(42)
    // `compact` has no DOM output besides the cell classes.
    expect(firstCellClasses).toEqual(expect.arrayContaining(['min-h-8', 'justify-self-center']))
    expect(firstCellClasses).not.toEqual(expect.arrayContaining(['border-r', 'min-h-14']))

    expect(wrapper.find('[aria-label="Previous year"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="Next year"]').exists()).toBe(true)
    expect(wrapper.findAll('button').some((button) => button.text() === 'Today')).toBe(true)

    await findDateCell(wrapper, 20).trigger('click')

    expect(wrapper.find('[aria-selected="true"]').text()).toBe('20')
    expect(changePayloads(wrapper)).toEqual([august20])

    wrapper.unmount()
  })
})

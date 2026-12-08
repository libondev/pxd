import { describe, expect, it } from 'vite-plus/test'
import {
  barLabelText,
  formatTime,
  percentAt,
  pickUnit,
  spanPlacement,
  spanRange,
  stepDigits,
  tickStep,
  tickTimes,
  traceTicks,
} from '../../src/composables/_internal/trace-time'

const formats = {
  unit: { ms: 'ms', s: 's', min: 'min' },
  barLabel: 'Starts at {start}, lasts {duration}',
}

describe('spanRange', () => {
  it('spans the earliest start and the latest end, nested spans included', () => {
    expect(
      spanRange([
        { start: 0, duration: 100, children: [{ start: 20, duration: 300 }] },
        { start: 50, duration: 10 },
      ]),
    ).toEqual([0, 320])
  })

  it('is empty for no span', () => {
    expect(spanRange([])).toEqual([0, 0])
  })
})

describe('percentAt', () => {
  it('maps a moment onto the axis', () => {
    expect(percentAt(0, [0, 200])).toBe(0)
    expect(percentAt(100, [0, 200])).toBe(50)
    expect(percentAt(200, [0, 200])).toBe(100)
  })

  it('clamps a moment outside the axis', () => {
    expect(percentAt(-50, [0, 200])).toBe(0)
    expect(percentAt(500, [0, 200])).toBe(100)
  })

  it('is zero for an axis with no width', () => {
    expect(percentAt(10, [10, 10])).toBe(0)
  })
})

describe('spanPlacement', () => {
  it('reports where a span starts and how much of the axis it covers', () => {
    expect(spanPlacement({ start: 20, duration: 60 }, [0, 200])).toEqual({ start: 10, size: 30 })
  })

  it('shrinks a span outside the axis to nothing', () => {
    expect(spanPlacement({ start: 500, duration: 100 }, [0, 200])).toEqual({ start: 100, size: 0 })
  })
})

describe('tickStep', () => {
  it('picks 1, 2 or 5 times a power of ten', () => {
    expect(tickStep(1000, 4)).toBe(200)
    expect(tickStep(100, 4)).toBe(20)
    expect(tickStep(50, 4)).toBe(10)
  })
})

describe('stepDigits', () => {
  it('counts the decimals a step needs', () => {
    expect(stepDigits(1)).toBe(0)
    expect(stepDigits(0.1)).toBe(1)
    expect(stepDigits(0.05)).toBe(2)
  })
})

describe('tickTimes', () => {
  it('places round times inside the range, one step of room before the end', () => {
    expect(tickTimes([0, 1000], 4)).toEqual([0, 200, 400, 600])
  })

  it('rounds the float error a fractional step adds', () => {
    expect(tickTimes([0, 1], 4)).toEqual([0, 0.2, 0.4, 0.6])
  })

  it('keeps the range start when no round time fits', () => {
    expect(tickTimes([5, 6], 1)).toEqual([5])
  })
})

describe('pickUnit', () => {
  it('reads milliseconds, seconds or minutes by the scale', () => {
    expect(pickUnit(500).unit).toBe('ms')
    expect(pickUnit(30_000).unit).toBe('s')
    expect(pickUnit(600_000).unit).toBe('min')
  })
})

describe('formatTime', () => {
  it('drops trailing zeros and adds the unit', () => {
    expect(formatTime(120, formats, 500)).toBe('120ms')
    expect(formatTime(120, formats, 1000)).toBe('0.12s')
    expect(formatTime(1000, formats, 2000)).toBe('1s')
    expect(formatTime(1500, formats, 2000)).toBe('1.5s')
    expect(formatTime(120_000, formats, 600_000)).toBe('2min')
  })

  it('keeps the decimals a step needs in that unit', () => {
    expect(formatTime(500, formats, 2000, 500)).toBe('0.5s')
  })
})

describe('traceTicks', () => {
  it('names a tick at a round time and places it on the axis', () => {
    expect(traceTicks([0, 2000], 4, formats)).toEqual([
      { time: 0, label: '0s', position: 0 },
      { time: 500, label: '0.5s', position: 25 },
      { time: 1000, label: '1s', position: 50 },
      { time: 1500, label: '1.5s', position: 75 },
    ])
  })

  it('reads a tick with the caller’s own format when given one', () => {
    expect(traceTicks([0, 2000], 4, formats, (time) => `t${time}`)[1].label).toBe('t500')
  })
})

describe('barLabelText', () => {
  it('fills the sentence with both times', () => {
    expect(barLabelText(formats, '120ms', '340ms')).toBe('Starts at 120ms, lasts 340ms')
  })
})

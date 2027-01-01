import type {
  ContextMapBlock,
  ContextMapCompaction,
  ContextMapCompactionStats,
  ContextMapFate,
  ContextMapTileRect,
} from '../../components/context-map/types'
import type { ComponentValue } from '../../types/shared/props'

export interface ContextMapTreemapEntry {
  id: ComponentValue
  tokens: number
}

export interface ContextMapTreemapRect extends ContextMapTileRect {
  id: ComponentValue
}

export interface ContextMapComputedCompaction extends ContextMapCompactionStats {
  fateMap: Map<ComponentValue, ContextMapFate>
}

export function formatContextTokens(tokens: number): string {
  const n = Math.max(0, Number.isFinite(tokens) ? tokens : 0)

  if (n < 999.5) {
    return String(Math.round(n))
  }

  if (n < 99_950) {
    return `${Number((n / 1000).toFixed(1))}k`
  }

  if (n < 999_500) {
    return `${Math.round(n / 1000)}k`
  }

  return `${Number((n / 1_000_000).toFixed(1))}M`
}

function worstAspectRatio(
  stripSum: number,
  stripValues: number[],
  side: number,
  currentTotal: number,
  currentArea: number,
): number {
  if (stripSum <= 0 || currentTotal <= 0 || currentArea <= 0 || side <= 0) {
    return Number.POSITIVE_INFINITY
  }

  const stripArea = (stripSum / currentTotal) * currentArea
  const thickness = stripArea / side

  if (thickness <= 0) {
    return Number.POSITIVE_INFINITY
  }

  let worst = 0

  for (let i = 0; i < stripValues.length; i++) {
    const len = (stripValues[i]! / stripSum) * side

    if (len <= 0) {
      return Number.POSITIVE_INFINITY
    }

    const ratio = Math.max(len / thickness, thickness / len)

    if (ratio > worst) {
      worst = ratio
    }
  }

  return worst
}

export function computeContextTreemap(
  entries: readonly ContextMapTreemapEntry[],
  width: number,
  height: number,
): ContextMapTreemapRect[] {
  if (!(width > 0) || !(height > 0)) {
    return []
  }

  const items = entries.filter((entry) => Number.isFinite(entry.tokens) && entry.tokens > 0)

  if (items.length === 0) {
    return []
  }

  let remTotal = 0

  for (let i = 0; i < items.length; i++) {
    remTotal += items[i]!.tokens
  }

  if (!(remTotal > 0)) {
    return []
  }

  const result: ContextMapTreemapRect[] = []
  let rectX = 0
  let rectY = 0
  let rectW = width
  let rectH = height
  let index = 0

  while (index < items.length && rectW > 0 && rectH > 0 && remTotal > 0) {
    const vertical = rectW >= rectH
    const side = vertical ? rectH : rectW
    const area = rectW * rectH

    const strip: ContextMapTreemapEntry[] = []
    const stripValues: number[] = []
    let stripSum = 0
    let currentWorst = Number.POSITIVE_INFINITY

    while (index < items.length) {
      const candidate = items[index]!
      const nextSum = stripSum + candidate.tokens

      stripValues.push(candidate.tokens)

      const nextWorst = worstAspectRatio(nextSum, stripValues, side, remTotal, area)

      if (strip.length === 0 || nextWorst <= currentWorst + 1e-9) {
        strip.push(candidate)
        stripSum = nextSum
        currentWorst = nextWorst
        index += 1
      } else {
        stripValues.pop()
        break
      }
    }

    const isLastStrip = index >= items.length
    const thickness = isLastStrip
      ? vertical
        ? rectW
        : rectH
      : Math.min(vertical ? rectW : rectH, ((stripSum / remTotal) * area) / side)

    let offset = 0

    for (let i = 0; i < strip.length; i++) {
      const item = strip[i]!
      const isLastInStrip = i === strip.length - 1
      const len = isLastInStrip
        ? Math.max(0, side - offset)
        : Math.max(0, (item.tokens / stripSum) * side)

      const x = vertical ? rectX : rectX + offset
      const y = vertical ? rectY + offset : rectY
      const w = vertical ? thickness : len
      const h = vertical ? len : thickness

      result.push({
        id: item.id,
        x,
        y,
        width: w,
        height: h,
        xPct: (x / width) * 100,
        yPct: (y / height) * 100,
        wPct: (w / width) * 100,
        hPct: (h / height) * 100,
      })

      offset += len
    }

    if (vertical) {
      rectX += thickness
      rectW -= thickness
    } else {
      rectY += thickness
      rectH -= thickness
    }

    remTotal -= stripSum
  }

  return result
}

export function computeCompactionStats(
  afterBlocks: readonly ContextMapBlock[],
  compaction: ContextMapCompaction,
): ContextMapComputedCompaction {
  const summarizedSet = new Set(compaction.summarized ?? [])
  const droppedSet = new Set(compaction.dropped ?? [])
  const fateMap = new Map<ComponentValue, ContextMapFate>()

  let beforeTokens = 0
  let keptCount = 0
  let keptTokens = 0
  let summarizedCount = 0
  let summarizedBeforeTokens = 0
  let droppedCount = 0
  let droppedTokens = 0

  for (let i = 0; i < compaction.before.length; i++) {
    const block = compaction.before[i]!
    const tokens = Math.max(0, Number.isFinite(block.tokens) ? block.tokens : 0)

    beforeTokens += tokens

    let fate: ContextMapFate

    if (summarizedSet.has(block.id)) {
      fate = 'summarized'
      summarizedCount += 1
      summarizedBeforeTokens += tokens
    } else if (droppedSet.has(block.id)) {
      fate = 'dropped'
      droppedCount += 1
      droppedTokens += tokens
    } else {
      fate = 'kept'
      keptCount += 1
      keptTokens += tokens
    }

    fateMap.set(block.id, fate)
  }

  let afterTokens = 0

  for (let i = 0; i < afterBlocks.length; i++) {
    const tokens = afterBlocks[i]!.tokens

    afterTokens += Math.max(0, Number.isFinite(tokens) ? tokens : 0)
  }

  const summaryBlock =
    compaction.summary != null
      ? afterBlocks.find((block) => block.id === compaction.summary)
      : afterBlocks.find((block) => block.kind === 'summary')

  const summarizedAfterTokens = summaryBlock
    ? Math.max(0, Number.isFinite(summaryBlock.tokens) ? summaryBlock.tokens : 0)
    : 0

  return {
    beforeTokens,
    afterTokens,
    keptCount,
    keptTokens,
    summarizedCount,
    summarizedBeforeTokens,
    summarizedAfterTokens,
    droppedCount,
    droppedTokens,
    summaryId: summaryBlock?.id ?? null,
    fateMap,
  }
}

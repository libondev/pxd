# Uptime Bar

Show the availability of a service as one bar per day, colored by how that day went. Hover, tap or use the arrow keys to read the details of a single day.

## Default

```vue demo
<script setup>
const today = Date.UTC(2026, 11, 13)
const dateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})

const days = Array.from({ length: 90 }, (_, index) => {
  const date = dateFormat.format(today - (89 - index) * 86_400_000)

  if (index === 41) {
    return { date, status: 'down', note: 'Database failover' }
  }

  if (index === 62) {
    return { date, status: 'degraded', note: 'Elevated API latency' }
  }

  return { date, uptime: 100 }
})
</script>

<template>
  <PUptimeBar label="API" :data="days" />
</template>
```

## Status

A day is `up`, `degraded`, `down` or `unknown`. Pass `status` to set it, or leave it out and let `uptime` decide: 99.9% and above is up, 99% and above is degraded, anything lower is an outage. A day without either is drawn as no data.

```vue demo
<script setup>
const days = [
  { date: 'Dec 9', uptime: 100 },
  { date: 'Dec 10', uptime: 99.95 },
  { date: 'Dec 11', uptime: 99.4, note: 'Slow webhook delivery' },
  { date: 'Dec 12', uptime: 87.2, note: 'Bad deploy rolled back' },
  { date: 'Dec 13' },
]
</script>

<template>
  <PUptimeBar label="Webhooks" :data="days" :max-count="7" />
</template>
```

## Range

`max-count` caps the range, and the bars step down to 60 and then 30 days when the container is too narrow to keep them at `min-bar-width`.

```vue demo
<script setup>
const today = Date.UTC(2026, 11, 13)
const dateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})

const days = Array.from({ length: 7 }, (_, index) => ({
  date: dateFormat.format(today - (6 - index) * 86_400_000),
  uptime: index === 4 ? 98.1 : 100,
}))
</script>

<template>
  <div class="flex w-full max-w-2xl flex-col gap-6">
    <PUptimeBar label="Last 7 days" :data="days" :max-count="7" />
    <PUptimeBar label="Bars only" :data="days" :max-count="7" :show-uptime="false" />
  </div>
</template>
```

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| data | `UptimeBarData` | - | One entry per day, oldest first. Each entry is `{ date?, status?, uptime?, note? }` |
| label | `string \| number \| null` | - | Service name shown above the bars |
| show-uptime | `boolean` | `true` | Show the average uptime of the visible range |
| max-count | `number` | `90` | Most days rendered at once |
| min-bar-width | `number` | `3` | Narrowest a bar may draw before the range steps down |
| dimension | `number \| string` | `32` | Height of the bars |

## Events

| Name | Type | Description |
| --- | --- | --- |
| day-click | `(day: UptimeBarDay, index: number) => void` | Emitted when a bar that carries data is clicked. |

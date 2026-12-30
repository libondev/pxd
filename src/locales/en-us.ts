const enUS = {
  date: {
    now: 'Now',
    today: 'Today',
    day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    month: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  },
  timeAgo: {
    now: 'just now',
    invalid: 'Invalid date',
    past: '{value} {unit} ago',
    future: 'in {value} {unit}',
    unit: {
      minute: { one: 'minute', other: 'minutes' },
      hour: { one: 'hour', other: 'hours' },
      day: { one: 'day', other: 'days' },
      month: { one: 'month', other: 'months' },
      year: { one: 'year', other: 'years' },
    },
  },
  compare: {
    less: 'Less',
    more: 'More',
    next: 'Next',
    prev: 'Previous',
  },
  interaction: {
    cancel: 'Cancel',
    clear: 'Clear',
    clearSelection: 'Clear selection',
    close: 'Close',
    collapse: 'Collapse',
    confirm: 'Confirm',
    expand: 'Expand',
    skip: 'Skip',
    submit: 'Submit',
  },
  questionnaire: {
    question: 'Q',
    answer: 'A',
    skipAll: 'Skip all questions',
    prev: 'Previous question',
    next: 'Next question',
  },
  tour: {
    next: 'Next',
    prev: 'Previous',
    done: 'Done',
    skip: 'Skip',
  },
  results: {
    searchText: 'No results found for',
    noData: 'No data available',
  },
  select: {
    create: 'Create "{value}"',
  },
  tabs: {
    scrollPrev: 'Scroll tabs left',
    scrollNext: 'Scroll tabs right',
  },
  carousel: {
    prev: 'Previous slide',
    next: 'Next slide',
  },
  pagination: {
    perPage: '/page',
    prev: 'Previous page',
    next: 'Next page',
    label: 'Pagination',
    page: 'Page {value}',
    jumpTo: 'Jump to page',
  },
  toolCall: {
    pending: 'Pending',
    running: 'Running',
    completed: 'Completed',
    error: 'Error',
    input: 'Input',
    output: 'Output',
  },
  sources: {
    used: { one: 'Used {count} source', other: 'Used {count} sources' },
    newTab: '(opens in a new tab)',
  },
  approval: {
    title: 'Run this command?',
    approve: 'Run',
    reject: 'Skip',
    remember: 'Always allow',
    reason: 'Reason (optional)',
    pending: 'Pending',
    approved: 'Approved',
    rejected: 'Rejected',
    dismissed: 'Skipped',
  },
  feedback: {
    thumbUp: 'Thumb up',
    thumbDown: 'Thumb down',
    close: 'Dismiss',
  },
  codeBlock: {
    expand: 'Show more',
    collapse: 'Show less',
  },
  trace: {
    unit: { ms: 'ms', s: 's', min: 'min' },
    barLabel: 'Starts at {start}, lasts {duration}',
  },
  subagents: {
    heading: 'Agents',
    running: '{count} running',
    cursor: 'Time cursor',
    foldGap: '{duration} idle',
    handoff: 'Handoff from {from} to {to}',
  },
  message: {
    notifications: 'Notifications',
  },
  imageGenerate: {
    generate: 'Generate',
    regenerate: 'Regenerate',
    retry: 'Try again',
    failed: 'Generation failed',
    progress: 'Generation progress',
  },
  uptimeBar: {
    history: 'Uptime history',
    uptime: '{value}% uptime',
    status: {
      up: 'Operational',
      degraded: 'Degraded',
      down: 'Outage',
      unknown: 'No data',
    },
  },
}

export type Locale = typeof enUS
export default enUS

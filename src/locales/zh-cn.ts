import type { Locale } from './index.js'

const zhCN = {
  date: {
    now: '此刻',
    today: '今天',
    day: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'],
    month: [
      '一月',
      '二月',
      '三月',
      '四月',
      '五月',
      '六月',
      '七月',
      '八月',
      '九月',
      '十月',
      '十一月',
      '十二月',
    ],
  },
  timeAgo: {
    now: '刚刚',
    invalid: '无效时间',
    past: '{value}{unit}前',
    future: '{value}{unit}后',
    unit: {
      minute: { one: '分', other: '分' },
      hour: { one: '小时', other: '小时' },
      day: { one: '天', other: '天' },
      month: { one: '个月', other: '个月' },
      year: { one: '年', other: '年' },
    },
  },
  compare: {
    less: '少',
    more: '多',
    next: '之后',
    prev: '之前',
  },
  interaction: {
    cancel: '取消',
    clear: '清除',
    clearSelection: '清除选择',
    close: '关闭',
    collapse: '收起',
    confirm: '确认',
    expand: '展开',
    skip: '跳过',
    submit: '提交',
  },
  questionnaire: {
    question: '问',
    answer: '答',
    skipAll: '跳过全部问题',
    prev: '上一题',
    next: '下一题',
  },
  tour: {
    next: '下一步',
    prev: '上一步',
    done: '完成',
    skip: '跳过',
  },
  results: {
    searchText: '未找到结果：',
    noData: '暂无数据',
  },
  select: {
    create: '创建“{value}”',
  },
  tabs: {
    scrollPrev: '向左滚动标签',
    scrollNext: '向右滚动标签',
  },
  carousel: {
    prev: '上一张',
    next: '下一张',
  },
  pagination: {
    perPage: '条/页',
    prev: '上一页',
    next: '下一页',
    label: '分页',
    page: '第 {value} 页',
    jumpTo: '跳转到',
  },
  toolCall: {
    pending: '等待中',
    running: '运行中',
    completed: '已完成',
    error: '错误',
    input: '输入',
    output: '输出',
  },
  sources: {
    used: { one: '引用了 {count} 个来源', other: '引用了 {count} 个来源' },
    newTab: '（在新标签页打开）',
  },
  approval: {
    title: '执行这条命令?',
    approve: '运行',
    reject: '跳过',
    remember: '总是允许',
    reason: '原因(可选)',
    pending: '待确认',
    approved: '已允许',
    rejected: '已拒绝',
    dismissed: '已跳过',
  },
  feedback: {
    thumbUp: '点赞',
    thumbDown: '点踩',
    close: '关闭',
  },
  codeBlock: {
    expand: '展开全部',
    collapse: '收起',
  },
  trace: {
    unit: { ms: '毫秒', s: '秒', min: '分' },
    barLabel: '{start} 开始，持续 {duration}',
  },
  subagents: {
    heading: '智能体',
    running: '{count} 运行中',
    cursor: '时间游标',
    foldGap: '空闲 {duration}',
    handoff: '从 {from} 交付至 {to}',
  },
  message: {
    notifications: '通知',
  },
  imageGenerate: {
    generate: '生成',
    regenerate: '重新生成',
    retry: '重试',
    failed: '生成失败',
    progress: '生成进度',
  },
  uptimeBar: {
    history: '可用性历史',
    uptime: '可用率 {value}%',
    status: {
      up: '正常',
      degraded: '性能下降',
      down: '故障',
      unknown: '无数据',
    },
  },
} satisfies Locale

export default zhCN

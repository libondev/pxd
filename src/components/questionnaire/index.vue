<script lang="ts" setup>
import type { ComponentSize } from '../../types/shared/props'
import type { ListModelValue, ListOptionSelected } from '../list/types'
import type {
  QuestionnaireAnswer,
  QuestionnaireEmits,
  QuestionnaireProps,
  QuestionnaireAnswers,
  QuestionnaireStatus,
  QuestionnaireQuestion,
} from './types'
import IconArrowElbowRight from '@tabler/icons-vue/icons/IconArrowElbowRight'
import IconChevronRight from '@tabler/icons-vue/icons/IconChevronRight'
import IconHelpCircle from '@tabler/icons-vue/icons/IconHelpCircle'
import { computed, shallowReactive, shallowRef, watch } from 'vue'
import { useAgentNode } from '../../composables/_internal/use-agent-node.js'
import { useTailwindVariant } from '../../composables/_internal/use-tailwind-variant.js'
import { useDetailsCollapse } from '../../composables/use-details-collapse.js'
import { useConfigProvider } from '../../contexts/config-provider.js'
import { isCompositionKeydown } from '../../utils/event.js'
import { toArray, clampValue } from '../../utils/format.js'
import PButton from '../button/index.vue'
import PInput from '../input/index.vue'
import PList from '../list/index.vue'

interface QuestionnaireOption {
  label: string
  value: string
  description: string
}
type QuestionnaireRenderQuestion = Omit<QuestionnaireQuestion, 'options'> & {
  options: QuestionnaireOption[]
}

defineOptions({
  name: 'PQuestionnaire',
  inheritAttrs: false,
})

const props = withDefaults(defineProps<QuestionnaireProps>(), {
  data: () => [],
  expand: true,
})
const emits = defineEmits<QuestionnaireEmits>()

const SIZE_CLASSES: Record<
  ComponentSize,
  {
    item: string
    footer: string
    answers: string
    skipped: string
  }
> = {
  sm: {
    item: 'min-h-7',
    footer: 'px-2.5 py-2',
    answers: 'px-3! py-2!',
    skipped: 'h-10 px-2.5',
  },
  md: {
    item: 'min-h-8',
    footer: 'px-2.5 py-2',
    answers: 'px-3.5! py-2.5!',
    skipped: 'h-11 px-3',
  },
  lg: {
    item: 'min-h-9',
    footer: 'px-3 py-2.5',
    answers: 'px-4! py-3!',
    skipped: 'h-12 px-3',
  },
}

const contentRef = shallowRef<HTMLElement>()
const totalAnswers = shallowReactive<QuestionnaireAnswers>({})
const currentState = shallowRef<QuestionnaireStatus>('choosing')
const currentIndex = shallowRef(0)
const currentQuestion = computed(() => {
  const question = props.data[currentIndex.value]

  return question ? getQuestionOptions(question) : null
})
const currentAnswer = computed(() => {
  const question = currentQuestion.value

  return question ? totalAnswers[question.header] : null
})

const showSubmitButton = computed(() => {
  const question = currentQuestion.value

  if (!question) {
    return false
  }

  return (
    question.multiSelect ||
    question.allowFreeformInput ||
    currentIndex.value === props.data.length - 1
  )
})

const questionKeys = computed(() => props.data.map((question) => question.header).join('\u0000'))

const computedSize = computed(() => props.size || configProvider.size)

const configProvider = useConfigProvider()

const { attrs, classes } = useTailwindVariant(
  {
    base: 'pxd-questionnaire w-full max-w-full overflow-hidden rounded-lg border bg-background-100',
    variants: {
      size: {
        sm: 'text-sm',
        md: 'text-sm',
        lg: 'text-base',
      },
    },
  },
  {
    selection: () => ({ size: computedSize.value }),
  },
)

const { isOpen, detailsOpen, onToggleClick, onDetailsToggle } = useDetailsCollapse(
  contentRef,
  () => props.expand,
)

useAgentNode({
  name: 'questionnaire',
  label: () => currentQuestion.value?.header,
  row: () => currentQuestion.value?.question,
  reveals: true,
  state: () => ({
    status: currentState.value,
    index: currentIndex.value,
    total: props.data.length,
    header: currentQuestion.value?.header,
    question: currentQuestion.value?.question,
    multiSelect: currentQuestion.value?.multiSelect ?? false,
    allowFreeform: currentQuestion.value?.allowFreeformInput ?? false,
    selected: currentAnswer.value?.selected ?? [],
    freeText: currentAnswer.value?.freeText ?? '',
  }),
  items: () =>
    currentQuestion.value?.options
      .filter((option) => !!option.label)
      .map((option) => ({
        label: option.label,
        value: option.label,
        ...(currentAnswer.value?.selected.includes(option.label) && { selected: true }),
      })),
  actions: {
    answer,
    answerText,
    next,
    previous,
    skip,
    skipAll,
    submit,
  },
})

function createInitialAnswers(questions: QuestionnaireQuestion[]): QuestionnaireAnswers {
  return questions.reduce((answers, question) => {
    answers[question.header] = {
      selected: [],
      freeText: '',
      skipped: true,
    }

    return answers
  }, {} as QuestionnaireAnswers)
}

function createSkippedAnswers(answers: QuestionnaireAnswers): QuestionnaireAnswers {
  return Object.keys(answers).reduce((skippedAnswers, header) => {
    skippedAnswers[header] = {
      selected: [],
      freeText: null,
      skipped: true,
    }

    return skippedAnswers
  }, {} as QuestionnaireAnswers)
}

function getQuestionOptions(question: QuestionnaireQuestion): QuestionnaireRenderQuestion {
  const options: QuestionnaireOption[] = question.options.map((option) => ({
    ...option,
    value: option.label,
  }))

  if (question.allowFreeformInput) {
    options.push({
      label: '',
      value: 'Enter custom answer',
      description: 'Enter custom answer',
    })
  }

  return {
    ...question,
    options,
  }
}

function getSelectedAnswerText(question: QuestionnaireQuestion, answer: QuestionnaireAnswer) {
  if (question.multiSelect) {
    return [...answer.selected, answer.freeText].filter(Boolean).join(', ')
  }

  return answer.freeText || answer.selected.join(', ')
}

function buildInitAnswers() {
  Object.keys(totalAnswers).forEach((header) => {
    delete totalAnswers[header]
  })
  Object.assign(totalAnswers, createInitialAnswers(props.data))
}

function toggleCurrentIndex(offset: number) {
  if (!props.data.length) {
    currentIndex.value = 0
    return
  }

  currentIndex.value = clampValue(currentIndex.value + offset, 0, props.data.length - 1)
}

function updateCurrentAnswer(update: (answer: QuestionnaireAnswer) => QuestionnaireAnswer) {
  const question = currentQuestion.value

  if (!question) {
    return
  }

  const answer = totalAnswers[question.header]
  totalAnswers[question.header] = update(answer)
}

function onAnswerItemSelect(item: ListOptionSelected) {
  const question = currentQuestion.value

  if (!question) {
    return
  }

  // Freeform row is not a real answer — undo the model update above.
  if (!item.label) {
    updateCurrentAnswer((answer) => ({
      ...answer,
      selected: answer.selected.filter((itemValue) => itemValue !== String(item.value)),
    }))
    return
  }

  // A multiple choice stays open so its options can be toggled one after another; the
  // footer's Next or Submit moves on.
  if (question.multiSelect) {
    return
  }

  if (currentIndex.value === props.data.length - 1 && !question.allowFreeformInput) {
    onSubmitAnswers()
    return
  }

  toggleCurrentIndex(1)
}

function onListModelUpdate(next: ListModelValue) {
  const question = currentQuestion.value

  if (!question) {
    return
  }

  const selected = question.multiSelect
    ? toArray(next).map(String)
    : next == null || next === ''
      ? []
      : [String(next)]

  updateCurrentAnswer((answer) => ({
    ...answer,
    selected,
    freeText: question.multiSelect ? answer.freeText : '',
  }))
}

function onFreeformInput(value: string) {
  updateCurrentAnswer((answer) => ({ ...answer, freeText: value }))
}
// When the radio is selected, the selected item will be deselected if the text is entered manually.
function onFreeformInputChange() {
  const question = currentQuestion.value

  if (!question) {
    return
  }

  if (question.multiSelect) {
    return
  }

  updateCurrentAnswer((answer) => ({ ...answer, selected: [] }))
}

function onFreeformInputKeydown(event: KeyboardEvent) {
  if (event.key !== 'Enter' || isCompositionKeydown(event)) {
    return
  }

  event.preventDefault()

  if (currentIndex.value === props.data.length - 1) {
    onSubmitAnswers()
    return
  }

  toggleCurrentIndex(1)
}

// Picks one of the current question's options, the way a person clicking it does: a single
// choice replaces the answer and moves on, a multiple one toggles and stays.
function answer(label: string) {
  const question = currentQuestion.value

  if (!question) {
    return
  }

  const option = question.options.find((item) => item.label === label)

  if (!option?.label) {
    const labels = question.options.map((item) => item.label).filter(Boolean)

    throw new Error(
      `No option "${label}" in "${question.question}": ${labels.join(', ') || 'none'}.`,
    )
  }

  if (question.multiSelect) {
    updateCurrentAnswer((current) => ({
      ...current,
      selected: current.selected.includes(option.label)
        ? current.selected.filter((item) => item !== option.label)
        : [...current.selected, option.label],
    }))

    return
  }

  updateCurrentAnswer((current) => ({ ...current, selected: [option.label], freeText: '' }))

  if (currentIndex.value === props.data.length - 1 && !question.allowFreeformInput) {
    onSubmitAnswers()

    return
  }

  toggleCurrentIndex(1)
}

// The answer typed instead of picked. A single choice gives way to it; a multiple one keeps
// what is already selected, as the freeform row does.
function answerText(text: string) {
  const question = currentQuestion.value

  if (!question) {
    return
  }

  updateCurrentAnswer((current) => ({
    ...current,
    freeText: text,
    selected: question.multiSelect ? current.selected : [],
  }))
}

function next() {
  toggleCurrentIndex(1)
}

function previous() {
  toggleCurrentIndex(-1)
}

function skip() {
  skipCurrentQuestion()
}

function skipAll() {
  skipAllQuestions()
}

function submit() {
  onSubmitAnswers()
}

function getFinalAnswers() {
  return Object.entries(totalAnswers).reduce((answers, [header, answer]) => {
    const freeTextLength = answer.freeText?.trim().length

    answers[header] = {
      ...answer,
      skipped: !answer.selected.length && !freeTextLength,
    }

    return answers
  }, {} as QuestionnaireAnswers)
}

function getToggleLabel() {
  return isOpen.value
    ? configProvider.locale.questionnaire.collapse
    : configProvider.locale.questionnaire.expand
}

function skipAllQuestions() {
  Object.assign(totalAnswers, createSkippedAnswers(totalAnswers))
  currentState.value = 'skipped'
  emits('submit', getFinalAnswers())
}

function skipCurrentQuestion() {
  updateCurrentAnswer(() => ({
    selected: [],
    freeText: null,
    skipped: true,
  }))

  if (currentIndex.value >= props.data.length - 1) {
    onSubmitAnswers()
    return
  }

  toggleCurrentIndex(1)
}

function onSubmitAnswers() {
  currentState.value = 'submitted'
  emits('submit', getFinalAnswers())
}

watch(
  questionKeys,
  () => {
    currentState.value = 'choosing'
    currentIndex.value = 0
    buildInitAnswers()
  },
  { immediate: true },
)
</script>

<template>
  <div data-questionnaire :class="classes" v-bind="attrs">
    <template v-if="currentState === 'choosing' && currentQuestion && currentAnswer">
      <details class="pxd-questionnaire--details" :open="detailsOpen" @toggle="onDetailsToggle">
        <summary
          class="pxd-questionnaire--title ps-3 p-2 gap-2 flex w-full cursor-pointer touch-manipulation list-none appearance-none items-center rounded-lg border-none bg-transparent font-inherit text-inherit self-focus-ring outline-none select-none focus-visible:-outline-offset-2"
          @click.prevent="onToggleClick"
        >
          <IconHelpCircle aria-hidden="true" class="font-medium -mbs-0.5 size-em shrink-0" />

          <span
            class="pxd-questionnaire--question min-w-0 font-medium flex-1"
            :title="currentQuestion.question"
          >
            {{ currentQuestion.question }}
          </span>

          <PButton
            icon-only
            size="xxs"
            variant="ghost"
            :title="configProvider.locale.questionnaire.skipAll"
            :aria-label="configProvider.locale.questionnaire.skipAll"
            @click.prevent.stop="skipAllQuestions"
          >
            <IconArrowElbowRight class="size-em" aria-hidden="true" />
          </PButton>

          <PButton
            icon-only
            size="xxs"
            variant="ghost"
            :title="getToggleLabel()"
            :aria-label="getToggleLabel()"
            :aria-expanded="isOpen"
          >
            <IconChevronRight
              aria-hidden="true"
              class="size-3.5 motion-safe:transition-transform"
              :class="{ 'rotate-90': isOpen }"
            />
          </PButton>
        </summary>

        <div
          ref="contentRef"
          class="grid grid-cols-[minmax(0,1fr)] overflow-hidden motion-safe:transition-[grid-template-rows]"
          :class="isOpen ? 'grid-rows-[minmax(0,1fr)]' : 'grid-rows-[minmax(0,0fr)]'"
        >
          <div class="pxd-questionnaire--content border-t">
            <PList
              class="max-h-60 overflow-auto"
              :model-value="currentAnswer.selected"
              :multiple="currentQuestion.multiSelect"
              :options="currentQuestion.options"
              :item-class="SIZE_CLASSES[computedSize].item"
              @update:model-value="onListModelUpdate"
              @change="onAnswerItemSelect"
            >
              <template #item="{ item }">
                <div v-if="item.label" class="flex flex-col">
                  <span class="text-sm">{{ item.label }}</span>
                  <span class="text-xs mbs-0.5 text-foreground-secondary">{{
                    item.description
                  }}</span>
                </div>

                <PInput
                  v-else
                  size="sm"
                  :model-value="currentAnswer.freeText"
                  :placeholder="item.description"
                  class="-me-8.5 -ms-0.5 w-[calc(100%+2.25rem)] max-w-none"
                  @update:model-value="onFreeformInput"
                  @change="onFreeformInputChange"
                  @keydown="onFreeformInputKeydown"
                  @click.stop
                />
              </template>
            </PList>

            <div
              class="pxd-questionnaire--footer flex items-center justify-between border-t"
              :class="SIZE_CLASSES[computedSize].footer"
            >
              <div v-if="data.length > 1" class="gap-1 flex items-center">
                <PButton
                  icon-only
                  size="xs"
                  variant="ghost"
                  :class="{ 'pointer-events-none opacity-50': !currentIndex }"
                  :title="configProvider.locale.questionnaire.prev"
                  :aria-label="configProvider.locale.questionnaire.prev"
                  :aria-disabled="!currentIndex"
                  @click="toggleCurrentIndex(-1)"
                >
                  <IconChevronRight class="size-em rotate-180" aria-hidden="true" />
                </PButton>

                <PButton
                  icon-only
                  size="xs"
                  variant="ghost"
                  :class="{
                    'pointer-events-none opacity-50': currentIndex >= data.length - 1,
                  }"
                  :title="configProvider.locale.questionnaire.next"
                  :aria-label="configProvider.locale.questionnaire.next"
                  :aria-disabled="currentIndex >= data.length - 1"
                  @click="toggleCurrentIndex(1)"
                >
                  <IconChevronRight class="size-em" aria-hidden="true" />
                </PButton>

                <span class="ms-2 text-xs text-foreground-secondary tabular-nums select-none">
                  {{ currentIndex + 1 }}/{{ data.length }}
                </span>
              </div>

              <div class="gap-2 ms-auto flex items-center">
                <PButton
                  size="sm"
                  variant="ghost"
                  :text="configProvider.locale.interaction.skip"
                  @click="skipCurrentQuestion"
                />

                <PButton
                  v-show="showSubmitButton"
                  size="sm"
                  variant="primary"
                  :text="configProvider.locale.interaction.submit"
                  @click="onSubmitAnswers"
                />
              </div>
            </div>
          </div>
        </div>
      </details>
    </template>

    <template v-else-if="currentState === 'submitted'">
      <ul
        class="m-0! pxd-questionnaire--answers gap-2 flex list-none flex-col"
        :class="SIZE_CLASSES[computedSize].answers"
      >
        <li v-for="(question, index) of data" :key="index" class="pxd-questionnaire--item m-0!">
          <p class="m-0! text-foreground-secondary">
            {{ configProvider.locale.questionnaire.question }}: {{ question.question }}
          </p>
          <p class="m-0! font-medium">
            {{ configProvider.locale.questionnaire.answer }}:
            {{ getSelectedAnswerText(question, totalAnswers[question.header]) }}
          </p>
        </li>
      </ul>
    </template>

    <template v-else-if="currentState === 'skipped'">
      <p
        class="pxd-questionnaire--skipped flex cursor-default items-center text-foreground-secondary italic"
        :class="SIZE_CLASSES[computedSize].skipped"
      >
        Skipped questions
      </p>
    </template>
  </div>
</template>

import type { Grammar, GrammarCaptures, GrammarRule } from 'microlighter'
import { createGrammarLoader, normalizeLanguage } from 'microlighter/grammar-dependencies.js'

/**
 * Port of microlighter's highlight.js (MIT, Copyright (c) 2026 Dave Rupert). Its grammar loader
 * imports `./grammars/${language}.js` through a computed specifier, which Vite's dep optimizer and
 * its default build transform skip inside node_modules, leaving every code block unhighlighted.
 * The loader table below supplies the same grammars through literal specifiers instead.
 */

export type HighlightAllOptions = {
  root?: ParentNode
  selector?: string
  languageAliases?: Record<string, string>
}

type MatchIndices = RegExpIndicesArray & { 0: [number, number] }
type MatchOffsets = { indices: MatchIndices }
type Match = RegExpExecArray & MatchOffsets
type RuleContext = { grammar: Grammar; rule: GrammarRule }

const getLanguageClass = (element: Element) =>
  [...element.classList]
    .find((className) => className.startsWith('language-'))
    ?.slice('language-'.length)

const getLanguage = (codeBlock: HTMLElement) => {
  const pre = codeBlock.parentElement as HTMLElement
  const language =
    getLanguageClass(codeBlock) ||
    codeBlock.dataset.language ||
    getLanguageClass(pre) ||
    pre.dataset.language ||
    pre.getAttribute('lang') ||
    ''

  return language.toLowerCase()
}

type GrammarLoader = () => Promise<Grammar | null>

const load = (module: Promise<{ default: Grammar }>): Promise<Grammar | null> =>
  module.then(({ default: grammar }) => grammar).catch(() => null)

// Command position: line start (optionally after a `$ ` prompt), or after `;`, `|`, `&`, `(` or `$(`.
const COMMAND_POSITION = String.raw`(?<=^[\t ]*(?:\$[\t ]+)?|[|;&(]\s*|\$\(\s*)`

const bashPatterns: GrammarRule[] = [
  { match: String.raw`^\$`, name: 'punctuation' },
  { match: String.raw`[<>]+&?\d*`, name: 'keyword.operator' },
  { match: String.raw`${COMMAND_POSITION}[a-zA-Z_./][\w./-]*`, name: 'entity.name.function' },
]

/** Literal specifiers keep the grammars split into per-language chunks by every bundler. */
export const grammarLoaders: Record<string, GrammarLoader> = {
  assembly: () => load(import('microlighter/grammars/assembly.js')),
  astro: () => load(import('microlighter/grammars/astro.js')),
  bash: async () => {
    const grammar = await load(import('microlighter/grammars/bash.js'))

    return grammar && { ...grammar, patterns: [...grammar.patterns, ...bashPatterns] }
  },
  c: () => load(import('microlighter/grammars/c.js')),
  cpp: () => load(import('microlighter/grammars/cpp.js')),
  csharp: () => load(import('microlighter/grammars/csharp.js')),
  css: () => load(import('microlighter/grammars/css.js')),
  dart: () => load(import('microlighter/grammars/dart.js')),
  dockerfile: () => load(import('microlighter/grammars/dockerfile.js')),
  elixir: () => load(import('microlighter/grammars/elixir.js')),
  diff: () => load(import('microlighter/grammars/git-diff.js')),
  go: () => load(import('microlighter/grammars/go.js')),
  graphql: () => load(import('microlighter/grammars/graphql.js')),
  heex: () => load(import('microlighter/grammars/heex.js')),
  html: () => load(import('microlighter/grammars/html.js')),
  ini: () => load(import('microlighter/grammars/ini.js')),
  java: () => load(import('microlighter/grammars/java.js')),
  javascript: () => load(import('microlighter/grammars/javascript.js')),
  json: () => load(import('microlighter/grammars/json.js')),
  kotlin: () => load(import('microlighter/grammars/kotlin.js')),
  lua: () => load(import('microlighter/grammars/lua.js')),
  markdown: () => load(import('microlighter/grammars/markdown.js')),
  nginx: () => load(import('microlighter/grammars/nginx.js')),
  'objective-c': () => load(import('microlighter/grammars/objective-c.js')),
  perl: () => load(import('microlighter/grammars/perl.js')),
  php: () => load(import('microlighter/grammars/php.js')),
  powershell: () => load(import('microlighter/grammars/powershell.js')),
  python: () => load(import('microlighter/grammars/python.js')),
  r: () => load(import('microlighter/grammars/r.js')),
  ruby: () => load(import('microlighter/grammars/ruby.js')),
  rust: () => load(import('microlighter/grammars/rust.js')),
  scss: () => load(import('microlighter/grammars/scss.js')),
  sql: () => load(import('microlighter/grammars/sql.js')),
  svelte: () => load(import('microlighter/grammars/svelte.js')),
  swift: () => load(import('microlighter/grammars/swift.js')),
  toml: () => load(import('microlighter/grammars/toml.js')),
  tsx: () => load(import('microlighter/grammars/tsx.js')),
  typescript: () => load(import('microlighter/grammars/typescript.js')),
  vue: () => load(import('microlighter/grammars/vue.js')),
  yaml: () => load(import('microlighter/grammars/yaml.js')),
}

const loadGrammars = createGrammarLoader(
  (language) => grammarLoaders[language]?.() ?? Promise.resolve(null),
)

type Grammars = Awaited<ReturnType<typeof loadGrammars>>

type BlockRanges = Map<string, Range[]>

type BlockEntry = {
  language: string
  node: Text
  text: string
  ranges: BlockRanges
}

const highlights = new Map<string, Highlight>()
const blocks = new Map<HTMLElement, BlockEntry>()
const regexes = new Map<string, RegExp>()

const noMatch: MatchOffsets = { indices: [[Infinity, Infinity]] as MatchIndices }

const getCategory = (scope: string): string | undefined => {
  const parts = scope.split('.')
  const [first, second, third] = parts
  const last = parts.at(-1) as string

  if (first === 'markup' && ['quote', 'inserted', 'deleted', 'raw'].includes(second)) {
    return second
  }

  if (first === 'entity' && second === 'name') {
    return third
  }

  if (scope.startsWith('constant.character.entity')) {
    return 'character-entity'
  }

  if (parts.includes('numeric')) {
    return 'numeric'
  }

  if (scope.startsWith('support.type.property-name')) {
    return 'property'
  }

  if (parts.includes('attribute-value')) {
    return 'attribute-value'
  }

  if (scope.startsWith('string.other.link')) {
    return 'link'
  }

  if (
    [
      'doctype',
      'at-rule',
      'important',
      'regexp',
      'boolean',
      'symbol',
      'operator',
      'attribute-name',
    ].includes(last)
  ) {
    return last
  }

  if (
    [
      'comment',
      'string',
      'constant',
      'storage',
      'keyword',
      'variable',
      'punctuation',
      'entity',
      'support',
    ].includes(first)
  ) {
    return first
  }
}

const addRange = (ranges: BlockRanges, node: Text, start: number, end: number, scope: string) => {
  const category = getCategory(scope)

  if (!category || start === end) {
    return
  }

  const range = new Range()
  range.setStart(node, start)
  range.setEnd(node, end)

  let group = ranges.get(category)

  if (!group) {
    group = []
    ranges.set(category, group)
  }

  group.push(range)
}

const addCaptures = (
  ranges: BlockRanges,
  node: Text,
  match: Match,
  captures: GrammarCaptures = {},
) => {
  Object.entries(captures).forEach(([index, capture]) => {
    const offsets = match.indices[+index]

    if (offsets) {
      addRange(ranges, node, offsets[0], offsets[1], capture.name)
    }
  })
}

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const expandEnd = (pattern: string, beginMatch: Match) =>
  pattern.replace(/\\(\d+)/g, (reference, index: string) => {
    const capture = beginMatch[Number(index)]

    return capture === undefined ? reference : escapeRegex(capture)
  })

const getRules = (rule: GrammarRule | GrammarRule[] | undefined): GrammarRule[] => {
  if (!rule) {
    return []
  }

  if (Array.isArray(rule)) {
    return rule
  }

  if (rule.match || rule.begin || rule.include) {
    return [rule]
  }

  return rule.patterns || []
}

const tokenizeBlock = (
  codeBlock: HTMLElement,
  grammar: Grammar,
  grammars: Grammars,
): { node: Text; ranges: BlockRanges } | undefined => {
  codeBlock.normalize()

  const node = codeBlock.firstChild

  if (node?.nodeType !== Node.TEXT_NODE || node.nextSibling) {
    return undefined
  }

  const text = node as Text
  const ranges: BlockRanges = new Map()
  const matches = new Map<string, MatchOffsets>()

  const exec = (pattern: string, start: number, end: number): Match | null => {
    let match = matches.get(pattern)

    if (!match || match.indices[0][0] < start) {
      let regex = regexes.get(pattern)

      if (!regex) {
        regex = new RegExp(pattern, 'dgm')
        regexes.set(pattern, regex)
      }

      regex.lastIndex = start
      match = (regex.exec(text.data) as Match | null) || noMatch
      matches.set(pattern, match)
    }

    return match.indices[0][0] < end && match.indices[0][1] <= end ? (match as Match) : null
  }

  const resolveInclude = (include: string, grammar: Grammar, baseGrammar: Grammar) => {
    if (include === '$self') {
      return { grammar, rules: grammar.patterns }
    }

    if (include === '$base') {
      return { grammar: baseGrammar, rules: baseGrammar.patterns }
    }

    if (include[0] === '#') {
      return { grammar, rules: getRules(grammar.repository?.[include.slice(1)]) }
    }

    const [scopeName, repositoryName] = include.split('#')
    const includedGrammar = grammars.scopes.get(scopeName)

    if (!includedGrammar) {
      return null
    }

    return {
      grammar: includedGrammar,
      rules: repositoryName
        ? getRules(includedGrammar.repository?.[repositoryName])
        : includedGrammar.patterns,
    }
  }

  const expandRules = (
    rules: GrammarRule[],
    grammar: Grammar,
    baseGrammar: Grammar,
    activeIncludes: Set<string> = new Set(),
  ) => {
    const expanded: RuleContext[] = []

    rules.forEach((rule) => {
      if (rule.include) {
        const includeKey = `${grammar.scopeName}:${rule.include}`

        if (activeIncludes.has(includeKey)) {
          return
        }

        const included = resolveInclude(rule.include, grammar, baseGrammar)

        if (!included) {
          return
        }

        const nestedIncludes = new Set(activeIncludes)
        nestedIncludes.add(includeKey)
        expanded.push(...expandRules(included.rules, included.grammar, baseGrammar, nestedIncludes))

        return
      }

      if (rule.match || (rule.begin && rule.end)) {
        expanded.push({ grammar, rule })
      }
    })

    return expanded
  }

  const nextRule = (
    contexts: RuleContext[],
    start: number,
    end: number,
  ): (RuleContext & { match: Match }) | null => {
    let winner: (RuleContext & { match: Match }) | null = null

    contexts.forEach((context) => {
      const pattern = (context.rule.match || context.rule.begin) as string
      const match = exec(pattern, start, end)

      if (!match) {
        return
      }

      if (!winner || match.indices[0][0] < winner.match.indices[0][0]) {
        winner = { ...context, match }
      }
    })

    return winner
  }

  const scanRegion = (
    rules: GrammarRule[],
    start: number,
    end: number,
    grammar: Grammar,
    baseGrammar: Grammar = grammar,
    closing: { pattern: string; applyEndPatternLast?: boolean } | null = null,
  ) => {
    const contexts = expandRules(rules, grammar, baseGrammar)
    let cursor = start

    while (cursor < end) {
      const candidate = nextRule(contexts, cursor, end)
      const endMatch = closing ? exec(closing.pattern, cursor, end) : null
      const candidateStart = candidate?.match.indices[0][0] ?? Infinity
      const endStart = endMatch?.indices[0][0] ?? Infinity

      if (
        endMatch &&
        (endStart < candidateStart ||
          (endStart === candidateStart && !closing?.applyEndPatternLast))
      ) {
        return { contentEnd: endStart, end: endMatch.indices[0][1], match: endMatch }
      }

      if (!candidate) {
        return { contentEnd: end, end, match: null }
      }

      const { rule, match, grammar: ruleGrammar } = candidate

      if (rule.match) {
        if (rule.name) {
          addRange(ranges, text, match.indices[0][0], match.indices[0][1], rule.name)
        }

        addCaptures(ranges, text, match, rule.captures)
        cursor = match.indices[0][1] > cursor ? match.indices[0][1] : cursor + 1

        continue
      }

      const nested = scanRegion(
        rule.patterns || [],
        match.indices[0][1],
        end,
        ruleGrammar,
        baseGrammar,
        {
          pattern: expandEnd(rule.end as string, match),
          applyEndPatternLast: rule.applyEndPatternLast,
        },
      )

      if (rule.name) {
        addRange(ranges, text, match.indices[0][0], nested.end, rule.name)
      }

      if (rule.contentName) {
        addRange(ranges, text, match.indices[0][1], nested.contentEnd, rule.contentName)
      }

      addCaptures(ranges, text, match, rule.beginCaptures || rule.captures)

      if (nested.match) {
        addCaptures(ranges, text, nested.match, rule.endCaptures || rule.captures)
      }

      cursor = nested.end > cursor ? nested.end : cursor + 1
    }

    return { contentEnd: end, end, match: null }
  }

  scanRegion(grammar.patterns, 0, text.data.length, grammar)

  return { node: text, ranges }
}

const addBlockRanges = (ranges: BlockRanges) => {
  for (const [category, group] of ranges) {
    let highlight = highlights.get(category)

    if (!highlight) {
      highlight = new Highlight()
      highlights.set(category, highlight)
    }

    for (const range of group) {
      highlight.add(range)
    }

    CSS.highlights.set(category, highlight)
  }
}

const removeBlock = (codeBlock: HTMLElement) => {
  const entry = blocks.get(codeBlock)

  if (!entry) {
    return
  }

  blocks.delete(codeBlock)

  for (const [category, group] of entry.ranges) {
    const highlight = highlights.get(category)

    if (!highlight) {
      continue
    }

    for (const range of group) {
      highlight.delete(range)
    }

    if (highlight.size === 0) {
      highlights.delete(category)

      if (CSS.highlights.get(category) === highlight) {
        CSS.highlights.delete(category)
      }
    }
  }
}

const updateBlock = (
  codeBlock: HTMLElement,
  rawLanguage: string,
  languageAliases: Record<string, string> | undefined,
  grammars: Grammars,
) => {
  const language = normalizeLanguage(rawLanguage, languageAliases)
  const existing = blocks.get(codeBlock)

  if (
    existing &&
    existing.language === language &&
    codeBlock.firstChild === existing.node &&
    existing.node.nextSibling === null &&
    existing.node.data === existing.text
  ) {
    return
  }

  const grammar = grammars.languages[language]

  if (!grammar) {
    removeBlock(codeBlock)
    return
  }

  removeBlock(codeBlock)

  const tokenized = tokenizeBlock(codeBlock, grammar, grammars)

  if (!tokenized) {
    return
  }

  blocks.set(codeBlock, {
    language,
    node: tokenized.node,
    text: tokenized.node.data,
    ranges: tokenized.ranges,
  })
  addBlockRanges(tokenized.ranges)
}

const updateBlocks = async (
  elements: readonly HTMLElement[],
  languageAliases?: Record<string, string>,
): Promise<HTMLElement[]> => {
  const targets = [...new Set(elements)]
  const languages = new Set<string>()

  for (const element of targets) {
    const rawLanguage = getLanguage(element)

    if (rawLanguage) {
      languages.add(normalizeLanguage(rawLanguage, languageAliases))
    } else {
      removeBlock(element)
    }
  }

  if (!languages.size) {
    return targets
  }

  const grammars = await loadGrammars([...languages])

  for (const element of targets) {
    const rawLanguage = getLanguage(element)

    if (rawLanguage) {
      updateBlock(element, rawLanguage, languageAliases, grammars)
    } else {
      removeBlock(element)
    }
  }

  return targets
}

export const highlightAll = async ({
  root = document,
  selector = 'pre > code',
  languageAliases,
}: HighlightAllOptions = {}): Promise<HTMLElement[]> => {
  const codeBlocks = ([...root.querySelectorAll(selector)] as HTMLElement[]).filter(getLanguage)
  await updateBlocks(codeBlocks, languageAliases)
  const scanned = new Set(codeBlocks)
  const scope = root as Node

  for (const element of blocks.keys()) {
    if (scanned.has(element)) {
      continue
    }

    if (root === document || scope.contains(element)) {
      removeBlock(element)
    }
  }

  return codeBlocks
}

export const highlightBlocks = (elements: Iterable<HTMLElement>): Promise<HTMLElement[]> =>
  updateBlocks([...elements])

export const clearBlocks = (elements: Iterable<HTMLElement>): void => {
  for (const element of elements) {
    removeBlock(element)
  }
}

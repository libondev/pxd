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
  'git-diff': () => load(import('microlighter/grammars/git-diff.js')),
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

// Retained between scans so stale ranges are removed before replacements are created.
const highlights = new Map<string, Highlight>()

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

const addRange = (node: Text, start: number, end: number, scope: string) => {
  const category = getCategory(scope)

  if (!category || start === end) {
    return
  }

  const range = new Range()
  range.setStart(node, start)
  range.setEnd(node, end)

  let ranges = highlights.get(category)

  if (!ranges) {
    ranges = new Highlight()
    highlights.set(category, ranges)
  }

  ranges.add(range)
}

const addCaptures = (node: Text, match: Match, captures: GrammarCaptures = {}) => {
  Object.entries(captures).forEach(([index, capture]) => {
    const offsets = match.indices[+index]

    if (offsets) {
      addRange(node, offsets[0], offsets[1], capture.name)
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

export const highlightAll = async ({
  root = document,
  selector = 'pre > code',
  languageAliases,
}: HighlightAllOptions = {}): Promise<HTMLElement[]> => {
  const codeBlocks = ([...root.querySelectorAll(selector)] as HTMLElement[]).filter(getLanguage)
  const languages = codeBlocks.map((codeBlock) =>
    normalizeLanguage(getLanguage(codeBlock), languageAliases),
  )
  const grammars = await loadGrammars(languages)
  const regexes = new Map<string, RegExp>()
  let matches = new Map<string, MatchOffsets>()

  highlights.forEach((ranges, category) => {
    if (CSS.highlights.get(category) === ranges) {
      CSS.highlights.delete(category)
    }

    ranges.clear()
  })

  const exec = (pattern: string, node: Text, start: number, end: number): Match | null => {
    let match = matches.get(pattern)

    if (!match || match.indices[0][0] < start) {
      let regex = regexes.get(pattern)

      if (!regex) {
        regex = new RegExp(pattern, 'dgm')
        regexes.set(pattern, regex)
      }

      regex.lastIndex = start
      match = (regex.exec(node.data) as Match | null) || noMatch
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
    node: Text,
    contexts: RuleContext[],
    start: number,
    end: number,
  ): (RuleContext & { match: Match }) | null => {
    let winner: (RuleContext & { match: Match }) | null = null

    contexts.forEach((context) => {
      const pattern = (context.rule.match || context.rule.begin) as string
      const match = exec(pattern, node, start, end)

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
    node: Text,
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
      const candidate = nextRule(node, contexts, cursor, end)
      const endMatch = closing ? exec(closing.pattern, node, cursor, end) : null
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
          addRange(node, match.indices[0][0], match.indices[0][1], rule.name)
        }

        addCaptures(node, match, rule.captures)
        cursor = match.indices[0][1] > cursor ? match.indices[0][1] : cursor + 1

        continue
      }

      const nested = scanRegion(
        node,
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
        addRange(node, match.indices[0][0], nested.end, rule.name)
      }

      if (rule.contentName) {
        addRange(node, match.indices[0][1], nested.contentEnd, rule.contentName)
      }

      addCaptures(node, match, rule.beginCaptures || rule.captures)

      if (nested.match) {
        addCaptures(node, nested.match, rule.endCaptures || rule.captures)
      }

      cursor = nested.end > cursor ? nested.end : cursor + 1
    }

    return { contentEnd: end, end, match: null }
  }

  codeBlocks.forEach((codeBlock, index) => {
    const grammar = grammars.languages[languages[index]]

    if (!grammar) {
      return
    }

    codeBlock.normalize()

    const node = codeBlock.firstChild

    if (node?.nodeType !== Node.TEXT_NODE || node.nextSibling) {
      return
    }

    matches = new Map()

    scanRegion(node as Text, grammar.patterns, 0, (node as Text).data.length, grammar)
  })

  highlights.forEach((ranges, category) => {
    if (ranges.size) {
      CSS.highlights.set(category, ranges)
    }
  })

  return codeBlocks
}

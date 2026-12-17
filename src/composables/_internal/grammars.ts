import type { Grammar } from 'microlighter'

type GrammarLoader = () => Promise<Grammar | null>

const load = (module: Promise<{ default: Grammar }>): Promise<Grammar | null> =>
  module.then(({ default: grammar }) => grammar).catch(() => null)

/** Literal specifiers keep the grammars split into per-language chunks by every bundler. */
export const grammarLoaders: Record<string, GrammarLoader> = {
  assembly: () => load(import('microlighter/grammars/assembly.js')),
  astro: () => load(import('microlighter/grammars/astro.js')),
  bash: () => load(import('microlighter/grammars/bash.js')),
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

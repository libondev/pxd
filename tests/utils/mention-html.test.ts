import { describe, expect, it } from 'vite-plus/test'
import {
  createMentionElement,
  escapePlainTextAsHtml,
  getMentionData,
  getMentionLabel,
  mentionHtmlToText,
  normalizeMentionCaretAnchors,
  parseMentionHtml,
  queryMentionElements,
  sanitizeMentionClipboardHtml,
  serializeMentionHtml,
  setMentionEditorContent,
} from '../../src/utils/mention-html'

const ZWSP = '\u200B'

/**
 * The caret anchor (\\u200B) is a load-bearing invariant, not a cosmetic detail.
 *
 * A collapsed selection sitting immediately after a `contenteditable="false"`
 * element is not representable. Chrome on Android resolves such a selection
 * *into* that element; the IME then finds no editable context and hides the soft
 * keyboard, while the editor stays focused. Desktop Blink keeps the position, so
 * this never reproduces there and desktop tests cannot catch it.
 *
 * Giving every chip a zero-width space to its right keeps the caret inside a real
 * text node. The character is stripped on serialize, so it never reaches the
 * public HTML, the v-model or the server.
 */
/** Chips with no editable text node on their right — the failure list is the message. */
function unanchoredChips(root: HTMLElement): string[] {
  return queryMentionElements(root)
    .filter((chip) => {
      const next = chip.nextSibling
      return !next || next.nodeType !== Node.TEXT_NODE || !(next.textContent ?? '').includes(ZWSP)
    })
    .map((chip) => chip.outerHTML)
}

function expectAnchorInvariant(root: HTMLElement) {
  expect(unanchoredChips(root)).toEqual([])
}

function build(html: string): HTMLElement {
  const root = document.createElement('div')
  root.setAttribute('contenteditable', 'true')
  setMentionEditorContent(root, html)
  return root
}

describe('mention-html public contract', () => {
  const roundTrips = [
    'Hello <mention key="1">Alice</mention>',
    'Hello <mention key="1">Alice</mention>tail',
    'head <mention key="1">A</mention>mid <mention key="2">B</mention>tail',
    '<mention key="1">A</mention><mention key="2">B</mention>',
    'first\nsecond',
    'first<mention key="1">A</mention>\nsecond',
    'first<mention key="review" trigger="/">review</mention>\nsecond',
    'first<mention key="cmd" trigger="/" data-type="command">cmd</mention>tail',
    '<mention key="u1" data-type="user" data-source="team">Alice</mention>',
    'plain text only',
  ]

  for (const html of roundTrips) {
    it('round-trips ' + JSON.stringify(html), () => {
      const out = serializeMentionHtml(build(html))
      expect(out).toBe(html)
      // Re-parsing the serialized value must be a fixed point.
      expect(serializeMentionHtml(build(out))).toBe(out)
    })
  }

  it('never leaks the caret anchor into the public HTML', () => {
    for (const html of roundTrips) {
      expect(serializeMentionHtml(build(html))).not.toContain(ZWSP)
    }
  })

  it('normalizes NBSP glue back to a plain space', () => {
    const root = document.createElement('div')
    root.setAttribute('contenteditable', 'true')
    root.innerHTML = 'a\u00A0b'
    expect(serializeMentionHtml(root)).toBe('a b')
  })

  it('escapes label and key text', () => {
    const root = document.createElement('div')
    root.setAttribute('contenteditable', 'true')
    const chip = document.createElement('mention')
    chip.setAttribute('key', 'a"b&c')
    chip.setAttribute('contenteditable', 'false')
    chip.textContent = '@<script>'
    root.appendChild(chip)

    const out = serializeMentionHtml(root)
    expect(out).toBe('<mention key="a&quot;b&amp;c">&lt;script&gt;</mention>')
  })

  it('keeps the newline as a real break followed by the caret anchor', () => {
    const root = build('a\n')
    expect(root.childNodes).toHaveLength(3)
    expect(root.childNodes[1]?.nodeName).toBe('BR')
    expect(root.lastChild?.nodeType).toBe(Node.TEXT_NODE)
    expect(root.lastChild?.textContent).toBe(ZWSP)
    expect(serializeMentionHtml(root)).toBe('a\n')
  })

  it('keeps a non-collapsed selection when replacing a trailing placeholder', () => {
    const root = document.createElement('div')
    root.setAttribute('contenteditable', 'true')
    root.append(
      document.createTextNode('a'),
      document.createTextNode('b'),
      document.createElement('br'),
    )
    const range = document.createRange()
    range.setStart(root.childNodes[0]!, 0)
    range.setEnd(root.childNodes[1]!, 1)
    const selection = getSelection()!
    selection.removeAllRanges()
    selection.addRange(range)

    normalizeMentionCaretAnchors(root)
    expect(selection.isCollapsed).toBe(false)
    expect(root.lastChild?.textContent).toBe(ZWSP)
  })

  it('gives an empty editor a caret anchor so it keeps a line box', () => {
    const root = build('')
    expect(root.childNodes.length).toBe(1)
    expect(root.firstChild?.nodeType).toBe(Node.TEXT_NODE)
    expect(root.firstChild?.textContent).toBe(ZWSP)
    expect(root.querySelector('br')).toBeNull()
    expect(serializeMentionHtml(root)).toBe('')
  })
})

describe('caret anchor invariant', () => {
  it('anchors a chip at the end of the content', () => {
    const root = build('Hello <mention key="1">A</mention>')
    expectAnchorInvariant(root)
    const next = root.querySelector('mention')!.nextSibling as Text
    expect(next.textContent).toBe(ZWSP)
  })

  it('merges the anchor into the following text instead of splitting it', () => {
    const root = build('Hello <mention key="1">A</mention>tail')
    const textNodes = Array.from(root.childNodes).filter((n) => n.nodeType === Node.TEXT_NODE)
    expect(textNodes).toHaveLength(2)
    expect(textNodes[1].textContent).toBe(ZWSP + 'tail')
  })

  it('anchors adjacent chips so a caret can sit between them', () => {
    const root = build('<mention key="1">A</mention><mention key="2">B</mention>')
    expectAnchorInvariant(root)
    const between = root.querySelector('mention')!.nextSibling as Text
    expect(between.textContent).toBe(ZWSP)
  })

  it('keeps text on both sides of a chip in one node each', () => {
    const root = build('head <mention key="1">A</mention> tail')
    const textNodes = Array.from(root.childNodes).filter((n) => n.nodeType === Node.TEXT_NODE)
    expect(textNodes.map((n) => n.textContent)).toEqual(['head ', ZWSP + ' tail'])
  })
})

/**
 * Nothing in this component creates block elements, but pressing Enter makes the
 * browser wrap the content in them, so the serializer has to understand them.
 * These are the shapes Blink produces for a plain `contenteditable` div.
 */
describe('block content created by pressing Enter', () => {
  const shapes: [string, string][] = [
    ['a<div>b</div>', 'a\nb'],
    ['<div>a</div><div>b</div>', 'a\nb'],
    ['Hello<div><br></div>', 'Hello\n'],
    ['<div>a</div><div><br></div>', 'a\n'],
    ['<div><br></div><div>a</div>', '\na'],
    ['a<br>b', 'a\nb'],
    ['a<br><br>b', 'a\n\nb'],
    ['a<div>b<div>c</div></div>', 'a\nb\nc'],
  ]

  for (const [dom, expected] of shapes) {
    it('serializes ' + JSON.stringify(dom), () => {
      const root = document.createElement('div')
      root.setAttribute('contenteditable', 'true')
      root.innerHTML = dom
      expect(serializeMentionHtml(root)).toBe(expected)
    })
  }

  it('round-trips a value that ends on a line break', () => {
    expect(serializeMentionHtml(build('a\n'))).toBe('a\n')
    expect(serializeMentionHtml(build('a\n\nb'))).toBe('a\n\nb')
  })

  it('normalizes a lone line break to an empty value', () => {
    // A lone <br> is the DOM's way of spelling one empty line, so "" and
    // "\n" are the same value. The empty form is the one the contract publishes.
    expect(serializeMentionHtml(build('\n'))).toBe('')
    expect(serializeMentionHtml(build(''))).toBe('')
  })

  it('serializes a chip that Enter pushed into a block', () => {
    const root = document.createElement('div')
    root.setAttribute('contenteditable', 'true')
    root.innerHTML =
      'a<div>z<mention contenteditable="false" class="pxd-mention--chip">@Alice</mention></div>'
    expect(serializeMentionHtml(root)).toBe('a\nz<mention key="">Alice</mention>')
  })

  it('finds chips nested inside blocks, not only direct children', () => {
    const root = document.createElement('div')
    root.setAttribute('contenteditable', 'true')
    root.innerHTML = '<div><mention contenteditable="false">@Alice</mention>\u200Btail</div>'
    expect(queryMentionElements(root)).toHaveLength(1)
  })
})

describe('block line model', () => {
  function fromDom(html: string): string {
    const root = document.createElement('div')
    root.setAttribute('contenteditable', 'true')
    root.innerHTML = html
    return serializeMentionHtml(root)
  }

  it('keeps the empty line a second Enter opened', () => {
    // An empty block's <br> is that line, not a break after it.
    expect(fromDom('a<div><br></div><div>b</div>')).toBe('a\n\nb')
    expect(fromDom('a<div><br></div>')).toBe('a\n')
    expect(fromDom('<div>a</div><div><br></div>')).toBe('a\n')
  })

  it('keeps a blank paragraph, which carries no <br> at all', () => {
    expect(fromDom('<p>a</p><p></p><p>b</p>')).toBe('a\n\nb')
    expect(fromDom('<div>a</div><div></div><div>b</div>')).toBe('a\n\nb')
  })

  it('reads the wider set of block tags as line boundaries', () => {
    expect(fromDom('<section>a</section><blockquote>b</blockquote><h2>c</h2>')).toBe('a\nb\nc')
  })

  it('reads pasted html exactly the way the public parser does', () => {
    const samples = [
      '<div>one</div><div>two</div>',
      '<div>one</div><div><br></div><div>two</div>',
      '<p>one</p><p></p><p>two</p>',
      '<div>one</div>\n<div>two</div>',
      'one<br><br>two',
      '<section>one</section><blockquote>two</blockquote>',
      '<div>one<div>two</div></div>',
      '<div>see <a href="https://example.com/a">example</a></div>',
    ]

    for (const html of samples) {
      const host = document.createElement('div')
      host.appendChild(sanitizeMentionClipboardHtml(html))
      expect(serializeMentionHtml(host)).toBe(mentionHtmlToText(html))
    }
  })
})

describe('chip element and clipboard sanitizing', () => {
  it('creates a non-editable chip carrying its key', () => {
    const chip = createMentionElement('u1', 'Alice')
    expect(chip.tagName).toBe('MENTION')
    expect(chip.getAttribute('key')).toBe('u1')
    expect(chip.getAttribute('contenteditable')).toBe('false')
    expect(chip.getAttribute('title')).toBe('Alice')
    expect(getMentionLabel(chip)).toBe('Alice')
  })

  it('keeps a non-default trigger out of the attributes only when it is @', () => {
    const at = createMentionElement('u1', 'Alice', '@')
    expect(at.getAttribute('trigger')).toBeNull()
    expect(at.textContent).toBe('@Alice')

    const slash = createMentionElement('review', 'review', '/')
    expect(slash.getAttribute('trigger')).toBe('/')
    expect(slash.textContent).toBe('/review')
    expect(getMentionLabel(slash)).toBe('review')
  })

  it('keeps the metadata a chip carries out of its label', () => {
    const chip = createMentionElement('cmd', 'cmd', '/', { type: 'command' })
    const prefix = document.createElement('span')
    prefix.setAttribute('data-mention-prefix', '')
    prefix.textContent = 'ICON'
    chip.prepend(prefix)

    expect(chip.getAttribute('data-type')).toBe('command')
    expect(getMentionData(chip)).toEqual({ type: 'command' })
    expect(getMentionLabel(chip)).toBe('cmd')
    expect(chip.textContent).toBe('ICON/cmd')
  })

  it('serializes metadata and escapes it like any other attribute value', () => {
    const root = document.createElement('div')
    root.appendChild(createMentionElement('u1', 'Alice', '@', { type: 'user', note: 'a"b' }))

    expect(serializeMentionHtml(root)).toBe(
      '<mention key="u1" data-type="user" data-note="a&quot;b">Alice</mention>',
    )
  })

  it('keeps the metadata of a pasted chip', () => {
    const host = document.createElement('div')
    host.appendChild(
      sanitizeMentionClipboardHtml(
        '<mention key="cmd" trigger="/" data-type="skill">cmd</mention>',
      ),
    )

    const chip = host.querySelector<HTMLElement>('mention')!
    expect(getMentionData(chip)).toEqual({ type: 'skill' })
    expect(serializeMentionHtml(host)).toBe(
      '<mention key="cmd" trigger="/" data-type="skill">cmd</mention>',
    )
  })

  it('serializes a non-default trigger into the public value', () => {
    const root = document.createElement('div')
    root.appendChild(createMentionElement('review', 'review', '/'))
    expect(serializeMentionHtml(root)).toBe('<mention key="review" trigger="/">review</mention>')
  })

  it('keeps the trigger of a pasted chip', () => {
    const host = document.createElement('div')
    host.appendChild(
      sanitizeMentionClipboardHtml('<mention key="review" trigger="/">review</mention>'),
    )

    expect(host.querySelector('mention')!.getAttribute('trigger')).toBe('/')
    expect(host.querySelector('mention')!.getAttribute('title')).toBe('review')
    expect(host.querySelector('mention')!.textContent).toBe('/review')
  })

  it('keeps legal chips and strips everything else from pasted html', () => {
    const fragment = sanitizeMentionClipboardHtml(
      '<b onclick="x()">bold</b><mention key="1">Alice</mention><script>bad()</' +
        'script><img src=x onerror=1>',
    )
    const host = document.createElement('div')
    host.appendChild(fragment)

    expect(host.querySelector('b')).toBeNull()
    expect(host.querySelector('img')).toBeNull()
    expect(host.querySelector('script')).toBeNull()
    expect(host.querySelectorAll('mention')).toHaveLength(1)
    expectAnchorInvariant(host)
  })

  it('drops a chip that has no key', () => {
    const host = document.createElement('div')
    host.appendChild(
      sanitizeMentionClipboardHtml('<mention>Alice</mention><mention key="2">Bob</mention>'),
    )
    expect(host.querySelectorAll('mention')).toHaveLength(1)
    expect(host.querySelector('mention')!.getAttribute('key')).toBe('2')
  })

  it('turns pasted newlines into <br> and keeps the invariant', () => {
    const host = document.createElement('div')
    host.appendChild(sanitizeMentionClipboardHtml('one\ntwo <mention key="1">A</mention>'))
    expect(host.querySelector('br')).not.toBeNull()
    expectAnchorInvariant(host)
  })

  it('keeps one <br> per pasted CRLF line break', () => {
    const host = document.createElement('div')
    host.appendChild(sanitizeMentionClipboardHtml(escapePlainTextAsHtml('one\r\n\r\ntwo')))
    expect(host.querySelectorAll('br')).toHaveLength(2)
  })

  it('reads pasted blocks as the line breaks they stand for', () => {
    const host = document.createElement('div')
    host.appendChild(sanitizeMentionClipboardHtml('<div>one</div><div>two</div>'))
    expect(host.querySelectorAll('br')).toHaveLength(1)
  })

  it('keeps the address of a pasted link instead of its anchor text', () => {
    const host = document.createElement('div')
    host.appendChild(
      sanitizeMentionClipboardHtml(
        '<meta charset="utf-8"><a href="https://example.com/releases/tag/v1.2.3">Release 1.2.3 · example</a>',
      ),
    )

    expect(host.querySelector('a')).toBeNull()
    expect(serializeMentionHtml(host)).toBe('https://example.com/releases/tag/v1.2.3')
  })

  it('keeps the anchor text of a link that carries no absolute address', () => {
    const host = document.createElement('div')
    host.appendChild(sanitizeMentionClipboardHtml('<a href="/releases">release notes</a>'))

    expect(serializeMentionHtml(host)).toBe('release notes')
  })
})

describe('public mention-html utils', () => {
  it('parses the public contract into a flat token list', () => {
    expect(parseMentionHtml('')).toEqual([])

    expect(parseMentionHtml('Hi <mention key="1">Alice</mention>!')).toEqual([
      { type: 'text', text: 'Hi ' },
      { type: 'mention', key: '1', label: 'Alice', trigger: '@' },
      { type: 'text', text: '!' },
    ])

    expect(parseMentionHtml('<mention key="review" trigger="/">review</mention>')).toEqual([
      { type: 'mention', key: 'review', label: 'review', trigger: '/' },
    ])
  })

  it('reads blocks and <br> as newlines, matching the serializer', () => {
    expect(parseMentionHtml('a<br>b')).toEqual([{ type: 'text', text: 'a\nb' }])
    expect(parseMentionHtml('a<div>b</div>')).toEqual([{ type: 'text', text: 'a\nb' }])
  })

  it('reads a link as its address, matching the paste sanitizer', () => {
    expect(parseMentionHtml('<a href="https://example.com">Example</a>')).toEqual([
      { type: 'text', text: 'https://example.com' },
    ])
  })

  it('renders chips as trigger+label and honors chipText', () => {
    expect(mentionHtmlToText('Ping <mention key="1">Alice</mention>')).toBe('Ping @Alice')
    expect(mentionHtmlToText('<mention key="review" trigger="/">review</mention>')).toBe('/review')

    expect(
      mentionHtmlToText('<mention key="1">Alice</mention>', {
        chipText: (mention) => `[${mention.label}#${mention.key}]`,
      }),
    ).toBe('[Alice#1]')
  })

  it('survives the html → text → refill round trip', () => {
    const values = [
      'Hello <mention key="1">Alice</mention>',
      '<mention key="review" trigger="/">review</mention>\nsecond line',
      'plain text &amp; &lt;tags&gt;',
      'first<mention key="1">A</mention>\nsecond',
    ]

    for (const html of values) {
      const text = mentionHtmlToText(html)
      const refilled = escapePlainTextAsHtml(text)

      // The editor normalizes <br> back to \n on serialize; the text form is what
      // has to agree with the model value.
      expect(mentionHtmlToText(serializeMentionHtml(build(refilled)))).toBe(text)
    }
  })

  it('escapes typed markup so the model re-parses as text', () => {
    const root = document.createElement('div')
    root.setAttribute('contenteditable', 'true')
    // A text node, the way the editor actually holds typed characters.
    root.appendChild(document.createTextNode('fish & chips <b>bold</b>'))
    expect(serializeMentionHtml(root)).toBe('fish &amp; chips &lt;b&gt;bold&lt;/b&gt;')
  })

  it('escapePlainTextAsHtml keeps markup inert and newlines as <br>', () => {
    expect(escapePlainTextAsHtml('a < b & c')).toBe('a &lt; b &amp; c')
    expect(escapePlainTextAsHtml('one\ntwo')).toBe('one<br>two')
    expect(escapePlainTextAsHtml('one\r\n\r\ntwo')).toBe('one<br><br>two')
  })
})

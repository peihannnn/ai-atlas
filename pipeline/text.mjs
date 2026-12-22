// Turns Wikipedia markup into plain sentences, keeping which companies each
// sentence links to and which news articles its footnotes cite.
const REF = /\u27e6(\d+)\u27e7/g

function dropBalanced(s, open, close, keep = () => '') {
  let out = '', depth = 0, start = 0
  for (let i = 0; i < s.length; i++) {
    if (s.startsWith(open, i)) { if (depth++ === 0) start = i; i += open.length - 1 }
    else if (depth && s.startsWith(close, i)) { i += close.length - 1; if (--depth === 0) out += keep(s.slice(start + open.length, i - close.length + 1)) }
    else if (depth === 0) out += s[i]
  }
  return out
}

const plain = (s) => s.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/'{2,}/g, '').replace(/\{\{[^{}]*\}\}/g, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()

function parseRef(body) {
  const field = (...names) => {
    for (const n of names) {
      const m = body.match(new RegExp(`\\|\\s*${n}\\s*=\\s*((?:\\[\\[[^\\]]*\\]\\]|\\{\\{[^{}]*\\}\\}|[^|{}])*)`, 'i'))
      if (m && plain(m[1])) return plain(m[1])
    }
    return ''
  }
  const url = (body.match(/\|\s*url\s*=\s*(https?:\/\/[^\s|}]+)/i) ?? body.match(/\[(https?:\/\/[^\s\]]+)/) ?? body.match(/(https?:\/\/[^\s|}<]+)/))?.[1] ?? ''
  if (!url) return null
  return { url, title: field('title'), publisher: field('work', 'newspaper', 'website', 'magazine', 'publisher', 'agency'), date: field('date') }
}

export function toSentences(wikitext) {
  let s = wikitext.replace(/<!--[\s\S]*?-->/g, '')
  s = s.split(/\n==\s*(?:References|Notes|External links|Further reading|See also|Footnotes|Bibliography)\s*==/i)[0]
  const refs = [], byName = new Map()
  const note = (body, name) => {
    const r = parseRef(body); if (!r) return ''
    refs.push(r); if (name) byName.set(name, refs.length - 1)
    return `\u27e6${refs.length - 1}\u27e7`
  }
  const nameOf = (attrs) => attrs.match(/name\s*=\s*"?([^"\/>]+?)"?\s*(?:\/|$|group)/i)?.[1]?.trim()
  s = s.replace(/<ref([^>\/]*)>([\s\S]*?)<\/ref>/gi, (_, attrs, body) => note(body, nameOf(attrs)))
  s = s.replace(/<ref([^>]*)\/>/gi, (_, attrs) => (byName.has(nameOf(attrs)) ? `\u27e6${byName.get(nameOf(attrs))}\u27e7` : ''))
  s = dropBalanced(s, '{|', '|}')
  s = s.replace(/\{\{\s*(?:nbsp|space|snd|spnd|spaced ndash)\s*\}\}/gi, ' ').replace(/\{\{\s*(?:US\$|USD|\$)\s*\|([^{}|]*)[^{}]*\}\}/gi, 'US$$$1').replace(/\{\{\s*(?:currency|convert|val|nowrap|lang\|[a-z-]+)\s*\|([^{}|]*)[^{}]*\}\}/gi, '$1').replace(/\{\{\s*(?:€|£|¥|Euro|GBP|JPY|CNY|RMB)\s*\|([^{}|]*)[^{}]*\}\}/gi, '$1')
  s = dropBalanced(s, '{{', '}}')
  s = dropBalanced(s, '[[', ']]', (inner) => {
    if (/^(File|Image|Category):/i.test(inner)) return ''
    const [target, label] = inner.split('|')
    return `\u2985${target.split('#')[0].trim()}\u2986${plain(label ?? target)}\u2987`
  })
  s = s.replace(/\[https?:\/\/\S+\s?([^\]]*)\]/g, '$1').replace(/<[^>]+>/g, '').replace(/'{2,}/g, '').replace(/&nbsp;/g, ' ').replace(/&ndash;/g, '–').replace(/&amp;/g, '&')

  const out = []
  let section = 'Introduction'
  for (const line of s.split('\n')) {
    const h = line.match(/^=+\s*(.*?)\s*=+\s*$/)
    if (h) { section = h[1].replace(REF, '').replace(/[\u2985\u2986\u2987]/g, ''); continue }
    const text = line.replace(/^[*#:;]+\s*/, '').trim()
    if (text.length < 30) continue
    const safe = text.replace(/\b(Inc|Corp|Co|Ltd|vs|Dr|Mr|Ms|Mrs|No|St|Jr|Sr|approx|est|U\.S|U\.K|D\. ?E|T|e\.g|i\.e|[A-Z])\.(?=\s)/g, '$1\u2024')
    for (const part of safe.split(/(?<=[.!?]["”']?(?:\s?\u27e6\d+\u27e7)*)\s+(?=["“\u2985]?[A-Z0-9])/)) {
      const links = [...part.matchAll(/\u2985([^\u2986]*)\u2986([^\u2987]*)\u2987/g)].map((m) => ({ target: m[1], label: m[2] }))
      const cited = [...part.matchAll(REF)].map((m) => refs[m[1]])
      const clean = part.replace(REF, '').replace(/\u2985[^\u2986]*\u2986/g, '').replace(/\u2987/g, '').replace(/[\u2985-\u2987]/g, '').replace(/\u2024/g, '.').replace(/\s*\(~?\$? ?in ?\)/g, '').replace(/\s+/g, ' ').replace(/\s+([,.;])/g, '$1').trim()
      if (clean.length > 30 && clean.length < 900) out.push({ text: clean, links, cited, section })
    }
  }
  return out
}

// Decides what a sentence says about two companies, from its wording.
// The two companies are swapped for the tokens «P» and «Q» first, and every
// other company for «X», so the rules only look at the words around them.
const NOT_DONE = /\b(reject\w*|terminat\w*|abandon\w*|blocked|fell through|in talks|talks (?:to|with|about)|consider\w*|attempt\w*|unsuccessful\w*|declin\w*|could|rumou?r\w*|collaps\w*|withdr\w*|fail\w*|cancel\w*|called off|proposed|bid|would have|not yet|denied|offered to|approached|interest in|planned|plans to|intention|intent to|intends|intending|negotiations|made an offer|may|might|was set to|exploring|seeking)\b/i
const G = (n) => `[^;]{0,${n}}?`
const r = (s) => new RegExp(s, 'i')
const VERB_INVEST = '(?:has |have |had |also |later |previously |jointly )*(?:invest(?:ed|s|ing)|led|co-led|leads|backed|backs|participated|contributed|committed)'

// Each rule reads "P does something to Q".
const RULES = [
  ['acquisition', r(`«P»(?:'s)?,?${G(45)}(?<!\\b(?:was|were|been|being|be|is) )\\b(?:acquired|acquires|bought|buys|purchased|completed (?:its |the )?(?:acquisition|purchase) of|(?:announced|closed|finalized) (?:its |the |an? )?(?:[^;]{0,20})?acquisition of|agreed to (?:acquire|buy|purchase)|acquisition of|to acquire)\\b(?! by)(?!${G(40)}\\b(?:stake|shares?|interest|license|chips?|GPUs?|rights|capacity|equity|assets|services|products?|technology|patents?|business|\\d+(?:\\.\\d+)?%|percent)\\b)${G(45)}«Q»(?!'s|’s| (?:shares|stock|chips|GPUs|technology|services))`)],
  ['acquisition', r(`«Q»${G(40)}\\b(?:was|were|been|being|be|is)?\\s?(?:acquired|bought|purchased|taken over) by${G(25)}«P»`)],
  ['acquisition', r(`(?:acquisition|purchase|takeover) of «Q» by${G(12)}«P»|«P»'s (?:acquisition|purchase|takeover) of${G(25)}«Q»`)],
  ['ownership', r(`«Q»${G(30)}\\b(?:is|was|became|operates as|as) (?:an? )?(?:[\\w-]+ ){0,4}(?:subsidiary|division|unit|arm|laboratory) of${G(12)}«P»`)],
  ['ownership', r(`«P»'s (?:[\\w-]+ ){0,3}(?:subsidiary|division|unit)${G(8)}«Q»|spun (?:off|out) (?:of|from) «P»${G(1)}|«Q»${G(40)}spun (?:off|out) (?:of|from)${G(12)}«P»`)],
  ['investment', r(`«P»${G(35)}\\b${VERB_INVEST}\\b${G(70)}\\b(?:in|into|of|for|round)\\b${G(35)}«Q»`)],
  ['investment', r(`«P»${G(60)}\\b(?:stake|shares|equity|investment|investor|shareholder|backer)s? (?:in|of)\\b${G(25)}«Q»`)],
  ['investment', r(`«Q»${G(160)}\\b(?:led by|co-led by|backed by|funded by|funding from|investment from|invested by|investments? (?:from|by)|raised${G(60)}from|participation (?:from|of|by)|(?:investors?|backers?|shareholders?|stakeholders?)(?: \\w+){0,3}? (?:such as|including|include[sd]?|like|are|were|is|was))\\b${G(170)}«P»`)],
  ['investment', r(`(?:led by|co-led by|backed by|funding from|investment from|investors (?:such as|including|include))\\b${G(90)}«P»${G(60)}\\b(?:in|into|for)\\b${G(20)}«Q»`)],
  ['supply', r(`«Q»${G(50)}\\b(?:uses?|used|using|runs? on|running on|trained (?:on|using|with)|hosted (?:on|by)|relie[sd] on|powered by|built on|purchased|bought|ordered|buys?|rent(?:s|ed)?|leas(?:es|ed))\\b${G(55)}«P»(?:'s)?${G(35)}\\b(?:chips?|GPUs?|TPUs?|H\\d{2,3}s?|A100s?|cloud|servers?|supercomputers?|data ?cent(?:er|re)s?|infrastructure|compute|comput\\w+ (?:power|capacity)|processors?|accelerators?|hardware|Azure|AWS|models?)\\b`)],
  ['supply', r(`«P»${G(45)}\\b(?:suppl(?:y|ies|ied)|provid(?:e|es|ed|ing)|sells?|sold|manufactur\\w+|produc(?:e|es|ed))\\b${G(60)}\\b(?:to|for|with)\\b${G(25)}«Q»|«Q»${G(30)}\\bcustomers?\\b${G(8)}\\bof\\b${G(10)}«P»|«P»${G(40)}\\bcustomers?,? (?:includ\\w+|such as|like|are|were)${G(90)}«Q»`)],
  ['people', r(`(?:former|ex-|previously (?:worked|employed)|formerly|left|departed|worked at|worked for|resigned from|alumni|veterans? of)\\b${G(70)}«P»${G(130)}(?:found\\w*|co-?found\\w*|joined|join|start\\w*|launch\\w*|hired|CEO)\\b${G(60)}«Q»`)],
  ['people', r(`«Q»${G(120)}(?:found\\w*|co-?found\\w*|established|hired|started|CEO)\\b${G(110)}(?:former|ex-|previously|formerly|left|worked at|worked for|alumni|veterans? of)\\b${G(70)}«P»`)],
]
// Words that show a sentence is about something else.
const SKIP = {
  investment: /\b(?:stake|shares)\b[^.]{0,40}\bfrom\b|\bsold\b/i,
  people: /\b(?:acquisition of|acquired|pre-seed|invest\w*|portfolio|raised|funding)\b/i,
  supply: /\b(?:su(?:ed|ing)|countersued|lawsuit|stake|theft|malicious|distill\w*|court|infring\w*|patent\w*|shares|databases|compete)\b/i,
  ownership: /\b(?:leader of|led|head of|headed|previously|formerly|served|former|initially)\b/i,
  acquisition: /\b(?:minority|Azure services)\b/i,
}
// "Sued «P», «X» and «Q»": two names side by side in a list are on the same side.
const SAME_LIST = /«[PQ]»(?:,? (?:and |or )?(?:«X»|[A-Z][\w.]*(?: [A-Z][\w.]*)*))*,?(?: and| or| as well as)? «[PQ]»/
// Rules where direction doesn't matter.
const EITHER_WAY = [
  ['legal', /\b(?:sued|sues|suing|lawsuits?|legal action|infring\w+|filed (?:a |an )?(?:[\w-]+ )?(?:complaint|suit)|injunction)\b/i, 110],
  ['partnership', /\b(?:partner(?:s|ed|ing|ship|ships)?|collaborat\w+|joint venture|alliance|teamed up|(?:signed|struck|reached|announced|entered)(?: \w+){0,4} (?:agreement|deal|contract)|(?:agreement|deal|contract) with|integrat(?:ed|es|ion) (?:with|into))\b/i, 90],
  ['rival', /\b(?:compet(?:e|es|ed|ing|itors?|ition)|rivals?|rival(?:ing|ed)|alternatives? to|outperform\w*)\b/i, 80],
]

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
export const wordRegex = (name) => new RegExp(`(?<![\\w-])${esc(name)}(?![\\w])`, 'g')

// mentions: [{ id, start, end }] for every company named in the sentence.
export function tokenise(text, mentions, p, q) {
  let out = '', at = 0
  for (const m of mentions) {
    out += text.slice(at, m.start) + (m.id === p ? '«P»' : m.id === q ? '«Q»' : '«X»')
    at = m.end
  }
  return out + text.slice(at)
}

// Returns { type, from, to } or null. `from` is the investor, buyer, owner,
// supplier or former employer; `to` is the other side.
export function classify(text, mentions, a, b, impliedSubject = null) {
  // "Valor Equity Partners" is a name, not a partnership. Same length, so positions hold.
  text = text.replace(/\bPartners\b/g, (m, at) => (/[A-Z][\w&.]* $/.test(text.slice(0, at)) ? 'P_______' : m))
  let sentence = tokenise(text, mentions, a, b)
  let flipped = tokenise(text, mentions, b, a)
  if (impliedSubject) {
    // "In 2023 the company acquired X": put the article's company in as subject.
    const name = impliedSubject === a ? ['«P»', '«Q»'] : ['«Q»', '«P»']
    const swap = (s, t) => (/\b(?:the (?:company|firm|startup|start-up|lab|group|corporation|fund|organi[sz]ation)|it|they)\b/i.test(s)
      ? s.replace(/\b(?:the (?:company|firm|startup|start-up|lab|group|corporation|fund|organi[sz]ation)|it|they)\b/i, t) : `${t} ${s}`)
    sentence = swap(sentence, name[0])
    flipped = swap(flipped, name[1])
  }
  for (const [type, rule] of RULES) {
    if (SKIP[type]?.test(text)) continue
    for (const [s, from, to] of [[sentence, a, b], [flipped, b, a]]) {
      const hit = s.match(rule)
      if (!hit) continue
      const around = s.slice(Math.max(0, hit.index - 40), hit.index + hit[0].length + 60)
      if (NOT_DONE.test(around)) return null
      // Another company between verb and object usually means it is the real subject.
      if (type === 'acquisition' && /«X»/.test(hit[0].replace(/(?:, |and )«X»/g, ''))) continue
      return { type, from, to }
    }
  }
  for (const [type, rule, reach] of EITHER_WAY) {
    const near = sentence.match(new RegExp(`«[PQ]»[^;]{0,${reach}}?${rule.source}[^;]{0,${reach}}?«[PQ]»|«[PQ]»[^;]{0,60}?«[PQ]»[^;]{0,45}?${rule.source}|${rule.source}[^;]{0,50}?«[PQ]»[^;]{0,60}?«[PQ]»`, 'i'))
    if (!near || !near[0].includes('«P»') || !near[0].includes('«Q»')) continue
    if (NOT_DONE.test(near[0])) return null
    if (SAME_LIST.test(sentence)) return null
    if (type === 'legal' && /\b(?:support\w*|amicus|both|co-defendant\w*)\b/i.test(sentence)) return null
    return { type, from: a, to: b }
  }
  return null
}

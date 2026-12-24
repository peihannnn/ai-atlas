// What we can say about one investment, from the records behind it. Reading a record is explore.js's job; this decides what goes beside what.
import { firstOf, readLink, sameAs, sourcesOf } from './explore.js'
import type { Atlas, EvidenceRecord } from './types.ts'

export interface Source { name: string; date: string | null; url: string; gives: string | null }
export interface Passage { key: string; date: string; kind: 'quotation' | 'note'; text: string; reported: boolean; sources: Source[] }
export interface RecordTab { key: string; date: string; kind: Passage['kind']; sameRound: boolean }
/** A sum of money, who states it, and which passage says so (its place in `passages`). We report figures; we have not checked them ourselves. */
export interface Figure { value: string; by: string; passage: number; reported: boolean }
export interface Proof {
  records: RecordTab[]
  /** The key of the record being read. */
  now: string
  date: string | null
  /** What the date is, when it is more or less than the date of the investment. */
  dateNote: string | null
  contribution: Figure & { condition: string | null } | null
  /** Why there is no contribution figure. It never means zero. */
  gap: { label: string; why: string } | null
  round: Figure | null
  valuation: Figure | null
  /** The record being read comes first, then any others about the same round. */
  passages: Passage[]
  /** How those records belong together, when there is more than one. */
  relation: string | null
  /** Dates of other records that look like this investment but may not be it. */
  unsure: string[]
}

interface Read { e: EvidenceRecord; key: string; date: string | null; dated: boolean; brief: string | null; order: number; stage: string | null; share: string; figures: { total: string | null; valuation: string | null } | null }
// "Undisclosed" is a claim about the investment, so the source has to say it. A source that only leaves the amount out makes it unavailable to us.
const SAYS_SO = /\b(?:undisclosed|unspecified) (?:amount|sum|investment|stake)\b|\bamount (?:was |is )?(?:not disclosed|undisclosed)\b/i
const WHY: Record<string, string> = {
  Undisclosed: 'The source names the round, not this investor’s part.',
  'See the passage': 'The source has a figure, but not clearly this investor’s part.',
}
const gapOf = (r: Read) => (SAYS_SO.test(r.e.quote ?? r.e.note ?? '') ? { label: 'Undisclosed', why: 'The source says the amount was not made public.' } : { label: 'Amount unavailable', why: WHY[r.share] ?? 'The source mentions the investment without an amount.' })
/** The opening of a long quotation, or null if it is short enough to show whole. It never stops inside a sum: "$110…" would misstate "$110 billion". */
export function opening(text: string, most = 120): string | null {
  if (text.length <= most * 1.35) return null
  const words = text.slice(0, most + 1).split(' ').slice(0, -1)
  while (words.length > 1 && /\d/.test(words.at(-1)!)) words.pop()
  return `${words.join(' ').replace(/[,;:(]+$/, '')}…`
}
/** "March 31, 2026" as "Mar 31, 2026", for narrow columns. */
export const briefer = (date: string) => date.replace(/\b(Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]+/g, '$1')
const kindOf = (r: Read): Passage['kind'] => (r.e.quote ? 'quotation' : 'note')
// Every quotation here is Wikipedia's own sentence, so Wikipedia comes first and the source it cites second.
const sources = (r: Read) => { const all = sourcesOf(r.e) as Source[]; return r.e.quote ? [all.at(-1)!, ...all.slice(0, -1)] : all }
const by = (r: Read) => { const [first, cited] = sources(r); return !r.e.quote ? first!.name : cited ? `Wikipedia, citing ${cited.name}` : 'Wikipedia' }
// Two records of one month would carry the same label, so those are numbered.
const labels = (list: Read[]) => list.map((r, i) => { const text = r.brief ?? 'No date', same = list.filter((s) => s.brief === r.brief); return same.length > 1 ? `${text} (${same.indexOf(list[i]!) + 1})` : text })

// "Announced" and "Closed" have to come from the record's own words. The data also carries a tag we added ourselves, which is not evidence.
const stageOf = (r: Read) => (r.stage === 'Announced' && !/\bannounc/i.test(r.e.quote ?? r.e.note ?? '') ? null : r.stage)
const TELLS: Record<string, string> = { Closed: 'records its closing', Announced: 'announces it' }
function relationOf(records: { r: Read; label: string }[]): string | null {
  if (records.length < 2) return null
  const what = records.some(({ r }) => /\b(?:round|series [a-z])\b/i.test(r.e.quote ?? r.e.note ?? '')) ? 'funding round' : 'investment'
  const told = records.toSorted((a, b) => a.r.order - b.r.order).map(({ r, label }) => `${r.e.quote ? `the ${label} quotation` : `our ${label} note`} ${TELLS[stageOf(r) ?? ''] ?? 'reports it'}`)
  return `One ${what}, counted once: ${new Intl.ListFormat('en').format(told)}.`
}

export function proofOf(atlas: Atlas, evidence: EvidenceRecord[], investorId: string, companyId: string, positions: number[], chosen?: string): Proof | null {
  if (!positions.length) return null
  const list = readLink(atlas, evidence, { type: 'investment', from: investorId, to: companyId, evidence: positions }) as Read[]
  const now = list.find((r) => r.key === chosen) ?? (firstOf(list) as Read | null) ?? list[0]!
  const twins = sameAs(list, now) as { same: Read[]; unsure: Read[] }
  // Reports of the same round are read together.
  const together = [now, ...twins.same]
  const figure = (key: 'total' | 'valuation'): Figure | null => { const at = together.findIndex((r) => r.figures?.[key]), r = together[at]; return r ? { value: r.figures![key]!, by: by(r), passage: at, reported: r.e.reported } : null }
  const named = labels(list), label = (r: Read) => named[list.indexOf(r)]!
  const stated = /\d/.test(now.share), [, value, condition] = now.share.match(/^(.*?)(?: \((.*)\))?$/) ?? []
  return {
    records: list.map((r, i) => ({ key: r.key, date: named[i]!, kind: kindOf(r), sameRound: twins.same.includes(r) })),
    now: now.key,
    date: now.date,
    dateNote: stageOf(now) ?? (now.date && !now.dated ? 'date of the report' : null),
    contribution: stated ? { value: value!, condition: condition ?? null, by: by(now), passage: 0, reported: now.e.reported } : null,
    gap: stated ? null : gapOf(now),
    round: figure('total'), valuation: figure('valuation'),
    relation: relationOf(together.map((r) => ({ r, label: label(r) }))),
    passages: together.map((r) => ({ key: r.key, date: label(r), kind: kindOf(r), text: r.e.quote ?? r.e.note!.replace(/, (First|Funding|Earlier)/, (m) => m.toLowerCase()), reported: r.e.reported, sources: sources(r) })),
    unsure: [...new Set(twins.unsure.map((r) => r.brief ?? 'undated'))],
  }
}

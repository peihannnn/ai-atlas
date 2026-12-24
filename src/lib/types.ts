// The shape of the dataset in public/data. test/types.test.ts checks these against the real files.

export type LinkType = 'investment' | 'supply' | 'partnership' | 'acquisition' | 'ownership' | 'people' | 'rival' | 'legal'

export interface Company {
  id: string
  name: string
  group: string
  /** Other names the same company goes by, including its own. */
  names: string[]
  /** How many companies it is linked to. */
  degree: number
}

export interface Citation {
  url: string
  title: string
  publisher: string
  date: string
  /** What this source proves, when a record needs two. */
  gives?: string
}

interface RecordBase {
  type: LinkType
  from: string
  to: string
  year: number | null
  /** True when only the press says so. */
  reported: boolean
  cited: Citation[]
  /** Reports of the same funding round share this id. */
  roundId?: string
}
/** The exact words of a page. */
export interface Quotation extends RecordBase { quote: string; page: string; pageUrl: string; stage?: string; note?: never }
/** Our own summary of a source. Never to be shown as a quotation. */
export interface EditorialNote extends RecordBase { note: string; date?: string; quote?: never }
export type EvidenceRecord = Quotation | EditorialNote

export const isQuotation = (e: EvidenceRecord): e is Quotation => typeof e.quote === 'string'

/** One direction of one kind of tie. `evidence` holds positions in evidence.json. */
export interface Link { type: LinkType; from: string; to: string; evidence: number[] }

/** What buildAtlas returns, as far as TypeScript files use it so far. */
export interface Atlas { companies: Company[]; links: Link[]; byId: Map<string, Company> }

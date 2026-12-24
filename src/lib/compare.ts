import type { Link } from './types.ts'

/** One investor, with its evidence for each company. An empty list means we found no record on that side. */
export interface ComparedInvestor { id: string; leftEvidence: number[]; rightEvidence: number[] }
export interface Comparison { shared: ComparedInvestor[]; leftOnly: ComparedInvestor[]; rightOnly: ComparedInvestor[] }

/** The ids of every company recorded as an investor in `companyId`. */
export function investorsOf(companyId: string, links: Link[]): string[] {
  return links
    .filter((link) => link.type === "investment" && link.to === companyId)
    .map((link) => link.from)
}

/** Positions in evidence.json that show `investorId` invested in `companyId`, each listed once. */
function evidenceFor(investorId: string, companyId: string, links: Link[]): number[] {
  const found = links.filter((link) => link.type === 'investment' && link.from === investorId && link.to === companyId)
  return [...new Set(found.flatMap((link) => link.evidence))]
}

/** Sorts the investors of two companies into three groups: in both, only in left, only in right. */
export function compareInvestors(leftId: string, rightId: string, links: Link[]): Comparison {
  const left = new Set(investorsOf(leftId, links))
  const right = new Set(investorsOf(rightId, links))
  const withEvidence = (id: string): ComparedInvestor => ({
    id,
    leftEvidence: evidenceFor(id, leftId, links),
    rightEvidence: evidenceFor(id, rightId, links),
  })
  return {
    shared: [...left].filter((id) => right.has(id)).map(withEvidence),
    leftOnly: [...left].filter((id) => !right.has(id)).map(withEvidence),
    rightOnly: [...right].filter((id) => !left.has(id)).map(withEvidence),
  }
}

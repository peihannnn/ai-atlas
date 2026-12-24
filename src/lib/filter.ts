import { search } from './atlas.js'
import type { Atlas, Company } from './types.ts'

/** The ids that fit both the words and the category. `null` means nothing is being filtered, which is not the same as no match. */
export function matchingInvestors(atlas: Atlas, ids: string[], words: string, category: string): Set<string> | null {
  if (!words.trim() && !category) return null
  // The site's own search, so other names work here too: "a16z" finds Andreessen Horowitz.
  const named = words.trim() ? new Set((search(atlas, words, Infinity) as Company[]).map((c) => c.id)) : null
  return new Set(ids.filter((id) => (!named || named.has(id)) && (!category || atlas.byId.get(id)?.group === category)))
}

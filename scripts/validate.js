// Stops the build if any row is broken or has no source.
import { readFileSync } from 'node:fs'
import { buildAtlas, validate } from '../src/lib/atlas.js'

const read = (f) => readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8')
const atlas = buildAtlas({
  companiesCsv: read('companies.csv'), fundersCsv: read('funders.csv'), tiesCsv: read('ties.csv'),
})
const errors = validate(atlas)
if (errors.length) {
  console.error(errors.join('\n'))
  process.exit(1)
}
console.log(`Data OK: ${atlas.companies.length} companies, ${atlas.funders.length} funders, ${atlas.ties.length} ties`)

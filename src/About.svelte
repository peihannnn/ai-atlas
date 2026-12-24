<script>
  let { stats: s } = $props()
  const n = (x) => x.toLocaleString('en-US')
</script>

<main class="page">
  <h1>About AI Atlas</h1>
  <p class="intro">AI Atlas shows who funds the AI companies and who they are tied to, with a source for every link. An investment is a stake, not control.</p>
  <h2>Where the links come from</h2>
  <p>A program read {n(s.sentences)} sentences in the Wikipedia articles of AI companies, their suppliers and their investors, and kept the ones that say how two companies are related.</p>
  <p>All {s.reviewed} matches were then checked: {s.rejected} were removed and {s.relabelled} corrected. That left {s.kept} quotes. {s.named} more records come from investors named in those quotes that the program had missed, and {s.manual} from funding, ownership and other records found by hand or listed by Wikidata, each with a source. The checking was done by an AI model, so follow the source before relying on a link.</p>
  <h2>What it can't tell you</h2>
  <p>A missing link doesn't mean two companies are unrelated. The sentence may not exist on Wikipedia, or our program may have missed or misread it. Coverage follows Wikipedia, so well-known and US companies have more links. The data was collected on 22 December 2026.</p>
  <p>Most records are from the day of the news, so a partnership or a planned purchase may have changed since. When a sentence gives the size of a funding round, that is the whole round, not what one investor paid.</p>
  <h2>Credits</h2>
  <p>Quotes: Wikipedia contributors, <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Valuation and revenue: <a href="https://epoch.ai/data/ai-companies">Epoch AI</a>, CC BY. Company facts: Wikidata.</p>
  <p>The idea of jumping from one company to the next comes from <a href="https://bookjumpr.com/">BookJumpr</a>, which does this for books. This site isn't connected to it. <a href="https://github.com/peihannnn/ai-atlas">Data and code on GitHub</a>.</p>
</main>

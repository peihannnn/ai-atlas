# AI Atlas

See how AI companies and their investors are connected, with the evidence behind every link.

**Live site:** https://peihannnn.github.io/ai-atlas/

- **Home:** one question, "Who is behind AI?", and an octopus holding eight well-known companies. Point at an arm to preview it, or click to hold it: the question names that company, and the other arms become its investors. Click an investor to see the quote or funding round that proves it, with links to the source. On a phone the proof opens under each investor. The opening line names the investors behind the most of the eight, counted from the data. The page plays one example, then waits. Your choice is kept in the address (`#/who/openai/microsoft`), so Back returns to it and you can share it. The headline draws before the data arrives.
- **Connect** (`#/connect`): how is one company connected to another? The octopus is the company you are at, and its arms hold the companies it is linked to. Every jump shows its proof: the quoted sentence where there is one, the cited article and the date. The end page shows the route as one arm winding through the whole network.
- **Eight arms:** the whole industry as one octopus, an arm for each category. Click an arm to list everyone in it.
- **One company as an octopus:** the companies it funded, or its backers, along eight arms.
- **Money map:** investors, AI labs and tech companies, with a line for each sourced link. Lab cards show the latest valuation, its history and the number of backers; moving dots show which way the money goes. Four questions open their own view, such as who backs both OpenAI and Anthropic. Every headline number is counted from the data and tested.
- **Company page:** one arm, close up, that grows down the page as you scroll, with each relationship and its quotes beside it.
- **Map:** 306 linked companies and investors, 599 linked pairs, grouped by category. Filter by investment, acquisitions, partnerships, chips and cloud, shared people, or rivals and lawsuits.
- **Evidence:** each link opens the sentence that states it, the news article cited for it, and the exact version of the page it came from.
- **Connection finder:** choose any two companies to see the shortest chain between them, with evidence for each step.
- **Trends:** valuation and revenue over time for the main AI labs.

## How the data is made

| Step | What it does |
|---|---|
| `npm run collect` | Downloads about 500 Wikipedia articles, their Wikidata records and Epoch AI's company tables into `pipeline/cache/` |
| `npm run extract` | Finds sentences that name two companies, classifies the relationship, applies the review, and writes `public/data/` |

The classifier (`pipeline/classify.mjs`) uses wording rules, not a language model, so the same input always gives the same result.

### Accuracy

The rules produced 701 matches, and an AI model then read every one. 625 (89%) were right as they were, 24 needed a different label or direction, and 52 were removed. Every decision is in `pipeline/corrections.json`. The rules were tuned on samples of the same articles, so expect lower accuracy on new text.

### Limits

- A missing link means no sentence was found, not that two companies are unrelated.
- Coverage follows Wikipedia, so well-known and US companies have more links.
- Running `collect` again fetches newer articles, so new matches need a new review.

## Run it

```
npm install
npm run dev
npm test
```

Pushing to `main` tests, builds and publishes the site. The tests check the data too: every link must have a source.

## Credits

The idea of jumping from one company to the next comes from [BookJumpr](https://bookjumpr.com/), which does this for books. The octopus is original and drawn by code (`src/lib/ink.js`). This project isn't connected to it.

Quotes: Wikipedia contributors, CC BY-SA 4.0. Valuation and revenue: [Epoch AI](https://epoch.ai/data/ai-companies), CC BY. Company facts: Wikidata, CC0.

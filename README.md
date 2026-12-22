# AI Atlas

See how AI companies and their investors are connected, with the evidence behind every link.

**Live site:** https://peihannnn.github.io/ai-atlas/

- **Map:** 306 linked companies and investors, 599 linked pairs. Filter by investment, acquisitions, partnerships, chips and cloud, shared people, or rivals and lawsuits.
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

Quotes: Wikipedia contributors, CC BY-SA 4.0. Valuation and revenue: [Epoch AI](https://epoch.ai/data/ai-companies), CC BY. Company facts: Wikidata, CC0.

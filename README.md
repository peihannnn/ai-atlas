# AI Atlas

See how AI companies and their investors are connected, with the evidence behind every link.

**Live site:** https://peihannnn.github.io/ai-atlas/

- **Home:** one question, "Who is behind AI?", and an octopus holding eight well-known companies. Point at an arm to preview it, or click to hold it: the question names that company, and the other arms become its investors. Click an investor to see the quote or funding round that proves it, with links to the source. On a phone the proof opens under each investor. The opening line names the investors behind the most of the eight, counted from the data. The page plays one example, then waits. Your choice is kept in the address (`#/who/openai/microsoft`), so Back returns to it and you can share it. The headline draws before the data arrives.
- **Company** (`#/company/<id>`): who it is tied to, in four groups: funded by, invests in, business ties, other ties. Choose a name and its proof appears beside it: the quote, the source and the date. `#/company/<id>/<other>` shares one piece of proof.
- **Explore** (`#/sea`): one company in the middle and its best documented connections around it. Investors are above and the companies it backs are below, so arrows show which way the money went. Choose a connection (`#/sea/openai/nvidia`) to read its evidence: the date, the round, the investor's own part if stated, and every source. Reports of the same investment share a round id (`rounds` in `pipeline/corrections.json`), so they are counted once; records that only look alike are flagged. In the investor view, a second kind of tie opens as a preview, and one button shows which investors also work with the company. A list shows all connections. The choice, the filter and the record are in the address, so any view can be shared. The logic is in `src/lib/explore.js`.
- **Quiz and industries** (`#/sea/most`, `#/sea/who-model-labs`): the wall of creatures, reached from the menu.
- **About** (`#/about`): where the links come from, and what they can't tell you.

## How the data is made

| Step | What it does |
|---|---|
| `npm run collect` | Downloads about 500 Wikipedia articles, their Wikidata records and Epoch AI's company tables into `pipeline/cache/` |
| `npm run extract` | Finds sentences that name two companies, classifies the relationship, applies the review, and writes `public/data/` |

The classifier (`pipeline/classify.mjs`) uses wording rules, not a language model, so the same input always gives the same result.

### Accuracy

The rules produced 696 matches, and an AI model then read every one. 620 (89%) were right as they were, 24 needed a different label or direction, and 52 were removed. Every decision is in `pipeline/corrections.json`. The rules were tuned on samples of the same articles, so expect lower accuracy on new text.

### Limits

- A missing link means no sentence was found, not that two companies are unrelated.
- Coverage follows Wikipedia, so well-known and US companies have more links.
- Running `collect` again fetches newer articles, so new matches need a new review.

## Run it

```
npm install
npm run dev
```

## Checks

| Command | What it proves |
|---|---|
| `npm test` | The data and the logic: every link has a source, amounts are never invented, nothing overlaps on the map. No browser. |
| `npm run check` | Types, and Svelte's own warnings. New `.ts` files are strict; older `.js` files are not checked yet. |
| `npm run e2e` | The built site in Chrome, at desktop and phone size: links, Back, focus, search. Needs Chrome installed. |
| `npm run verify` | All three. |

Pushing to `main` tests, builds and publishes the site. The tests check the data too: every link must have a source.

## Credits

The idea of jumping from one company to the next comes from [BookJumpr](https://bookjumpr.com/), which does this for books. The octopus is original and drawn by code (`src/lib/ink.js`). This project isn't connected to it.

Quotes: Wikipedia contributors, CC BY-SA 4.0. Valuation and revenue: [Epoch AI](https://epoch.ai/data/ai-companies), CC BY. Company facts: Wikidata, CC0.

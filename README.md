# AI Atlas

A map of who funds ten leading AI companies, and how those companies are connected.
Every link has a source.

**Live site:** https://peihannnn.github.io/ai-atlas/

## Data

| File | One row is |
|---|---|
| `data/companies.csv` | A company and its latest funding round |
| `data/funders.csv` | An investor or acquirer |
| `data/ties.csv` | One link: funding (per round), acquisition, shared founders or rivalry |

- `confirmed` means a company announcement or reporting on a completed event. `reported` means press reports, unnamed sources, or backers listed without round details.
- Blank amounts are shown as "undisclosed". A round's total is never shown as one investor's share.
- The data covers the rounds in the linked sources, not full investor histories.

To add a link, add a row to `ties.csv` (and `funders.csv` if the investor is new), then run
`npm run validate`. The build fails if a row has no source or points to an unknown id.

## Run it

```
npm install
npm run dev
npm test
```

Built with Svelte, Vite and d3-force. Pushing to `main` tests, builds and deploys the site.

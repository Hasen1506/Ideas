# Bhoomi Lens

**See where India is building, before you decide where to put money.**

Bhoomi Lens ranks places across India by new roofs seen from space, shows what is behind the growth, and gives the strongest case against each one. It does not know land prices and does not predict them. It is a static site with no server, no build framework and no API keys.

## Screens

| Screen | What it answers |
|---|---|
| **Where next** (`#next`) | Which places are building fastest, in two lists: strongest signs, and still small. Search any of more than 4,600 towns. |
| **A place** (`#place-…`) | Dated photos from 2018 and 2026, roofs by year, the odds that fast building lasts, six questions with their evidence, where the signs disagree, and what to check on the ground |
| **Map** (`#map`) | New roofs, top places, big projects, industrial land and new building sites |
| **Replay** (`#replay`) | Stand in 2020, pick a place from its photo, and see what happened |
| **Quote** (`#quote`) | The government's own rate for a street in Tamil Nadu, how far a quote sits above it, and what to ask |
| **Saved** (`#saved`) | Places and quotes side by side, kept on the phone |
| **Promised is not built** (`#promises`) | 186 big projects sorted by what stands on the ground |
| **Does the ranking work?** (`#tested`) | 20 signs tested on the past, 4 kept, and where it failed |
| **How new is each layer?** (`#fresh`) | The newest date in every layer |

The first Bhoomi Lens map is still at `atlas.html`. Its prices, scores and forecasts are assumptions, and it says so when it opens.

## Run it

```
cd bhoomi-lens
npm ci
npm run build        # splits the street rates by office; needed once
python3 -m http.server 8000
```

Then open `http://localhost:8000/`. The Pages workflow deploys `main` to `https://hasen1506.github.io/Ideas/bhoomi-lens/`.

## How it fits together

```
index.html, app/        The app. Plain ES modules, one file per screen
  lib/case.js           The six questions. No page code, so it can be tested alone
  lib/sales.js          The place where registered sales would enter
  lib/quote.js          Reads a broker's message and judges a quote
  views/                One file per screen
data/next/              What the app reads: places, projects, photos, tests, dates
data/streets/           Made by `npm run build` from the 2024 street register
sw.js                   Keeps the app and what you opened working offline
scripts/build_*.mjs     Turn collected data into what the app reads
scripts/where_next/     The research behind the ranking, kept so it can be checked
atlas.html, js/, css/   The older scenario map
```

Every screen reads small files on demand. The first screen needs no map library and no street data.

How the ranking was made and tested, and where registered sales would plug in, is in [docs/WHERE_NEXT.md](docs/WHERE_NEXT.md).

## Checks

`npm test` runs the unit and data checks. `npm run test:browser` runs the new app on a small phone with outside services blocked, then the older map. Set `CHROMIUM_PATH` to use a browser you already have.

<details><summary><b>The older scenario map (atlas.html)</b></summary>

The price surface, project effects, risk and liquidity scores there are heuristic estimates. The forecast bands are illustrative assumptions, not validated intervals. They do not value a plot. See [the source audit](docs/SOURCE_AUDIT.md) and [experimental market-model notes](docs/MARKET_MODEL.md).

### What it does

| Feature | What you get |
|---|---|
| **Seven lenses** | Price, Growth, Opportunity, Risk, Liquidity, Circle-rate gap and Simulation impact, across 820 districts |
| **District intelligence card** | Estimated price per sq ft and per acre, modelled circle rate and gap, forecast multiple with an illustrative unvalidated band, a 2015 to 2036 modelled price path, drivers, heuristic risk scores and nearby projects |
| **Draw an area** | Lasso, radius or box tool. Reports approximate area and samples the unvalidated model at a bounded number of locations; small or narrow shapes may have only one interior sample. Crossed boundaries are rejected. Model-output distributions and rankings are hidden below 20 mapped samples, and are not transaction distributions or plot valuations. The panel uses the model's base year even when the map's time slider changes. Higher map zoom does not improve imagery resolution. CSV export and nearby project context are available. |
| **Tamil Nadu land records** | Location cards and search link to the state's official survey/patta viewer and land-record services. Parcel matching and government account access happen on those sites; drawn areas here are not cadastral boundaries. |
| **Ripple simulator** | Add a hypothetical airport, metro, expressway, port, industrial node, new city or ring road and compare modelled district effects, weighted by an assumed completion probability |
| **Catalyst tracker** | 40+ real projects with stage, completion probability, scenario-adjusted delivery date and agency credibility. Influence zones are drawn on the map |
| **Time machine** | Scrub or play from 2015 to 2036 and watch growth spread along corridors |
| **Housing index sources** | Links to the National Housing Bank's official housing indices. The prior copied archive has been withdrawn while publication-specific reuse terms are clarified. Housing indices are not vacant-land prices. |
| **Official project timelines** | Selected source-linked Press Information Bureau project reports in Tamil Nadu and Maharashtra; event dates and publication dates are shown separately. A manually collected snapshot also surfaces unreviewed headline leads. Neither is live project status or evidence of causal price effects. |
| **Scenarios** | Bear, base and bull cases with 3, 5 and 10-year horizons. The bear case adds delays based on each agency's track record |
| **Screener** | Filter by state, risk and price. Rank by opportunity, growth, price, risk, circle gap or liquidity. Export all districts to CSV |
| **Watchlist and signals** | Star districts to get signals for upcoming openings, credibility flags, circle-rate revision exposure and thin markets |
| **Compare** | Up to three districts side by side, plus a price-index chart |
| **Reports** | A one-click printable PDF report for any district |
| **Hotspots, satellite, 3D** | A heat layer of modelled infrastructure upside; a 2025 cloudless mosaic and dated past/recent satellite scenes at the map center; and modelled 3D price terrain |
| **Shareable state** | The URL hash records the lens, year, scenario, horizon and selected district or location |
| **Saved data** | Save watchlists and spots in the browser, and export or import a private JSON backup. Cross-device account sync requires a separately configured backend. |

### Keyboard shortcuts

| Key | Action |
|---|---|
| `Ctrl K` or `/` | Search |
| `1` to `7` | Switch lens |
| `D` | Draw an area |
| `S` | Open the simulator |
| `C` | Open the catalyst tracker |
| `Space` | Play the time machine |
| `Enter` | Finish a lasso or route |
| `Backspace` | Undo the last lasso point |
| `Esc` | Close or cancel |

### The model (`js/engine.js`)

1. **Price today.** A rural agricultural baseline for each state, plus the urban pull of 48 city anchors. Each anchor's pull decays with distance and is diluted for large districts.
2. **Catalyst uplift.** For each project: assumed maximum uplift x distance decay x assumed completion probability x share already priced in. The current formula assumes 35% at announcement and 85% by completion. These are model assumptions, not causal estimates.
3. **Completion probability.** A heuristic based on project stage and agency credibility; it is not probability-calibrated.
4. **Forecast band.** An illustrative formula that widens with time and unfinished projects; its coverage has not been validated.
5. **Risk.** Heuristic indicators combine state assumptions, location and synthetic local variation. They are not plot-level flood, title, water or regulatory checks.
6. **Opportunity score.** A percentile rank of risk-adjusted growth, adjusted for circle-rate gap, liquidity, pipeline momentum and how expensive land already is.
7. **Looks like.** The nearest match among 14 historical Indian growth stories, such as Whitefield in 2003, Gachibowli in 2005, Devanahalli in 2008 and Nava Raipur in 2010.


</details>

## Working with real data

The experimental registered-sale model accepts an independently checked, de-identified, rights-cleared CSV from a private path outside this public repository. It evaluates future and held-out district errors against a baseline before any possible app integration. See [the input contract and limits](docs/MARKET_MODEL.md). No real Tamil Nadu sales model has yet been trained from this repository.

The [housing-index source note](docs/NHB_HOUSING_INDEX.md) explains the publication-specific reuse issue. No copied NHB historical series is used to train or calibrate land prices.

`data/overrides.js` can demonstrate public, non-sensitive district-level inputs; its values feed the existing heuristic model and are not automatically validated. Do not put private sale documents, party names, credentials or restricted records in the public app or repository.

District and drawn-area CSV exports label calculated fields with `model_` and include the scenario, horizon, model base year and `unvalidated heuristic` status. The renamed headers distinguish these outputs from observed sales or official circle rates; existing scripts that consumed the old export headers need updating.

## Credits

Building measurements: [Google Open Buildings 2.5D Temporal](https://sites.research.google/gr/open-buildings/temporal/), CC BY 4.0. Photos: contains modified Copernicus Sentinel data. Land cover: ESA WorldCover 2020 and 2021, CC BY 4.0. Water: Global Surface Water, European Commission JRC and Google. Height: Copernicus DEM. Names, roads, industrial land and building sites: Overture Maps Foundation and OpenStreetMap contributors, ODbL. Map drawing: MapLibre GL JS. Street map: OpenFreeMap.

## Disclaimer

Nothing here is investment, legal or valuation advice. Fast building is not a rise in price. Check title, zoning, encumbrances and project status yourself before paying anything.

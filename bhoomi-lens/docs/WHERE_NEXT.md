# Where next: method, limits, and what would unlock price

## What is measured

Google Open Buildings 2.5D Temporal gives one reading of roofs a year, on 30 June, from 2016 to 2023. We add these up in squares about 6 km wide. A place is a fast builder if its new roof area over three years is in the top 5% of settled squares in India, which took 31 acres.

## How it was tested

We stood in 2020, used only readings up to 2020, picked places at least 8 km apart, and looked at what they did by 2023.

| Method | Right in first 100 | Right in first 300 |
|---|---|---|
| New roofs in the last three years | 90% | 83% |
| Growth in the wider area | 86% | 82% |
| A trained model | 80% | 71% |
| The same model on states it had not seen | 76% | 66% |
| Already the most built up | 66% | 66% |
| Nearest to an announced project | 48% | 43% |
| Chance | 5% | 5% |

We then tried 20 signs on top of recent growth. Four helped in both halves of India and from both starting years: open land left, a big city within 45 km, dry ground, and fast neighbours. Judged on unseen states, they move the first 300 picks from 83% to 87% right. Highways, railway stations, airports, factory areas and announced projects did not pass.

Limits:

- The two starting years, 2019 and 2020, share some outcome years.
- Today's road, station and land-use map was used for the past.
- In Tamil Nadu, new RERA layouts were as common near the most built-up places as near our picks.
- Solar farms, salt flats and sheds can read as roofs. Ten places were taken out by eye.
- Nothing here measures price. Across 2,787 Tamil Nadu villages, official rates did not follow building.

## Go and look, wait, or skip

`app/lib/decide.js` runs seven checks for one place and one person: pace, odds, since 2023, land, promises, purpose and money. One failed check means wait, a serious one means skip, and what is not known stays open. The rules are listed on the "Why trust this?" screen.

Two of the checks, pace and odds, can be tested on the past. Standing in 2020, on states the odds had not learned from, 86 of 100 "go" places kept building fast, against 74 for wait and 46 for skip. The rest is plain caution, not tested skill.

- A modelled river flood over half the area turns go into wait. It never means skip, and a low figure never means dry. `FLOOD` switches the layer off.
- Building since 2023 comes from a satellite estimate that is right 61 times in 100, so it decides nothing.
- A budget is shown as what it stretches to, with 12% kept aside. That is arithmetic, not a fair price.
- A cause on record does not lift a place in the order, because our test found no steady effect.

## The rule on evidence

A fuller record in one state must not lift its places. RERA, industry, access and rates are shown as context and carry no weight in the ranking. Only measurements that cover all of India do.

## Where registered sales plug in

The app has no price forecast because it has no registered sales. The slot for them is `app/lib/sales.js`. It checks each row, sums up recent sales of one kind of land, and refuses to answer when there are too few. The "Is it already in the price?" answer changes by itself once a place's file carries that summary. Keep the rows themselves out of the public repository until reuse rights are clear. One row is one registered sale:

| Field | Meaning |
|---|---|
| `d` | Registration date, `YYYY-MM-DD` |
| `v` | Village key, `office-village`, as in `data/streets/index.json` |
| `a` | Land area in square feet |
| `r` | Sale amount in rupees, as registered |
| `k` | Kind of land: `house`, `farm`, `shop`, `flat` |
| `s` | Where the row came from, and when it was read |

No party names, document numbers or survey numbers.

A price forecast should be switched on for a district only when all of these hold:

1. At least 30 sales of the same kind of land in each of 8 quarters.
2. The forecast beats "same as last year" on later sales it has not seen, in that district and in one left out of training.
3. The range it gives holds the true price about as often as it says.
4. A check for under-declared amounts, by comparing with bank auctions, since registered amounts are often below what was paid.

Until then the "Is it already in the price?" answer stays "Not known".

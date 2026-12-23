# How the "Where next" data was made

These are the research scripts as they were run in December 2026. They are kept so the numbers can be checked and made again. They are not part of the app and nothing here runs on deploy. Paths point at a scratch folder (`/tmp/an`), so change those first.

Order of work:

1. `stack.py`, `cells.py`: read the eight yearly snapshots of Google Open Buildings 2.5D Temporal and add them up into 1.25 km cells.
2. `overture.py`, `names.py`: place names, boundaries, roads, stations, industrial land and building sites from Overture Maps.
3. `win.py`: join cells into squares about 6 km wide, measure true distances on the globe, and compare ranking rules on the past.
4. `cand.py`, `landfetch.py`: land cover, water history and slope for each candidate.
5. `signals.py`, `geo_prep.py`, `geo_road.py`, `signals2.py`: test 20 signs on the past. The list was fixed before looking.
6. `cal.py`, `start2.py`, `selfinal.py`: final odds and the two lists.
7. `photos.py`, `arrival_grids.py`: Sentinel-2 photos and the year each patch filled with roofs.
8. `export.py`, then `enrich.py`, then `node ../build_case.mjs`: write `data/next/`. Always run these three together, in this order.
9. `tested.py`: write the "Does the ranking work?" and "How new is each layer?" pages.
10. `replay_*.py`, `outside.py`, `follow.py`: the 2020 replay, the check against RERA layouts, and whether building followed promised projects.

## Later layers

- `since.json`: stronger, middle or weaker change in Sentinel-2 images, early 2023 to early 2026, for 299 places. An estimate: it added to roof history on held-out years (rank correlation 0.61 to 0.70) but fails as a measure of its own, so it is never shown as acres.
- `daily.json`: km to the nearest mapped station, hospital, bank and school (Overture Maps, 16 Dec 2026).
- `verdict_test.py`: stands in 2020 and scores the two growth checks behind Go, Wait and Skip.
- `basemap.py`: the map that lives inside the app.
- `../build_news.mjs`: two headlines per project from the weekly re-check, rebuilt at every deploy.

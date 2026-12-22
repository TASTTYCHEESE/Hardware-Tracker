# Recap file format

Daily and weekly recaps are JSON files named `daily-YYYY-MM-DD.json` or
`weekly-YYYY-MM-DD.json`. The app reads every `.json` file in
`<recap folder>/recaps/` (default: `Documents\Hardware Tracker\recaps`) and
picks up new files automatically. The shape is the `Recap` type in
`src/lib/types.ts`; `src/data/catchup-2026-11-24.json` is a full example.

```jsonc
{
  "id": "daily-2026-11-25",          // unique; same id = replaces the older file
  "type": "daily",                   // "daily" | "weekly" | "catchup"
  "date": "2026-11-25",
  "title": "Short headline for the day",
  "summary": "2-4 sentence TL;DR",
  "takeaways": ["what this means for a buyer", "..."],
  "sections": [
    { "category": "GPU",              // "GPU" | "CPU" | "RAM" | "Industry" (companies, CEOs, earnings) | "Other"
      "items": [ { "headline": "...", "detail": "...", "status": "confirmed",  // or "rumor"
                   "sources": [ { "title": "...", "url": "https://..." } ] } ] }
  ],
  "trends": [ { "category": "GPU", "region": "US", "direction": "up", "change": "+3% WoW", "note": "..." } ],
  "alerts": [ { "region": "DE", "item": "RTX 5090", "category": "GPU", "currency": "EUR", "from": 8449.9, "to": 5609.9, "note": "...",
                "source": { "title": "...", "url": "https://..." } } ],
  "prices": [ { "model": "RTX 5080", "category": "GPU", "region": "US", "currency": "USD", "price": 2260, "msrp": 999,
                "date": "2026-11-23", "source": "PC Gamer" } ],
  "sources": [ { "title": "...", "url": "https://..." } ]
}
```

Regions: country codes from `src/lib/regions.ts` (US, CA, BR, UK, DE, FR, IT, ES, NL, PL, BG, CN, JP, KR, TW, IN, AU) plus `EU` and `Global`. Use the local currency code (Bulgaria uses EUR since 2026). Keep `model` names
identical across recaps (e.g. "RTX 5080", "RX 9070 XT",
"DDR5-6000 2x16GB (cheapest)") so the Prices page can draw history lines.

### Prices

Only what a shop asks now for a new product, with the day it was seen and where. Never a launch price
(MSRP), and never an older price with a new date. The app counts a price as current for 30 days, so every
product on the list needs a fresh one at least weekly, better daily.

Pages that could be read on 22 Dec 2026 (try each once; never work around a block):

- US graphics cards: Tom's Hardware's and PC Gamer's price trackers (check the date, copies can be weeks old), aliteq.com/gpu-price-surge
- US processors: bytesizeddeals.com/cpu/price-checker, Tom's Hardware "lowest priced CPUs"
- US memory: maxmybuild.com/ram/prices, Tom's Hardware RAM price index
- Germany: elitegear.io (Geizhals, daily), hoteudeals.com/hardware/gpu, /cpu and /ram (take the German shops), hardwareloadout.at/gpu-preisindex (average of the 3 cheapest)
- Japan: kakaku.com/pc/videocard/ranking_0550/
- Bulgaria: plasico.bg graphics card filters sorted by price, pcbuild.bg/c-video-karti (newest first, so not always the lowest)
- UK: PC Gamer's UK price tracker, Scan

Used prices (`prices/used.json`): with every weekly recap, copy the medians of finished US eBay sales from
gpusold.com (graphics cards) and gpusold.com/part (processors) and set `updated`. The app uses them for 60 days,
then falls back to estimates. Keep the model names that are in the file.

## Fact checks and follow-ups

Every item is fact checked before the recap is saved: `"confirmed"` needs two independent reliable
sources or the official source; one source means `"rumor"`.

Items with only one source are followed for 5 days. When a later check changes one, edit that
older recap file in place: set the new `status` and add `update`. The app then shows a large box on
the item saying what changed and when.

```jsonc
{ "headline": "...", "detail": "...",
  "status": "confirmed",            // "confirmed" | "rumor" | "corrected" | "false" | "unverified"
  "update": { "date": "2026-11-27", "from": "rumor", "note": "Now confirmed by AMD's press release." } }
```

- `corrected`: the item was partly wrong; fix `detail` and say in `update.note` what was wrong.
- `false`: it turned out not to be true; keep `detail` as it was (the app crosses it out) and explain in `update.note`.
- `unverified`: still only one source after 5 days; stop following it.

## Live news fact checks (`news-checks/checks.json`)

Headlines in the live news feed come straight from the news sites and are checked after they
appear. Results go in `news-checks/checks.json` in the repo, keyed by the article's link:

```jsonc
{ "updated": "2026-11-26T09:00:00Z",
  "items": {
    "https://www.example.com/article": {
      "verdict": "corrected",        // "confirmed" | "rumor" | "corrected" | "false" | "unverified"
      "title": "The correct headline (only for corrected)",
      "note": "What was checked or what is wrong, in plain words",
      "checked": "2026-11-26",
      "first": "2026-11-25",          // first check: rumors are followed for 5 days from here
      "sources": [ { "title": "...", "url": "https://..." } ],
      "history": [ { "date": "2026-11-25", "verdict": "rumor", "note": "..." } ] } } }
```

The app shows corrected and false headlines in a large coloured box, with the original headline
crossed out, and a small tag on confirmed and one-source headlines. Entries older than 30 days can
be removed.

# Interface translations

The app's interface is translated from dictionaries in `src/i18n/<lang>.json`, written with context
(not word for word). Anything not in a dictionary (news, recaps) goes to Google Translate as whole
sentences at runtime.

How it works (`src/lib/i18n.ts`):
- Dictionary keys can be templates with `{0}`, `{1}`: "Search {0} mice…", "In {0} days".
- Adjacent text pieces that React renders separately are joined and looked up as one sentence.
- Product, maker, chip and architecture names from the catalog are never translated.
- Dates and numbers use the chosen language's format.

Adding new interface text:
1. Add the English text with its context to an inventory file (`inventory*.json`: text -> where, context, placeholders).
2. Have it translated following `PROMPT.txt` (meaning in context, keep names, units and placeholders).
3. Merge with `merge.py` (paths at the top) into `src/i18n/`.

# Company search

Find any of 600 made-up companies by name, old name or company number (CIN), even with a spelling mistake.
Built by Tanujeet Singh for the FileSure take-home project, with Claude Code.

**Live page:** https://tanujeet.github.io/filesure-company-search/

## How one search flows

Example: someone types `yashodip agro rajasthan`.

1. **Read the input** (`lib/query.ts`). Is it empty, unusable, a company number or a name? Here it is a name, and "rajasthan" is taken out as the state.
2. **Match each word** (`lib/search.ts`). Exact words and beginnings of words win. Only if there are none does it look for spelling mistakes, so `yashodip` becomes `yashodeep`.
3. **Score every company** on its current name and its old name, from 0 to 100.
4. **Order them.** Best match first. If two match equally well, the active company goes first.
5. **Filter and show** (`lib/filters.ts`, `components/`). The page says when it corrected a spelling, matched an old name, or found only something close.

The CSV is checked and read once, when the site is built. After that everything runs in the visitor's browser: no server, no database, nothing to go down. The page with all 600 companies is about 20 KB compressed.

## Decisions

| Decision | Why |
| --- | --- |
| Status, state and year right under the name | Chosen by Tanujeet. The data confirms it: no two companies with the same name share all three. A test guards this. |
| Active goes first only when names match equally | Chosen by Tanujeet. Someone checking a struck-off company must still find it. |
| White and purple, like FileSure | Chosen by Tanujeet, so it could sit on filesure.in. |
| A guess is never shown as a match | A wrong digit in a company number gives the closest one with a warning to check every digit. |
| No search library | 600 rows do not need one, and each rule can be read, tested and changed. |

## What it does not do

- With lakhs of companies this list could not be sent to the browser. The search would move to a server with a proper index; the rules in `lib/` could stay.
- It understands English letters only, and says so when someone types in Hindi.
- Very different spellings (more than 2 or 3 wrong letters in a word) are not matched, on purpose: looser rules brought up unrelated companies.

## Run it

```
npm install
npm run dev
npm test
```

`tests/every-company.test.ts` searches for all 600 companies by name and number, every old name, and about 9,200 misspelt names. Every push to `main` runs the tests first and goes live only if they pass.

## AI chats

In [`ai-chats`](ai-chats), exported from the original Claude Code session files by `scripts/export-chat.mjs`:

- `00-first-questions.md`: the project part of an earlier chat. The rest of that chat is a private job search and is left out.
- `01-build-company-search.md`: the full chat in which this page was built.

# SocialFlow test report

Version 1.1.0, tested on 2026-12-01.

This version starts from the owner's latest SocialFlow (`/home/user/gsheet/SocialFlow`, remediated in August 2026:
manifest, per-platform character limits, hashtag sets, the month view with rescheduling, timezone/week start/date
format settings, Copy as CSV, formula-injection guard) and adds what our review of the January copy found and built.
Line numbers in the tables below refer to the owner's files (`Code.gs`, `sidebar.html`) unless noted.

## How it was tested

| Layer | Command | What it covers |
|---|---|---|
| Static checks | `npm run check` (also run by `npm test`) | Syntax, sidebar to server wiring, menu handlers, Apps Script API usage typechecked against `@types/google-apps-script`, add-on structure, manifest scopes, XSS heuristics. Result: 0 errors, 0 warnings. |
| Runtime smoke tests | `npm test` (`test/smoke.test.mjs`) | The code loads in the Apps Script mock, `onOpen` works in `AuthMode.NONE` and `FULL`, `onInstall` adds the menu, every menu item runs on a sample spreadsheet, alone and in sequence. |
| Unit tests | `npm test` (`test/socialflow.test.mjs`, 22 tests) | Core behaviour through the mock runtime (list below). |
| Browser tests | `npm run test:ui` | `test-ui/ui.test.mjs` renders the sidebar in headless Chromium with `google.script.run` wired to the real server code and clicks every control; `test-ui/socialflow-flows.test.mjs` drives the main flows with real data (below). |
| Owner's checkers | `node <checker>.js <layout>` from a scratch copy of `/home/user/gsheet/tools` | See "Owner's checkers" below. |

Final results:

```
npm test         # tests 34  # pass 34  # fail 0
npm run test:ui  # tests 3   # pass 3   # fail 0
npm run check    # SocialFlow: 0 error(s), 0 warning(s)
```

### Unit tests (`test/socialflow.test.mjs`)

1. Setup creates the four sheets with headers and frozen rows, fills *Platform Settings* from the configured limits (eight platforms, Facebook 63,206), puts dropdowns from row 2 (none on the header row) and adds six status colour rules.
2. Running setup again keeps posts, ideas, Analytics metrics and the user's handles, asks nothing, removes 1.0's header-row dropdowns, replaces the old status rules instead of adding six more (rules of the user's, also one on the Status column, are kept), brings a 1.0 Character Limit (Facebook 2,200) in line and adds the missing platforms.
3. Post validation messages (no setup, date, impossible date, time, platform, content type, caption, media URL, a new post marked Published); nothing is written.
4. A post lands under its headers: a real date (midnight in the spreadsheet's time zone), the time, default status and priority, and `=…`/`@…` text stored as text (no formula).
5. An over-limit post (caption + blank line + hashtags) is refused with the measurement and only written after confirmation; `validatePostLength` measures the same way.
6. IDs never repeat after a row is deleted, and with a column inserted in front of *Post ID* every value still lands under its header.
7. The dashboard reaches the sidebar as plain data (no `Date`), or asks for setup without creating anything; next 7 days, overdue, upcoming (today's posts included) and recent posts.
8. Status changes: invalid status and unknown post are refused; with the Status column moved, Published is written to the right column with a Published Date and the post is added to Analytics once; scheduling an over-limit post needs confirmation.
9. Ideas: validation, plain-data listing (open ideas first), formula-like text kept as text, and *Used* once a post is created from the idea.
10. The sidebar month lists every day with its posts sorted by time, with Monday week start, week numbers and the dd/MM/yyyy format.
11. Times typed as `2:30 PM` or `7.05` are read as the sheet shows them; Calendar View weekday headings are right in Pacific/Auckland.
12. A SocialFlow timezone west of the spreadsheet's (Los Angeles in a New York spreadsheet) keeps posts on their day; "today" follows the setting.
13. Settings default to the spreadsheet's time zone (not the script's), and unknown zones, week starts and formats are refused or defaulted.
14. The Calendar View sheet: one grid with title, weekday row, posts on their day and footer; it opens when done; its own sheet is replaced without asking; a sheet of the user's with that name (also one made after SocialFlow's was deleted) only after confirmation.
15. From the menu: a missing content calendar is explained without leaving empty sheets, declining the overwrite question leaves the user's sheet alone, and success is reported.
16. Moving a post: impossible dates, other formats and `25:99` are refused; with a column inserted the date and time land in the right columns.
17. Export: only approved and scheduled posts dated today or later, sorted, dates and times as text, the composed post text, the skipped past post counted, the rows returned for Copy as CSV, a header row even when nothing is ready, and the menu explains *File > Download > Comma-separated values*.
18. Export never replaces a sheet of the user's without confirmation (sidebar and menu), and recognises a sheet written by an earlier version as its own.
19. Hashtag sets: validation, save, update (case-insensitive name), rename with clash check, delete only after confirmation, stored in the document properties.
20. The content calendar listing skips blank rows and is sorted; the performance summary computes engagement rates from the Analytics sheet.
21. A content calendar with a damaged header row gives a friendly error everywhere.
22. `onInstall` builds the add-on menu, the sidebar opens without a width, and the manifest's `timeZone` is `Etc/UTC`.

### Browser flow test (`test-ui/socialflow-flows.test.mjs`)

In a spreadsheet in Asia/Tokyo with one sheet of the user's: the first-run welcome and **Set Up Content Calendar**; the
default post date is today in Tokyo; a post with HTML and formula-like text, with the counter, a hashtag set saved
through the prompt and inserted again, and status Approved; an over-limit Threads post confirmed in the dialog; an idea
turned into a post (form filled, idea marked Used); the dashboard counts, captions shown as text, a status change to
Published (Analytics row) and to Scheduled (over-limit confirmation); the month view, moving a post with **Save**,
**Write month grid to sheet**; settings (Monday, dd/MM/yyyy) reflected in the bar and the month; **Export for
Scheduling Tools** and **Copy as CSV** (header and rows checked). No page errors, no unsendable return values, no
formulas created, the user's sheet untouched.

## Our bugs (January review) checked against the owner's version

### Already fixed by the owner (9), their fix kept

| # | Our finding | Owner's fix |
|---|---|---|
| 5 | IDs from the row count repeated after deletions | `nextRecordId_`: highest ID in the sheet or the `SOCIALFLOW_SEQ_*` counter, plus one. Kept; it now reads the ID column by header and runs under the document lock. |
| 6 | Dates in the script's time zone (posts a day early, IDs with the wrong date) | `userTimeZone_()` uses the spreadsheet's zone. Kept (but see new bug N3 for the timezone setting). |
| 7 | Calendar view replaced its sheet before checking, current month only, cell-by-cell writes | Checks first, any month, batched writes, confirmation before replacing a sheet it did not write. Kept. |
| 8 | Menu actions returned results nobody saw | `exportForSchedulingFromMenu` and the alerts in `generateCalendarView`. Kept. |
| 10 | "Download as CSV" only re-ran the export (simulated) | Renamed **Copy as CSV**, which shows CSV text. Kept, but it did not work: new bug N1. |
| 14 | Facebook limit 2,200 | 63,206 in `platformLimits_()`. Kept. |
| 15 | `toLowerCase`/`substring` on empty or numeric values crashed | `String(…)` guards. Kept. |
| 17 | Sheet data inserted unescaped | `escapeHtml` everywhere. Kept. |
| 21 | `createMenu`, no manifest | `createAddonMenu` and `appsscript.json`. Kept; `onInstall(e)` now passes the event on. |

### Still present in the owner's version (12), fixed

| # | Where (owner's files) | Symptom | Fix |
|---|---|---|---|
| 1 | `Code.gs:27-31, 70, 141, 188, 238, 1487-1524` | Setup asked "Existing data will be erased" and answering YES cleared every SocialFlow sheet; the question did not name the Analytics sheet, which was cleared too (also without any question when only Analytics held data). | Setup only creates missing sheets and refreshes dropdowns and colours; it never clears anything, so the question (`confirmDestructiveSetup_`) is gone. |
| 2 | `Code.gs:318-320` | Each setup added six more colour rules. | SocialFlow's status rules (text-equals rules on the Status column) are replaced; other rules are kept. |
| 3 | `Code.gs:103, 110, 117, 124, 166, 172, 272` | Dropdowns and colours on whole columns, so the header cells were flagged invalid. | From row 2 down; old header-row dropdowns are removed. |
| 4 | `Code.gs:378-402, 485-509, 858-896` | `getContentCalendar`, `getContentIdeas` and `getDashboardData` returned rows with `Date` objects, so the sidebar received `null`: once a post or idea existed the dashboard, ideas list and upcoming list failed. Reproduced in the mock. | Plain data: dates as `yyyy-MM-dd`, times as `HH:mm`, a display date in the chosen format. |
| 9 | `Code.gs:810-856` | The export wrote raw date cells, included past posts, and left the sheet empty without headers when nothing was ready. | Text dates and times, posts dated today or later (past ones counted in the message), a header row always, plus the composed post text. |
| 11 | `sidebar.html:910, 924-927` | Clicking an idea did nothing ("Future implementation"), and the inline `onclick` put the ID inside a JavaScript string. | **Use for a post** (a button with a data attribute) fills the post form; the idea is marked Used when the post is created. |
| 12 | `Code.gs:404-448` (`437`, `440`) | `updatePostStatus` was not reachable from the sidebar (so the owner's over-limit check on scheduling never ran), wrote to fixed columns 9 and 15, and accepted any status. | Status dropdowns on the dashboard and calendar lists; columns by header; statuses validated; Published records the date and adds an Analytics row; the over-limit confirmation is shown. |
| 13 | `Code.gs:324-376, 450-483` | No validation of posts and ideas and no lock around "find the last row, write the row" (two people adding at once could write the same row with the same ID). The formula guard was already there. | Validation with clear messages, document lock, values placed by header. |
| 16 | `sidebar.html:1339-1341` | "Upcoming" compared the date with the current time in the browser, hiding today's posts. | The server works out upcoming posts from today in the document's timezone. |
| 18 | `sidebar.html:735` | Tabs relied on the global `event`. | The tab button is passed in (or found by name). |
| 19 | `sidebar.html:1440` | `valueAsDate = new Date()` set the UTC date, so evenings in the Americas defaulted to tomorrow. | Today in the document's timezone from the server (the browser's date until it loads). |
| 20 | `Code.gs:19` | `setWidth(400)` has no effect on a sidebar. | Removed. |

## New bugs found in the owner's version (fixed)

| # | Where (owner's files) | Symptom | Fix |
|---|---|---|---|
| N1 | `Code.gs:851`, `sidebar.html:1411` | **Copy as CSV** produced nothing: `exportForScheduling` returned no `rows`, so the box said "-1 post(s)" and stayed empty. | The export returns its header and rows; the CSV is built from them. |
| N2 | `Code.gs:27-28, 1487-1524` | The erase question checked only three sheets; Analytics metrics were erased unannounced. | Fixed with #1 (setup never erases). |
| N3 | `Code.gs:1239-1248` | The SocialFlow timezone setting shifted posts: stored date and time cells were formatted in the chosen zone instead of the zone Sheets stored them in, so a zone west of the spreadsheet's (Los Angeles in a New York spreadsheet) showed every post a day early in the month view and the Calendar View sheet. Reproduced in the mock. | Cells are read in the spreadsheet's zone (the day and time the sheet shows); the setting decides what today and the current month are. |
| N4 | `Code.gs:1183-1187` | Calendar View weekday headings formatted a noon-UTC Sunday in the chosen zone, so in zones twelve or more hours ahead of UTC (Pacific/Auckland in summer, on the offered list) every column was labelled one day late. | Weekday names from a fixed list (no timezone involved). |
| N5 | `Code.gs:1106-1110` | Settings accepted any timezone: `Utilities.formatDate` does not throw for an unknown zone (it uses GMT). | The zone must be one of those offered. |
| N6 | `Code.gs:768, 781, 793` | Moving a post accepted times like `25:99` and wrote to fixed columns B and C (IDs from column A). | Strict `HH:mm`, columns by header, document lock. |
| N7 | `Code.gs:581, 673` | The Calendar View ownership flag was a document-wide `yes`: after SocialFlow's sheet was deleted, a sheet of the user's with the same name was overwritten without asking. | The flag holds the sheet ID (`yes` from earlier versions is still accepted). |
| N8 | `Code.gs:835` | The export cleared any sheet named "Export for Scheduling" without asking (the calendar view asked). | Same confirmation as the calendar view (sidebar dialog, menu YES/NO); its own header row is recognised. |
| N9 | `Code.gs:1052`, `sidebar.html:1127-1131` | The spreadsheet's zone was labelled the "script" zone and the README said the default was the script timezone. | Default and label are the spreadsheet's zone. |
| N10 | `appsscript.json` | `"timeZone": "Africa/Lagos"`. | `Etc/UTC`; nothing depends on it. |
| N11 | `Code.gs:387-395, 868` | Blank rows inside the Content Calendar counted as posts and could fill the "recent posts" list. | Blank rows are skipped. |
| N12 | `Code.gs:1333-1462` | Hashtag sets were read, changed and written without a lock; two saves at the same moment could lose one. | Document lock around each change. |

## Features

- **Kept from the owner (all):** per-platform limits in `platformLimits_()` with the live counter and the over-limit confirmation on create and on scheduling, `validatePostLength`, Threads, hashtag sets, the month view with week filter and rescheduling (`updatePostSchedule`), the Calendar View sheet with its overwrite confirmation, timezone/week start/date format settings and the bar under the header, Copy as CSV, the formula-injection guard, the ID scheme. Nothing of theirs was removed except the setup erase question, which guarded an erase that no longer happens.
- **Ported from our review:** non-destructive setup with a report of created and kept sheets and a first-run welcome with a setup button; **Use for a post**; status dropdowns with the Published workflow (Published Date, Analytics row); the richer dashboard (next 7 days, overdue, in review, approved, open ideas, upcoming and recently added lists, performance summary from Analytics); a status field on the post form; validation and locking; columns by header; the export rules (today or later, text dates, header always, post text column); the calendar view and export open their sheet.
- **New in the merge:** setup brings *Platform Settings*' Character Limit column in line with the enforced limits and adds missing platforms while keeping handles and notes; overwrite confirmation for the export sheet; sheet-ID ownership for Calendar View.
- **Not ported:** our CSV download link (Google Sheets' export URL in a new tab) — the owner replaced the fake button with Copy as CSV, and a link depends on the browser's default Google account; the export message explains *File > Download > Comma-separated values* instead. Our limits read from the *Platform Settings* sheet (with hashtag-count warnings) — the owner made `platformLimits_()` the single source with a server-side confirmation, and the sheet only shows it. Our calendar grid layout — the owner's is kept.

## Owner's checkers

Run from a scratch copy of `/home/user/gsheet/tools` (with `node_modules`) on the final `src/`:

| Checker | Result |
|---|---|
| wiring, callgraph, apisig, honesty, scopes, addon, tz, stub, xss, smoke | 0 findings |
| dead | 82 functions, 0 unreachable |
| ux | 0 findings (the owner's version had a 10 px status badge; now 11 px) |
| run | 11 functions executed, 0 errors; menu, setup, second setup and getters |
| silent | menu items give feedback, 0 silent |
| injection | 12 payloads stored as text, 0 live formulas |
| formula | `applyConditionalFormatting` not callable by the harness (no transform to check) |
| crud, idtest | 0 verified, 3 "rejected/other": the harness sends generic values (category `ZZMARKER…`, no valid platform), which SocialFlow's validation refuses, so these two checks cannot exercise `addPost`/`addContentIdea` (as with AlertFlow's `createAlert` in the owner's own run). Unit tests 4, 6, 9 and 20 cover the round trip and ID uniqueness instead. |
| blast, undo, preview, locale, finance, logic | not applicable (nothing exercised) |

No disagreement with our checker needed an Apps Script documentation decision for SocialFlow; the only difference is the
crud/idtest harness limitation above.

## Known limitations

- SocialFlow plans and tracks content; it does not publish to social networks. Use the export with a scheduling tool, or post by hand and set the status.
- Engagement metrics are entered by you in the *Analytics* sheet; SocialFlow does not fetch them.
- The character limits are SocialFlow's configured values, not read from the platforms; editing the *Platform Settings* Character Limit column does not change them (setup sets the column back).
- The export layout is generic. Some scheduling tools expect specific column names or date formats; rename the columns in your tool if needed. Copy as CSV shows text to copy; to save a file use *File > Download > Comma-separated values* on the export sheet.
- The timezone setting does not convert times: a post's date and time are read exactly as typed.
- Columns are found by their header names. Renaming a header (for example *Status*) stops SocialFlow from finding that column; the sidebar then says which header is missing.

## Mock and checker differences worked around

- The mock turns typed ISO dates into dates (as Sheets does) but keeps typed times such as `09:30` as text, where Sheets stores a time value. SocialFlow reads times from the text the sheet shows, so both work; test 11 covers `2:30 PM` and `7.05`.
- In the mock, as in Apps Script, `Utilities.formatDate` accepts unknown zone IDs, which is why the settings now check the zone against the offered list (test 13).
- The browser test fills the time field for every post, because the form's `required` time field blocks the submit in a real browser.
- The owner's crud/idtest harness cannot guess valid fields for SocialFlow's validated add functions (see above).

## Manual checklist (real Google Sheets)

1. Install SocialFlow (test deployment) in a new spreadsheet with a sheet of your own, choose **Extensions > SocialFlow > Open Dashboard**: the welcome and **Set Up Content Calendar** appear. Click it: four sheets are created and your sheet is untouched.
2. Create posts and render the calendar view (the WAVES.md headline test): create a Twitter post over 280 characters — the counter turns red and a confirmation appears; Cancel saves nothing, OK saves it. In *Content Calendar* the date is a real date and the time shows as typed.
3. Formula injection (LIVE_TEST_FINDINGS.md): a caption, hashtags or campaign starting with `=`, `+`, `-` or `@` (for example `=IMPORTXML("https://example.com","//a")`) is shown as text in the sheet, not run.
4. Save the hashtags as a set, insert it into another post, rename it and delete it (a confirmation names the set).
5. Add an idea and click **Use for a post**; after creating the post the idea's status is *Used*.
6. On the **Dashboard**, set a post to *Published*: the *Published Date* is filled and the post appears in *Analytics*. Enter reach and likes there and click **Refresh Dashboard**. Set the over-limit post to *Scheduled*: you are asked first.
7. On **Calendar**, show this month and next month, move a post with its date and time fields and **Save** (check the row in the sheet), then **Write month grid to sheet**. Delete the *Calendar View* sheet, make a sheet of your own with that name and write the grid again: SocialFlow asks before replacing it.
8. Set the week start to Monday and the date format to dd/MM/yyyy; set the timezone to one west of the spreadsheet's: posts stay on the days typed.
9. Run **Extensions > SocialFlow > Setup Content Calendar** again: posts, ideas, metrics and your handles are still there, *Format > Conditional formatting* shows six SocialFlow rules (not twelve), and the header row has no dropdowns.
10. Set two future posts to *Approved*, then on **Export** click **Export for Scheduling Tools** (dates as text) and **Copy as CSV** (header and two rows). *File > Download > Comma-separated values* on that sheet downloads the same rows. A sheet of your own named *Export for Scheduling* is only replaced after you confirm.
11. Before setup in a new spreadsheet, **Generate Calendar View** and **Export for Scheduling** from the menu explain that setup is needed and leave no empty sheet.
12. The sidebar is 300 px wide: tabs, forms and lists fit without horizontal scrolling.

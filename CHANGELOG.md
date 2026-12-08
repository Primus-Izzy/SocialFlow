# Changelog

## 1.1.0 - 2026-12-01

Compared with the original 1.0.0.

### Fixed

- Running *Setup Content Calendar* a second time deleted all posts, ideas, platform settings and analytics. Setup now only creates missing sheets and refreshes dropdowns and colours; it never removes data.
- Every setup added six more status colour rules, and the dropdowns covered whole columns, so the header cells were flagged as invalid.
- The dashboard, ideas list and calendar tab failed as soon as a post or idea existed, because dates were sent to the sidebar as `Date` objects (which arrive as `null`).
- Post and idea IDs could repeat after rows were deleted, and two people adding at the same time could overwrite each other's row.
- Dates used the script's time zone: posts could appear a day early, the post form defaulted to tomorrow in the evening in the Americas, and "upcoming" posts hid today's posts.
- The calendar view replaced its sheet before checking that there was a content calendar, could only show the current month and wrote cell by cell.
- *Generate Calendar View* and *Export for Scheduling* run from the menu showed nothing, even when they failed.
- The export wrote raw date cells, included past posts and left an empty sheet without headers when nothing was ready.
- "Download as CSV" only re-ran the sheet export (a simulated feature); it is now **Copy as CSV**, which shows the rows as CSV text.
- Clicking an idea did nothing ("future implementation").
- Post statuses could not be changed from the sidebar; the server function used fixed column numbers and accepted any status.
- Posts and ideas were not validated, text starting with `=`, `+`, `-` or `@` became a formula, and inserting a column broke reading and writing (columns are now found by their header).
- The default Facebook character limit was 2,200 instead of 63,206.
- The sidebar inserted sheet data unescaped, relied on the global `event` object, and failed on posts without a status.

### Added

- Per-platform character limits (X, LinkedIn, Instagram, Facebook, TikTok, Threads, YouTube, Pinterest) kept in one list in `Code.gs`, a live counter (caption + blank line + hashtags), and a server-side check: an over-limit post is only saved, or set to *Scheduled*, after the user confirms.
- Hashtag sets saved with the spreadsheet: insert, save or update, rename, and delete after confirmation.
- A month view in the sidebar, day by day or one week at a time, with a date and time field on each post to move it; the *Calendar View* sheet for any month, with weekday columns following the chosen week start.
- Timezone, week start and date format settings per spreadsheet (the timezone defaults to the spreadsheet's own).
- Status dropdowns on posts in the sidebar; marking a post Published records the published date and adds it to the *Analytics* sheet.
- *Use for a post* on ideas: fills the post form, and the idea is marked Used when the post is created.
- Dashboard: posts in the next 7 days, unpublished posts dated in the past, posts in review, approved posts, open ideas, upcoming and recently added posts, and a performance summary from the *Analytics* sheet.
- A first-run welcome with a setup button in the sidebar, and a status field on the post form.
- *Platform Settings* shows the limits SocialFlow checks; running setup again brings that column in line and adds missing platforms, keeping your handles and notes.
- A *Calendar View* or *Export for Scheduling* sheet that SocialFlow did not write is only replaced after confirmation.
- `appsscript.json` with the V8 runtime, `Etc/UTC` and the two narrowest scopes; `onInstall`.
- Unit tests, a browser flow test, README, TESTING.md and Marketplace listing data.

### Changed

- Setup reports which sheets it created and which it kept.
- The export only includes approved and scheduled posts dated today or later, with the date and time as text, a column with the composed post text, and a header row even when it is empty; past posts left out are counted.
- The menu is an add-on menu, and the calendar view and export open their sheet when they finish.
- *Platform Settings* no longer starts with placeholder handles, posting times and hashtag limits; those columns are left for you to fill in.

### Removed

- The `setWidth` call on the sidebar (sidebars are always 300 px wide).

## 1.0.0

- Original release.

# SocialFlow

**Author:** [Isreal Oyarinde](https://github.com/Primus-Izzy)

## 1. Summary

SocialFlow is a Google Sheets add-on for planning social media content. It keeps
a content calendar, a bank of content ideas and a per-platform character budget
inside the spreadsheet, and gives you a sidebar for composing posts, browsing a
month day by day, and moving posts to a different date and time.

SocialFlow does not publish anything. It plans, validates and exports; posting is
done by you or by whatever scheduling tool you feed the export into.

## 2. What the add-on does

### Content calendar
`Setup Content Calendar` builds four sheets — **Content Calendar**, **Content
Ideas**, **Platform Settings** and **Analytics** — with data validation on the
platform, content type, status and priority columns, plus conditional formatting
on the status column. Re-running setup when those sheets already hold data asks
for a YES/NO confirmation that names each sheet and its row count, and answering
no changes nothing.

Posts are created from the sidebar's *Create Post* tab and written to the Content
Calendar sheet with a sequential Post ID (`POST-yyyyMMdd-NNN`) that is never
reused, even after rows are deleted.

### Per-platform character limits
The limits live in one place, `platformLimits_()` in `Code.gs`, and everything
else reads them from there — the sidebar dropdown, the Platform Settings sheet
and the validation:

| Platform | Configured limit | Applies to |
| --- | --- | --- |
| X (Twitter) | 280 | post text |
| LinkedIn | 3000 | post text |
| Instagram | 2200 | caption |
| Facebook | 63206 | post text |
| TikTok | 2200 | caption |
| Threads | 500 | post text |
| YouTube | 5000 | description |
| Pinterest | 500 | description |

These are the limits SocialFlow is configured with. They are not read from the
platforms, so check them against each platform's current rules before relying on
them. Editing the Character Limit column in the Platform Settings sheet does not
change what is enforced — the sheet is filled from `Code.gs`, not the other way
round.

A post is measured as **caption + blank line + hashtags**, which is what the
sidebar counter says on screen. The client counter and the server-side check
compose the string the same way, so they never report different numbers.

* **While you type:** the counter under the caption shows `used / limit` for the
  selected platform, turns amber at 90% of the limit and red once it is over,
  and updates when you edit the caption, the hashtags or the platform.
* **When you save:** the server measures the composed post again before writing
  anything. Over the limit, `addPost` refuses and returns the platform, the
  limit, the actual length and the overflow; the sidebar shows that in a
  confirmation dialog and only re-submits if you accept.
* **When you schedule:** setting a post's status to `Scheduled` through
  `updatePostStatus` runs the same check against the row as it stands in the
  sheet, with the same confirmation.

### Content calendar view
`Generate Calendar View` (menu) writes the current month; the sidebar's
*Calendar* tab writes whichever month you pick. Either way the grid goes to a
sheet called **Calendar View**: a title row, weekday column headings and one row
per week, each day cell listing the posts on that day as `time platform — caption
[status]`. Days with no posts show only the day number — nothing is invented to
fill them. The whole grid is written with one batched `setValues` and one batched
`setBackgrounds`.

If a sheet named "Calendar View" exists and SocialFlow did not write it, the
add-on asks first, naming the sheet and its row count: from the menu through a
YES/NO dialog, from the sidebar through a confirmation prompt.

The sidebar shows the same month as a day-by-day list, filtered to a single week
if you choose one. Each post carries a date field, a time field and a Save
button, so a post can be moved without leaving the sidebar; the change is written
back to that Post ID's row in the Content Calendar sheet.

### Timezone, week start and date format
Post times used to be bare strings. SocialFlow now stores three settings per
document, in document properties, and shows the active one in the bar under the
sidebar header:

* **Timezone** — defaults to `Session.getScriptTimeZone()`, and you can pick any
  zone from a list that also contains the script's zone and this spreadsheet's
  own zone (both are labelled). The `timeZone` field in `appsscript.json` is the
  script's zone and is never treated as your choice.
* **Week starts on** — Sunday or Monday. The sheet grid and the sidebar's week
  numbering both follow it.
* **Date format** — `yyyy-MM-dd`, `dd/MM/yyyy` or `MM/dd/yyyy` for dates shown in
  the sidebar.

All server-side date formatting goes through `Utilities.formatDate` with an
explicit timezone. Weekday and month names in the sidebar come from the reader's
own locale via `toLocaleDateString`.

### Hashtag sets
Named sets of hashtags are saved with the document (document properties, up to 50
sets). From the *Create Post* tab you can insert a set into the hashtags field,
save the current hashtags as a new set or replace an existing one, rename a set,
or delete one. Deleting asks for confirmation first, naming the set and how many
hashtags it holds. Because a set is inserted into the hashtags field, everything
it adds is counted by the same character validation as anything typed by hand.

### Ideas, dashboard and export
The *Ideas* tab reads and writes the Content Ideas sheet. The *Dashboard* tab
counts posts by status and platform from the Content Calendar sheet. *Export for
Scheduling* copies approved and scheduled posts into an **Export for Scheduling**
sheet, formatted for pasting into a third-party scheduler.

## 3. Server functions

| Function | Purpose |
| --- | --- |
| `showSidebar` | Opens the sidebar |
| `setupContentCalendar` | Builds the four sheets, guarded by confirmation |
| `getPlatformLimits` | Serves the limit table and the caption/hashtag separator |
| `validatePostLength` | Measures a draft against its platform's limit |
| `addPost` | Creates a post; refuses over-limit posts until confirmed |
| `updatePostStatus` | Changes status; re-checks length when scheduling |
| `updatePostSchedule` | Moves one Post ID to a new date and time |
| `getCalendarMonth` | Month data for the sidebar, day by day |
| `generateCalendarView` | Writes the current month's grid (menu) |
| `generateCalendarViewFor` | Writes a chosen month's grid (sidebar) |
| `getSocialFlowSettings` / `saveSocialFlowSettings` | Timezone, week start, date format |
| `getHashtagSets` / `saveHashtagSet` / `renameHashtagSet` / `deleteHashtagSet` | Hashtag sets |
| `getContentCalendar` / `getContentIdeas` / `addContentIdea` / `getDashboardData` / `exportForScheduling` | Calendar, ideas, dashboard and export |

## 4. Storage

* **Sheets:** Content Calendar, Content Ideas, Platform Settings, Analytics,
  Calendar View, Export for Scheduling.
* **Document properties:** `SOCIALFLOW_TIMEZONE`, `SOCIALFLOW_WEEK_START`,
  `SOCIALFLOW_DATE_FORMAT`, `SOCIALFLOW_HASHTAG_SETS`,
  `SOCIALFLOW_CALENDAR_VIEW_OWNED`, and the `SOCIALFLOW_SEQ_*` ID counters.

## 5. Technical notes

* **Backend:** Google Apps Script (V8).
* **Frontend:** one HTML Service sidebar; every server-derived value is escaped
  before it reaches the page.
* **OAuth scopes:** `spreadsheets.currentonly` and `script.container.ui` — the
  add-on reads and writes only the spreadsheet it is installed in, and makes no
  external requests.
* **Quotas:** nothing here approaches an Apps Script quota; the calendar grid is
  a single batched read of the Content Calendar and a small number of batched
  writes.

## 6. Not included

* Publishing to any social platform. There is no API integration, no stored
  credential and no scheduled trigger — an exported row still has to be posted
  by you or by another tool.
* Engagement metrics. The Analytics sheet is a place for you to record them; the
  add-on does not fetch them from anywhere.

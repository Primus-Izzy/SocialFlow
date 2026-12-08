# SocialFlow

**Plan your social media posts in Google Sheets: a content calendar with per-platform character limits, an ideas bank, hashtag sets, a month view and an export for scheduling tools.**

SocialFlow is a Google Sheets editor add-on for social media managers, marketers and small businesses who want to plan content in a spreadsheet instead of a separate social media suite. It plans, validates and exports; it does not post to social networks itself.

- Repository: https://github.com/Primus-Izzy/SocialFlow
- Website: https://primus-izzy.github.io/SocialFlow/
- Author: [Isreal Oyarinde](https://github.com/Primus-Izzy)

## Features

- **Content calendar sheet** with date, time, platform, content type, caption, hashtags, media URL, status, assignee, priority, campaign and notes, dropdowns for platform, content type, status and priority (from row 2 down), and status colours (Draft, Review, Approved, Scheduled, Published, Failed).
- **Safe setup.** *Setup Content Calendar* creates the missing sheets (Content Calendar, Content Ideas, Platform Settings, Analytics) and refreshes dropdowns and colours on the existing ones. It never deletes posts, ideas, settings or metrics, so you can run it again at any time.
- **Per-platform character limits.** One list in `Code.gs` is the single source of the limits SocialFlow checks; the sidebar, the *Platform Settings* sheet and the server-side check all use it:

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

  These are SocialFlow's configured limits, not values read from the platforms; check them against each platform's current rules. A post is measured as **caption + blank line + hashtags**. The counter under the caption shows `used / limit`, turns amber at 90% and red when over. When you save, the server measures again and an over-limit post is only written after you confirm it; setting a post to *Scheduled* runs the same check.
- **Create posts from the sidebar** with validation and a status. Post and idea IDs (such as `POST-20261201-007`) never repeat, even after rows are deleted.
- **Hashtag sets** saved with the spreadsheet (up to 50): insert a set into the hashtags field (so it counts towards the limit), save the current hashtags as a set or update one, rename, and delete after confirmation.
- **Dashboard**: totals by status, posts in the next 7 days, unpublished posts dated in the past, posts in review, approved posts, open ideas, upcoming and recently added posts with a status dropdown on each, and a performance summary from the Analytics sheet (reach, engagements, engagement rate, best platform).
- **Status workflow.** Marking a post Published records the published date and adds it to the *Analytics* sheet so you can enter its metrics there.
- **Content ideas bank**: add ideas with category, platform, season and audience; *Use for a post* fills the post form, and the idea is marked Used when the post is created.
- **Calendar**: the sidebar shows any month day by day (optionally one week), with a date and time field on each post to move it; *Write month grid to sheet* (or the menu's *Generate Calendar View* for the current month) writes a *Calendar View* sheet with each day's posts. A sheet of yours with that name is only replaced after you confirm.
- **Timezone, week start and date format** per spreadsheet. The timezone defaults to the spreadsheet's own and decides what "today" and "this month" are; the dates and times you type are read exactly as the sheet shows them.
- **Export for scheduling**: approved and scheduled posts dated today or later go to an *Export for Scheduling* sheet (date and time as text, platform, caption, hashtags, media URL, post ID and the composed post text) to copy or import into a tool such as Buffer, Hootsuite or Later. **Copy as CSV** shows the same rows as CSV text to copy; to save a file, use **File > Download > Comma-separated values** on that sheet. A sheet of yours with that name is only replaced after you confirm.

## Install

**Google Workspace Marketplace:** coming soon.

### Try it from source

**a) Without tools**

1. Create a Google Sheet.
2. Choose **Extensions > Apps Script**.
3. In the Apps Script editor open **Project Settings** (gear icon) and tick **Show "appsscript.json" manifest file in editor**.
4. For each file in [`src/`](src/), create a file with the same name and paste its contents: `Code.gs` (script file), `sidebar.html` (HTML file; enter the name `sidebar` in lowercase, without `.html`), and replace the contents of `appsscript.json`.
5. Save the project, close the tab and reload the spreadsheet. The menu appears under **Extensions** (in a copied project it is listed under the project's name).

**b) With [clasp](https://github.com/google/clasp)**

```bash
npm install
npm run deploy -- login    # sign in to Google once
npm run deploy -- setup    # create the Apps Script project
npm run deploy -- push     # upload src/
```

Then, in the Apps Script editor (`npm run deploy -- open`), choose **Deploy > Test deployments**, select **Editor Add-on**, pick a test spreadsheet and click **Install**. Turn on the Apps Script API first at https://script.google.com/home/usersettings.

## Usage

1. Choose **Extensions > SocialFlow > Open Dashboard** and click **Set Up Content Calendar** (or use **Extensions > SocialFlow > Setup Content Calendar**). Fill in your handles and posting times in *Platform Settings* if you like; its Character Limit column shows the limits SocialFlow checks.
2. **Create Post** tab: pick the date, time, platform and content type, write the caption and hashtags (insert a saved hashtag set if you have one), optionally add a media URL, assignee, priority, campaign, status and notes, and click **Create Post**. If the post is over the platform's limit you are asked before it is saved. You can also type posts straight into the *Content Calendar* sheet.
3. **Ideas** tab: add ideas, and click **Use for a post** to start a post from one.
4. **Dashboard** tab: follow the numbers and change a post's status with its dropdown. Enter reach, likes, comments, shares and saves for published posts in the *Analytics* sheet to see the performance summary.
5. **Calendar** tab: choose a month and click **Show this month**; change a post's date or time and click **Save** to move it; **Write month grid to sheet** builds the *Calendar View* sheet. The timezone, week start and date format are set at the bottom of this tab.
6. **Export** tab: click **Export for Scheduling Tools** to fill the *Export for Scheduling* sheet, or **Copy as CSV** to get the rows as CSV text. From the menu, **Export for Scheduling** fills the sheet and explains how to download it.

## Permissions

| Scope | Why SocialFlow needs it |
|---|---|
| `https://www.googleapis.com/auth/spreadsheets.currentonly` | Create and update the SocialFlow sheets (calendar, ideas, platform settings, analytics, calendar view, export) in the spreadsheet where you use it, and nowhere else. |
| `https://www.googleapis.com/auth/script.container.ui` | Show the SocialFlow menu, sidebar, messages and confirmations. |

## Privacy

SocialFlow runs entirely in your Google account. Your plan is stored in the sheets of the spreadsheet you use it in. It also keeps a few values in the spreadsheet's document properties: the timezone, week start and date format, your hashtag sets, the ID counters (so IDs are never reused) and which *Calendar View* sheet it wrote. It does not connect to any social network, has no server, sends no data outside Google and loads no external fonts, scripts or analytics.

## Development

```bash
npm install
npm test          # static checks, runtime smoke tests and unit tests (node:test)
npm run test:ui   # renders the sidebar in headless Chromium (npx playwright install chromium)
npm run check     # readable static-check report
```

Layout:

- `src/` the add-on: `Code.gs` (server), `sidebar.html` and `appsscript.json`.
- `test/` unit tests (`socialflow.test.mjs`), smoke tests and static checks.
- `test-ui/` browser tests: `ui.test.mjs` clicks every control, `socialflow-flows.test.mjs` drives the main flows with real data.
- `tools/` the Apps Script mock runtime, static checker, browser harness and deploy script (synced from a shared template; do not edit here).
- `specs/` the original design documents (they describe a larger roadmap than what is implemented).

See [TESTING.md](TESTING.md) for the test report and [CHANGELOG.md](CHANGELOG.md) for changes.

## Contributing

Issues and pull requests are welcome on [GitHub](https://github.com/Primus-Izzy/SocialFlow). Please run `npm test` and `npm run test:ui` before opening a pull request.

## License

[MIT](LICENSE)

# Publishing SocialFlow on the Google Workspace Marketplace

This guide takes SocialFlow from this repository to a public listing on the
[Google Workspace Marketplace](https://workspace.google.com/marketplace). Steps 1 to 3 are done once
per Google account; the rest once per add-on. Google's reference:
[Publish an add-on](https://developers.google.com/workspace/add-ons/how-tos/publish-add-on-overview),
[Configure the Marketplace SDK](https://developers.google.com/workspace/marketplace/enable-configure-sdk),
[Create a store listing](https://developers.google.com/workspace/marketplace/create-listing).

**OAuth verification needed:** yes, sensitive-scope verification (free; Google asks for a demo video and it typically takes up to about 10 days).
Check the classification Google shows for each scope on the consent screen's Data Access page; it is authoritative.

## 1. Prepare your computer (once)

1. Install [Node.js](https://nodejs.org) 22 or later and [Git](https://git-scm.com).
2. Turn on the Apps Script API for your Google account: <https://script.google.com/home/usersettings>.
3. In this folder: `npm install`, then `npm run deploy -- login` (opens a browser to sign in).

## 2. Website and domain (once for all add-ons)

The listing needs a homepage, privacy policy, terms of service and support URL. They are already
written for SocialFlow and served by GitHub Pages:

| Page | URL |
|---|---|
| Homepage | https://primus-izzy.github.io/SocialFlow/ |
| Privacy policy | https://primus-izzy.github.io/SocialFlow/privacy.html |
| Terms of service | https://primus-izzy.github.io/SocialFlow/terms.html |
| Support | https://github.com/Primus-Izzy/SocialFlow/issues |

They are published from the `Primus-Izzy.github.io` repository (Settings > Pages > Deploy from
branch `main`, folder `/`). For the OAuth consent screen, Google must see that you own the domain:
in [Google Search Console](https://search.google.com/search-console) add the URL-prefix property
`https://primus-izzy.github.io/`, choose *HTML file* verification, and put the downloaded file in `publish/site-extra/` of
the GSheet-Addons repository (the website is rebuilt from that repository each time it is published,
so a file committed straight to `Primus-Izzy.github.io` would be removed). Once the website has been
published again with the file, press Verify. One verification covers all add-ons.

## 3. Create the Apps Script project

```bash
npm run deploy -- setup
npm run deploy -- push
```

`setup` creates a standalone Apps Script project called "SocialFlow" and writes `.clasp.json`
(keep it; it is ignored by git). To try the add-on before publishing: `npm run deploy -- open`, then
in the Apps Script editor **Deploy > Test deployments > Install**, open any spreadsheet and use
**Extensions > SocialFlow**.

## 4. Google Cloud project

1. In the [Google Cloud console](https://console.cloud.google.com/projectcreate) create a project
   named `socialflow`. Note its **project number** (Dashboard).
   Publishing needs this *standard* project; the default one Apps Script creates cannot be used.
2. In the Apps Script editor: **Project Settings > Google Cloud Platform (GCP) Project > Change
   project**, paste the project number, and confirm.

## 5. OAuth consent screen (Google Auth Platform)

In the Cloud console open **Google Auth Platform** (formerly *OAuth consent screen*):

- **Branding**: App name `SocialFlow` (50 characters max, must not contain "Google"); user support
  email; app logo `docs/assets/logo-120.png`; app homepage, privacy policy and terms links from the
  table above; authorized domain `primus-izzy.github.io`; developer contact email.
- **Audience**: User type **External**, then **Publish app** so the status is *In production* (an app
  left in *Testing* or set to *Internal* is a common rejection reason).
- **Data access**: add exactly these scopes (the same list as `src/appsscript.json`):

| Scope | What users see | Justification to paste |
|---|---|---|
| `https://www.googleapis.com/auth/spreadsheets.currentonly` | View and manage the spreadsheet you use the add-on in | Create and update the SocialFlow sheets (calendar, ideas, platform settings, analytics, calendar view, export) in the spreadsheet where SocialFlow is used, and nowhere else. |
| `https://www.googleapis.com/auth/script.container.ui` | Display and run third-party web content in prompts and sidebars inside Google applications | Show the SocialFlow menu, sidebar, messages and confirmations in Google Sheets. |

- **Verification**: submit the app for verification. Record a short screen video (unlisted YouTube
  link) that shows installing SocialFlow, the consent screen with the scopes above, and each feature
  that uses them.
  You can configure the Marketplace listing while verification is pending, but cannot publish until
  it is approved.

## 6. Google Workspace Marketplace SDK

1. **APIs & Services > Library**: enable **Google Workspace Marketplace SDK**.
2. Create a version to publish:
   ```bash
   npm run deploy -- release "SocialFlow 1.1.0"
   ```
   It prints the **Script ID** and **version number**.
3. Marketplace SDK > **App Configuration**:
   - App visibility: **Public**. This choice is permanent.
   - Installation settings: Individual + Admin install.
   - App integration: **Google Workspace add-on > Editor add-on > Sheets add-on**: enter the Script
     ID and the version number.
   - OAuth scopes: the same scopes as in step 5.
   - Developer information: name, website `https://primus-izzy.github.io/SocialFlow/`, email.
4. Marketplace SDK > **Store Listing**:

| Field | Value |
|---|---|
| App name | SocialFlow |
| Short description (200 characters max) | A social media content calendar in Google Sheets: plan posts per platform with character limits, track their status, keep ideas and hashtag sets, and export for scheduling tools. |
| Detailed description | the `description` text in `marketplace.json` (copy below) |
| Category | Marketing & analytics |
| Application icon 128x128 | `docs/assets/icon-128.png` |
| Application icon 32x32 | `docs/assets/icon-32.png` |
| Card banner 220x140 | `docs/assets/banner-220x140.png` |
| Screenshots (1280x800) | `docs/assets/screenshot-1.png`; add real screenshots from your own spreadsheets too |
| Terms of service URL | https://primus-izzy.github.io/SocialFlow/terms.html |
| Privacy policy URL | https://primus-izzy.github.io/SocialFlow/privacy.html |
| Support URL | https://github.com/Primus-Izzy/SocialFlow/issues |

Detailed description to paste:

```text
SocialFlow turns a Google Sheet into a social media content calendar. One click sets up a Content Calendar, a Content Ideas bank, Platform Settings and an Analytics sheet, with dropdowns and status colours. Running setup again never deletes your data.

Create posts from the sidebar with a date, time, platform, content type, caption, hashtags and media link. A live counter measures the caption, a blank line and the hashtags against the character limit SocialFlow has configured for each platform (X, LinkedIn, Instagram, Facebook, TikTok, Threads, YouTube, Pinterest), and an over-limit post is only saved or scheduled after you confirm. Save hashtag sets and insert them with one click. Every post gets an ID that is never reused.

The dashboard shows posts by status, what is coming up in the next seven days and posts that are overdue, with a status dropdown on each post. Marking a post Published adds it to the Analytics sheet, where you enter its metrics to see reach, engagement rate and your best platform.

Browse any month day by day in the sidebar and move posts to another date or time, write a month grid to a Calendar View sheet, turn ideas into posts, and choose the timezone, week start and date format. Export approved and scheduled posts to a sheet for scheduling tools, or copy them as CSV text.

SocialFlow plans and tracks content; it does not post to social networks, and all data stays in your spreadsheet.

Features:
- Content calendar sheet with platform, content type, status and priority dropdowns and status colours
- Non-destructive setup that never deletes existing posts, ideas, settings or metrics
- Per-platform character limits with a live counter and a confirmation before an over-limit post is saved or scheduled
- Hashtag sets: insert, save, rename and delete
- IDs that are never reused, even after rows are deleted
- Dashboard with upcoming, overdue and recent posts and a status dropdown on each
- Ideas bank with one-click 'Use for a post'
- Month view in the sidebar with rescheduling, and a Calendar View sheet for any month
- Timezone, week start and date format settings per spreadsheet
- Export for scheduling tools to a sheet, or as CSV text to copy
- Performance summary from the metrics you enter in the Analytics sheet

How to use:
1. Open Extensions > SocialFlow > Open Dashboard and click Set Up Content Calendar (or use Extensions > SocialFlow > Setup Content Calendar).
2. On the Create Post tab, fill in the post details, watch the character counter for the platform, and click Create Post.
3. Collect ideas on the Ideas tab and click Use for a post to start a post from one.
4. Change post statuses from the dashboard; published posts appear in the Analytics sheet for their metrics.
5. On the Calendar tab, choose a month, move posts with their date and time fields, and click Write month grid to sheet for a Calendar View sheet.
6. On the Export tab, click Export for Scheduling Tools to fill the Export for Scheduling sheet, or Copy as CSV to copy the rows into your scheduling tool.

SocialFlow is free and open source: https://github.com/Primus-Izzy/SocialFlow
```

5. Press **Publish**. Google reviews the listing (and the OAuth verification if needed) and emails
   you the result.

## 7. Releasing updates

```bash
npm test && npm run test:ui
npm run deploy -- release "What changed"
```

Then change the version number on the Marketplace SDK **App Configuration** page and save. Do not
create a new *deployment* for updates; editor add-ons are published by version number.

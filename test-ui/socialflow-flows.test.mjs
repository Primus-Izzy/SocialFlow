// Browser test of SocialFlow's main flows with realistic data (the generic ui.test.mjs only sees an
// empty spreadsheet): first-run setup from the sidebar, creating posts (HTML and formula-like text,
// an over-limit post that is confirmed), hashtag sets, an idea turned into a post, status changes
// from the dashboard, the month view with rescheduling, the Calendar View sheet, settings, and the
// export with Copy as CSV. google.script.run is wired to the real server code running in
// tools/gas-mock.
//
// Requires Playwright with Chromium: npx playwright install chromium
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createAddonRuntime } from '../tools/gas-mock/index.mjs';
import { loadPlaywright } from '../tools/ui-harness.mjs';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const pw = loadPlaywright();
const DAY = 24 * 60 * 60 * 1000;

function bridgeScript(serverFunctions) {
  return `(() => {
    const names = ${JSON.stringify(serverFunctions)};
    window.__pending = 0;
    const runner = (success, failure) => {
      const r = { withSuccessHandler: fn => runner(fn, failure), withFailureHandler: fn => runner(success, fn), withUserObject: () => r };
      for (const name of names) {
        r[name] = (...args) => {
          window.__pending++;
          window.__gasCall(name, JSON.stringify(args)).then(raw => {
            const res = JSON.parse(raw);
            setTimeout(() => {
              window.__pending--;
              if (res.ok) { if (success) success(res.value); }
              else if (failure) failure(new Error(res.error));
              else console.error('google.script.run.' + name + ' failed without a failure handler: ' + res.error);
            }, 0);
          });
        };
      }
      return r;
    };
    window.google = { script: { run: runner(null, null), host: { close() {}, setHeight() {}, setWidth() {} } } };
  })();`;
}

async function openUi(browser, rt, ui, answers) {
  const page = await browser.newPage({ viewport: { width: 300, height: 1100 } });
  const errors = [];
  const dialogs = [];
  page.on('pageerror', error => errors.push(`${error.name}: ${error.message}`));
  page.on('console', message => message.type() === 'error' && errors.push(message.text()));
  page.on('dialog', dialog => {
    dialogs.push(`${dialog.type()}: ${dialog.message()}`);
    if (dialog.type() === 'prompt') dialog.accept(answers.shift() ?? '');
    else dialog.accept();
  });
  await page.route('**/*', route => (/^(data:|about:blank)/.test(route.request().url()) ? route.continue() : route.abort()));
  await page.exposeBinding('__gasCall', async (_source, name, json) => {
    try {
      const value = rt.callFromClient(name, ...JSON.parse(json));
      for (const problem of rt.state.clientProblems.splice(0)) errors.push(`unsendable return value from ${problem.fn}(): ${problem.problems.join('; ')}`);
      return JSON.stringify({ ok: true, value: value === undefined ? null : value });
    } catch (error) {
      return JSON.stringify({ ok: false, error: String(error.message) });
    }
  });
  const html = ui.html.replace(/<head[^>]*>/i, head => `${head}<script>${bridgeScript(rt.functionNames().filter(n => !n.endsWith('_')))}</script>`);
  await page.setContent(html, { waitUntil: 'load' });
  await settle(page);
  return { page, errors, dialogs };
}

async function settle(page) {
  await page.waitForTimeout(50);
  for (let i = 0; i < 200 && (await page.evaluate(() => window.__pending)); i++) await page.waitForTimeout(25);
  await page.waitForTimeout(50);
}

test('setup, posts, hashtag sets, ideas, statuses, the calendar, settings and export work in the browser', { skip: !pw && 'playwright is not installed', timeout: 240000 }, async () => {
  const rt = createAddonRuntime(SRC, { spreadsheet: { name: 'Launch plan', sheets: { Notes: [['Keep me']] } }, timeZone: 'Asia/Tokyo' });
  const dayKey = offset => rt.eval(`Utilities.formatDate(new Date(Date.now() + ${offset * DAY}), 'Asia/Tokyo', 'yyyy-MM-dd')`);
  rt.call('showSidebar');
  const answers = ['Launch tags'];
  const browser = await pw.chromium.launch();
  try {
    const { page, errors, dialogs } = await openUi(browser, rt, rt.lastUi(), answers);
    const click = async selector => {
      await page.click(selector);
      await settle(page);
    };
    const text = async selector => (await page.innerText(selector)).replace(/\s+/g, ' ').trim();
    const tab = name => click(`.tab[data-tab="${name}"]`);

    // First run: a welcome and a setup button; nothing is created until it is clicked.
    assert.match(await text('#dashboard-stats'), /Welcome! SocialFlow keeps your plan in four sheets/);
    assert.deepEqual(rt.sheetNames(), ['Notes']);
    await click('#setup-btn');
    assert.match(await text('#dashboard-message'), /Created: Content Calendar, Content Ideas, Platform Settings, Analytics\./);
    assert.match(await text('#dashboard-stats'), /0 Total Posts/);
    assert.match(await text('#tz-bar'), /Dates and times: Asia\/Tokyo/);
    assert.equal(await page.inputValue('#date'), dayKey(0), 'today in the spreadsheet time zone');

    // A post with HTML and formula-like text, approved for the day after tomorrow.
    await tab('create');
    await page.fill('#date', dayKey(2));
    await page.fill('#time', '09:15');
    await page.selectOption('#platform', 'Twitter');
    await page.selectOption('#content-type', 'Post');
    await page.fill('#caption', '<b>Launch</b> day');
    await page.fill('#hashtags', '#launch #new');
    assert.match(await text('#char-counter'), /^31 \/ 280 characters for X \(Twitter\)/);

    // Save the hashtags as a set (the prompt is answered "Launch tags"), then insert it again.
    await click('#save-set-btn');
    assert.match(await text('#sets-message'), /Saved the hashtag set "Launch tags"/);
    await page.fill('#hashtags', '');
    await page.selectOption('#hashtag-set', 'Launch tags');
    await click('#insert-set-btn');
    assert.equal(await page.inputValue('#hashtags'), '#launch #new');

    await page.selectOption('#post-status', 'Approved');
    await page.fill('#campaign', '=SUM(1,2)');
    await click('#create-btn');
    assert.match(await text('#create-message'), /Post created\. Post ID: POST-\d{8}-001/);
    assert.equal(await page.inputValue('#date'), dayKey(0), 'the form is reset to today');

    // An over-limit post: the confirmation is accepted, so it is written.
    await page.fill('#date', dayKey(3));
    await page.fill('#time', '12:00');
    await page.selectOption('#platform', 'Threads');
    await page.selectOption('#content-type', 'Post');
    await page.fill('#caption', 'x'.repeat(520));
    assert.match(await text('#char-counter'), /Over the configured limit by 20/);
    await click('#create-btn');
    assert.match(dialogs.at(-1), /^confirm: Threads: the composed post is 520 characters, which is 20 over the 500-character limit/);
    assert.match(await text('#create-message'), /Post created\. Post ID: POST-\d{8}-002/);

    // An idea turned into a post.
    await tab('ideas');
    assert.match(await text('#ideas-list'), /No content ideas found/);
    await page.fill('#idea-title', 'Office tour');
    await page.fill('#idea-description', 'Show the new office in a short reel');
    await page.selectOption('#idea-category', 'Behind-the-scenes');
    await page.selectOption('#idea-platform', 'Instagram');
    await click('#idea-btn');
    assert.match(await text('#ideas-message'), /Content idea added successfully! Idea ID: IDEA-\d{8}-001/);
    await click('.use-idea-btn');
    assert.equal(await page.isVisible('#create'), true);
    assert.equal(await page.inputValue('#caption'), 'Show the new office in a short reel');
    assert.equal(await page.inputValue('#platform'), 'Instagram');
    assert.match(await text('#idea-banner'), /Creating a post from the idea "Office tour"/);
    await page.selectOption('#content-type', 'Reel');
    await page.fill('#date', dayKey(1));
    await page.fill('#time', '18:00');
    await click('#create-btn');
    assert.match(await text('#create-message'), /The idea it came from is now marked Used/);
    await tab('ideas');
    assert.match(await text('#ideas-list'), /Office tour Behind-the-scenes \| Instagram \| Used/);

    // Dashboard: counts, the posts as text, status changes.
    await tab('dashboard');
    assert.match(await text('#dashboard-stats'), /3 Total Posts 0 Published 0 Scheduled 2 Drafts/);
    assert.match(await text('#dashboard-stats'), /Next 7 days: 3/);
    assert.match(await text('#upcoming-posts'), /Instagram - Reel Draft Show the new office/);
    assert.match(await text('#upcoming-posts'), /<b>Launch<\/b> day/);
    assert.equal(await page.locator('#dashboard b').count(), 0, 'captions are shown as text');
    const reel = '#upcoming-posts .post-item:nth-child(1) .status-select';
    await page.selectOption(reel, 'Published');
    await settle(page);
    assert.match(await text('#dashboard-message'), /is now Published\. It was added to the Analytics sheet/);
    assert.equal(rt.values('Analytics').length, 2);
    // Scheduling the over-limit post asks again (accepted).
    const threads = '#upcoming-posts .post-item:nth-child(2) .status-select';
    assert.match(await text('#upcoming-posts .post-item:nth-child(2)'), /Threads/);
    await page.selectOption(threads, 'Scheduled');
    await settle(page);
    assert.match(dialogs.at(-1), /^confirm: Threads: the composed post is 520 characters/);
    assert.match(await text('#dashboard-message'), /is now Scheduled\./);
    assert.match(await text('#dashboard-stats'), /1 Published 1 Scheduled 0 Drafts/);

    // Calendar: the month with the launch post, rescheduling it, and the sheet grid.
    await tab('calendar');
    const [year, month] = dayKey(2).split('-');
    await page.selectOption('#cal-month', String(Number(month)));
    await page.fill('#cal-year', year);
    await click('#cal-load-btn');
    assert.match(await text('#calendar-days'), /times in Asia\/Tokyo/);
    assert.match(await text('#calendar-days'), /Twitter 09:15 Approved <b>Launch<\/b> day/);
    assert.match(await text('#calendar-data'), /Twitter - Post Approved <b>Launch<\/b> day/);
    const launchId = rt.callFromClient('getContentCalendar').posts.find(p => p.platform === 'Twitter').postId;
    await page.fill(`#time-${launchId}`, '10:45');
    await click(`.reschedule-btn[data-post-id="${launchId}"]`);
    assert.match(await text('#calendar-message'), new RegExp(`${launchId} moved to ${dayKey(2)} at 10:45 \\(Asia/Tokyo\\)`));
    await click('#cal-sheet-btn');
    assert.match(await text('#calendar-message'), /written to "Calendar View" — \d+ posts? placed, times shown in Asia\/Tokyo/);
    assert.ok(rt.sheetNames().includes('Calendar View'));

    // Settings: Monday week start and day-first dates.
    await page.selectOption('#week-start', 'MONDAY');
    await page.selectOption('#date-format', 'dd/MM/yyyy');
    await click('#save-settings-btn');
    assert.match(await text('#settings-message'), /Settings saved\. Dates and times are shown in Asia\/Tokyo\./);
    assert.match(await text('#tz-bar'), /week starts Monday · dd\/MM\/yyyy/);
    const [y2, m2, d2] = dayKey(2).split('-');
    assert.match(await text('#calendar-days'), new RegExp(`${d2}/${m2}/${y2}`));

    // Export, then Copy as CSV.
    await tab('export');
    await click('#export-btn');
    assert.match(await text('#export-message'), /Exported 2 posts ready for scheduling/);
    assert.match(await text('#export-results'), /File > Download > Comma-separated values/);
    await click('#csv-btn');
    const csv = await page.inputValue('#csv-text');
    const lines = csv.split('\n');
    assert.equal(lines[0], 'Scheduled Date,Scheduled Time,Platform,Content,Hashtags,Media URL,Post ID,Post Text');
    assert.match(lines[1], new RegExp(`^${dayKey(2)},10:45,Twitter,<b>Launch</b> day,#launch #new,,POST-\\d{8}-001,"<b>Launch</b> day$`));
    assert.match(await text('#export-message'), /2 posts as CSV below/);
    assert.deepEqual(rt.formulas('Content Calendar'), [], 'no formulas were created');
    assert.deepEqual(rt.values('Notes'), [['Keep me']]);

    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

// Unit tests for SocialFlow's core behaviour, run against the gas-mock Apps Script runtime.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createAddonRuntime } from '../tools/gas-mock/index.mjs';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const CALENDAR = 'Content Calendar';
const IDEAS = 'Content Ideas';
const PLATFORMS = 'Platform Settings';
const ANALYTICS = 'Analytics';
const EXPORT = 'Export for Scheduling';
const DAY = 24 * 60 * 60 * 1000;

function newRuntime(options = {}) {
  const rt = createAddonRuntime(SRC, { spreadsheet: { name: 'Social plan', sheets: { Sheet1: [['notes']] } }, ...options });
  assert.equal(rt.loadError, null);
  return rt;
}

/** A runtime with the SocialFlow sheets already set up. */
function setUp(options) {
  const rt = newRuntime(options);
  assert.equal(rt.call('setUpSheets').success, true);
  return rt;
}

/** 'yyyy-MM-dd' for today + offset days in the spreadsheet's time zone. */
const dayKey = (rt, offset = 0) => rt.eval(`Utilities.formatDate(new Date(Date.now() + ${offset * DAY}), SpreadsheetApp.getActive().getSpreadsheetTimeZone(), 'yyyy-MM-dd')`);

function post(rt, fields = {}) {
  return rt.callFromClient('addPost', {
    date: dayKey(rt, 1), time: '09:30', platform: 'Instagram', contentType: 'Post', caption: 'Hello world',
    hashtags: '#hello', mediaUrl: '', assignedTo: '', priority: 'Medium', campaign: '', notes: '', ...fields,
  });
}

const rows = (rt, sheet) => rt.values(sheet).slice(1);
const ruleCount = rt => rt.eval(`SpreadsheetApp.getActive().getSheetByName('${CALENDAR}').getConditionalFormatRules().length`);
const validation = (rt, sheet, a1) => rt.eval(`SpreadsheetApp.getActive().getSheetByName('${sheet}').getRange('${a1}').getDataValidation()`);
const docProperty = (rt, key) => rt.state.properties.document.get(key);

test('setup creates the four sheets with headers, dropdowns from row 2, platform limits and status colours', () => {
  const rt = newRuntime();
  rt.call('setupContentCalendar');
  assert.match(rt.state.alerts.at(-1).prompt, /^Created: Content Calendar, Content Ideas, Platform Settings, Analytics\./);
  assert.deepEqual(rt.sheetNames(), ['Sheet1', CALENDAR, IDEAS, PLATFORMS, ANALYTICS]);
  assert.deepEqual(rt.values(CALENDAR)[0].slice(0, 5), ['Post ID', 'Date', 'Time', 'Platform', 'Content Type']);
  assert.equal(rt.sheet(CALENDAR).getFrozenRows(), 1);
  // Platform Settings is filled from platformLimits_(), the single source of the limits.
  const platforms = rows(rt, PLATFORMS);
  assert.deepEqual(platforms.map(r => [r[0], r[2]]), [
    ['Twitter', 280], ['LinkedIn', 3000], ['Instagram', 2200], ['Facebook', 63206],
    ['TikTok', 2200], ['Threads', 500], ['YouTube', 5000], ['Pinterest', 500],
  ]);
  assert.equal(validation(rt, CALENDAR, 'D1'), null, 'the header row has no dropdown');
  assert.deepEqual(validation(rt, CALENDAR, 'D2').getCriteriaValues()[0], ['Twitter', 'LinkedIn', 'Instagram', 'Facebook', 'TikTok', 'Threads', 'YouTube', 'Pinterest']);
  assert.notEqual(validation(rt, CALENDAR, 'I2'), null);
  assert.equal(validation(rt, IDEAS, 'D1'), null);
  assert.notEqual(validation(rt, IDEAS, 'D2'), null);
  assert.equal(ruleCount(rt), 6);
});

test('running setup again keeps every post, idea, metric and setting, and does not pile up colour rules', () => {
  const rt = setUp();
  post(rt);
  rt.call('addContentIdea', { title: 'Tips thread', category: 'Educational' });
  rt.setValues(ANALYTICS, [[], ['POST-1', 'Instagram', '', 1200]]);
  // A Platform Settings sheet as version 1.0 wrote it: a handle of the user's, Facebook at 2,200, no Threads row.
  rt.eval(`(function () {
    const sheet = SpreadsheetApp.getActive().getSheetByName('${PLATFORMS}');
    sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).clearContent();
    sheet.getRange(2, 1, 2, 3).setValues([['Facebook', '@mybrand', 2200], ['Twitter', '@mybrand', 280]]);
    const calendar = SpreadsheetApp.getActive().getSheetByName('${CALENDAR}');
    calendar.getRange('D:D').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Facebook']).build());
    const legacy = SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Draft').setBackground('#E0E0E0').setRanges([calendar.getRange('I:I')]).build();
    const other = SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('VIP').setBackground('#FFD700').setRanges([calendar.getRange('L:L')]).build();
    const ownOnStatus = SpreadsheetApp.newConditionalFormatRule().whenTextContains('urgent').setBold(true).setRanges([calendar.getRange('I:I')]).build();
    calendar.setConditionalFormatRules(calendar.getConditionalFormatRules().concat([legacy, other, ownOnStatus]));
  })()`);
  const before = { posts: rows(rt, CALENDAR), ideas: rows(rt, IDEAS), analytics: rows(rt, ANALYTICS) };

  rt.call('setupContentCalendar');
  assert.equal(rt.state.alerts.filter(a => /YES/.test(a.buttons)).length, 0, 'nothing to confirm: setup never erases data');
  assert.match(rt.state.alerts.at(-1).prompt, /already set up\. Kept existing sheets and their data: Content Calendar, Content Ideas, Platform Settings, Analytics\./);
  assert.match(rt.state.alerts.at(-1).prompt, /Platform Settings now shows the character limits SocialFlow checks \(6 platform rows added\)/);
  assert.deepEqual(rows(rt, CALENDAR), before.posts);
  assert.deepEqual(rows(rt, IDEAS), before.ideas);
  assert.deepEqual(rows(rt, ANALYTICS), before.analytics);
  const platforms = rows(rt, PLATFORMS);
  assert.deepEqual(platforms.slice(0, 2).map(r => r.slice(0, 3)), [['Facebook', '@mybrand', 63206], ['Twitter', '@mybrand', 280]]);
  assert.deepEqual(platforms.slice(2).map(r => r[0]), ['LinkedIn', 'Instagram', 'TikTok', 'Threads', 'YouTube', 'Pinterest']);
  assert.equal(ruleCount(rt), 8, 'six status rules (the old ones replaced) plus the two rules of the user');
  assert.equal(validation(rt, CALENDAR, 'D1'), null, 'the dropdown on the header cell is removed');
});

test('posts are validated with friendly messages and nothing is written', () => {
  const missing = newRuntime();
  assert.match(post(missing).error, /run Setup Content Calendar first/);

  const rt = setUp();
  assert.match(post(rt, { date: '' }).error, /Choose the date/);
  assert.match(post(rt, { date: '2026-02-30' }).error, /Choose the date/);
  assert.match(post(rt, { time: '9.30' }).error, /HH:mm/);
  assert.match(post(rt, { time: '25:00' }).error, /HH:mm/);
  assert.match(post(rt, { platform: 'MySpace' }).error, /Choose a platform/);
  assert.match(post(rt, { contentType: '' }).error, /Choose a content type/);
  assert.match(post(rt, { caption: '  ' }).error, /Enter a caption/);
  assert.match(post(rt, { mediaUrl: 'javascript:alert(1)' }).error, /must start with http/);
  assert.match(post(rt, { status: 'Published' }).error, /A new post can be Draft, Review, Approved, Scheduled/);
  assert.equal(rows(rt, CALENDAR).length, 0);
});

test('a post is saved under its headers with a real date, defaults and formula-like text kept as text', () => {
  const rt = setUp({ timeZone: 'Asia/Tokyo' });
  const result = post(rt, { date: '2026-12-15', platform: 'Twitter', caption: '=HYPERLINK("http://x")', hashtags: '@everyone', priority: 'Unknown', status: '' });
  assert.equal(result.success, true, result.error);
  assert.match(result.postId, /^POST-\d{8}-001$/);
  const [row] = rows(rt, CALENDAR);
  assert.equal(row[1].toISOString(), '2026-12-14T15:00:00.000Z', 'midnight on Dec 15 in Tokyo, as Sheets stores a typed date');
  assert.equal(row[2], '09:30');
  assert.equal(row[5], '=HYPERLINK("http://x")');
  assert.equal(row[6], '@everyone');
  assert.deepEqual(rt.formulas(CALENDAR), [], 'the caption is text, not a formula');
  assert.equal(row[8], 'Draft');
  assert.equal(row[10], 'Medium');
  assert.equal(Object.prototype.toString.call(row[13]), '[object Date]');
});

test('an over-limit post is only written after the user confirms it (caption + blank line + hashtags)', () => {
  const rt = setUp();
  const caption = 'a'.repeat(270);
  const refused = post(rt, { platform: 'Twitter', caption, hashtags: '#launch #news' });
  assert.equal(refused.success, false);
  assert.equal(refused.needsConfirmation, true);
  assert.equal(refused.reason, 'over-limit');
  assert.equal(refused.validation.length, 270 + 2 + 13);
  assert.equal(refused.validation.overflow, 5);
  assert.match(refused.message, /X \(Twitter\): the composed post is 285 characters, which is 5 over the 280-character limit/);
  assert.equal(rows(rt, CALENDAR).length, 0, 'nothing is written before confirmation');

  assert.equal(post(rt, { platform: 'Twitter', caption, hashtags: '#launch #news', confirmOverLimit: true }).success, true);
  assert.equal(rows(rt, CALENDAR).length, 1);
  assert.equal(rt.callFromClient('validatePostLength', { platform: 'Facebook', caption, hashtags: '#a' }).validation.overLimit, false);
});

test('IDs never repeat after rows are deleted, and columns are found by header when one is inserted', () => {
  const rt = setUp();
  const ids = [post(rt).postId, post(rt).postId, post(rt).postId];
  assert.deepEqual(ids.map(id => id.slice(-3)), ['001', '002', '003']);
  rt.eval(`SpreadsheetApp.getActive().getSheetByName('${CALENDAR}').deleteRow(4)`);
  assert.equal(post(rt).postId.slice(-3), '004', 'the deleted ID is not reused');

  // A column of the user's in front of Post ID: everything still lands under its header.
  rt.eval(`(function () {
    const sheet = SpreadsheetApp.getActive().getSheetByName('${CALENDAR}');
    sheet.insertColumnBefore(1);
    sheet.getRange(1, 1).setValue('Approver');
  })()`);
  const next = post(rt, { caption: 'Shifted', status: 'Approved' });
  assert.equal(next.postId.slice(-3), '005');
  const last = rows(rt, CALENDAR).at(-1);
  assert.deepEqual([last[0], last[1], last[4], last[6], last[9]], ['', next.postId, 'Instagram', 'Shifted', 'Approved']);
  const ideaIds = [rt.call('addContentIdea', { title: 'A' }).ideaId, rt.call('addContentIdea', { title: 'B' }).ideaId];
  assert.deepEqual(ideaIds.map(id => id.slice(0, 5) + id.slice(-3)), ['IDEA-001', 'IDEA-002']);
});

test('the dashboard reaches the sidebar as plain data, or asks for setup without creating anything', () => {
  const fresh = newRuntime();
  assert.deepEqual(fresh.callFromClient('getDashboardData'), { success: true, needsSetup: true });
  assert.deepEqual(fresh.sheetNames(), ['Sheet1'], 'loading the dashboard creates nothing');

  const rt = setUp();
  post(rt, { caption: 'Today', date: dayKey(rt, 0), time: '00:30', status: 'Scheduled' });
  post(rt, { caption: 'Tomorrow', status: 'Approved' });
  post(rt, { caption: 'Last week', date: dayKey(rt, -7), status: 'Approved' });
  post(rt, { caption: 'In ten days', date: dayKey(rt, 10) });
  rt.callFromClient('updatePostStatus', rt.callFromClient('getContentCalendar').posts[0].postId, 'Published');
  const data = rt.callFromClient('getDashboardData');
  assert.ok(data, 'no Date objects (the sidebar would receive null)');
  assert.deepEqual(rt.state.clientProblems, []);
  assert.equal(data.stats.totalPosts, 4);
  assert.equal(data.stats.publishedPosts, 1);
  assert.equal(data.stats.thisWeek, 2, 'today and tomorrow');
  assert.equal(data.stats.overdue, 0, 'the past post was published');
  assert.deepEqual(data.upcomingPosts.map(p => p.caption), ['Today', 'Tomorrow', 'In ten days']);
  assert.deepEqual(data.recentPosts.map(p => p.caption), ['In ten days', 'Last week', 'Tomorrow', 'Today']);
  assert.equal(data.upcomingPosts[0].time, '00:30');
  assert.equal(data.upcomingPosts[0].displayDate, dayKey(rt, 0));
});

test('status changes: validated, columns by header, over-limit scheduling confirmed, publishing feeds Analytics once', () => {
  const rt = setUp();
  const { postId } = post(rt, { platform: 'LinkedIn', contentType: 'Article' });
  assert.match(rt.call('updatePostStatus', postId, 'Done').error, /Status must be one of/);
  assert.match(rt.call('updatePostStatus', 'POST-0', 'Published').error, /no longer in the Content Calendar/);

  // Move the Status column: version 1.0 wrote to fixed columns 9 and 15.
  rt.eval(`SpreadsheetApp.getActive().getSheetByName('${CALENDAR}').insertColumnBefore(2)`);
  const result = rt.callFromClient('updatePostStatus', postId, 'Published');
  assert.equal(result.success, true, result.error);
  assert.equal(result.analyticsRowAdded, true);
  assert.match(result.message, /is now Published\. It was added to the Analytics sheet/);
  const [row] = rows(rt, CALENDAR);
  assert.equal(row[9], 'Published', 'Status (now column J)');
  assert.equal(Object.prototype.toString.call(row[15]), '[object Date]', 'Published Date (now column P)');
  assert.deepEqual(rows(rt, ANALYTICS).map(r => r.slice(0, 2)), [[postId, 'LinkedIn']]);
  assert.equal(rt.call('updatePostStatus', postId, 'Published').analyticsRowAdded, false);
  assert.equal(rows(rt, ANALYTICS).length, 1);

  // A post that went over the limit with confirmation is checked again when it is scheduled.
  const long = post(rt, { platform: 'Threads', caption: 'b'.repeat(600), confirmOverLimit: true });
  const asked = rt.callFromClient('updatePostStatus', long.postId, 'Scheduled');
  assert.equal(asked.needsConfirmation, true);
  assert.match(asked.message, /Threads: the composed post is 608 characters/);
  assert.equal(rows(rt, CALENDAR)[1][9], 'Draft', 'not changed before confirmation');
  assert.equal(rt.callFromClient('updatePostStatus', long.postId, 'Scheduled', true).success, true);
  assert.equal(rows(rt, CALENDAR)[1][9], 'Scheduled');
});

test('ideas are validated, listed as plain data and marked Used when a post is created from them', () => {
  const rt = setUp();
  assert.match(rt.call('addContentIdea', { title: ' ' }).error, /Enter a title/);
  assert.match(rt.call('addContentIdea', { title: 'X', category: 'Gossip' }).error, /category from the list/);
  assert.match(rt.call('addContentIdea', { title: 'X', platform: 'MySpace' }).error, /platform from the list/);
  const first = rt.callFromClient('addContentIdea', { title: 'Behind the scenes', description: '=Office tour', category: 'Behind-the-scenes', platform: 'Instagram' });
  const second = rt.callFromClient('addContentIdea', { title: 'Poll', category: 'Trending' });
  assert.equal(first.success && second.success, true);
  assert.deepEqual(rt.formulas(IDEAS), []);

  const created = post(rt, { ideaId: first.ideaId });
  assert.equal(created.ideaUsed, true);
  const ideas = rt.callFromClient('getContentIdeas').ideas;
  assert.deepEqual(ideas.map(idea => [idea.title, idea.status]), [['Poll', 'New'], ['Behind the scenes', 'Used']]);
  assert.equal(ideas[1].description, '=Office tour');
});

test('the sidebar month lists each day with its posts, honouring week start and date format', () => {
  const rt = setUp({ timeZone: 'Asia/Tokyo' });
  post(rt, { date: '2026-12-01', time: '08:00', platform: 'LinkedIn', contentType: 'Article' });
  post(rt, { date: '2026-12-01', time: '07:00', platform: 'Instagram', contentType: 'Reel', status: 'Approved' });
  post(rt, { date: '2026-11-30', platform: 'Twitter' });
  rt.call('saveSocialFlowSettings', { timezone: 'Asia/Tokyo', weekStart: 'MONDAY', dateFormat: 'dd/MM/yyyy' });

  const month = rt.callFromClient('getCalendarMonth', { month: 12, year: 2026 });
  assert.equal(month.success, true, month.error);
  assert.equal(month.monthLabel, 'December 2026');
  assert.equal(month.days.length, 31);
  assert.equal(month.postCount, 2, 'only December posts');
  assert.equal(month.weeks, 5, 'Dec 1, 2026 is a Tuesday: weeks starting Monday');
  assert.deepEqual(month.days[0].posts.map(p => [p.time, p.platform]), [['07:00', 'Instagram'], ['08:00', 'LinkedIn']]);
  assert.equal(month.days[0].displayDate, '01/12/2026');
  assert.equal(month.days[6].weekIndex, 2, 'Monday Dec 7 starts week 2');
  assert.match(rt.call('getCalendarMonth', { month: 13, year: 2026 }).error, /between 1 and 12/);
});

test('times typed in other ways are read as the sheet shows them, and weekday headings are right far east of UTC', () => {
  const rt = setUp({ timeZone: 'Pacific/Auckland' });
  post(rt, { date: '2027-01-01', time: '' });
  post(rt, { date: '2027-01-01', time: '' });
  rt.eval(`(function () {
    const sheet = SpreadsheetApp.getActive().getSheetByName('${CALENDAR}');
    sheet.getRange('C2').setValue('2:30 PM');
    sheet.getRange('C3').setValue('7.05');
  })()`);
  const day = rt.callFromClient('getCalendarMonth', { month: 1, year: 2027 }).days[0];
  assert.deepEqual(day.posts.map(p => p.time), ['07:05', '14:30']);

  assert.equal(rt.callFromClient('generateCalendarViewFor', { month: 1, year: 2027 }).success, true);
  const view = rt.values('Calendar View');
  assert.deepEqual(view[1], ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']);
  assert.match(view[2][5], /^1\n07:05 Instagram/, 'January 1, 2027 is a Friday');
});

test('the SocialFlow timezone decides what today is but never moves a post to another day', () => {
  const rt = setUp({ timeZone: 'America/New_York' });
  post(rt, { date: '2030-01-15', time: '09:30', caption: 'Launch', status: 'Scheduled' });
  rt.call('saveSocialFlowSettings', { timezone: 'America/Los_Angeles', weekStart: 'SUNDAY', dateFormat: 'yyyy-MM-dd' });
  const month = rt.callFromClient('getCalendarMonth', { month: 1, year: 2030 });
  assert.deepEqual(month.days.filter(d => d.posts.length).map(d => [d.date, d.posts[0].time]), [['2030-01-15', '09:30']]);
  assert.equal(month.timezone, 'America/Los_Angeles');
  assert.equal(rt.callFromClient('getContentCalendar').upcoming[0].date, '2030-01-15');

  const settings = rt.callFromClient('getSocialFlowSettings');
  assert.equal(settings.today, rt.eval(`Utilities.formatDate(new Date(), 'America/Los_Angeles', 'yyyy-MM-dd')`));
  assert.equal(settings.spreadsheetTimeZone, 'America/New_York');
});

test('settings default to the spreadsheet timezone and are validated', () => {
  const rt = setUp({ timeZone: 'Europe/Berlin' });
  const settings = rt.callFromClient('getSocialFlowSettings');
  assert.equal(settings.timezone, 'Europe/Berlin', 'not the script (manifest) timezone');
  assert.equal(settings.weekStart, 'SUNDAY');
  assert.equal(settings.dateFormat, 'yyyy-MM-dd');
  assert.ok(settings.timeZones.includes('Europe/Berlin'));
  assert.equal('scriptTimeZone' in settings, false);

  assert.match(rt.call('saveSocialFlowSettings', { timezone: '' }).error, /Choose a timezone/);
  assert.match(rt.call('saveSocialFlowSettings', { timezone: 'Mars/Olympus' }).error, /not a timezone SocialFlow offers/);
  const saved = rt.call('saveSocialFlowSettings', { timezone: 'Asia/Kolkata', weekStart: 'MONDAY', dateFormat: 'nonsense' });
  assert.deepEqual([saved.timezone, saved.weekStart, saved.dateFormat], ['Asia/Kolkata', 'MONDAY', 'yyyy-MM-dd']);
  assert.equal(docProperty(rt, 'SOCIALFLOW_TIMEZONE'), 'Asia/Kolkata');
});

test('the Calendar View sheet is written in one grid and a sheet of the user\'s is only replaced after confirmation', () => {
  const rt = setUp({ timeZone: 'Asia/Tokyo' });
  post(rt, { date: '2026-12-01', time: '07:00', platform: 'Instagram', caption: 'Reel teaser', status: 'Approved' });
  const written = rt.callFromClient('generateCalendarViewFor', { month: 12, year: 2026 });
  assert.equal(written.success, true, written.error);
  assert.equal(written.postsPlaced, 1);
  const view = rt.values('Calendar View');
  assert.equal(view[0][0], 'December 2026');
  assert.deepEqual(view[1], ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']);
  assert.equal(view[2][2], '1\n07:00 Instagram — Reel teaser [Approved]', 'Dec 1, 2026 is a Tuesday');
  assert.equal(view[2][1], '', 'days outside the month stay empty');
  assert.match(view[7][0], /^Dates and times are shown in Asia\/Tokyo\. Week starts on Sunday\./);
  assert.equal(rt.spreadsheet.getActiveSheet().getName(), 'Calendar View', 'the sheet opens');
  assert.equal(rt.callFromClient('generateCalendarViewFor', { month: 1, year: 2027 }).success, true, 'its own sheet is replaced without asking');

  // The user deletes SocialFlow's sheet and makes their own with the same name.
  rt.eval(`(function () {
    const ss = SpreadsheetApp.getActive();
    ss.deleteSheet(ss.getSheetByName('Calendar View'));
    ss.insertSheet('Calendar View').getRange('A1').setValue('My notes');
  })()`);
  const asked = rt.callFromClient('generateCalendarViewFor', { month: 12, year: 2026 });
  assert.equal(asked.needsConfirmation, true);
  assert.match(asked.error, /already exists and was not written by SocialFlow\. It holds 1 row/);
  assert.equal(rt.values('Calendar View')[0][0], 'My notes', 'nothing written before confirmation');
  assert.equal(rt.callFromClient('generateCalendarViewFor', { month: 12, year: 2026, confirmOverwrite: true }).success, true);
  assert.equal(rt.values('Calendar View')[0][0], 'December 2026');
});

test('from the menu, the calendar view asks before overwriting and explains a missing content calendar', () => {
  const rt = newRuntime();
  rt.call('generateCalendarView');
  assert.match(rt.state.alerts.at(-1).prompt, /Calendar view failed: .*run Setup Content Calendar first/);
  rt.call('exportForSchedulingFromMenu');
  assert.match(rt.state.alerts.at(-1).prompt, /run Setup Content Calendar first/);
  assert.deepEqual(rt.sheetNames(), ['Sheet1'], 'no empty output sheets are left behind');

  const declined = setUp({ uiResponses: { alert: prompt => (/Continue\?/.test(prompt) ? 'NO' : undefined) } });
  declined.setValues('Calendar View', [['Notes of the user']]);
  const result = declined.call('generateCalendarView');
  assert.equal(result.cancelled, true);
  assert.equal(declined.values('Calendar View')[0][0], 'Notes of the user');

  const ready = setUp();
  post(ready, { date: dayKey(ready, 0) });
  ready.call('generateCalendarView');
  assert.match(ready.state.alerts.at(-1).prompt, /written to "Calendar View" — 1 post placed, times shown in America\/New_York\./);
});

test('posts can be moved to another day and time', () => {
  const rt = setUp();
  const { postId } = post(rt, { date: '2030-03-10', time: '10:00' });
  assert.match(rt.call('updatePostSchedule', postId, '2030-02-30', '10:00').error, /is not a date that exists/);
  assert.match(rt.call('updatePostSchedule', postId, '10/03/2030', '10:00').error, /yyyy-MM-dd/);
  assert.match(rt.call('updatePostSchedule', postId, '2030-03-11', '25:99').error, /HH:mm/);
  assert.match(rt.call('updatePostSchedule', 'POST-404', '2030-03-11', '').error, /no longer in the Content Calendar/);

  rt.eval(`SpreadsheetApp.getActive().getSheetByName('${CALENDAR}').insertColumnBefore(2)`);
  const moved = rt.callFromClient('updatePostSchedule', postId, '2030-03-12', '18:45');
  assert.equal(moved.success, true, moved.error);
  assert.match(moved.message, /moved to 2030-03-12 at 18:45/);
  const posts = rt.callFromClient('getContentCalendar').posts;
  assert.deepEqual([posts[0].date, posts[0].time], ['2030-03-12', '18:45']);
  const [row] = rows(rt, CALENDAR);
  assert.equal(row[1], '', 'the inserted column is left alone');
});

test('export writes upcoming approved and scheduled posts with text dates and returns the rows for Copy as CSV', () => {
  const rt = setUp();
  post(rt, { caption: 'Later, "quoted"', date: dayKey(rt, 3), time: '18:00', status: 'Scheduled', hashtags: '#later' });
  post(rt, { caption: 'Soon', date: dayKey(rt, 0), time: '08:05', status: 'Approved', hashtags: '', mediaUrl: 'https://example.com/a.png' });
  post(rt, { caption: 'Past', date: dayKey(rt, -1), status: 'Approved' });
  post(rt, { caption: '=1+1', date: dayKey(rt, 2) });

  const result = rt.callFromClient('exportForScheduling');
  assert.equal(result.count, 2);
  assert.equal(result.skippedPast, 1);
  assert.match(result.message, /Exported 2 posts .* 1 approved or scheduled post dated before today was left out/);
  const header = ['Scheduled Date', 'Scheduled Time', 'Platform', 'Content', 'Hashtags', 'Media URL', 'Post ID', 'Post Text'];
  assert.deepEqual(result.rows[0], header);
  assert.deepEqual(result.rows.slice(1).map(r => [r[0], r[1], r[2], r[3], r[7]]), [
    [dayKey(rt, 0), '08:05', 'Instagram', 'Soon', 'Soon'],
    [dayKey(rt, 3), '18:00', 'Instagram', 'Later, "quoted"', 'Later, "quoted"\n\n#later'],
  ]);
  const exported = rt.values(EXPORT);
  assert.deepEqual(exported[0], header);
  assert.equal(exported[1][0], dayKey(rt, 0), 'the date is text, not a date cell');
  assert.equal(exported[1][5], 'https://example.com/a.png');
  assert.equal(rt.spreadsheet.getActiveSheet().getName(), EXPORT);

  rt.call('exportForSchedulingFromMenu');
  assert.match(rt.state.alerts.at(-1).prompt, /File > Download > Comma-separated values/);

  // With nothing ready the sheet still has its header row.
  const empty = setUp();
  post(empty, { status: 'Draft' });
  const none = empty.callFromClient('exportForScheduling');
  assert.deepEqual([none.count, none.rows.length], [0, 1]);
  assert.deepEqual(empty.values(EXPORT), [header]);
  assert.match(none.message, /Set posts dated today or later to Approved or Scheduled/);
});

test('export never replaces a sheet of the user\'s without confirmation', () => {
  const rt = setUp({ uiResponses: { alert: prompt => (/Continue\?/.test(prompt) ? 'NO' : undefined) } });
  post(rt, { status: 'Approved' });
  rt.setValues(EXPORT, [['Client', 'Phone'], ['Acme', '555']]);
  const asked = rt.callFromClient('exportForScheduling');
  assert.equal(asked.needsConfirmation, true);
  assert.match(asked.error, /already exists and was not written by SocialFlow\. It holds 2 rows/);
  rt.call('exportForSchedulingFromMenu');
  assert.deepEqual(rt.values(EXPORT)[0], ['Client', 'Phone'], 'declined from the menu: unchanged');

  assert.equal(rt.callFromClient('exportForScheduling', { confirmOverwrite: true }).count, 1);
  // A sheet written by an earlier version (seven columns) is recognised as SocialFlow's.
  rt.setValues(EXPORT, [['Scheduled Date', 'Scheduled Time', 'Platform', 'Content', 'Hashtags', 'Media URL', 'Post ID', '']]);
  assert.equal(rt.callFromClient('exportForScheduling').success, true);
});

test('hashtag sets are saved, replaced, renamed and deleted after confirmation', () => {
  const rt = setUp();
  assert.match(rt.call('saveHashtagSet', '', '#a').error, /Give the set a name/);
  assert.match(rt.call('saveHashtagSet', 'Launch', '  ').error, /no hashtags/);
  const saved = rt.callFromClient('saveHashtagSet', 'Launch', '#launch #new');
  assert.equal(saved.success, true);
  assert.match(saved.message, /Saved the hashtag set "Launch"/);
  const replaced = rt.callFromClient('saveHashtagSet', 'launch', '#launch #new #today');
  assert.equal(replaced.replaced, true);
  assert.deepEqual(replaced.sets, [{ name: 'Launch', tags: '#launch #new #today' }]);
  rt.call('saveHashtagSet', 'Evergreen', '#tips');
  assert.match(rt.call('renameHashtagSet', 'Launch', 'evergreen').error, /already exists/);
  assert.equal(rt.callFromClient('renameHashtagSet', 'Launch', 'Product launch').name, 'Product launch');

  const asked = rt.callFromClient('deleteHashtagSet', 'Product launch');
  assert.equal(asked.needsConfirmation, true);
  assert.match(asked.message, /\(3 hashtags\)\? This cannot be undone/);
  assert.equal(rt.callFromClient('getHashtagSets').sets.length, 2, 'nothing deleted yet');
  assert.equal(rt.callFromClient('deleteHashtagSet', 'Product launch', true).success, true);
  assert.deepEqual(JSON.parse(docProperty(rt, 'SOCIALFLOW_HASHTAG_SETS')), [{ name: 'Evergreen', tags: '#tips' }]);
});

test('the content calendar listing and the performance summary are plain data', () => {
  const rt = setUp();
  post(rt, { caption: 'B', date: dayKey(rt, 2), status: 'Scheduled' });
  post(rt, { caption: 'A', date: dayKey(rt, 1), status: 'Approved' });
  post(rt, { caption: 'Old', date: dayKey(rt, -3), status: 'Scheduled' });
  rt.eval(`SpreadsheetApp.getActive().getSheetByName('${CALENDAR}').insertRowAfter(2)`);
  const calendar = rt.callFromClient('getContentCalendar');
  assert.deepEqual(calendar.posts.map(p => p.caption), ['Old', 'A', 'B'], 'blank rows are skipped');
  assert.deepEqual(calendar.upcoming.map(p => p.caption), ['A', 'B']);

  assert.equal(rt.callFromClient('getDashboardData').performance, null, 'no metrics entered yet');
  rt.setValues(ANALYTICS, [[], ['POST-1', 'Instagram', '', 1000, 1500, 80, 10, 5, 5], ['POST-2', 'Twitter', '', 500, 600, 10, 0, 5, 0]]);
  assert.deepEqual(rt.callFromClient('getDashboardData').performance, {
    trackedPosts: 2, totalReach: 1500, totalEngagements: 115, engagementRate: 7.7,
    bestPlatform: { name: 'Instagram', engagementRate: 10 },
  });
});

test('a content calendar with a broken header row gives a friendly error', () => {
  const rt = createAddonRuntime(SRC, { spreadsheet: { name: 'S', sheets: { [CALENDAR]: [['When', 'What'], ['x', 'y']] } } });
  assert.match(rt.callFromClient('getDashboardData').error, /missing the columns Post ID, Date, Platform, Caption, Status/);
  assert.match(rt.call('addPost', { date: '2026-12-01', platform: 'Instagram', contentType: 'Post', caption: 'Hi' }).error, /missing the columns/);
  assert.match(rt.callFromClient('exportForScheduling').error, /missing the columns/);
});

test('the sidebar opens without a width (sidebars are always 300 px) and the menu is an add-on menu', () => {
  const rt = newRuntime();
  rt.call('onInstall', rt.installEvent());
  assert.deepEqual(rt.menuItems().map(i => i.functionName), ['showSidebar', 'setupContentCalendar', 'generateCalendarView', 'exportForSchedulingFromMenu']);
  rt.call('showSidebar');
  assert.equal(rt.lastUi().type, 'sidebar');
  assert.equal(rt.lastUi().width, null);
  assert.equal(rt.manifest.timeZone, 'Etc/UTC');
});

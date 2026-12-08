// The sheets SocialFlow works with. Columns are found by their header text in row 1, so inserting
// or moving a column does not break reading or writing.
const CALENDAR_SHEET = 'Content Calendar';
const IDEAS_SHEET = 'Content Ideas';
const PLATFORM_SHEET = 'Platform Settings';
const ANALYTICS_SHEET = 'Analytics';
const CALENDAR_VIEW_SHEET = 'Calendar View';
const EXPORT_SHEET = 'Export for Scheduling';

const CONTENT_TYPES = ['Post', 'Story', 'Reel', 'Video', 'Carousel', 'Live', 'Poll', 'Article'];
const POST_STATUSES = ['Draft', 'Review', 'Approved', 'Scheduled', 'Published', 'Failed'];
const NEW_POST_STATUSES = ['Draft', 'Review', 'Approved', 'Scheduled'];
const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];
const IDEA_CATEGORIES = ['Educational', 'Entertainment', 'Promotional', 'Behind-the-scenes', 'User-generated', 'Trending', 'Evergreen'];
const IDEA_STATUSES = ['New', 'In Progress', 'Ready', 'Used', 'Archived'];

const CALENDAR_HEADERS = [
  'Post ID', 'Date', 'Time', 'Platform', 'Content Type', 'Caption',
  'Hashtags', 'Media URL', 'Status', 'Assigned To', 'Priority',
  'Campaign', 'Notes', 'Created Date', 'Published Date'
];
const IDEA_HEADERS = [
  'Idea ID', 'Title', 'Description', 'Category', 'Platform', 'Season/Event',
  'Target Audience', 'Status', 'Priority', 'Created Date', 'Notes'
];
const PLATFORM_HEADERS = [
  'Platform', 'Account Handle', 'Character Limit', 'Optimal Post Times',
  'Hashtag Limit', 'Content Guidelines', 'Active', 'Notes'
];
const ANALYTICS_HEADERS = [
  'Post ID', 'Platform', 'Published Date', 'Reach', 'Impressions', 'Likes',
  'Comments', 'Shares', 'Saves', 'Click-Through Rate', 'Engagement Rate', 'Notes'
];
// The first seven columns are the ones earlier versions wrote, so an export sheet written by them
// is recognised as SocialFlow's own. Post Text is the caption and hashtags composed exactly as the
// length check measures them.
const EXPORT_HEADERS = [
  'Scheduled Date', 'Scheduled Time', 'Platform', 'Content', 'Hashtags', 'Media URL', 'Post ID', 'Post Text'
];

const STATUS_COLOURS = [
  { status: 'Draft', background: '#E0E0E0' },
  { status: 'Review', background: '#FFF176' },
  { status: 'Approved', background: '#C8E6C9' },
  { status: 'Scheduled', background: '#BBDEFB' },
  { status: 'Published', background: '#4CAF50', font: '#FFFFFF' },
  { status: 'Failed', background: '#F44336', font: '#FFFFFF' }
];

function onOpen(e) {
  const ui = SpreadsheetApp.getUi();
  ui.createAddonMenu()
    .addItem('Open Dashboard', 'showSidebar')
    .addItem('Setup Content Calendar', 'setupContentCalendar')
    .addItem('Generate Calendar View', 'generateCalendarView')
    .addSeparator()
    .addItem('Export for Scheduling', 'exportForSchedulingFromMenu')
    .addToUi();
}

function onInstall(e) {
  onOpen(e);
}

function showSidebar() {
  const html = HtmlService.createHtmlOutputFromFile('sidebar')
    .setTitle('SocialFlow Dashboard');
  SpreadsheetApp.getUi().showSidebar(html);
}

/**
 * Menu: creates the SocialFlow sheets that are missing and refreshes dropdowns and status colours
 * on the ones that exist. Posts, ideas, platform settings and metrics already in the sheets are
 * never erased, so setup can be run again at any time.
 */
function setupContentCalendar() {
  try {
    const result = setUpSheets();
    const ui = getUiSafe_();
    if (ui) {
      ui.alert('SocialFlow', result.success ? result.message : 'Setup failed: ' + result.error, ui.ButtonSet.OK);
    }
    return result;
  } catch (error) {
    console.error('Error in setupContentCalendar:', error);
    const ui = getUiSafe_();
    if (ui) {
      ui.alert('Setup failed: ' + error.toString());
    }
    return { success: false, error: error.toString() };
  }
}

/**
 * Sidebar (first-run button) and menu: sets up the four SocialFlow sheets.
 * Returns { success, created, kept, message }.
 */
function setUpSheets() {
  try {
    return withDocumentLock_(function() {
      const results = [
        setupContentCalendarSheet(),
        setupContentIdeasSheet(),
        setupPlatformSettingsSheet(),
        setupAnalyticsSheet()
      ];
      applyConditionalFormatting();

      const created = results.filter(function(r) { return r.created; }).map(function(r) { return r.name; });
      const kept = results.filter(function(r) { return !r.created; }).map(function(r) { return r.name; });
      let message = created.length ?
        'Created: ' + created.join(', ') + '.' :
        'All SocialFlow sheets were already set up.';
      if (kept.length) {
        message += ' Kept existing sheets and their data: ' + kept.join(', ') + '.';
      }
      const platforms = results[2];
      if (!platforms.created && (platforms.limitsUpdated || platforms.rowsAdded)) {
        message += ' Platform Settings now shows the character limits SocialFlow checks' +
          (platforms.rowsAdded ? ' (' + platforms.rowsAdded + ' platform row' + (platforms.rowsAdded === 1 ? '' : 's') + ' added)' : '') + '.';
      }
      message += ' Your content calendar is ready to use.';
      return { success: true, created: created, kept: kept, message: message };
    });
  } catch (error) {
    console.error('Error in setUpSheets:', error);
    return { success: false, error: error.toString() };
  }
}

function setupContentCalendarSheet() {
  return prepareSheet_({
    name: CALENDAR_SHEET,
    colour: '#4CAF50',
    headers: CALENDAR_HEADERS,
    widths: [130, 100, 80, 100, 120, 200, 150, 150, 100, 120, 80, 120, 150, 120, 120],
    // The platform list comes from the single source of truth in platformLimits_(), so the
    // sheet, the sidebar and the length validation can never drift apart.
    lists: {
      'Platform': platformNames_(),
      'Content Type': CONTENT_TYPES,
      'Status': POST_STATUSES,
      'Priority': PRIORITIES
    },
    formats: { 'Date': 'yyyy-mm-dd', 'Time': 'hh:mm', 'Created Date': 'yyyy-mm-dd hh:mm', 'Published Date': 'yyyy-mm-dd hh:mm' }
  });
}

function setupContentIdeasSheet() {
  return prepareSheet_({
    name: IDEAS_SHEET,
    colour: '#FF9800',
    headers: IDEA_HEADERS,
    widths: [130, 150, 200, 120, 100, 120, 130, 100, 80, 120, 150],
    lists: {
      'Category': IDEA_CATEGORIES,
      'Platform': platformNames_(),
      'Status': IDEA_STATUSES,
      'Priority': PRIORITIES
    },
    formats: { 'Created Date': 'yyyy-mm-dd hh:mm' }
  });
}

function setupPlatformSettingsSheet() {
  // One row per platform SocialFlow knows about. The character limit column is
  // filled from platformLimits_() so the sheet shows exactly what the validation
  // enforces; the remaining columns are left blank for the user to fill in,
  // because SocialFlow has no way to know an account handle or a posting time.
  const platformRow = function(p) {
    return [
      p.platform,
      '',
      p.limit,
      '',
      '',
      '',
      true,
      'Limit configured in SocialFlow for the ' + p.scope + ' text. Editing this cell does not change validation.'
    ];
  };

  const result = prepareSheet_({
    name: PLATFORM_SHEET,
    colour: '#2196F3',
    headers: PLATFORM_HEADERS,
    widths: [100, 120, 100, 150, 100, 200, 80, 150],
    lists: {},
    formats: {}
  });
  const sheet = result.sheet;
  result.limitsUpdated = 0;
  result.rowsAdded = 0;

  if (result.created || sheet.getLastRow() < 2) {
    const platformData = platformLimits_().map(platformRow);
    sheet.getRange(2, 1, platformData.length, platformData[0].length).setValues(platformData);
    return result;
  }

  // An existing sheet keeps the user's handles, posting times and notes. Only the Character
  // Limit column is brought in line with the limits SocialFlow checks, and platforms it does
  // not list yet are added at the end.
  const columns = result.columns;
  if (columns['Platform'] === undefined) return result;
  const lastRow = sheet.getLastRow();
  const width = sheet.getLastColumn();
  const values = sheet.getRange(2, 1, lastRow - 1, width).getValues();
  const listed = {};
  values.forEach(function(row, index) {
    const config = platformLimitFor_(row[columns['Platform']]);
    if (!config) return;
    listed[config.platform] = true;
    const limitColumn = columns['Character Limit'];
    if (limitColumn !== undefined && Number(row[limitColumn]) !== config.limit) {
      sheet.getRange(index + 2, limitColumn + 1).setValue(config.limit);
      result.limitsUpdated++;
    }
  });

  const missing = platformLimits_().filter(function(p) { return !listed[p.platform]; });
  if (missing.length) {
    const rows = missing.map(function(p) {
      const source = platformRow(p);
      return rowFromFields_(sheet, columns, {
        'Platform': source[0],
        'Character Limit': source[2],
        'Active': source[6],
        'Notes': source[7]
      });
    });
    sheet.getRange(lastRow + 1, 1, rows.length, rows[0].length).setValues(rows);
    result.rowsAdded = rows.length;
  }
  return result;
}

function setupAnalyticsSheet() {
  return prepareSheet_({
    name: ANALYTICS_SHEET,
    colour: '#9C27B0',
    headers: ANALYTICS_HEADERS,
    widths: [130, 100, 120, 80, 100, 80, 80, 80, 80, 120, 120, 150],
    lists: { 'Platform': platformNames_() },
    formats: { 'Published Date': 'yyyy-mm-dd hh:mm' }
  });
}

/**
 * Creates a sheet when it is missing, writes the header row when row 1 is empty, and applies the
 * dropdowns from row 2 down. Column widths and number formats are only set on a new sheet, so the
 * user's own layout survives running setup again. Nothing below the header is ever cleared.
 */
function prepareSheet_(spec) {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = spreadsheet.getSheetByName(spec.name);
  const created = !sheet;
  if (created) {
    sheet = spreadsheet.insertSheet(spec.name);
  }

  const lastColumn = sheet.getLastColumn();
  const headerEmpty = lastColumn === 0 ||
    sheet.getRange(1, 1, 1, lastColumn).getValues()[0].every(function(value) { return value === '' || value === null; });
  if (headerEmpty) {
    sheet.getRange(1, 1, 1, spec.headers.length).setValues([spec.headers])
      .setFontWeight('bold').setBackground(spec.colour).setFontColor('white');
  }
  if (created) {
    spec.widths.forEach(function(width, index) {
      sheet.setColumnWidth(index + 1, width);
    });
  }
  sheet.setFrozenRows(1);

  // Version 1.0 put the dropdowns on whole columns, which flagged the header cells as invalid.
  sheet.getRange(1, 1, 1, Math.max(1, sheet.getLastColumn())).clearDataValidations();
  const columns = headerColumns_(sheet);
  const rows = sheet.getMaxRows() - 1;
  if (rows >= 1) {
    Object.keys(spec.lists).forEach(function(header) {
      if (columns[header] === undefined) return;
      sheet.getRange(2, columns[header] + 1, rows, 1).setDataValidation(
        SpreadsheetApp.newDataValidation()
          .requireValueInList(spec.lists[header], true)
          .setAllowInvalid(true)
          .build());
    });
    if (created) {
      Object.keys(spec.formats).forEach(function(header) {
        if (columns[header] === undefined) return;
        sheet.getRange(2, columns[header] + 1, rows, 1).setNumberFormat(spec.formats[header]);
      });
    }
  }

  return { name: spec.name, sheet: sheet, created: created, columns: columns };
}

/**
 * Colours the Status column of the Content Calendar. SocialFlow's own status rules, from this or
 * an earlier version, are replaced rather than added again; every other rule is kept.
 */
function applyConditionalFormatting() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const calendarSheet = spreadsheet.getSheetByName(CALENDAR_SHEET);
  if (!calendarSheet) return;
  const statusIndex = headerColumns_(calendarSheet)['Status'];
  if (statusIndex === undefined) return;

  const statusColumn = statusIndex + 1;
  const statusRange = calendarSheet.getRange(2, statusColumn, Math.max(1, calendarSheet.getMaxRows() - 1), 1);
  const rules = calendarSheet.getConditionalFormatRules().filter(function(rule) {
    return !isStatusColourRule_(rule, statusColumn);
  });

  STATUS_COLOURS.forEach(function(colour) {
    let builder = SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo(colour.status)
      .setBackground(colour.background)
      .setRanges([statusRange]);
    if (colour.font) {
      builder = builder.setFontColor(colour.font);
    }
    rules.push(builder.build());
  });
  calendarSheet.setConditionalFormatRules(rules);
}

/** True for a "text is exactly <status>" rule that covers only the Status column. */
function isStatusColourRule_(rule, statusColumn) {
  const condition = rule.getBooleanCondition();
  if (!condition || String(condition.getCriteriaType()) !== 'TEXT_EQUAL_TO') return false;
  if (POST_STATUSES.indexOf(String(condition.getCriteriaValues()[0])) === -1) return false;
  return rule.getRanges().every(function(range) {
    return range.getColumn() === statusColumn && range.getNumColumns() === 1;
  });
}

/**
 * Adds a post to the Content Calendar.
 * postData = { date: 'yyyy-MM-dd', time: 'HH:mm', platform, contentType, caption, hashtags,
 *   mediaUrl, status, assignedTo, priority, campaign, notes, ideaId, confirmOverLimit }
 */
function addPost(postData) {
  try {
    const data = postData || {};
    const posts = readPosts_();
    if (!posts.sheet) {
      return { success: false, error: 'Content Calendar sheet not found. Please run Setup Content Calendar first.' };
    }
    if (posts.error) {
      return { success: false, error: posts.error };
    }

    const fields = validatePostFields_(data);
    if (fields.error) {
      return { success: false, error: fields.error };
    }

    // Server-side length check is the authority. A post that overflows the
    // configured limit is never written until the user has confirmed it.
    const measurement = measurePost_(fields.caption, fields.hashtags, fields.platform);
    if (measurement.overLimit && !data.confirmOverLimit) {
      return {
        success: false,
        needsConfirmation: true,
        reason: 'over-limit',
        validation: measurement,
        error: overLimitMessage_(measurement),
        message: overLimitMessage_(measurement)
      };
    }

    const sheet = posts.sheet;
    const postId = withDocumentLock_(function() {
      const id = nextRecordId_(sheet, 'POST', posts.columns['Post ID'] + 1);
      const rowData = rowFromFields_(sheet, posts.columns, {
        'Post ID': id,
        'Date': fields.date,
        'Time': fields.time,
        'Platform': fields.platform,
        'Content Type': fields.contentType,
        'Caption': fields.caption,
        'Hashtags': fields.hashtags,
        'Media URL': fields.mediaUrl,
        'Status': fields.status,
        'Assigned To': fields.assignedTo,
        'Priority': fields.priority,
        'Campaign': fields.campaign,
        'Notes': fields.notes,
        'Created Date': new Date()
      });
      sheet.getRange(sheet.getLastRow() + 1, 1, 1, rowData.length).setValues([sanitizeRowValues_(rowData)]);
      return id;
    });

    const ideaUsed = data.ideaId ? markIdeaUsed_(String(data.ideaId)) : false;
    return { success: true, postId: postId, validation: measurement, ideaUsed: ideaUsed };
  } catch (error) {
    console.error('Error in addPost:', error);
    return { success: false, error: error.toString() };
  }
}

/** Checks and tidies the fields of a new post. Returns { error } or the cleaned fields. */
function validatePostFields_(data) {
  const date = String(data.date == null ? '' : data.date).trim();
  if (!isCalendarDate_(date)) {
    return { error: 'Choose the date of the post.' };
  }
  const time = String(data.time == null ? '' : data.time).trim();
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    return { error: 'Enter the time as HH:mm (24-hour), for example 14:30.' };
  }
  const platform = platformLimitFor_(data.platform);
  if (!platform) {
    return { error: 'Choose a platform.' };
  }
  if (CONTENT_TYPES.indexOf(data.contentType) === -1) {
    return { error: 'Choose a content type.' };
  }
  const caption = cleanText_(data.caption, 50000);
  if (!caption) {
    return { error: 'Enter a caption for the post.' };
  }
  const mediaUrl = cleanText_(data.mediaUrl, 2000);
  if (mediaUrl && !/^https?:\/\/\S+$/i.test(mediaUrl)) {
    return { error: 'The media URL must start with http:// or https://.' };
  }
  const status = data.status ? String(data.status) : 'Draft';
  if (NEW_POST_STATUSES.indexOf(status) === -1) {
    return { error: 'A new post can be ' + NEW_POST_STATUSES.join(', ') + '. Set it to Published from the dashboard once it is live.' };
  }

  return {
    date: date,
    time: time,
    platform: platform.platform,
    contentType: data.contentType,
    caption: caption,
    hashtags: cleanText_(data.hashtags, 2000),
    mediaUrl: mediaUrl,
    status: status,
    assignedTo: cleanText_(data.assignedTo, 200),
    priority: PRIORITIES.indexOf(data.priority) !== -1 ? data.priority : 'Medium',
    campaign: cleanText_(data.campaign, 200),
    notes: cleanText_(data.notes, 50000)
  };
}

/**
 * All posts as plain data (dates as yyyy-MM-dd text), sorted by date and time, plus the next ten
 * approved or scheduled posts from today on.
 */
function getContentCalendar() {
  try {
    const posts = readPosts_();
    if (!posts.sheet) {
      return { success: false, error: 'Content Calendar sheet not found. Please run Setup Content Calendar first.' };
    }
    if (posts.error) {
      return { success: false, error: posts.error };
    }

    const settings = readSettings_();
    const today = todayKey_(settings.timezone);
    const sorted = sortPosts_(posts.posts);
    const toClient = function(post) { return toClientPost_(post, settings.dateFormat); };
    return {
      success: true,
      today: today,
      timezone: settings.timezone,
      posts: sorted.map(toClient),
      upcoming: sorted.filter(function(post) {
        return post.date && post.date >= today && (post.status === 'Approved' || post.status === 'Scheduled');
      }).slice(0, 10).map(toClient)
    };
  } catch (error) {
    console.error('Error in getContentCalendar:', error);
    return { success: false, error: error.toString() };
  }
}

/**
 * Sets a post's status. Publishing records the Published Date and adds the post to the Analytics
 * sheet so its metrics can be entered there.
 */
function updatePostStatus(postId, status, confirmOverLimit) {
  try {
    const newStatus = String(status == null ? '' : status);
    if (POST_STATUSES.indexOf(newStatus) === -1) {
      return { success: false, error: 'Status must be one of: ' + POST_STATUSES.join(', ') + '.' };
    }

    const posts = readPosts_();
    if (!posts.sheet) {
      return { success: false, error: 'Content Calendar sheet not found. Please run Setup Content Calendar first.' };
    }
    if (posts.error) {
      return { success: false, error: posts.error };
    }

    const id = String(postId == null ? '' : postId).trim();
    const post = posts.posts.filter(function(item) { return item.postId === id; })[0];
    if (!post) {
      return { success: false, error: 'Post ' + id + ' is no longer in the Content Calendar. Refresh and try again.' };
    }

    // Scheduling a post is the last moment SocialFlow can warn about a caption
    // that overflows the platform limit, so the same check runs here.
    if (newStatus === 'Scheduled') {
      const measurement = measurePost_(post.caption, post.hashtags, post.platform);
      if (measurement.overLimit && !confirmOverLimit) {
        return {
          success: false,
          needsConfirmation: true,
          reason: 'over-limit',
          postId: id,
          status: newStatus,
          validation: measurement,
          error: overLimitMessage_(measurement),
          message: overLimitMessage_(measurement)
        };
      }
    }

    let analyticsRowAdded = false;
    withDocumentLock_(function() {
      const sheet = posts.sheet;
      sheet.getRange(post.row, posts.columns['Status'] + 1).setValue(newStatus);
      if (newStatus === 'Published') {
        const publishedColumn = posts.columns['Published Date'];
        if (publishedColumn !== undefined && !post.published) {
          sheet.getRange(post.row, publishedColumn + 1).setValue(new Date());
        }
        analyticsRowAdded = addAnalyticsRow_(post);
      }
    });

    return {
      success: true,
      postId: id,
      status: newStatus,
      analyticsRowAdded: analyticsRowAdded,
      message: id + ' is now ' + newStatus + '.' +
        (analyticsRowAdded ? ' It was added to the Analytics sheet so you can enter its metrics.' : '')
    };
  } catch (error) {
    console.error('Error in updatePostStatus:', error);
    return { success: false, error: error.toString() };
  }
}

/** Adds a published post to the Analytics sheet, once per Post ID. The metrics are entered by the user. */
function addAnalyticsRow_(post) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ANALYTICS_SHEET);
  if (!sheet) return false;
  const columns = headerColumns_(sheet);
  if (columns['Post ID'] === undefined) return false;
  const lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    const ids = sheet.getRange(2, columns['Post ID'] + 1, lastRow - 1, 1).getValues();
    for (let i = 0; i < ids.length; i++) {
      if (String(ids[i][0]).trim() === post.postId) return false;
    }
  }
  const row = rowFromFields_(sheet, columns, {
    'Post ID': post.postId,
    'Platform': post.platform,
    'Published Date': new Date()
  });
  sheet.getRange(lastRow + 1, 1, 1, row.length).setValues([sanitizeRowValues_(row)]);
  return true;
}

/**
 * Adds an idea to the Content Ideas sheet.
 * ideaData = { title, description, category, platform, season, targetAudience, status, priority, notes }
 */
function addContentIdea(ideaData) {
  try {
    const data = ideaData || {};
    const ideas = readIdeas_();
    if (!ideas.sheet) {
      return { success: false, error: 'Content Ideas sheet not found. Please run Setup Content Calendar first.' };
    }
    if (ideas.error) {
      return { success: false, error: ideas.error };
    }

    const title = cleanText_(data.title, 300);
    if (!title) {
      return { success: false, error: 'Enter a title for the idea.' };
    }
    if (data.category && IDEA_CATEGORIES.indexOf(data.category) === -1) {
      return { success: false, error: 'Choose a category from the list.' };
    }
    const platform = data.platform ? platformLimitFor_(data.platform) : null;
    if (data.platform && !platform) {
      return { success: false, error: 'Choose a platform from the list.' };
    }

    const sheet = ideas.sheet;
    const ideaId = withDocumentLock_(function() {
      const id = nextRecordId_(sheet, 'IDEA', ideas.columns['Idea ID'] + 1);
      const rowData = rowFromFields_(sheet, ideas.columns, {
        'Idea ID': id,
        'Title': title,
        'Description': cleanText_(data.description, 50000),
        'Category': data.category || '',
        'Platform': platform ? platform.platform : '',
        'Season/Event': cleanText_(data.season, 200),
        'Target Audience': cleanText_(data.targetAudience, 200),
        'Status': IDEA_STATUSES.indexOf(data.status) !== -1 ? data.status : 'New',
        'Priority': PRIORITIES.indexOf(data.priority) !== -1 ? data.priority : 'Medium',
        'Created Date': new Date(),
        'Notes': cleanText_(data.notes, 50000)
      });
      sheet.getRange(sheet.getLastRow() + 1, 1, 1, rowData.length).setValues([sanitizeRowValues_(rowData)]);
      return id;
    });

    return { success: true, ideaId: ideaId };
  } catch (error) {
    console.error('Error in addContentIdea:', error);
    return { success: false, error: error.toString() };
  }
}

/** Ideas as plain data: open ideas first, newest first; used and archived ideas last. */
function getContentIdeas() {
  try {
    const ideas = readIdeas_();
    if (!ideas.sheet) {
      return { success: false, error: 'Content Ideas sheet not found. Please run Setup Content Calendar first.' };
    }
    if (ideas.error) {
      return { success: false, error: ideas.error };
    }

    const done = function(idea) { return idea.status === 'Used' || idea.status === 'Archived' ? 1 : 0; };
    const list = ideas.ideas.slice().sort(function(a, b) {
      return done(a) - done(b) || b.row - a.row;
    }).map(function(idea) {
      return {
        ideaId: idea.ideaId,
        title: idea.title,
        description: idea.description,
        category: idea.category,
        platform: idea.platform,
        season: idea.season,
        targetAudience: idea.targetAudience,
        status: idea.status,
        priority: idea.priority
      };
    });
    return { success: true, ideas: list };
  } catch (error) {
    console.error('Error in getContentIdeas:', error);
    return { success: false, error: error.toString() };
  }
}

/** Marks an idea Used once a post has been created from it. */
function markIdeaUsed_(ideaId) {
  const ideas = readIdeas_();
  if (!ideas.sheet || ideas.error || ideas.columns['Status'] === undefined) return false;
  const idea = ideas.ideas.filter(function(item) { return item.ideaId === ideaId; })[0];
  if (!idea) return false;
  ideas.sheet.getRange(idea.row, ideas.columns['Status'] + 1).setValue('Used');
  return true;
}

/**
 * Menu entry point: writes the month grid for the month that is current in the
 * document's configured timezone. Overwriting a "Calendar View" sheet that
 * SocialFlow did not create is confirmed through the spreadsheet UI.
 */
function generateCalendarView() {
  try {
    const settings = readSettings_();
    const now = new Date();
    const year = parseInt(Utilities.formatDate(now, settings.timezone, 'yyyy'), 10);
    const month = parseInt(Utilities.formatDate(now, settings.timezone, 'MM'), 10);

    let result = writeCalendarGrid_(year, month, settings, false);

    if (result.needsConfirmation) {
      const ui = getUiSafe_();
      if (!ui) {
        return { success: false, error: result.error };
      }
      const response = ui.alert('Overwrite the sheet "' + result.sheetName + '"?',
        result.error + '\n\nEverything on that sheet will be replaced by the ' +
        'calendar grid. Continue?', ui.ButtonSet.YES_NO);
      if (response !== ui.Button.YES) {
        return { success: false, cancelled: true, error: 'Calendar view cancelled. No sheet was changed.' };
      }
      result = writeCalendarGrid_(year, month, settings, true);
    }

    const ui2 = getUiSafe_();
    if (ui2) {
      ui2.alert(result.success ? result.message : ('Calendar view failed: ' + result.error));
    }
    return result;
  } catch (error) {
    console.error('Error in generateCalendarView:', error);
    return { success: false, error: error.toString() };
  }
}

/**
 * Sidebar entry point: writes the month grid for the month the user chose.
 * options = { month: 1-12, year: number, confirmOverwrite: boolean }
 */
function generateCalendarViewFor(options) {
  try {
    const opts = options || {};
    const settings = readSettings_();
    const chosen = resolveMonth_(opts.month, opts.year, settings.timezone);
    if (!chosen.success) {
      return chosen;
    }
    return writeCalendarGrid_(chosen.year, chosen.month, settings, opts.confirmOverwrite === true);
  } catch (error) {
    console.error('Error in generateCalendarViewFor:', error);
    return { success: false, error: error.toString() };
  }
}

/**
 * Writes one month as a weekday-by-week grid.
 * Values, backgrounds and font colours each go out in a single batched write.
 * Days with no posts are written as the bare day number — nothing is invented
 * to fill them.
 */
function writeCalendarGrid_(year, month, settings, allowOverwrite) {
  const sheetName = CALENDAR_VIEW_SHEET;
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const props = PropertiesService.getDocumentProperties();
  let sheet = spreadsheet.getSheetByName(sheetName);

  // The property holds the ID of the sheet SocialFlow wrote ('yes' from earlier versions), so a
  // sheet of the user's that later takes the same name is not mistaken for SocialFlow's.
  const owned = props.getProperty('SOCIALFLOW_CALENDAR_VIEW_OWNED');
  const generatedByUs = !!sheet && (owned === 'yes' || owned === String(sheet.getSheetId()));
  if (sheet && !generatedByUs && !allowOverwrite) {
    const rows = sheet.getLastRow();
    return {
      success: false,
      needsConfirmation: true,
      reason: 'overwrite-sheet',
      sheetName: sheetName,
      rows: rows,
      error: 'The sheet "' + sheetName + '" already exists and was not written by ' +
        'SocialFlow. It holds ' + rows + ' row' + (rows === 1 ? '' : 's') +
        ' that the calendar grid would replace.'
    };
  }

  const posts = readPosts_();
  if (!posts.sheet) {
    return { success: false, error: 'Content Calendar sheet not found. Please run Setup Content Calendar first.' };
  }
  if (posts.error) {
    return { success: false, error: posts.error };
  }

  const byDay = indexPostsByDay_(posts.posts);
  const totalDays = daysInMonth_(year, month);
  const firstColumn = weekColumn_(dayOfWeek_(year, month, 1), settings.weekStart);
  const weeks = Math.ceil((firstColumn + totalDays) / 7);

  const values = [];
  const backgrounds = [];
  for (let w = 0; w < weeks; w++) {
    const rowValues = [];
    const rowColours = [];
    for (let c = 0; c < 7; c++) {
      rowValues.push('');
      rowColours.push('#f5f5f5');
    }
    values.push(rowValues);
    backgrounds.push(rowColours);
  }

  let placed = 0;
  for (let day = 1; day <= totalDays; day++) {
    const cellIndex = firstColumn + day - 1;
    const w = Math.floor(cellIndex / 7);
    const c = cellIndex % 7;
    const dayPosts = byDay[dateKey_(year, month, day)] || [];

    let text = String(day);
    if (dayPosts.length > 0) {
      text += '\n' + dayPosts.map(function(p) {
        return (p.time ? p.time + ' ' : '') + p.platform + ' — ' + p.caption + ' [' + p.status + ']';
      }).join('\n');
      placed += dayPosts.length;
      backgrounds[w][c] = '#e8f5e9';
    } else {
      backgrounds[w][c] = '#ffffff';
    }
    values[w][c] = text;
  }

  if (!sheet) {
    sheet = spreadsheet.insertSheet(sheetName);
  } else {
    sheet.clear();
  }

  const monthLabel = monthLabel_(year, month, settings.timezone);
  sheet.getRange(1, 1).setValue(monthLabel);
  sheet.getRange(1, 1).setFontSize(14).setFontWeight('bold');

  const headers = [];
  for (let c = 0; c < 7; c++) {
    headers.push(weekdayHeading_(c, settings.weekStart));
  }
  sheet.getRange(2, 1, 1, 7).setValues([headers]);
  sheet.getRange(2, 1, 1, 7).setFontWeight('bold').setBackground('#E0E0E0');

  const gridRange = sheet.getRange(3, 1, weeks, 7);
  gridRange.setValues(values);
  gridRange.setBackgrounds(backgrounds);
  gridRange.setVerticalAlignment('top');
  gridRange.setWrap(true);

  const footerRow = 3 + weeks;
  sheet.getRange(footerRow, 1).setValue(
    'Dates and times are shown in ' + settings.timezone +
    '. Week starts on ' + weekdayHeading_(0, settings.weekStart) +
    '. Generated from the Content Calendar sheet.');

  sheet.setColumnWidths(1, 7, 130);
  sheet.setRowHeights(3, weeks, 90);

  props.setProperty('SOCIALFLOW_CALENDAR_VIEW_OWNED', String(sheet.getSheetId()));
  spreadsheet.setActiveSheet(sheet);

  return {
    success: true,
    sheetName: sheetName,
    year: year,
    month: month,
    monthLabel: monthLabel,
    postsPlaced: placed,
    timezone: settings.timezone,
    message: monthLabel + ' written to "' + sheetName + '" — ' + placed + ' post' +
      (placed === 1 ? '' : 's') + ' placed, times shown in ' + settings.timezone + '.'
  };
}

/**
 * Month data for the sidebar calendar: one entry per day of the chosen month,
 * each carrying the posts scheduled on it (an empty list when there are none).
 * options = { month: 1-12, year: number }
 */
function getCalendarMonth(options) {
  try {
    const opts = options || {};
    const settings = readSettings_();
    const chosen = resolveMonth_(opts.month, opts.year, settings.timezone);
    if (!chosen.success) {
      return chosen;
    }

    const posts = readPosts_();
    if (!posts.sheet) {
      return { success: false, error: 'Content Calendar sheet not found. Please run Setup Content Calendar first.' };
    }
    if (posts.error) {
      return { success: false, error: posts.error };
    }

    const byDay = indexPostsByDay_(posts.posts);
    const totalDays = daysInMonth_(chosen.year, chosen.month);
    const firstColumn = weekColumn_(dayOfWeek_(chosen.year, chosen.month, 1), settings.weekStart);

    const days = [];
    let scheduled = 0;
    for (let day = 1; day <= totalDays; day++) {
      const key = dateKey_(chosen.year, chosen.month, day);
      const dayPosts = byDay[key] || [];
      scheduled += dayPosts.length;
      days.push({
        date: key,
        displayDate: formatDateKey_(key, settings.dateFormat),
        dayNumber: day,
        weekIndex: Math.floor((firstColumn + day - 1) / 7) + 1,
        posts: dayPosts
      });
    }

    return {
      success: true,
      year: chosen.year,
      month: chosen.month,
      monthLabel: monthLabel_(chosen.year, chosen.month, settings.timezone),
      weeks: Math.ceil((firstColumn + totalDays) / 7),
      timezone: settings.timezone,
      weekStart: settings.weekStart,
      dateFormat: settings.dateFormat,
      postCount: scheduled,
      days: days
    };
  } catch (error) {
    console.error('Error in getCalendarMonth:', error);
    return { success: false, error: error.toString() };
  }
}

/**
 * Moves one post to a new date and time. The date is stored as yyyy-MM-dd and
 * the time as HH:mm, matching what the Create Post form writes.
 */
function updatePostSchedule(postId, newDate, newTime) {
  try {
    const id = String(postId == null ? '' : postId).trim();
    if (!id) {
      return { success: false, error: 'No post was selected.' };
    }

    const date = String(newDate == null ? '' : newDate).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return { success: false, error: 'Enter the date as yyyy-MM-dd.' };
    }
    if (!isCalendarDate_(date)) {
      return { success: false, error: date + ' is not a date that exists.' };
    }

    const time = String(newTime == null ? '' : newTime).trim();
    if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
      return { success: false, error: 'Enter the time as HH:mm (24-hour).' };
    }

    const posts = readPosts_();
    if (!posts.sheet) {
      return { success: false, error: 'Content Calendar sheet not found. Please run Setup Content Calendar first.' };
    }
    if (posts.error) {
      return { success: false, error: posts.error };
    }
    if (posts.posts.length === 0) {
      return { success: false, error: 'There are no posts in the Content Calendar yet.' };
    }

    const post = posts.posts.filter(function(item) { return item.postId === id; })[0];
    if (!post) {
      return { success: false, error: 'Post ' + id + ' is no longer in the Content Calendar.' };
    }

    withDocumentLock_(function() {
      posts.sheet.getRange(post.row, posts.columns['Date'] + 1).setValue(date);
      if (posts.columns['Time'] !== undefined) {
        posts.sheet.getRange(post.row, posts.columns['Time'] + 1).setValue(time);
      }
    });

    const settings = readSettings_();
    return {
      success: true,
      postId: id,
      date: date,
      time: time,
      message: id + ' moved to ' + formatDateKey_(date, settings.dateFormat) +
        (time ? ' at ' + time : '') + ' (' + settings.timezone + ').'
    };
  } catch (error) {
    console.error('Error in updatePostSchedule:', error);
    return { success: false, error: error.toString() };
  }
}

/**
 * Writes the approved and scheduled posts dated today or later to the "Export for Scheduling"
 * sheet, with text dates and times, for pasting or importing into a scheduling tool, and returns
 * the same rows for the sidebar's Copy as CSV. A sheet of that name that SocialFlow did not write
 * is only replaced after confirmation (options.confirmOverwrite).
 */
function exportForScheduling(options) {
  try {
    const opts = options || {};
    const posts = readPosts_();
    if (!posts.sheet) {
      return { success: false, error: 'Content Calendar sheet not found. Please run Setup Content Calendar first.' };
    }
    if (posts.error) {
      return { success: false, error: posts.error };
    }

    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    let exportSheet = spreadsheet.getSheetByName(EXPORT_SHEET);
    if (exportSheet && opts.confirmOverwrite !== true && !isExportSheet_(exportSheet)) {
      const rows = exportSheet.getLastRow();
      return {
        success: false,
        needsConfirmation: true,
        reason: 'overwrite-sheet',
        sheetName: EXPORT_SHEET,
        rows: rows,
        error: 'The sheet "' + EXPORT_SHEET + '" already exists and was not written by SocialFlow. It holds ' +
          rows + ' row' + (rows === 1 ? '' : 's') + ' that the export would replace.'
      };
    }

    const today = todayKey_(readSettings_().timezone);
    const ready = sortPosts_(posts.posts).filter(function(post) {
      return post.status === 'Approved' || post.status === 'Scheduled';
    });
    const upcoming = ready.filter(function(post) { return post.date && post.date >= today; });
    const dataRows = upcoming.map(function(post) {
      return [post.date, post.time, post.platform, post.caption, post.hashtags, post.mediaUrl, post.postId,
        composePostText_(post.caption, post.hashtags)];
    });

    if (exportSheet) {
      exportSheet.clear();
    } else {
      exportSheet = spreadsheet.insertSheet(EXPORT_SHEET);
    }
    exportSheet.getRange(1, 1, 1, EXPORT_HEADERS.length).setValues([EXPORT_HEADERS])
      .setFontWeight('bold').setBackground('#4CAF50').setFontColor('white');
    if (dataRows.length > 0) {
      // The apostrophe keeps the date and time as text, so the sheet (and a CSV downloaded from
      // it) shows exactly yyyy-MM-dd and HH:mm whatever the spreadsheet's locale.
      const cells = dataRows.map(function(row) {
        return ["'" + row[0], row[1] ? "'" + row[1] : ''].concat(sanitizeRowValues_(row.slice(2)));
      });
      exportSheet.getRange(2, 1, cells.length, EXPORT_HEADERS.length).setValues(cells);
      exportSheet.autoResizeColumns(1, EXPORT_HEADERS.length);
    }
    exportSheet.setFrozenRows(1);
    spreadsheet.setActiveSheet(exportSheet);

    const skippedPast = ready.length - upcoming.length;
    let message = 'Exported ' + dataRows.length + ' post' + (dataRows.length === 1 ? '' : 's') +
      ' ready for scheduling to the "' + EXPORT_SHEET + '" sheet.';
    if (skippedPast > 0) {
      message += ' ' + skippedPast + ' approved or scheduled post' + (skippedPast === 1 ? '' : 's') +
        ' dated before today ' + (skippedPast === 1 ? 'was' : 'were') + ' left out.';
    }
    if (dataRows.length === 0) {
      message += ' Set posts dated today or later to Approved or Scheduled to export them.';
    }

    return {
      success: true,
      count: dataRows.length,
      skippedPast: skippedPast,
      sheetName: EXPORT_SHEET,
      rows: [EXPORT_HEADERS.slice()].concat(dataRows),
      message: message
    };
  } catch (error) {
    console.error('Error in exportForScheduling:', error);
    return { success: false, error: error.toString() };
  }
}

/** An empty sheet, or one whose header row is the export's (from this or an earlier version). */
function isExportSheet_(sheet) {
  if (sheet.getLastRow() === 0) return true;
  const width = Math.max(sheet.getLastColumn(), 7);
  const header = sheet.getRange(1, 1, 1, width).getValues()[0].map(function(value) { return String(value).trim(); });
  for (let i = 0; i < 7; i++) {
    if (header[i] !== EXPORT_HEADERS[i]) return false;
  }
  return true;
}

/**
 * Sidebar dashboard: post counts, the next seven days, overdue posts, upcoming and recently added
 * posts, open ideas and a performance summary from the Analytics sheet. Plain data only.
 */
function getDashboardData() {
  try {
    const posts = readPosts_();
    if (!posts.sheet) {
      return { success: true, needsSetup: true };
    }
    if (posts.error) {
      return { success: false, error: posts.error };
    }

    const settings = readSettings_();
    const today = todayKey_(settings.timezone);
    const weekEnd = addDaysToKey_(today, 6);
    const statusCounts = {};
    const platformCounts = {};
    posts.posts.forEach(function(post) {
      const status = post.status || 'No status';
      const platform = post.platform || 'No platform';
      statusCounts[status] = (statusCounts[status] || 0) + 1;
      platformCounts[platform] = (platformCounts[platform] || 0) + 1;
    });

    const ideas = readIdeas_();
    const openIdeas = (ideas.ideas || []).filter(function(idea) {
      return idea.status !== 'Used' && idea.status !== 'Archived';
    }).length;
    const toClient = function(post) { return toClientPost_(post, settings.dateFormat); };
    const unpublished = ['Draft', 'Review', 'Approved', 'Scheduled'];

    return {
      success: true,
      needsSetup: false,
      today: today,
      timezone: settings.timezone,
      statuses: POST_STATUSES,
      stats: {
        totalPosts: posts.posts.length,
        publishedPosts: statusCounts['Published'] || 0,
        scheduledPosts: statusCounts['Scheduled'] || 0,
        draftPosts: statusCounts['Draft'] || 0,
        inReview: statusCounts['Review'] || 0,
        approvedPosts: statusCounts['Approved'] || 0,
        failedPosts: statusCounts['Failed'] || 0,
        thisWeek: posts.posts.filter(function(post) {
          return post.date && post.date >= today && post.date <= weekEnd;
        }).length,
        overdue: posts.posts.filter(function(post) {
          return post.date && post.date < today && unpublished.indexOf(post.status) !== -1;
        }).length,
        openIdeas: openIdeas,
        statusCounts: statusCounts,
        platformCounts: platformCounts
      },
      upcomingPosts: sortPosts_(posts.posts).filter(function(post) {
        return post.date && post.date >= today && post.status !== 'Published' && post.status !== 'Failed';
      }).slice(0, 5).map(toClient),
      recentPosts: posts.posts.slice().sort(function(a, b) { return b.row - a.row; }).slice(0, 5).map(toClient),
      performance: getPerformanceSummary_()
    };
  } catch (error) {
    console.error('Error in getDashboardData:', error);
    return { success: false, error: error.toString() };
  }
}

/**
 * Totals from the Analytics sheet, where the user enters the metrics of published posts.
 * Engagement rate = (likes + comments + shares + saves) / reach. Null when nothing is entered.
 */
function getPerformanceSummary_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ANALYTICS_SHEET);
  if (!sheet || sheet.getLastRow() < 2) return null;
  const columns = headerColumns_(sheet);
  const number = function(row, header) {
    if (columns[header] === undefined) return 0;
    const value = Number(String(row[columns[header]]).replace(/[,%\s]/g, ''));
    return isNaN(value) ? 0 : value;
  };

  let tracked = 0;
  let totalReach = 0;
  let totalEngagements = 0;
  const byPlatform = {};
  sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues().forEach(function(row) {
    const reach = number(row, 'Reach');
    const engagements = number(row, 'Likes') + number(row, 'Comments') + number(row, 'Shares') + number(row, 'Saves');
    if (reach === 0 && engagements === 0) return;
    tracked++;
    totalReach += reach;
    totalEngagements += engagements;
    const platform = columns['Platform'] === undefined ? '' : String(row[columns['Platform']]).trim();
    if (!platform) return;
    if (!byPlatform[platform]) byPlatform[platform] = { reach: 0, engagements: 0 };
    byPlatform[platform].reach += reach;
    byPlatform[platform].engagements += engagements;
  });
  if (tracked === 0) return null;

  const rate = function(engagements, reach) {
    return reach > 0 ? Math.round((engagements / reach) * 1000) / 10 : null;
  };
  const platforms = Object.keys(byPlatform).map(function(name) {
    return { name: name, engagementRate: rate(byPlatform[name].engagements, byPlatform[name].reach) };
  }).filter(function(item) {
    return item.engagementRate !== null;
  }).sort(function(a, b) {
    return b.engagementRate - a.engagementRate;
  });

  return {
    trackedPosts: tracked,
    totalReach: totalReach,
    totalEngagements: totalEngagements,
    engagementRate: rate(totalEngagements, totalReach),
    bestPlatform: platforms.length ? platforms[0] : null
  };
}

/**
 * Platform character limits
 *
 * This list is the single source of truth for the limits SocialFlow enforces.
 * The sidebar, the Platform Settings sheet and the server-side validation all
 * read it from here. The numbers are SocialFlow's configured limits — they are
 * not read from the platforms, so check them against each platform's current
 * rules before you rely on them.
 */
function platformLimits_() {
  return [
    { platform: 'Twitter', label: 'X (Twitter)', limit: 280, scope: 'post' },
    { platform: 'LinkedIn', label: 'LinkedIn', limit: 3000, scope: 'post' },
    { platform: 'Instagram', label: 'Instagram', limit: 2200, scope: 'caption' },
    { platform: 'Facebook', label: 'Facebook', limit: 63206, scope: 'post' },
    { platform: 'TikTok', label: 'TikTok', limit: 2200, scope: 'caption' },
    { platform: 'Threads', label: 'Threads', limit: 500, scope: 'post' },
    { platform: 'YouTube', label: 'YouTube', limit: 5000, scope: 'description' },
    { platform: 'Pinterest', label: 'Pinterest', limit: 500, scope: 'description' }
  ];
}

function platformNames_() {
  return platformLimits_().map(function(p) { return p.platform; });
}

/** The text placed between the caption and the hashtags when a post is composed. */
function postSeparator_() {
  return '\n\n';
}

/**
 * Serves the limits and the separator to the sidebar so the live counter and
 * the server validation measure exactly the same string.
 */
function getPlatformLimits() {
  try {
    return {
      success: true,
      platforms: platformLimits_(),
      separator: postSeparator_(),
      note: 'Limits configured in SocialFlow, counted as caption + blank line + hashtags.'
    };
  } catch (error) {
    console.error('Error in getPlatformLimits:', error);
    return { success: false, error: error.toString() };
  }
}

function platformLimitFor_(platform) {
  const list = platformLimits_();
  const key = String(platform == null ? '' : platform).trim().toLowerCase();
  for (let i = 0; i < list.length; i++) {
    if (list[i].platform.toLowerCase() === key) {
      return list[i];
    }
  }
  return null;
}

/** Composes the text that will be published: caption, blank line, hashtags. */
function composePostText_(caption, hashtags) {
  const body = String(caption == null ? '' : caption).trim();
  const tags = String(hashtags == null ? '' : hashtags).trim();
  if (!body) return tags;
  if (!tags) return body;
  return body + postSeparator_() + tags;
}

/**
 * Measures the composed post against the configured limit for its platform.
 * Length is the character count of the composed string, which is what the
 * sidebar counter shows.
 */
function measurePost_(caption, hashtags, platform) {
  const text = composePostText_(caption, hashtags);
  const config = platformLimitFor_(platform);
  const name = String(platform == null ? '' : platform).trim();
  return {
    platform: name,
    platformLabel: config ? config.label : name,
    scope: config ? config.scope : '',
    configured: !!config,
    limit: config ? config.limit : 0,
    length: text.length,
    captionLength: String(caption == null ? '' : caption).trim().length,
    hashtagsLength: String(hashtags == null ? '' : hashtags).trim().length,
    separatorLength: postSeparator_().length,
    overflow: config ? Math.max(0, text.length - config.limit) : 0,
    overLimit: config ? text.length > config.limit : false
  };
}

function overLimitMessage_(measurement) {
  return measurement.platformLabel + ': the composed post is ' + measurement.length +
    ' characters, which is ' + measurement.overflow + ' over the ' + measurement.limit +
    '-character limit SocialFlow has configured for this platform (' + measurement.scope +
    ' text). Anything past the limit risks being cut off when the post is published.';
}

/**
 * Server-side length check the sidebar can call before submitting.
 * postData = { caption, hashtags, platform }
 */
function validatePostLength(postData) {
  try {
    const data = postData || {};
    const measurement = measurePost_(data.caption, data.hashtags, data.platform);
    return {
      success: true,
      validation: measurement,
      message: measurement.overLimit ? overLimitMessage_(measurement) : ''
    };
  } catch (error) {
    console.error('Error in validatePostLength:', error);
    return { success: false, error: error.toString() };
  }
}

/**
 * Document settings: timezone, week start and date format
 *
 * The timezone is the zone the team plans its posts in. It defaults to the
 * spreadsheet's own timezone and is stored per document. It decides what
 * "today" and the current month are; the dates and times typed into the
 * Content Calendar are read exactly as the sheet shows them and are never
 * shifted from one zone to another.
 */
function supportedTimeZones_() {
  return [
    'UTC',
    'Africa/Cairo', 'Africa/Johannesburg', 'Africa/Lagos', 'Africa/Nairobi',
    'America/Argentina/Buenos_Aires', 'America/Bogota', 'America/Chicago',
    'America/Denver', 'America/Los_Angeles', 'America/Mexico_City',
    'America/New_York', 'America/Sao_Paulo', 'America/Toronto',
    'Asia/Dhaka', 'Asia/Dubai', 'Asia/Hong_Kong', 'Asia/Jakarta', 'Asia/Karachi',
    'Asia/Kolkata', 'Asia/Manila', 'Asia/Riyadh', 'Asia/Seoul', 'Asia/Shanghai',
    'Asia/Singapore', 'Asia/Tokyo',
    'Australia/Melbourne', 'Australia/Perth', 'Australia/Sydney',
    'Europe/Amsterdam', 'Europe/Berlin', 'Europe/Dublin', 'Europe/Istanbul',
    'Europe/Lisbon', 'Europe/London', 'Europe/Madrid', 'Europe/Moscow',
    'Europe/Paris', 'Europe/Rome', 'Europe/Warsaw',
    'Pacific/Auckland'
  ];
}

function supportedDateFormats_() {
  return ['yyyy-MM-dd', 'dd/MM/yyyy', 'MM/dd/yyyy'];
}

function spreadsheetTimeZone_() {
  try {
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    return spreadsheet ? spreadsheet.getSpreadsheetTimeZone() : '';
  } catch (e) {
    return '';
  }
}

function readSettings_() {
  const sheetZone = userTimeZone_();
  let zone = sheetZone;
  let weekStart = 'SUNDAY';
  let dateFormat = 'yyyy-MM-dd';

  try {
    const props = PropertiesService.getDocumentProperties();
    const storedZone = props.getProperty('SOCIALFLOW_TIMEZONE');
    if (storedZone) zone = storedZone;
    const storedWeekStart = props.getProperty('SOCIALFLOW_WEEK_START');
    if (storedWeekStart === 'MONDAY' || storedWeekStart === 'SUNDAY') weekStart = storedWeekStart;
    const storedFormat = props.getProperty('SOCIALFLOW_DATE_FORMAT');
    if (supportedDateFormats_().indexOf(storedFormat) !== -1) dateFormat = storedFormat;
  } catch (e) {
    // No document properties available: fall back to the spreadsheet's timezone.
  }

  return { timezone: zone, weekStart: weekStart, dateFormat: dateFormat, spreadsheetTimeZone: sheetZone };
}

/** The zones the sidebar offers: the supported list plus the spreadsheet's zone and the saved one. */
function offeredTimeZones_(settings) {
  const zones = supportedTimeZones_().slice();
  [spreadsheetTimeZone_(), settings.timezone].forEach(function(zone) {
    if (zone && zones.indexOf(zone) === -1) zones.push(zone);
  });
  return zones.sort();
}

function getSocialFlowSettings() {
  try {
    const settings = readSettings_();
    return {
      success: true,
      timezone: settings.timezone,
      weekStart: settings.weekStart,
      dateFormat: settings.dateFormat,
      spreadsheetTimeZone: spreadsheetTimeZone_(),
      today: todayKey_(settings.timezone),
      timeZones: offeredTimeZones_(settings),
      dateFormats: supportedDateFormats_()
    };
  } catch (error) {
    console.error('Error in getSocialFlowSettings:', error);
    return { success: false, error: error.toString() };
  }
}

/** settings = { timezone, weekStart, dateFormat } */
function saveSocialFlowSettings(settings) {
  try {
    const input = settings || {};
    const zone = String(input.timezone == null ? '' : input.timezone).trim();
    if (!zone) {
      return { success: false, error: 'Choose a timezone.' };
    }
    // Utilities.formatDate does not reject an unknown zone (it quietly uses GMT), so the zone
    // must be one of those the sidebar offers.
    if (offeredTimeZones_(readSettings_()).indexOf(zone) === -1) {
      return { success: false, error: zone + ' is not a timezone SocialFlow offers. Choose one from the list.' };
    }

    const weekStart = input.weekStart === 'MONDAY' ? 'MONDAY' : 'SUNDAY';
    const dateFormat = supportedDateFormats_().indexOf(input.dateFormat) !== -1 ?
      input.dateFormat : 'yyyy-MM-dd';

    PropertiesService.getDocumentProperties().setProperties({
      SOCIALFLOW_TIMEZONE: zone,
      SOCIALFLOW_WEEK_START: weekStart,
      SOCIALFLOW_DATE_FORMAT: dateFormat
    });

    return {
      success: true,
      timezone: zone,
      weekStart: weekStart,
      dateFormat: dateFormat,
      message: 'Settings saved. Dates and times are shown in ' + zone + '.'
    };
  } catch (error) {
    console.error('Error in saveSocialFlowSettings:', error);
    return { success: false, error: error.toString() };
  }
}

/**
 * Calendar arithmetic
 *
 * A month grid is calendar arithmetic, not an instant in time, so the layout is
 * computed from the year/month/day numbers directly. The timezone is used where
 * it belongs: turning stored dates and "today" into calendar days.
 */
function daysInMonth_(year, month) {
  const lengths = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month === 2 && ((year % 4 === 0 && year % 100 !== 0) || year % 400 === 0)) {
    return 29;
  }
  return lengths[month - 1];
}

/** Day of week for a calendar date, 0 = Sunday (Sakamoto's method). */
function dayOfWeek_(year, month, day) {
  const offsets = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4];
  let y = year;
  if (month < 3) y -= 1;
  return (y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) +
    offsets[month - 1] + day) % 7;
}

/** Grid column (0-6) for a weekday, honouring the user's week-start choice. */
function weekColumn_(weekday, weekStart) {
  return weekStart === 'MONDAY' ? (weekday + 6) % 7 : weekday;
}

function dateKey_(year, month, day) {
  return String(year) + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0');
}

/** True for a yyyy-MM-dd text that names a day that exists. */
function isCalendarDate_(text) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text));
  if (!match) return false;
  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const day = parseInt(match[3], 10);
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth_(year, month);
}

/** The yyyy-MM-dd key `days` days after `key` (calendar arithmetic, no timezone involved). */
function addDaysToKey_(key, days) {
  const parts = String(key).split('-');
  const date = new Date(Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10) + days));
  return dateKey_(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

/** Today's yyyy-MM-dd in the given timezone. */
function todayKey_(timezone) {
  return Utilities.formatDate(new Date(), timezone, 'yyyy-MM-dd');
}

/** Re-orders a yyyy-MM-dd key into the date format the user picked. */
function formatDateKey_(key, dateFormat) {
  const parts = String(key).split('-');
  if (parts.length !== 3) return String(key);
  if (dateFormat === 'dd/MM/yyyy') return parts[2] + '/' + parts[1] + '/' + parts[0];
  if (dateFormat === 'MM/dd/yyyy') return parts[1] + '/' + parts[2] + '/' + parts[0];
  return parts[0] + '-' + parts[1] + '-' + parts[2];
}

function monthLabel_(year, month, timezone) {
  const midMonth = new Date(Date.UTC(year, month - 1, 15, 12, 0, 0));
  return Utilities.formatDate(midMonth, timezone, 'MMMM yyyy');
}

/**
 * Weekday name for grid column `column`. A weekday name does not depend on a timezone; formatting
 * a fixed instant in the document's zone named the wrong day in zones twelve or more hours ahead
 * of UTC (Pacific/Auckland in summer), so the names come from this list.
 */
function weekdayHeading_(column, weekStart) {
  const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return names[((weekStart === 'MONDAY' ? 1 : 0) + column) % 7];
}

function resolveMonth_(monthInput, yearInput, timezone) {
  const now = new Date();
  let month = parseInt(monthInput, 10);
  let year = parseInt(yearInput, 10);
  if (isNaN(month)) month = parseInt(Utilities.formatDate(now, timezone, 'MM'), 10);
  if (isNaN(year)) year = parseInt(Utilities.formatDate(now, timezone, 'yyyy'), 10);

  if (month < 1 || month > 12) {
    return { success: false, error: 'Choose a month between 1 and 12.' };
  }
  if (year < 1970 || year > 2200) {
    return { success: false, error: 'Choose a year between 1970 and 2200.' };
  }
  return { success: true, month: month, year: year };
}

/**
 * Turns a stored Date column value into a yyyy-MM-dd key, or '' when unusable.
 * A date cell is read in the spreadsheet's own timezone, the zone Sheets used
 * when the date was typed, so the key is the day the sheet shows.
 */
function postDateKey_(value, sheetTimezone) {
  if (value instanceof Date) {
    if (isNaN(value.getTime())) return '';
    return Utilities.formatDate(value, sheetTimezone, 'yyyy-MM-dd');
  }
  const text = String(value == null ? '' : value).trim();
  if (!text) return '';
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (iso) return iso[1] + '-' + iso[2] + '-' + iso[3];
  // Other date text is read as the calendar day it names, without any timezone conversion.
  const parsed = new Date(text);
  if (isNaN(parsed.getTime())) return '';
  return dateKey_(parsed.getFullYear(), parsed.getMonth() + 1, parsed.getDate());
}

/** '14:30' from the time the sheet shows: '14:30', '14:30:00', '9:05', '14.30' or '2:30 PM'. */
function postTimeText_(displayText) {
  const text = String(displayText == null ? '' : displayText).trim();
  const match = /^(\d{1,2})[:.](\d{2})(?:[:.]\d{2})?\s*([AaPp]\.?[Mm]\.?)?$/.exec(text);
  if (!match) return text;
  let hour = parseInt(match[1], 10);
  if (match[3]) hour = (hour % 12) + (/^p/i.test(match[3]) ? 12 : 0);
  return String(hour).padStart(2, '0') + ':' + match[2];
}

function shorten_(text, max) {
  const value = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
  if (value.length <= max) return value;
  return value.substring(0, max - 1) + '…';
}

/** Groups posts by calendar day, sorted by time within a day. */
function indexPostsByDay_(posts) {
  const byDay = {};
  (posts || []).forEach(function(post) {
    const key = post.date;
    if (!key) return;
    const entry = {
      postId: post.postId,
      platform: post.platform,
      contentType: post.contentType,
      time: post.time,
      caption: shorten_(post.caption, 60),
      status: post.status,
      date: key
    };
    if (!byDay[key]) byDay[key] = [];
    byDay[key].push(entry);
  });

  Object.keys(byDay).forEach(function(key) {
    byDay[key].sort(function(a, b) {
      if (a.time === b.time) return 0;
      return a.time < b.time ? -1 : 1;
    });
  });

  return byDay;
}

/**
 * Hashtag sets
 *
 * Named sets of hashtags stored in document properties. Inserting a set puts
 * its hashtags into the post's Hashtags field, so the characters it adds are
 * counted by exactly the same validation as anything typed by hand.
 */
function hashtagSetLimits_() {
  return { maxSets: 50, maxNameLength: 60, maxTagsLength: 500, maxStoredLength: 8000 };
}

function readHashtagSets_() {
  let raw = null;
  try {
    raw = PropertiesService.getDocumentProperties().getProperty('SOCIALFLOW_HASHTAG_SETS');
  } catch (e) {
    return [];
  }
  if (!raw) return [];

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (e) {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  const sets = [];
  for (let i = 0; i < parsed.length; i++) {
    const item = parsed[i] || {};
    const name = String(item.name == null ? '' : item.name).trim();
    if (!name) continue;
    sets.push({ name: name, tags: String(item.tags == null ? '' : item.tags).trim() });
  }
  return sets;
}

function writeHashtagSets_(sets) {
  const limits = hashtagSetLimits_();
  const payload = JSON.stringify(sets);
  if (payload.length > limits.maxStoredLength) {
    return { success: false, error: 'Your hashtag sets no longer fit in this document\'s storage. Delete a set and try again.' };
  }
  PropertiesService.getDocumentProperties().setProperty('SOCIALFLOW_HASHTAG_SETS', payload);
  return { success: true };
}

function findHashtagSetIndex_(sets, name) {
  const key = String(name == null ? '' : name).trim().toLowerCase();
  for (let i = 0; i < sets.length; i++) {
    if (sets[i].name.toLowerCase() === key) return i;
  }
  return -1;
}

function getHashtagSets() {
  try {
    return { success: true, sets: readHashtagSets_() };
  } catch (error) {
    console.error('Error in getHashtagSets:', error);
    return { success: false, error: error.toString() };
  }
}

/** Creates a set, or replaces the hashtags of a set that already exists. */
function saveHashtagSet(name, tags) {
  try {
    const limits = hashtagSetLimits_();
    const setName = String(name == null ? '' : name).trim();
    const setTags = String(tags == null ? '' : tags).trim();

    if (!setName) {
      return { success: false, error: 'Give the set a name.' };
    }
    if (setName.length > limits.maxNameLength) {
      return { success: false, error: 'Set names are limited to ' + limits.maxNameLength + ' characters.' };
    }
    if (!setTags) {
      return { success: false, error: 'The set has no hashtags in it. Type the hashtags first, then save them as a set.' };
    }
    if (setTags.length > limits.maxTagsLength) {
      return { success: false, error: 'A set is limited to ' + limits.maxTagsLength + ' characters of hashtags.' };
    }

    // Read, change and write under the document lock, so two people saving at once do not
    // overwrite each other's sets.
    return withDocumentLock_(function() {
      const sets = readHashtagSets_();
      const index = findHashtagSetIndex_(sets, setName);
      if (index === -1 && sets.length >= limits.maxSets) {
        return { success: false, error: 'You already have ' + limits.maxSets + ' hashtag sets. Delete one before adding another.' };
      }

      let replaced = false;
      if (index === -1) {
        sets.push({ name: setName, tags: setTags });
      } else {
        sets[index] = { name: sets[index].name, tags: setTags };
        replaced = true;
      }

      const written = writeHashtagSets_(sets);
      if (!written.success) {
        return written;
      }

      return {
        success: true,
        sets: sets,
        name: index === -1 ? setName : sets[index].name,
        replaced: replaced,
        message: (replaced ? 'Updated the hashtags in "' : 'Saved the hashtag set "') +
          (index === -1 ? setName : sets[index].name) + '".'
      };
    });
  } catch (error) {
    console.error('Error in saveHashtagSet:', error);
    return { success: false, error: error.toString() };
  }
}

function renameHashtagSet(oldName, newName) {
  try {
    const limits = hashtagSetLimits_();
    const from = String(oldName == null ? '' : oldName).trim();
    const to = String(newName == null ? '' : newName).trim();

    if (!to) {
      return { success: false, error: 'Give the set a new name.' };
    }
    if (to.length > limits.maxNameLength) {
      return { success: false, error: 'Set names are limited to ' + limits.maxNameLength + ' characters.' };
    }

    return withDocumentLock_(function() {
      const sets = readHashtagSets_();
      const index = findHashtagSetIndex_(sets, from);
      if (index === -1) {
        return { success: false, error: 'There is no hashtag set called "' + from + '".' };
      }
      const clash = findHashtagSetIndex_(sets, to);
      if (clash !== -1 && clash !== index) {
        return { success: false, error: 'A hashtag set called "' + sets[clash].name + '" already exists.' };
      }

      sets[index] = { name: to, tags: sets[index].tags };
      const written = writeHashtagSets_(sets);
      if (!written.success) {
        return written;
      }

      return { success: true, sets: sets, name: to, message: 'Renamed "' + from + '" to "' + to + '".' };
    });
  } catch (error) {
    console.error('Error in renameHashtagSet:', error);
    return { success: false, error: error.toString() };
  }
}

/**
 * Deletes a set. The first call reports what would be lost and asks for
 * confirmation; nothing is removed until `confirmed` is true.
 */
function deleteHashtagSet(name, confirmed) {
  try {
    const setName = String(name == null ? '' : name).trim();
    return withDocumentLock_(function() {
      const sets = readHashtagSets_();
      const index = findHashtagSetIndex_(sets, setName);
      if (index === -1) {
        return { success: false, error: 'There is no hashtag set called "' + setName + '".' };
      }

      const target = sets[index];
      const tagCount = target.tags ? target.tags.split(/\s+/).length : 0;

      if (confirmed !== true) {
        return {
          success: false,
          needsConfirmation: true,
          reason: 'delete-set',
          name: target.name,
          tagCount: tagCount,
          error: 'Delete the hashtag set "' + target.name + '" (' + tagCount + ' hashtag' +
            (tagCount === 1 ? '' : 's') + ')? This cannot be undone.',
          message: 'Delete the hashtag set "' + target.name + '" (' + tagCount + ' hashtag' +
            (tagCount === 1 ? '' : 's') + ')? This cannot be undone.'
        };
      }

      sets.splice(index, 1);
      const written = writeHashtagSets_(sets);
      if (!written.success) {
        return written;
      }

      return { success: true, sets: sets, message: 'Deleted the hashtag set "' + target.name + '".' };
    });
  } catch (error) {
    console.error('Error in deleteHashtagSet:', error);
    return { success: false, error: error.toString() };
  }
}

/**
 * Helper functions
 */

/**
 * Posts of the Content Calendar as plain records, blank rows skipped. Columns are found by their
 * header. sheet is null when the sheet does not exist; error is set when a needed column is gone.
 */
function readPosts_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CALENDAR_SHEET);
  if (!sheet) return { sheet: null, columns: {}, posts: [], error: null };
  const columns = headerColumns_(sheet);
  const missing = ['Post ID', 'Date', 'Platform', 'Caption', 'Status'].filter(function(header) {
    return columns[header] === undefined;
  });
  if (missing.length) {
    return {
      sheet: sheet,
      columns: columns,
      posts: [],
      error: 'The "' + CALENDAR_SHEET + '" sheet is missing the column' + (missing.length === 1 ? ' ' : 's ') +
        missing.join(', ') + '. Restore its header row (row 1).'
    };
  }

  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return { sheet: sheet, columns: columns, posts: [], error: null };
  const range = sheet.getRange(2, 1, lastRow - 1, sheet.getLastColumn());
  const values = range.getValues();
  const display = range.getDisplayValues();
  const sheetZone = userTimeZone_();

  const posts = [];
  values.forEach(function(row, index) {
    if (row.every(function(value) { return value === '' || value === null; })) return;
    const raw = function(header) { return columns[header] === undefined ? '' : row[columns[header]]; };
    const shown = function(header) { return columns[header] === undefined ? '' : String(display[index][columns[header]]).trim(); };
    posts.push({
      row: index + 2,
      postId: shown('Post ID'),
      date: postDateKey_(raw('Date'), sheetZone),
      time: postTimeText_(shown('Time')),
      platform: shown('Platform'),
      contentType: shown('Content Type'),
      caption: String(raw('Caption')).trim(),
      hashtags: String(raw('Hashtags')).trim(),
      mediaUrl: shown('Media URL'),
      status: shown('Status'),
      assignedTo: shown('Assigned To'),
      priority: shown('Priority'),
      campaign: shown('Campaign'),
      published: shown('Published Date')
    });
  });
  return { sheet: sheet, columns: columns, posts: posts, error: null };
}

/** Ideas of the Content Ideas sheet as plain records, blank rows skipped. */
function readIdeas_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(IDEAS_SHEET);
  if (!sheet) return { sheet: null, columns: {}, ideas: [], error: null };
  const columns = headerColumns_(sheet);
  const missing = ['Idea ID', 'Title'].filter(function(header) { return columns[header] === undefined; });
  if (missing.length) {
    return {
      sheet: sheet,
      columns: columns,
      ideas: [],
      error: 'The "' + IDEAS_SHEET + '" sheet is missing the column' + (missing.length === 1 ? ' ' : 's ') +
        missing.join(', ') + '. Restore its header row (row 1).'
    };
  }

  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return { sheet: sheet, columns: columns, ideas: [], error: null };
  const values = sheet.getRange(2, 1, lastRow - 1, sheet.getLastColumn()).getDisplayValues();
  const ideas = [];
  values.forEach(function(row, index) {
    if (row.every(function(value) { return value === ''; })) return;
    const text = function(header) { return columns[header] === undefined ? '' : String(row[columns[header]]).trim(); };
    ideas.push({
      row: index + 2,
      ideaId: text('Idea ID'),
      title: text('Title'),
      description: text('Description'),
      category: text('Category'),
      platform: text('Platform'),
      season: text('Season/Event'),
      targetAudience: text('Target Audience'),
      status: text('Status'),
      priority: text('Priority')
    });
  });
  return { sheet: sheet, columns: columns, ideas: ideas, error: null };
}

/** Column index (0-based) of each header in row 1. */
function headerColumns_(sheet) {
  const lastColumn = sheet.getLastColumn();
  const columns = {};
  if (lastColumn === 0) return columns;
  sheet.getRange(1, 1, 1, lastColumn).getValues()[0].forEach(function(header, index) {
    const name = String(header).trim();
    if (name && columns[name] === undefined) columns[name] = index;
  });
  return columns;
}

/** A row as wide as the sheet with each value placed under its header. */
function rowFromFields_(sheet, columns, fields) {
  const row = [];
  for (let i = 0; i < Math.max(1, sheet.getLastColumn()); i++) row.push('');
  Object.keys(fields).forEach(function(header) {
    if (columns[header] !== undefined) row[columns[header]] = fields[header];
  });
  return row;
}

/** A post as the sidebar receives it: plain text and numbers only. */
function toClientPost_(post, dateFormat) {
  return {
    postId: post.postId,
    date: post.date,
    displayDate: post.date ? formatDateKey_(post.date, dateFormat) : 'No date',
    time: post.time,
    platform: post.platform,
    contentType: post.contentType,
    caption: post.caption,
    hashtags: post.hashtags,
    mediaUrl: post.mediaUrl,
    status: post.status,
    priority: post.priority,
    campaign: post.campaign,
    assignedTo: post.assignedTo
  };
}

/** Posts by date, then time, then row; posts without a date last. */
function sortPosts_(posts) {
  return posts.slice().sort(function(a, b) {
    const dateA = a.date || '9999-99-99';
    const dateB = b.date || '9999-99-99';
    if (dateA !== dateB) return dateA < dateB ? -1 : 1;
    if (a.time !== b.time) return a.time < b.time ? -1 : 1;
    return a.row - b.row;
  });
}

/** Runs callback while holding the document lock, so simultaneous runs do not overwrite each other. */
function withDocumentLock_(callback) {
  const lock = LockService.getDocumentLock();
  if (!lock) return callback();
  lock.waitLock(30000);
  try {
    return callback();
  } finally {
    lock.releaseLock();
  }
}

function cleanText_(value, maxLength) {
  return String(value == null ? '' : value).trim().slice(0, maxLength);
}

/**
 * Returns the spreadsheet UI, or null when there is no UI context
 * (installable triggers, API executions). Callers must treat null as
 * "cannot ask the user".
 */
function getUiSafe_() {
  try {
    return SpreadsheetApp.getUi();
  } catch (e) {
    return null;
  }
}

/**
 * Returns the next record ID as PREFIX-yyyyMMdd-NNN.
 * The sequence is the highest ever used — taken from the IDs already in the
 * sheet and from a document-property counter that never decrements — plus
 * one. Row deletions can therefore never cause an ID to be reused.
 * idColumn is the 1-based column holding the IDs (column A when omitted).
 * Call it while holding the document lock.
 */
function nextRecordId_(sheet, prefix, idColumn) {
  let max = 0;
  const column = idColumn || 1;

  if (sheet && sheet.getLastRow() > 1) {
    const values = sheet.getRange(2, column, sheet.getLastRow() - 1, 1).getValues();
    for (let i = 0; i < values.length; i++) {
      const id = String(values[i][0] || '');
      if (id.indexOf(prefix + '-') !== 0) continue;
      const parts = id.split('-');
      const n = parseInt(parts[parts.length - 1], 10);
      if (!isNaN(n) && n > max) max = n;
    }
  }

  const props = PropertiesService.getDocumentProperties();
  const key = 'SOCIALFLOW_SEQ_' + prefix;
  const issued = parseInt(props.getProperty(key) || '0', 10);
  if (!isNaN(issued) && issued > max) max = issued;

  const next = max + 1;
  props.setProperty(key, String(next));

  return prefix + '-' +
    Utilities.formatDate(new Date(), userTimeZone_(), 'yyyyMMdd') + '-' +
    String(next).padStart(3, '0');
}

/**
 * Menu wrapper for exportForScheduling.
 *
 * exportForScheduling is a sidebar API function: it hands a result object back to
 * google.script.run. Wired straight to a menu item that object went nowhere,
 * so clicking "Export for Scheduling" did nothing the user could see, including
 * when it failed. This reports the outcome either way.
 */
function exportForSchedulingFromMenu() {
  var ui = SpreadsheetApp.getUi();
  var result;

  try {
    result = exportForScheduling();
    if (result && result.needsConfirmation) {
      var response = ui.alert('Overwrite the sheet "' + result.sheetName + '"?',
        result.error + '\n\nEverything on that sheet will be replaced by the export. Continue?', ui.ButtonSet.YES_NO);
      if (response !== ui.Button.YES) return;
      result = exportForScheduling({ confirmOverwrite: true });
    }
  } catch (error) {
    ui.alert('Export for Scheduling', 'That did not finish: ' + (error && error.message ? error.message : error), ui.ButtonSet.OK);
    return;
  }

  // A declined confirmation is the user's own answer, not something to report back at them.
  if (result && result.cancelled) return;

  if (result && result.success === false) {
    ui.alert('Export for Scheduling', String(result.error || result.message || 'That did not complete.'), ui.ButtonSet.OK);
    return;
  }

  var note = result && (result.message || result.summary);
  if (result && result.count > 0) {
    note += ' To save a CSV file for your scheduling tool, choose File > Download > Comma-separated values (.csv) while that sheet is open.';
  }
  ui.alert('Export for Scheduling', String(note || 'Done.'), ui.ButtonSet.OK);
}

/**
 * Neutralises spreadsheet formula injection on the way into a cell.
 *
 * A cell whose value starts with = + - or @ is a formula, not text. Anything
 * that reached this add-on from outside — something typed into a form, pasted
 * from a spreadsheet, imported from a file — would otherwise be written as a
 * LIVE formula: =IMPORTXML(...) can post a neighbouring cell to another site,
 * and =HYPERLINK(...) puts a link in the sheet that its owner never wrote.
 *
 * A leading apostrophe tells Sheets to store the value as literal text. The
 * apostrophe is a formatting marker, not part of the value, so what the user
 * typed is what they read back.
 */
function sanitizeCellValue_(value) {
  if (typeof value !== 'string') {
    return value;
  }
  // A plain number, signed or not, cannot be a formula. Left alone so "-2"
  // stays a number rather than becoming text.
  if (/^[+-]?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(value.trim())) {
    return value;
  }
  // The formula parser ignores leading whitespace, so look past it.
  if (/^\s*[=+\-@]/.test(value)) {
    return "'" + value;
  }
  return value;
}

/**
 * sanitizeCellValue_ across one row.
 */
function sanitizeRowValues_(row) {
  return (row || []).map(sanitizeCellValue_);
}


/**
 * The timezone the user is actually looking at.
 *
 * Session.getScriptTimeZone() returns whatever the manifest pins, which is one
 * fixed zone for everyone. Rendering a date with it shows the wrong time to
 * every user outside that zone, and near midnight the wrong DAY — a wrong
 * invoice date, a wrong due date. The spreadsheet's own timezone is the one the
 * user set and the one the sheet displays, so dates are rendered in that.
 *
 * The script zone is used only where there is no active spreadsheet at all (an
 * installable trigger, an API execution), because nothing better exists there.
 */
function userTimeZone_() {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    if (ss) return ss.getSpreadsheetTimeZone();
  } catch (error) {
    // no active spreadsheet; fall back below
  }
  return Session.getScriptTimeZone();
}

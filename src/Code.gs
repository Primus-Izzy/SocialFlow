function onOpen() {
  const ui = SpreadsheetApp.getUi();
  ui.createAddonMenu()
    .addItem('Open Dashboard', 'showSidebar')
    .addItem('Setup Content Calendar', 'setupContentCalendar')
    .addItem('Generate Calendar View', 'generateCalendarView')
    .addSeparator()
    .addItem('Export for Scheduling', 'exportForSchedulingFromMenu')
    .addToUi();
}

function onInstall() {
  onOpen();
}

function showSidebar() {
  const html = HtmlService.createHtmlOutputFromFile('sidebar')
    .setTitle('SocialFlow Dashboard')
    .setWidth(400);
  SpreadsheetApp.getUi().showSidebar(html);
}

function setupContentCalendar() {
  try {
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();

    const confirmation = confirmDestructiveSetup_(spreadsheet,
      ['Content Calendar', 'Content Ideas', 'Platform Settings']);
    if (!confirmation.proceed) {
      return { success: false, cancelled: true, error: confirmation.message, message: confirmation.message };
    }

    // Setup Content Calendar sheet
    setupContentCalendarSheet();

    // Setup Content Ideas sheet
    setupContentIdeasSheet();

    // Setup Platform Settings sheet
    setupPlatformSettingsSheet();

    // Setup Analytics sheet
    setupAnalyticsSheet();

    // Apply conditional formatting
    applyConditionalFormatting();

    const ui = getUiSafe_();
    if (ui) {
      ui.alert('SocialFlow setup complete! Your content calendar is ready to use.');
    }
    return { success: true };
  } catch (error) {
    console.error('Error in setupContentCalendar:', error);
    const ui = getUiSafe_();
    if (ui) {
      ui.alert('Setup failed: ' + error.toString());
    }
    return { success: false, error: error.toString() };
  }
}

function setupContentCalendarSheet() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = spreadsheet.getSheetByName('Content Calendar');

  if (!sheet) {
    sheet = spreadsheet.insertSheet('Content Calendar');
  } else {
    sheet.clear();
  }

  // Headers
  const headers = [
    'Post ID', 'Date', 'Time', 'Platform', 'Content Type', 'Caption',
    'Hashtags', 'Media URL', 'Status', 'Assigned To', 'Priority',
    'Campaign', 'Notes', 'Created Date', 'Published Date'
  ];

  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#4CAF50').setFontColor('white');

  // Set column widths
  sheet.setColumnWidth(1, 80);   // Post ID
  sheet.setColumnWidth(2, 100);  // Date
  sheet.setColumnWidth(3, 80);   // Time
  sheet.setColumnWidth(4, 100);  // Platform
  sheet.setColumnWidth(5, 120);  // Content Type
  sheet.setColumnWidth(6, 200);  // Caption
  sheet.setColumnWidth(7, 150);  // Hashtags
  sheet.setColumnWidth(8, 150);  // Media URL
  sheet.setColumnWidth(9, 100);  // Status
  sheet.setColumnWidth(10, 120); // Assigned To
  sheet.setColumnWidth(11, 80);  // Priority
  sheet.setColumnWidth(12, 120); // Campaign
  sheet.setColumnWidth(13, 150); // Notes
  sheet.setColumnWidth(14, 120); // Created Date
  sheet.setColumnWidth(15, 120); // Published Date

  // Add data validation for platforms — the list comes from the single
  // source of truth in platformLimits_(), so the sheet, the sidebar and the
  // length validation can never drift apart.
  const platformRange = sheet.getRange('D:D');
  const platformValidation = SpreadsheetApp.newDataValidation()
    .requireValueInList(platformLimits_().map(function(p) { return p.platform; }))
    .build();
  platformRange.setDataValidation(platformValidation);

  // Add data validation for content types
  const contentTypeRange = sheet.getRange('E:E');
  const contentTypeValidation = SpreadsheetApp.newDataValidation()
    .requireValueInList(['Post', 'Story', 'Reel', 'Video', 'Carousel', 'Live', 'Poll', 'Article'])
    .build();
  contentTypeRange.setDataValidation(contentTypeValidation);

  // Add data validation for status
  const statusRange = sheet.getRange('I:I');
  const statusValidation = SpreadsheetApp.newDataValidation()
    .requireValueInList(['Draft', 'Review', 'Approved', 'Scheduled', 'Published', 'Failed'])
    .build();
  statusRange.setDataValidation(statusValidation);

  // Add data validation for priority
  const priorityRange = sheet.getRange('K:K');
  const priorityValidation = SpreadsheetApp.newDataValidation()
    .requireValueInList(['Low', 'Medium', 'High', 'Urgent'])
    .build();
  priorityRange.setDataValidation(priorityValidation);

  // Freeze header row
  sheet.setFrozenRows(1);
}

function setupContentIdeasSheet() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = spreadsheet.getSheetByName('Content Ideas');

  if (!sheet) {
    sheet = spreadsheet.insertSheet('Content Ideas');
  } else {
    sheet.clear();
  }

  const headers = [
    'Idea ID', 'Title', 'Description', 'Category', 'Platform', 'Season/Event',
    'Target Audience', 'Status', 'Priority', 'Created Date', 'Notes'
  ];

  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#FF9800').setFontColor('white');

  // Set column widths
  sheet.setColumnWidth(1, 80);   // Idea ID
  sheet.setColumnWidth(2, 150);  // Title
  sheet.setColumnWidth(3, 200);  // Description
  sheet.setColumnWidth(4, 120);  // Category
  sheet.setColumnWidth(5, 100);  // Platform
  sheet.setColumnWidth(6, 120);  // Season/Event
  sheet.setColumnWidth(7, 130);  // Target Audience
  sheet.setColumnWidth(8, 100);  // Status
  sheet.setColumnWidth(9, 80);   // Priority
  sheet.setColumnWidth(10, 120); // Created Date
  sheet.setColumnWidth(11, 150); // Notes

  // Add data validation
  const categoryRange = sheet.getRange('D:D');
  const categoryValidation = SpreadsheetApp.newDataValidation()
    .requireValueInList(['Educational', 'Entertainment', 'Promotional', 'Behind-the-scenes', 'User-generated', 'Trending', 'Evergreen'])
    .build();
  categoryRange.setDataValidation(categoryValidation);

  const statusRange = sheet.getRange('H:H');
  const statusValidation = SpreadsheetApp.newDataValidation()
    .requireValueInList(['New', 'In Progress', 'Ready', 'Used', 'Archived'])
    .build();
  statusRange.setDataValidation(statusValidation);

  sheet.setFrozenRows(1);
}

function setupPlatformSettingsSheet() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = spreadsheet.getSheetByName('Platform Settings');

  if (!sheet) {
    sheet = spreadsheet.insertSheet('Platform Settings');
  } else {
    sheet.clear();
  }

  const headers = [
    'Platform', 'Account Handle', 'Character Limit', 'Optimal Post Times',
    'Hashtag Limit', 'Content Guidelines', 'Active', 'Notes'
  ];

  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#2196F3').setFontColor('white');

  // One row per platform SocialFlow knows about. The character limit column is
  // filled from platformLimits_() so the sheet shows exactly what the validation
  // enforces; the remaining columns are left blank for the user to fill in,
  // because SocialFlow has no way to know an account handle or a posting time.
  const platformData = platformLimits_().map(function(p) {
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
  });

  sheet.getRange(2, 1, platformData.length, platformData[0].length).setValues(platformData);

  // Set column widths
  sheet.setColumnWidth(1, 100);  // Platform
  sheet.setColumnWidth(2, 120);  // Account Handle
  sheet.setColumnWidth(3, 100);  // Character Limit
  sheet.setColumnWidth(4, 150);  // Optimal Post Times
  sheet.setColumnWidth(5, 100);  // Hashtag Limit
  sheet.setColumnWidth(6, 200);  // Content Guidelines
  sheet.setColumnWidth(7, 80);   // Active
  sheet.setColumnWidth(8, 150);  // Notes

  sheet.setFrozenRows(1);
}

function setupAnalyticsSheet() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = spreadsheet.getSheetByName('Analytics');

  if (!sheet) {
    sheet = spreadsheet.insertSheet('Analytics');
  } else {
    sheet.clear();
  }

  const headers = [
    'Post ID', 'Platform', 'Published Date', 'Reach', 'Impressions', 'Likes',
    'Comments', 'Shares', 'Saves', 'Click-Through Rate', 'Engagement Rate', 'Notes'
  ];

  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#9C27B0').setFontColor('white');

  // Set column widths
  sheet.setColumnWidth(1, 80);   // Post ID
  sheet.setColumnWidth(2, 100);  // Platform
  sheet.setColumnWidth(3, 120);  // Published Date
  sheet.setColumnWidth(4, 80);   // Reach
  sheet.setColumnWidth(5, 100);  // Impressions
  sheet.setColumnWidth(6, 80);   // Likes
  sheet.setColumnWidth(7, 80);   // Comments
  sheet.setColumnWidth(8, 80);   // Shares
  sheet.setColumnWidth(9, 80);   // Saves
  sheet.setColumnWidth(10, 120); // Click-Through Rate
  sheet.setColumnWidth(11, 120); // Engagement Rate
  sheet.setColumnWidth(12, 150); // Notes

  sheet.setFrozenRows(1);
}

function applyConditionalFormatting() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const calendarSheet = spreadsheet.getSheetByName('Content Calendar');

  if (calendarSheet) {
    // Status conditional formatting
    const statusRange = calendarSheet.getRange('I:I');

    // Draft - Light Gray
    const draftRule = SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo('Draft')
      .setBackground('#E0E0E0')
      .setRanges([statusRange])
      .build();

    // Review - Yellow
    const reviewRule = SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo('Review')
      .setBackground('#FFF176')
      .setRanges([statusRange])
      .build();

    // Approved - Light Green
    const approvedRule = SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo('Approved')
      .setBackground('#C8E6C9')
      .setRanges([statusRange])
      .build();

    // Scheduled - Blue
    const scheduledRule = SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo('Scheduled')
      .setBackground('#BBDEFB')
      .setRanges([statusRange])
      .build();

    // Published - Green
    const publishedRule = SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo('Published')
      .setBackground('#4CAF50')
      .setFontColor('#FFFFFF')
      .setRanges([statusRange])
      .build();

    // Failed - Red
    const failedRule = SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo('Failed')
      .setBackground('#F44336')
      .setFontColor('#FFFFFF')
      .setRanges([statusRange])
      .build();

    const rules = calendarSheet.getConditionalFormatRules();
    rules.push(draftRule, reviewRule, approvedRule, scheduledRule, publishedRule, failedRule);
    calendarSheet.setConditionalFormatRules(rules);
  }
}

function addPost(postData) {
  try {
    const data = postData || {};
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = spreadsheet.getSheetByName('Content Calendar');

    if (!sheet) {
      return { success: false, error: 'Content Calendar sheet not found. Please run setup first.' };
    }

    // Server-side length check is the authority. A post that overflows the
    // configured limit is never written until the user has confirmed it.
    const measurement = measurePost_(data.caption, data.hashtags, data.platform);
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

    const lastRow = sheet.getLastRow();
    const postId = nextRecordId_(sheet, 'POST');

    const rowData = [
      postId,
      data.date,
      data.time,
      data.platform,
      data.contentType,
      data.caption,
      data.hashtags,
      data.mediaUrl,
      data.status || 'Draft',
      data.assignedTo,
      data.priority,
      data.campaign,
      data.notes,
      new Date(),
      ''
    ];

    sheet.getRange(lastRow + 1, 1, 1, rowData.length).setValues([sanitizeRowValues_(rowData)]);

    return { success: true, postId: postId, validation: measurement };
  } catch (error) {
    console.error('Error in addPost:', error);
    return { success: false, error: error.toString() };
  }
}

function getContentCalendar() {
  try {
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = spreadsheet.getSheetByName('Content Calendar');

    if (!sheet) {
      return { success: false, error: 'Content Calendar sheet not found.' };
    }

    const data = sheet.getDataRange().getValues();
    const headers = data[0];
    const posts = data.slice(1).map(row => {
      const post = {};
      headers.forEach((header, index) => {
        post[header] = row[index];
      });
      return post;
    });

    return { success: true, posts: posts };
  } catch (error) {
    console.error('Error in getContentCalendar:', error);
    return { success: false, error: error.toString() };
  }
}

function updatePostStatus(postId, status, confirmOverLimit) {
  try {
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = spreadsheet.getSheetByName('Content Calendar');

    if (!sheet) {
      return { success: false, error: 'Content Calendar sheet not found.' };
    }

    const data = sheet.getDataRange().getValues();
    const postIndex = data.findIndex(row => String(row[0]) === String(postId));

    if (postIndex === -1) {
      return { success: false, error: 'Post not found.' };
    }

    const row = data[postIndex];
    // Scheduling a post is the last moment SocialFlow can warn about a caption
    // that overflows the platform limit, so the same check runs here.
    if (status === 'Scheduled') {
      const measurement = measurePost_(row[5], row[6], row[3]);
      if (measurement.overLimit && !confirmOverLimit) {
        return {
          success: false,
          needsConfirmation: true,
          reason: 'over-limit',
          validation: measurement,
          error: overLimitMessage_(measurement),
          message: overLimitMessage_(measurement)
        };
      }
    }

    sheet.getRange(postIndex + 1, 9).setValue(status);

    if (status === 'Published') {
      sheet.getRange(postIndex + 1, 15).setValue(new Date());
    }

    return { success: true };
  } catch (error) {
    console.error('Error in updatePostStatus:', error);
    return { success: false, error: error.toString() };
  }
}

function addContentIdea(ideaData) {
  try {
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = spreadsheet.getSheetByName('Content Ideas');

    if (!sheet) {
      return { success: false, error: 'Content Ideas sheet not found.' };
    }

    const lastRow = sheet.getLastRow();
    const ideaId = nextRecordId_(sheet, 'IDEA');

    const rowData = [
      ideaId,
      ideaData.title,
      ideaData.description,
      ideaData.category,
      ideaData.platform,
      ideaData.season,
      ideaData.targetAudience,
      ideaData.status || 'New',
      ideaData.priority,
      new Date(),
      ideaData.notes
    ];

    sheet.getRange(lastRow + 1, 1, 1, rowData.length).setValues([sanitizeRowValues_(rowData)]);

    return { success: true, ideaId: ideaId };
  } catch (error) {
    console.error('Error in addContentIdea:', error);
    return { success: false, error: error.toString() };
  }
}

function getContentIdeas() {
  try {
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = spreadsheet.getSheetByName('Content Ideas');

    if (!sheet) {
      return { success: false, error: 'Content Ideas sheet not found.' };
    }

    const data = sheet.getDataRange().getValues();
    const headers = data[0];
    const ideas = data.slice(1).map(row => {
      const idea = {};
      headers.forEach((header, index) => {
        idea[header] = row[index];
      });
      return idea;
    });

    return { success: true, ideas: ideas };
  } catch (error) {
    console.error('Error in getContentIdeas:', error);
    return { success: false, error: error.toString() };
  }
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
  const sheetName = 'Calendar View';
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const props = PropertiesService.getDocumentProperties();
  let sheet = spreadsheet.getSheetByName(sheetName);

  const generatedByUs = props.getProperty('SOCIALFLOW_CALENDAR_VIEW_OWNED') === 'yes';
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

  const contentResult = getContentCalendar();
  if (!contentResult.success) {
    return contentResult;
  }

  const byDay = indexPostsByDay_(contentResult.posts, settings.timezone);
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
    headers.push(weekdayHeading_(c, settings.weekStart, settings.timezone));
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
    '. Week starts on ' + weekdayHeading_(0, settings.weekStart, settings.timezone) +
    '. Generated from the Content Calendar sheet.');

  sheet.setColumnWidths(1, 7, 130);
  for (let r = 3; r < footerRow; r++) {
    sheet.setRowHeight(r, 90);
  }

  props.setProperty('SOCIALFLOW_CALENDAR_VIEW_OWNED', 'yes');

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

    const contentResult = getContentCalendar();
    if (!contentResult.success) {
      return contentResult;
    }

    const byDay = indexPostsByDay_(contentResult.posts, settings.timezone);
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
    const parts = date.split('-');
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10);
    const day = parseInt(parts[2], 10);
    if (month < 1 || month > 12 || day < 1 || day > daysInMonth_(year, month)) {
      return { success: false, error: date + ' is not a date that exists.' };
    }

    const time = String(newTime == null ? '' : newTime).trim();
    if (time && !/^\d{2}:\d{2}$/.test(time)) {
      return { success: false, error: 'Enter the time as HH:mm (24-hour).' };
    }

    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Content Calendar');
    if (!sheet) {
      return { success: false, error: 'Content Calendar sheet not found. Please run setup first.' };
    }
    const lastRow = sheet.getLastRow();
    if (lastRow < 2) {
      return { success: false, error: 'There are no posts in the Content Calendar yet.' };
    }

    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    let targetRow = -1;
    for (let i = 0; i < ids.length; i++) {
      if (String(ids[i][0]).trim() === id) {
        targetRow = i + 2;
        break;
      }
    }
    if (targetRow === -1) {
      return { success: false, error: 'Post ' + id + ' is no longer in the Content Calendar.' };
    }

    sheet.getRange(targetRow, 2, 1, 2).setValues([[date, time]]);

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

function exportForScheduling() {
  try {
    const contentResult = getContentCalendar();
    if (!contentResult.success) {
      return contentResult;
    }

    const posts = contentResult.posts.filter(post =>
      post.Status === 'Approved' || post.Status === 'Scheduled'
    );

    const exportData = posts.map(post => ({
      'Scheduled Date': post.Date,
      'Scheduled Time': post.Time,
      'Platform': post.Platform,
      'Content': post.Caption,
      'Hashtags': post.Hashtags,
      'Media URL': post['Media URL'],
      'Post ID': post['Post ID']
    }));

    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    let exportSheet = spreadsheet.getSheetByName('Export for Scheduling');

    if (exportSheet) {
      exportSheet.clear();
    } else {
      exportSheet = spreadsheet.insertSheet('Export for Scheduling');
    }

    if (exportData.length > 0) {
      const headers = Object.keys(exportData[0]);
      exportSheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      exportSheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#4CAF50').setFontColor('white');

      const dataRows = exportData.map(item => headers.map(header => item[header]));
      exportSheet.getRange(2, 1, dataRows.length, headers.length).setValues(dataRows);

      exportSheet.autoResizeColumns(1, headers.length);
    }

    return { success: true, count: exportData.length, message: `Exported ${exportData.length} posts ready for scheduling` };
  } catch (error) {
    console.error('Error in exportForScheduling:', error);
    return { success: false, error: error.toString() };
  }
}

function getDashboardData() {
  try {
    const contentResult = getContentCalendar();
    if (!contentResult.success) {
      return contentResult;
    }

    const posts = contentResult.posts;
    const statusCounts = {};
    const platformCounts = {};
    const recentPosts = posts.slice(-5);

    posts.forEach(post => {
      statusCounts[post.Status] = (statusCounts[post.Status] || 0) + 1;
      platformCounts[post.Platform] = (platformCounts[post.Platform] || 0) + 1;
    });

    const totalPosts = posts.length;
    const publishedPosts = statusCounts['Published'] || 0;
    const scheduledPosts = statusCounts['Scheduled'] || 0;
    const draftPosts = statusCounts['Draft'] || 0;

    return {
      success: true,
      stats: {
        totalPosts,
        publishedPosts,
        scheduledPosts,
        draftPosts,
        statusCounts,
        platformCounts
      },
      recentPosts
    };
  } catch (error) {
    console.error('Error in getDashboardData:', error);
    return { success: false, error: error.toString() };
  }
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
 * The timezone defaults to the script timezone and is stored per document. The
 * manifest timeZone field is the script's own zone and is never treated as the
 * user's choice.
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
  const scriptZone = userTimeZone_();
  let zone = scriptZone;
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
    // No document properties available: fall back to the script timezone.
  }

  return { timezone: zone, weekStart: weekStart, dateFormat: dateFormat, scriptTimeZone: scriptZone };
}

function getSocialFlowSettings() {
  try {
    const settings = readSettings_();
    const sheetZone = spreadsheetTimeZone_();
    const zones = supportedTimeZones_().slice();
    [settings.scriptTimeZone, sheetZone, settings.timezone].forEach(function(zone) {
      if (zone && zones.indexOf(zone) === -1) zones.push(zone);
    });
    zones.sort();

    return {
      success: true,
      timezone: settings.timezone,
      weekStart: settings.weekStart,
      dateFormat: settings.dateFormat,
      scriptTimeZone: settings.scriptTimeZone,
      spreadsheetTimeZone: sheetZone,
      timeZones: zones,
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
    try {
      Utilities.formatDate(new Date(), zone, 'yyyy-MM-dd');
    } catch (e) {
      return { success: false, error: zone + ' is not a timezone this script can use.' };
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

/** Weekday name for grid column `column`, in the script's locale. */
function weekdayHeading_(column, weekStart, timezone) {
  // 7 January 2024 was a Sunday; noon UTC keeps the day stable in any zone.
  const offset = (weekStart === 'MONDAY' ? 1 : 0) + column;
  const day = new Date(Date.UTC(2024, 0, 7 + offset, 12, 0, 0));
  return Utilities.formatDate(day, timezone, 'EEEE');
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

/** Turns a stored Date column value into a yyyy-MM-dd key, or '' when unusable. */
function postDateKey_(value, timezone) {
  if (value instanceof Date) {
    if (isNaN(value.getTime())) return '';
    return Utilities.formatDate(value, timezone, 'yyyy-MM-dd');
  }
  const text = String(value == null ? '' : value).trim();
  if (!text) return '';
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (iso) return iso[1] + '-' + iso[2] + '-' + iso[3];
  const parsed = new Date(text);
  if (isNaN(parsed.getTime())) return '';
  return Utilities.formatDate(parsed, timezone, 'yyyy-MM-dd');
}

function postTimeText_(value, timezone) {
  if (value instanceof Date) {
    if (isNaN(value.getTime())) return '';
    return Utilities.formatDate(value, timezone, 'HH:mm');
  }
  const text = String(value == null ? '' : value).trim();
  const match = /^(\d{1,2}):(\d{2})/.exec(text);
  if (match) return String(match[1]).padStart(2, '0') + ':' + match[2];
  return text;
}

function shorten_(text, max) {
  const value = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
  if (value.length <= max) return value;
  return value.substring(0, max - 1) + '…';
}

/** Groups Content Calendar rows by calendar day, sorted by time within a day. */
function indexPostsByDay_(posts, timezone) {
  const byDay = {};
  (posts || []).forEach(function(post) {
    const key = postDateKey_(post.Date, timezone);
    if (!key) return;
    const entry = {
      postId: String(post['Post ID'] == null ? '' : post['Post ID']),
      platform: String(post.Platform == null ? '' : post.Platform),
      contentType: String(post['Content Type'] == null ? '' : post['Content Type']),
      time: postTimeText_(post.Time, timezone),
      caption: shorten_(post.Caption, 60),
      status: String(post.Status == null ? '' : post.Status),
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
  } catch (error) {
    console.error('Error in deleteHashtagSet:', error);
    return { success: false, error: error.toString() };
  }
}

/**
 * Helper functions
 */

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
 * Guards setup routines that rebuild sheets from scratch.
 * Returns { proceed: boolean, message: string }. Setup is silent on first
 * run (nothing to lose). When sheets already hold data the user must
 * confirm; without a UI context we never destroy data.
 */
function confirmDestructiveSetup_(spreadsheet, sheetNames) {
  const populated = [];

  sheetNames.forEach(function(name) {
    const sheet = spreadsheet.getSheetByName(name);
    if (!sheet) return;
    const rows = sheet.getLastRow() - 1;
    if (rows > 0) {
      populated.push('• ' + name + ' — ' + rows + ' row' + (rows === 1 ? '' : 's'));
    }
  });

  if (populated.length === 0) {
    return { proceed: true, message: '' };
  }

  const ui = getUiSafe_();
  if (!ui) {
    return {
      proceed: false,
      message: 'Setup aborted: existing data was found and there is no UI ' +
        'available to confirm erasing it. Run Setup from the SocialFlow menu.'
    };
  }

  const response = ui.alert('Existing data will be erased',
    'Setup rebuilds these sheets from scratch. The following data will be ' +
    'permanently erased:\n\n' +
    populated.join('\n') +
    '\n\nThis cannot be undone. Continue?',
    ui.ButtonSet.YES_NO);

  if (response !== ui.Button.YES) {
    return { proceed: false, message: 'Setup cancelled. No data was changed.' };
  }

  return { proceed: true, message: '' };
}

/**
 * Returns the next record ID as PREFIX-yyyyMMdd-NNN.
 * The sequence is the highest ever used — taken from the IDs already in the
 * sheet and from a document-property counter that never decrements — plus
 * one. Row deletions can therefore never cause an ID to be reused.
 */
function nextRecordId_(sheet, prefix) {
  let max = 0;

  if (sheet && sheet.getLastRow() > 1) {
    const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();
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

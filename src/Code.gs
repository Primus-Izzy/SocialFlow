function onOpen() {
  const ui = SpreadsheetApp.getUi();
  ui.createMenu('SocialFlow')
    .addItem('Open Dashboard', 'showSidebar')
    .addItem('Setup Content Calendar', 'setupContentCalendar')
    .addItem('Generate Calendar View', 'generateCalendarView')
    .addSeparator()
    .addItem('Export for Scheduling', 'exportForScheduling')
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

    SpreadsheetApp.getUi().alert('SocialFlow setup complete! Your content calendar is ready to use.');
    return { success: true };
  } catch (error) {
    console.error('Error in setupContentCalendar:', error);
    SpreadsheetApp.getUi().alert('Setup failed: ' + error.toString());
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

  // Add data validation for platforms
  const platformRange = sheet.getRange('D:D');
  const platformValidation = SpreadsheetApp.newDataValidation()
    .requireValueInList(['Facebook', 'Instagram', 'Twitter', 'LinkedIn', 'TikTok', 'YouTube', 'Pinterest'])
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

  // Add default platform data
  const platformData = [
    ['Facebook', '@yourhandle', 2200, '9AM, 1PM, 3PM', 30, 'Mix of content types, engage with community', true, ''],
    ['Instagram', '@yourhandle', 2200, '11AM, 2PM, 5PM', 30, 'High-quality visuals, stories daily', true, ''],
    ['Twitter', '@yourhandle', 280, '8AM, 12PM, 7PM', 2, 'Real-time engagement, trending topics', true, ''],
    ['LinkedIn', 'Company Name', 3000, '9AM, 12PM, 5PM', 3, 'Professional content, industry insights', true, ''],
    ['TikTok', '@yourhandle', 2200, '6AM, 10AM, 7PM', 100, 'Trending sounds, hashtags, short videos', false, ''],
    ['YouTube', 'Channel Name', 5000, '2PM, 5PM, 8PM', 15, 'SEO optimized titles, thumbnails', false, ''],
    ['Pinterest', 'Board Name', 500, '8PM, 9PM, 10PM', 20, 'Vertical images, seasonal content', false, '']
  ];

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
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = spreadsheet.getSheetByName('Content Calendar');

    if (!sheet) {
      return { success: false, error: 'Content Calendar sheet not found. Please run setup first.' };
    }

    const lastRow = sheet.getLastRow();
    const postId = 'POST-' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd') + '-' + (lastRow.toString().padStart(3, '0'));

    const rowData = [
      postId,
      postData.date,
      postData.time,
      postData.platform,
      postData.contentType,
      postData.caption,
      postData.hashtags,
      postData.mediaUrl,
      postData.status || 'Draft',
      postData.assignedTo,
      postData.priority,
      postData.campaign,
      postData.notes,
      new Date(),
      ''
    ];

    sheet.getRange(lastRow + 1, 1, 1, rowData.length).setValues([rowData]);

    return { success: true, postId: postId };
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

function updatePostStatus(postId, status) {
  try {
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = spreadsheet.getSheetByName('Content Calendar');

    if (!sheet) {
      return { success: false, error: 'Content Calendar sheet not found.' };
    }

    const data = sheet.getDataRange().getValues();
    const postIndex = data.findIndex(row => row[0] === postId);

    if (postIndex === -1) {
      return { success: false, error: 'Post not found.' };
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
    const ideaId = 'IDEA-' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd') + '-' + (lastRow.toString().padStart(3, '0'));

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

    sheet.getRange(lastRow + 1, 1, 1, rowData.length).setValues([rowData]);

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

function generateCalendarView() {
  try {
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    let calendarSheet = spreadsheet.getSheetByName('Calendar View');

    if (calendarSheet) {
      spreadsheet.deleteSheet(calendarSheet);
    }

    calendarSheet = spreadsheet.insertSheet('Calendar View');

    const contentResult = getContentCalendar();
    if (!contentResult.success) {
      return contentResult;
    }

    const posts = contentResult.posts;
    const today = new Date();
    const currentMonth = today.getMonth();
    const currentYear = today.getFullYear();

    // Create calendar header
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
                       'July', 'August', 'September', 'October', 'November', 'December'];

    calendarSheet.getRange(1, 1).setValue(monthNames[currentMonth] + ' ' + currentYear);
    calendarSheet.getRange(1, 1).setFontSize(16).setFontWeight('bold');

    // Create day headers
    const dayHeaders = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    calendarSheet.getRange(2, 1, 1, 7).setValues([dayHeaders]);
    calendarSheet.getRange(2, 1, 1, 7).setFontWeight('bold').setBackground('#E0E0E0');

    // Generate calendar days
    const firstDay = new Date(currentYear, currentMonth, 1);
    const lastDay = new Date(currentYear, currentMonth + 1, 0);
    const startDate = new Date(firstDay);
    startDate.setDate(startDate.getDate() - firstDay.getDay());

    let currentDate = new Date(startDate);
    let row = 3;

    while (currentDate <= lastDay || currentDate.getDay() !== 0) {
      for (let col = 1; col <= 7; col++) {
        const dateStr = Utilities.formatDate(currentDate, Session.getScriptTimeZone(), 'yyyy-MM-dd');
        const dayPosts = posts.filter(post => {
          const postDate = Utilities.formatDate(new Date(post.Date), Session.getScriptTimeZone(), 'yyyy-MM-dd');
          return postDate === dateStr;
        });

        let cellValue = currentDate.getDate().toString();
        if (dayPosts.length > 0) {
          cellValue += '\n' + dayPosts.map(post => `${post.Platform}: ${post['Content Type']}`).join('\n');
        }

        calendarSheet.getRange(row, col).setValue(cellValue);

        if (currentDate.getMonth() !== currentMonth) {
          calendarSheet.getRange(row, col).setFontColor('#CCCCCC');
        }

        if (dayPosts.length > 0) {
          calendarSheet.getRange(row, col).setBackground('#E8F5E8');
        }

        currentDate.setDate(currentDate.getDate() + 1);
      }
      row++;
    }

    // Set column widths and row heights
    for (let col = 1; col <= 7; col++) {
      calendarSheet.setColumnWidth(col, 120);
    }
    for (let r = 3; r < row; r++) {
      calendarSheet.setRowHeight(r, 80);
    }

    return { success: true, message: 'Calendar view generated successfully' };
  } catch (error) {
    console.error('Error in generateCalendarView:', error);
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
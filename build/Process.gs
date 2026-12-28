/* Process and Schedule
 *
 * The applications spreadsheet, not the ambassador one. Two things
 * only: putting her lines on the basic info sheets, and the
 * scheduling letters to the families, read off the processed tabs
 * in this spreadsheet.
 *
 * Built from build/Data.gs and build/App.gs by
 * tools/make_process.py. Nothing here is written by hand: change
 * those two and build this again.
 */

var SCHEDULE_DAYS_ = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

var SHEETS = {
  AMBASSADORS: 'Ambassadors',
  PROSPECTIVE: 'Prospective Students',
  TRACKER: 'Tour Tracker',
  JOBS: 'Jobs',
  ELIGIBILITY: 'Eligibility',
  TEACHERS: 'Teachers',
  BELL: 'Bell Schedule',
  ROUTES: 'Tour Routes',
  BUDDIES: '5th Grade Buddies',
  APART: 'Keep Apart',
  APPLICANTS: 'Applicants',
  SETTINGS: 'Settings'
};

/* Bumped every time these two files change, so "Check This Script" can say
 * which copy is in the editor. If the number it reports is not the one you
 * were told to paste, the paste did not land. */
var BUILD_ = '2026-12-28 a';

var HEADERS = {};

HEADERS[SHEETS.AMBASSADORS] = ['First Name', 'Last Name', 'Homeroom', 'Split', 'Grade', 'Advisor',
  'Borough', 'Gender', 'Race (Presenting)', 'Strength', 'Can Solo', 'Active',
  'Signed Up', 'Confirmed', 'Jobs Done',
  'Student Email', 'Parent 1 Name', 'Parent 1 Email', 'Parent 2 Name', 'Parent 2 Email'];

HEADERS[SHEETS.PROSPECTIVE] = ['Tour Date', 'Name', 'Tour With', 'School', 'Grade', 'Gender',
  'Race', 'Borough',
  'Full Pay', 'Well Connected', 'Class Visit', 'Route', 'Tour Guides', 'Class Buddy',
  'Class Visit To', 'Pass Off', 'Notes'];

/**
 * The applicants, which she types.
 *
 * Not the same people as Prospective Students: that sheet is who is
 * coming on a tour, and an application can come through without a tour
 * and a tour can happen without an application. So they have a sheet of
 * their own, and nothing about a tour reads it.
 *
 * Scheduling Email Sent is written by the command and never typed.
 */
HEADERS[SHEETS.APPLICANTS] = ['Student Name', 'Grade',
  'Parent 1 Name', 'Parent 1 Email', 'Parent 2 Name', 'Parent 2 Email',
  'Scheduling Email Sent', 'Notes'];

HEADERS[SHEETS.APART] = ['Ambassador', 'And', 'Notes'];

HEADERS[SHEETS.TRACKER] = ['Tour Date', 'Ambassador', 'Job', 'Prospective Student(s)', 'Route',
  'Class Visit', 'Showed Up', 'Notes'];

HEADERS[SHEETS.JOBS] = ['Job Name', 'Description', 'Active', 'Out of Class From', 'Out of Class To'];

HEADERS[SHEETS.ELIGIBILITY] = ['Ambassador', 'Panelist', 'Lobby Greeter', 'Table Greeter', 'Tour Guide'];

HEADERS[SHEETS.TEACHERS] = ['Teacher Name', 'Initials', 'Teacher Email', 'Room / Notes'];

HEADERS[SHEETS.BELL] = ['Day', 'Grade', 'Homeroom', 'Split', 'Start', 'End',
  'What / Teacher / Room'];

HEADERS[SHEETS.ROUTES] = ['Route', 'Direction', 'Humanities Teacher', 'Language', 'Itinerary',
  'Day'];

HEADERS[SHEETS.BUDDIES] = ['Student', 'Gender', 'Language', 'Teacher', 'Room', 'Can Host a Visitor'];

HEADERS[SHEETS.SETTINGS] = ['Setting', 'Value'];

var JOBS = {
  PANELIST: 'Panelist',
  LOBBY: 'Lobby Greeter',
  TABLE: 'Table Greeter',
  GUIDE: 'Tour Guide',
  BUDDY: 'Class Buddy',
  PASSOFF: 'Pass Off'
};

/* Her sign-off under the letter, as she writes it. Hers to change on
 * the Settings sheet, where it is one cell with the lines in it. */
var DEFAULT_SIGNATURE_ = [
  '--',
  'Maren Helmacy',
  'Associate Director of Lower and Middle School Admissions',
  'LREI (Little Red School House & Elisabeth Irwin High School)',
  '272 Sixth Avenue',
  'New York, NY 10014',
  '(212) 477-5316 x298',
  'mhelmacy@lrei.org',
  'www.lrei.org'
].join('\n');

var DEFAULT_SETTINGS = [
  /* The letters this script sends are admissions letters, not
   * anything to do with a tour. */
  ['Sender Display Name', 'LREI Admissions'],
  ['Reply-To Email', ''],
  ['Tour Start Time', '8:30'],
  ['Tour End Time', '9:25'],
  ['Ambassadors Report To', 'the cafeteria'],
  ['Ambassadors Report At', '8:25 AM'],
  /* Where a visiting family is taken at the end and left with her. Not
   * the same place as the one above: they start in the cafeteria and
   * finish in the co-lab. Every sentence about the end of the morning,
   * in the emails, on the slips and on the route sheets, reads it from
   * here, so moving it moves all of them at once. */
  ['Visitors End In', 'the co-lab'],
  /* What a parent's tag says where she ticks "current LREI parent". Her
   * own sheet says "Current LREI Family"; either is a cell away. */
  ['Current Parent Line', 'Current LREI Parent'],
  /* What goes in the empty space on a basic info sheet, one line to a
   * bar. Nothing to do with a tour: it is what she writes on an
   * applicant's sheet before she prints it. */
  ['Basic Info Sheet Lines',
    'Marital Status: | Tour: | PI: | Assessment: | FA: | SIB: | Notes'],
  ['Basic Info Sheet Size', '18'],
  /* Where a sheet of her own goes: one file per child, which she
   * writes on while she is on the telephone and then prints. */
  ['Basic Info Sheets Folder', 'Basic Info Sheets'],
  ['Combined PDFs Folder', 'Combined Transcripts'],
  /* The spreadsheet the application data formatter fills, which is
   * where the applicants' names come from so she does not type them.
   * Blank reads the Applicants tab in this spreadsheet instead. The
   * tabs are worked out from their own names; a tab named something
   * the script would not guess goes in the rows under this one. */
  /* Nothing to link to: this script runs inside the applications
   * spreadsheet, so the processed tabs are the ones beside it. */
  ['Applicants Spreadsheet Link', ''],
  ['Applicants Tab 5-8', ''],
  ['Applicants Tab 1-4', ''],
  ['Applicants Tab K/Pre-K', ''],
  /* The hours the letter says she can be reached on, which are the
   * hours a send is worth timing for, and the shortest gap in her
   * calendar worth sending into, in minutes. */
  ['Calling Hours Start', '9:30 AM'],
  ['Calling Hours End', '5:00 PM'],
  ['Shortest Free Run', '45'],
  ['Email Signature', DEFAULT_SIGNATURE_],
  /* Besides her own: the calendars a meeting makes her unreachable on,
   * and the words that make an event on anybody else's calendar count
   * as well. */
  ['Other Calendars', 'MS Interviews'],
  ['Also Busy If Title Says', 'with Maren'],
  ['Lobby Greeters Needed', '3'],
  ['Table Greeters Needed', '2'],
  /* The greeting job downstairs is not staffed from the roster any more:
   * the panel covers it. Two of the panelists are given it as well, and
   * since they are already out of class from 8:25 it costs nobody a
   * lesson. Set the count to 0 to go back to staffing it from the
   * roster, or name the other crew here to swap which one they cover. */
  ['Greeting Done By Panelists', 'Lobby Greeter'],
  ['Panelists Greeting', '2'],
  ['Tour Guides Per Visiting Student', '2'],
  /* Who picks the guides. "No" leaves every place empty for her to
   * choose from the dropdowns, which is how she wants it: the rules are
   * still read and still reported, but nothing is decided for her. "Yes"
   * puts the old suggestions back. */
  ['Script Suggests Tour Guides', 'No'],
  /* And the same for the two greeting crews. The places come up empty
   * with a dropdown each, bar the ones her panel covers, which are hers
   * already. "Yes" fills them from the roster the way it used to. */
  ['Script Suggests Greeters', 'No'],
  ['Guide Grades for Rising 5', '6 and 6'],
  ['Guide Grades for Rising 6', '6 and 6 or 8'],
  ['Guide Grades for Rising 7', '6 and 7'],
  ['Guide Grades for Rising 8', '7 and 8'],
  ['Max Families Per Route', '1'],
  /* Not a limit: nothing is ever refused or moved because of it. It is
   * the number of visitors in one class above which the dialog says so,
   * and she decides what to do about it. */
  ['Warn Above Visitors Per Class', '3'],
  ['Class Visit Handoff Time', '9:06'],
  ['Wait For', 'Maren']
];

function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }

function sheet_(name) {
  const s = ss_().getSheetByName(name);
  if (s) return s;
  const made = ss_().insertSheet(name);
  const headers = HEADERS[name];
  if (headers) {
    made.getRange(1, 1, 1, headers.length).setValues([headers])
      .setFontWeight('bold').setBackground('#a8322a').setFontColor('#ffffff');
    made.setFrozenRows(1);
  }
  return made;
}

/**
 * Where each column actually sits, read off the sheet's own header row
 * rather than assumed from the list above. A column inserted, moved or
 * renamed then shifts nothing: the values still come from the right
 * place. Falls back to the expected order only when row 1 is empty.
 */
var HEADER_CACHE_ = {};

/* Other names the same column goes by, so a sheet that says "Homeroom Pod"
 * or "Email" still lines up. */
var HEADER_ALIASES_ = {
  'Grade': ['Applying For', 'Applying For Grade', 'Entry Grade', 'Apply Grade'],
  'Homeroom': ['Homeroom Pod', 'Pod', 'HR', 'Homeroom/Advisory'],
  'Student Email': ['Email', 'Student email address', 'LREI Email'],
  'Split': ['Split Group', 'A/B', 'Section'],
  'Advisor': ['Adviser', 'Advisory', 'Teacher'],
  'Prospective Student(s)': ['Prospective Student', 'Visiting Student', 'Visitor'],
  'Tour Date': ['Date'],
  'Name': ['Student Name', 'Full Name']
};

function headerIndex_(name) {
  if (HEADER_CACHE_[name]) return HEADER_CACHE_[name];
  const s = sheet_(name);
  const width = Math.max(s.getLastColumn(), HEADERS[name].length);
  const row = s.getRange(1, 1, 1, width).getValues()[0];
  const map = {};
  row.forEach(function (cell, i) {
    const key = trim_(cell);
    if (key && map[key] === undefined) map[key] = i;
  });
  // Nothing in row 1: assume the order this script creates.
  if (!Object.keys(map).length) {
    HEADERS[name].forEach(function (h, i) { map[h] = i; });
  }
  // Fill any gap from a column that goes by another name.
  Object.keys(HEADER_ALIASES_).forEach(function (want) {
    if (map[want] !== undefined) return;
    HEADER_ALIASES_[want].forEach(function (alt) {
      if (map[want] === undefined && map[alt] !== undefined) map[want] = map[alt];
    });
  });
  HEADER_CACHE_[name] = map;
  return map;
}

/** Every data row of a sheet, at its real width. */
/**
 * Sheet reads, remembered for the length of one run.
 *
 * Every trip to a sheet is a round trip, and the schedule lookup alone
 * used to re-read all 400 bell schedule rows once per ambassador. These
 * are all pure reads within a single run, so the first one pays and the
 * rest are free. Anything that writes calls clearReadCache_().
 */
var READ_CACHE_ = {};

function cached_(key, make) {
  if (READ_CACHE_[key] === undefined) READ_CACHE_[key] = make();
  return READ_CACHE_[key];
}

function clearReadCache_() { READ_CACHE_ = {}; }

function rows_(name) {
  const s = sheet_(name);
  const last = s.getLastRow();
  if (last < 2) return [];
  const width = Math.max(s.getLastColumn(), HEADERS[name].length);
  return s.getRange(2, 1, last - 1, width).getValues();
}

/** Where a column is, or -1 if the sheet does not have it. Never throws. */
function optionalCol_(name, header) {
  const map = headerIndex_(name);
  return map[header] === undefined ? -1 : map[header];
}

/** An empty row the same width as the sheet really is. */
function blankRow_(name) {
  const s = sheet_(name);
  const width = Math.max(s.getLastColumn(), HEADERS[name].length);
  const row = [];
  for (let i = 0; i < width; i++) row.push('');
  return row;
}

function norm_(v) { return String(v == null ? '' : v).trim().toLowerCase().replace(/\s+/g, ' '); }

function trim_(v) { return String(v == null ? '' : v).trim(); }

function escapeHtml_(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** "8:30" / "1:25 PM" / a Date -> minutes past midnight. */
function toMinutes_(value) {
  if (value instanceof Date) return value.getHours() * 60 + value.getMinutes();
  const s = trim_(value);
  if (!s) return null;
  const m = /^(\d{1,2}):(\d{2})\s*(am|pm)?$/i.exec(s);
  if (!m) return null;
  let h = parseInt(m[1], 10);
  const min = parseInt(m[2], 10);
  const ampm = (m[3] || '').toLowerCase();
  if (ampm === 'pm' && h < 12) h += 12;
  if (ampm === 'am' && h === 12) h = 0;
  // A bare hour under 8 in the bell schedule means the afternoon.
  if (!ampm && h < 8) h += 12;
  return h * 60 + min;
}

function timeLabel_(mins) {
  let h = Math.floor(mins / 60);
  const m = mins % 60;
  const ampm = h >= 12 ? 'PM' : 'AM';
  if (h > 12) h -= 12;
  if (h === 0) h = 12;
  return h + ':' + String(m).padStart(2, '0') + ' ' + ampm;
}

function dateKey_(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' +
    String(d.getDate()).padStart(2, '0');
}

var WEEKDAYS_ = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

var MONTHS_ = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];

/**
 * A setting, as text.
 *
 * Sheets keeps a time cell as a Date on 30 December 1899, so a cell
 * reading 9:25 comes back as "Sat Dec 30 1899 09:25:00 GMT-0500" the
 * moment anything prints it - which is how a tour route ended up
 * telling a guide to come back in 1899. A time is handed back as a
 * plain label; a real date is left alone, since that is somebody
 * meaning a date.
 */
function setting_(key, fallback) {
  const raw = settingRaw_(key);
  if (raw instanceof Date) {
    if (raw.getFullYear() <= 1900) {
      return timeLabel_(raw.getHours() * 60 + raw.getMinutes());
    }
    return trim_(raw);
  }
  const v = trim_(raw);
  return v === '' ? fallback : v;
}

/**
 * A setting's value as it really is, Date and all.
 *
 * A spreadsheet with no Settings tab is answered from the defaults
 * rather than having one made for it: the smaller script that only
 * processes applicants and schedules them should not be adding tabs to
 * the sheet she keeps her applications on.
 */
function settingRaw_(key) {
  if (!ss_().getSheetByName(SHEETS.SETTINGS)) {
    let found = '';
    DEFAULT_SETTINGS.forEach(function (d) { if (d[0] === key) found = d[1]; });
    return found;
  }
  const data = rows_(SHEETS.SETTINGS);
  for (let i = 0; i < data.length; i++) {
    if (trim_(data[i][0]) === key) return data[i][1];
  }
  return '';
}

/**
 * Write a setting, from a dialog where she has changed one.
 *
 * The row is hers if it is already there; a setting the sheet has never
 * had is added at the bottom rather than quietly dropped.
 */
function setSetting_(key, value) {
  const s = sheet_(SHEETS.SETTINGS);
  const data = rows_(SHEETS.SETTINGS);
  for (let i = 0; i < data.length; i++) {
    if (trim_(data[i][0]) === key) {
      s.getRange(i + 2, 2).setValue(value);
      clearReadCache_();
      return i + 2;
    }
  }
  const at = Math.max(s.getLastRow(), 1) + 1;
  s.getRange(at, 2).setNumberFormat('@');
  s.getRange(at, 1, 1, 2).setValues([[key, value]]);
  clearReadCache_();
  return at;
}

/**
 * The empty paragraph a cleared Body keeps, taken off the top.
 *
 * clear() does not leave a Document empty: one paragraph stays, above
 * everything the script then appends. On an ordinary printout that is a
 * blank first line and no worse. On a page laid out to the inch, like
 * the name tags, it is what pushes the last row of the grid onto a
 * second sheet, and a sheet of labels is thrown away over it.
 *
 * It can only go once something else is on the page, because a Document
 * must always end with something, so this is called after the first
 * thing is appended rather than straight after clear().
 */
function dropBlankTop_(body) {
  try {
    if (!body.getNumChildren || body.getNumChildren() < 2) return false;
    const first = body.getChild(0);
    if (!first.getType || first.getType() !== DocumentApp.ElementType.PARAGRAPH) {
      return false;
    }
    if (trim_(first.getText())) return false;
    body.removeChild(first);
    return true;
  } catch (err) {
    // An older Document, or nothing there to take off. Never worth a stop.
    return false;
  }
}

/**
 * "6" or "6th" written the way the tags write it.
 *
 * Only a plain number is turned into a grade. Everything else is left
 * exactly as she typed it, because the school's own names for a year
 * are not numbers and must not be read as one: the 4s are the 4s, not
 * the 4th grade, and K is K.
 */
function gradeLabel_(grade) {
  const g = trim_(grade);
  if (!g) return '';
  const m = /^(\d{1,2})(?:st|nd|rd|th)?$/i.exec(g);
  if (!m) return g;
  const n = m[1];
  const last = n.charAt(n.length - 1);
  const suffix = n.length === 2 && n.charAt(0) === '1' ? 'th'
    : (last === '1' ? 'st' : last === '2' ? 'nd' : last === '3' ? 'rd' : 'th');
  return n + suffix + ' Grade';
}

/* ---------- test copies ----------
 *
 * A test run sends every message to her instead of to the school, with
 * the address it would really have gone to printed at the top. Nothing
 * else about the message changes, so what she reads is what they would
 * have read. It works through mailOptions_, which every message passes
 * through, so no send can get past it by accident.
 */
var PREVIEW_TO_ = '';

var TEST_LABEL_ = '';

/** Where test copies go: the Settings address if there is one, else whoever is running this. */
function previewAddress_() {
  const set = setting_('Preview Email To', '');
  if (set) return set;
  return Session.getEffectiveUser().getEmail();
}

/** Runs fn with every send redirected to one address. */
function asTest_(address, fn) {
  PREVIEW_TO_ = trim_(address);
  try {
    return fn();
  } finally {
    PREVIEW_TO_ = '';
  }
}

/* While this holds a list, nothing is sent: every message is recorded on
 * it instead, so she can be shown exactly who would hear from a real
 * send before any of it leaves. */
var DRY_RUN_ = null;

/**
 * The one place a message actually goes out.
 *
 * Everything that sends goes through here, so a dry run has a single
 * thing to stop and a preview cannot drift from the real send.
 */
function sendMail_(to, subject, html) {
  const opts = mailOptions_(to, subject, html);
  if (DRY_RUN_) {
    DRY_RUN_.push({ to: opts.to, subject: opts.subject });
    return;
  }
  MailApp.sendEmail(opts);
}

/**
 * The same letter, left in her own Drafts instead of sent.
 *
 * A draft is written by her account, not by the script, so it goes out
 * from her own address and lands in her own Sent. Nothing about it is
 * redirected for a test: a draft is already a thing she reads before
 * anybody else does, which is what a test copy is for.
 */
function draftMail_(to, subject, html) {
  if (DRY_RUN_) {
    DRY_RUN_.push({ to: to, subject: subject, draft: true });
    return;
  }
  GmailApp.createDraft(to, subject, '', { htmlBody: html });
}

function mailOptions_(to, subject, html) {
  if (PREVIEW_TO_) {
    html = '<div style="' + MAIL_STYLE_ + 'background:#fbf0ee;border:1px solid #a8322a;' +
      'padding:8px 10px;margin-bottom:14px;"><b>Test copy' +
      (TEST_LABEL_ ? ' of the ' + escapeHtml_(TEST_LABEL_) + ' send' : '') +
      '.</b> The real one goes to ' + escapeHtml_(to) + '.</div>' + html;
    subject = '[TEST' + (TEST_LABEL_ ? ' - ' + TEST_LABEL_ : '') + '] ' + subject;
    to = PREVIEW_TO_;
  }
  const opts = {
    to: to,
    subject: subject,
    htmlBody: html,
    name: setting_('Sender Display Name', 'LREI Admissions')
  };
  const reply = setting_('Reply-To Email', '');
  if (reply) opts.replyTo = reply;
  return opts;
}

var MAIL_STYLE_ = 'font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#222;';

/**
 * The letter, which is one letter in three dresses.
 *
 * Every division gets the same words. Only two things move: which
 * admissions address decisions come from, and what the appointment is
 * called. The youngest two sit a playgroup rather than an assessment;
 * everything else about their letter is the Lower School's.
 *
 * Written as one body with those two holes in it rather than as three
 * copies, so a change to the wording cannot reach two divisions and miss
 * the third.
 */
function schedulingBody_(admissions, event) {
  return [
    /* Her parents by the name they are called by: "Dear Alana and
     * Mattie,". {parent} is the whole name, for a letter that wants
     * one. */
    'Dear {parents},',
    '',
    'Thank you for applying to LREI! {student}\'s application has been received and ' +
      'processed for payment, and we are now ready to schedule the ' + event + ' and ' +
      'parent interview.',
    '',
    'Please call me at 212-477-5316 x298 to schedule a parent interview and ' + event +
      ' at your earliest convenience. Given the complexity of scheduling, phone contact ' +
      'is the preferred method for scheduling appointments.',
    '',
    /* In italics in the email itself: {i} and {/i} mark it, and the
     * plain text version simply drops them. */
    '{i}Due to a large influx of applications, there may be a brief delay in my ' +
      'returning your call should I miss you on the first attempt, but I will follow ' +
      'up as promptly as possible.{/i}',
    '',
    'As a reminder, notifications regarding admissions decisions will be sent via email ' +
      'from ' + admissions + '.',
    '',
    /* The hours come off the Settings sheet, the same ones the send
     * times are worked out from, so the letter cannot promise an hour
     * the script would not send in. */
    'I can be reached Monday-Friday between the hours of {hours}, and I\'m looking ' +
      'forward to speaking to you soon.',
    '',
    'Best,',
    '',
    'Maren',
    '',
    '{signature}'
  ].join('\n');
}

/**
 * The three divisions, with the band each covers.
 *
 * The band is what ticks the right families when she picks a division.
 * The wording is a default and not a rule: a Settings row named for a
 * letter replaces either half of it, so a change of hours, or a fourth
 * division, is a cell away rather than a change to this file.
 */
var SCHEDULING_LETTERS_ = [
  {
    key: '5-8',
    label: 'Middle School, 5th to 8th',
    lo: 5,
    hi: 8,
    subject: 'LREI Scheduling: Parent Interview and Student Assessment',
    body: schedulingBody_('ms-admissions@lrei.org', 'student assessment')
  },
  {
    key: '1-4',
    label: 'Lower School, 1st to 4th',
    lo: 1,
    hi: 4,
    subject: 'LREI Scheduling: Parent Interview and Student Assessment',
    body: schedulingBody_('ls-admissions@lrei.org', 'student assessment')
  },
  {
    /* The same letter as 1st to 4th, with the one word she changes: the
     * youngest two come in for a playgroup, not an assessment. */
    key: 'K/Pre-K',
    label: 'Kindergarten and Pre-K',
    lo: -1,
    hi: 0,
    subject: 'LREI Scheduling: Parent Interview and Student Playgroup',
    body: schedulingBody_('ls-admissions@lrei.org', 'student playgroup')
  }
];

/** The letter she picked, with anything she has overridden on Settings. */
function schedulingLetter_(key) {
  let found = null;
  SCHEDULING_LETTERS_.forEach(function (l) { if (l.key === String(key)) found = l; });
  if (!found) found = SCHEDULING_LETTERS_[0];
  return {
    key: found.key,
    label: found.label,
    lo: found.lo,
    hi: found.hi,
    subject: setting_('Scheduling Email Subject: ' + found.key, found.subject),
    body: setting_('Scheduling Email Body: ' + found.key, found.body)
  };
}

/**
 * A grade as a number, so a band can be compared.
 *
 * K is 0 and Pre-K is below it, which keeps the order right with no
 * special case anywhere else. Not gradeNumber_, which keeps digits only
 * and so cannot tell K from nothing at all.
 */
function schedulingGrade_(value) {
  if (value instanceof Date) return null;
  const t = norm_(value);
  if (!t) return null;
  if (/^(pre-?k|p-?k|t-?k)/.test(t)) return -1;
  if (/^(k(\b|$)|kindergarten)/.test(t)) return 0;
  const m = /(\d{1,2})/.exec(t);
  return m ? Number(m[1]) : null;
}

/**
 * The child's first name, which is what the letter says.
 *
 * "Rivera, Sam" is turned round first, so a name typed either way round
 * comes out as Sam rather than as Rivera.
 */
function firstNameOf_(name) {
  const whole = preferredName_(flipName_(name));
  const bits = trim_(whole).split(/\s+/).filter(Boolean);
  /* "Mr. Cormac Walsh" is Cormac: nobody is greeted as Mr. */
  while (bits.length > 1 && /^(mr|mrs|ms|mx|dr|prof|rev|sir|madam|miss)\.?$/
      .test(norm_(bits[0]))) {
    bits.shift();
  }
  return bits.length ? bits[0] : '';
}

/* Which tab belongs to which letter, worked out from the tab's own
 * name. A tab she has named something else entirely can be named in
 * Settings instead. */
var APPLICANT_TAB_HINTS_ = {
  '5-8': [/5\s*(?:th)?\s*[-\u2013to ]+\s*8/, /middle/],
  '1-4': [/1\s*(?:st)?\s*[-\u2013to ]+\s*4/, /lower/],
  'K/Pre-K': [/pre\s*-?\s*k/, /kinder/, /^k$/]
};

/** The spreadsheet id and the tab number out of a pasted link. */
function parseSheetLink_(link) {
  const s = trim_(link);
  if (!s) return null;
  const id = (/\/d\/([a-zA-Z0-9_-]{20,})/.exec(s) || [])[1] ||
    (/^[a-zA-Z0-9_-]{20,}$/.test(s) ? s : '');
  if (!id) return null;
  const gid = (/[#&?]gid=(\d+)/.exec(s) || [])[1];
  return { id: id, gid: gid === undefined ? null : Number(gid) };
}

/** The formatter's spreadsheet, opened once a run, or null for hers. */
function applicantsBook_() {
  return cached_('applicantsBook', function () {
    const link = parseSheetLink_(setting_('Applicants Spreadsheet Link', ''));
    if (!link) return null;
    /* A link to the spreadsheet this is running in is not a link
     * anywhere: the tabs are right here. */
    try { if (link.id === ss_().getId()) return null; } catch (err) { /* headless */ }
    try {
      return { book: SpreadsheetApp.openById(link.id), gid: link.gid };
    } catch (err) {
      /* A link that cannot be opened is said out loud in the dialog and
       * her own Applicants tab is read meanwhile, because a bad link in
       * Settings must not stop her writing to anybody. */
      return { book: null, gid: null, trouble: 'That applicants spreadsheet could ' +
        'not be opened. Check the link in Settings under Applicants Spreadsheet ' +
        'Link, and that you can open it yourself. (' + err.message + ')' };
    }
  });
}

/**
 * The tab the families for one letter are on.
 *
 * Named in Settings if she has named it, otherwise the tab whose own
 * name says which division it is, otherwise the one the link points at.
 */
function applicantsTab_(key) {
  const mine = applicantsBook_();
  /* Her own Applicants tab, and whether it is even there. It is not
   * made here: a spreadsheet of hers that has never had one is not
   * given one just by being read. */
  const home = function (trouble) {
    const there = ss_().getSheetByName(SHEETS.APPLICANTS);
    return { sheet: there, here: true, missing: !there, tab: SHEETS.APPLICANTS,
      file: '', tabs: [], trouble: trouble || '' };
  };
  /* "mine" is always her own Applicants tab, whether or not the
   * formatter's spreadsheet is in use: it is where a family the
   * formatter cannot hold is written down. */
  if (key === 'mine') return home('');

  if (mine && !mine.book) return home(mine.trouble);
  /* With no link at all, the spreadsheet this is running in is the one
   * to look at: in the formatter's own spreadsheet the division tabs
   * are right here, and in hers there are none and the Applicants tab
   * is read as it always was. */
  const book = mine ? mine.book : ss_();
  const tabs = book.getSheets();
  const names = tabs.map(function (t) { return t.getName(); });
  let found = null;
  const named = trim_(setting_('Applicants Tab ' + key, ''));
  if (named) {
    tabs.forEach(function (t) { if (norm_(t.getName()) === norm_(named)) found = t; });
  }
  if (!found) {
    (APPLICANT_TAB_HINTS_[key] || []).forEach(function (re) {
      if (found) return;
      tabs.forEach(function (t) {
        if (!found && re.test(norm_(t.getName()))) found = t;
      });
    });
  }
  /* One tab and one link: if the link points at a particular tab and
   * nothing else matched, that is the one she meant. */
  if (!found && mine && mine.gid !== null) {
    tabs.forEach(function (t) { if (t.getSheetId() === mine.gid) found = t; });
  }
  if (!found) {
    /* Nothing looks like this division. With a link that is worth
     * saying out loud; without one there was never a division tab to
     * find, and the Applicants tab is simply where they are. */
    return home(mine ? 'No tab on that spreadsheet looks like ' + key + '. It has: ' +
      names.join(', ') + '. Put the right name in Settings under "Applicants Tab ' +
      key + '", and meanwhile the Applicants tab here is being read.' : '');
  }
  return { sheet: found, here: false, tab: found.getName(),
    file: book.getName(), tabs: names, trouble: '' };
}

/**
 * "Charles (Charlie) Bergman" is Charlie Bergman.
 *
 * Ravenna writes the name somebody goes by in brackets inside their
 * full name. Nobody wants a letter addressed to the brackets.
 */
function preferredName_(full) {
  const s = trim_(full);
  const m = /^(.*?)\s*\(([^)]+)\)\s*(.*)$/.exec(s);
  if (!m) return turnNameRound_(s);
  const pref = trim_(m[2]);
  /* Only a name in there. "(Deceased)" or "(2nd)" is not one, and nor
   * is anything with a digit in it. */
  if (!pref || /\d/.test(pref)) return turnNameRound_(s);
  const before = turnNameRound_(trim_(m[1]));
  const after = trim_(m[3]);
  /* "Charles (Charlie) Bergman": the surname is after the brackets. */
  if (after) return trim_((pref + ' ' + after).replace(/\s+/g, ' '));
  /* "Bergman, Charles (Charlie)" and "Charles Bergman (Charlie)": the
   * surname is in front of them, and must not be lost with the first
   * name it is standing next to. */
  const words = before.split(/\s+/).filter(Boolean);
  if (words.length > 1) return trim_(pref + ' ' + words.slice(1).join(' '));
  return pref;
}

/** "Bergman, Charles" is Charles Bergman. Anything else is itself. */
function turnNameRound_(text) {
  const t = trim_(text);
  return looksLikeName_(t) ? flipName_(t) : t;
}

/**
 * Somebody's name with the name they go by in place of their first.
 *
 * A preferred name that is already their first name changes nothing,
 * and one typed as a whole name ("Kit Mallory") stands as it is.
 */
function goesByName_(full, pref) {
  const whole = preferredName_(full);
  const want = trim_(pref);
  if (!want) return whole;
  const parts = whole.split(/\s+/).filter(Boolean);
  if (!parts.length) return want;
  if (norm_(parts[0]) === norm_(want)) return whole;
  if (want.indexOf(' ') !== -1) return want;
  return [want].concat(parts.slice(1)).join(' ');
}

/**
 * A name out of one row, however that sheet keeps names: whole in one
 * column, or a first, a preferred and a last in three. The name they go
 * by wins over the one on the birth certificate, for the child and for
 * the parents alike, because that is what she would have written.
 */
function applicantName_(r, slot) {
  const get = function (i) { return i === undefined || i === -1 ? '' : trim_(r[i]); };
  const whole = get(slot.name);
  const pref = get(slot.pref);
  const last = get(slot.last);
  if (whole) {
    const out = goesByName_(whole, pref);
    /* A sheet can keep the surname in a column of its own even where
     * the column beside it holds a whole name, or only a first name.
     * Either way the surname goes on, and never twice. */
    if (!last) return out;
    const words = norm_(out).split(' ');
    return words.indexOf(norm_(last)) === -1 ? trim_(out + ' ' + last) : out;
  }
  return trim_([pref || get(slot.first), last].filter(Boolean).join(' '));
}

/**
 * A name written into whatever columns a sheet keeps for one.
 *
 * "Maren Helmacy, Maren, Helmacy": a tab with a whole name, a first
 * name and a last name gets all three, one with a first and a last
 * gets those two, and one with a single column gets the name. The
 * familiar name column is left alone: that one is hers.
 *
 * Gives back what to write, as [[column, value], ...], so a caller can
 * put it on a sheet or into a row it is still building.
 */
function nameIntoColumns_(slot, name) {
  const bits = trim_(name).split(/\s+/).filter(Boolean);
  if (!bits.length) return [];
  const first = bits[0];
  const last = bits.length > 1 ? bits.slice(1).join(' ') : '';
  const out = [];
  const has = function (col) { return col !== undefined && col !== -1; };
  const put = function (col, value) {
    if (has(col) && value) out.push([col, value]);
  };
  if (has(slot.first)) {
    /* A first name column of its own means the other column holds the
     * whole name, not a piece of it. */
    put(slot.name, trim_(name));
    put(slot.first, first);
    put(slot.last, last);
  } else if (has(slot.last) && has(slot.name)) {
    /* A surname column with no first name beside it: the column that
     * is there holds the rest of the name. */
    put(slot.name, first);
    put(slot.last, last);
  } else if (has(slot.name)) {
    put(slot.name, trim_(name));
  } else {
    put(slot.pref, first);
    put(slot.last, last);
  }
  return out;
}

/**
 * Every form of the name on a row, for matching somebody to it.
 *
 * She may paste "Francesca Walsh" for a child the sheet shows as
 * Frankie Walsh, or the other way about, so both are answers to the
 * same child.
 */
function applicantNamesOf_(r, slot) {
  const get = function (i) { return i === undefined || i === -1 ? '' : trim_(r[i]); };
  const last = get(slot.last);
  const out = [applicantName_(r, slot), get(slot.name), preferredName_(get(slot.name)),
    [get(slot.first), last].filter(Boolean).join(' '),
    [get(slot.pref), last].filter(Boolean).join(' ')];
  const seen = {};
  return out.filter(function (x) {
    if (!x || seen[norm_(x)]) return false;
    seen[norm_(x)] = true;
    return true;
  });
}

/**
 * Something that could be a person's name, and is plainly not a date,
 * a grade, a telephone number or an address.
 */
function looksLikePerson_(text) {
  const t = trim_(text);
  if (t.length < 2 || /[0-9@\/]/.test(t)) return false;
  if (!/^[A-Za-z][A-Za-z '.\-]*( [A-Za-z][A-Za-z '.\-]*)*$/.test(t)) return false;
  return !/^(yes|no|n a|none|male|female|other|pre k|k)$/.test(norm_(t));
}

/**
 * A cell that is a grade and nothing else: 6, 6th, K, Pre-K. Not
 * "K-5", which is the grades a child has been at their last school.
 */
function looksLikeGrade_(text) {
  const t = norm_(text);
  if (!t) return false;
  return /^(pre-?k|p-?k|t-?k|k|kindergarten|\d{1,2}(st|nd|rd|th)?)$/.test(t);
}

/** "6th", "K", "Pre-K": a grade short enough to sit in a file name. */
function shortGrade_(grade) {
  const g = trim_(grade);
  if (!g) return '';
  const said = gradeLabel_(g);
  return said.replace(/\s*Grade$/i, '');
}

/* What a relationship status says on her sheet. Hers to add to: the
 * list is only used to pick the cell out of a pasted row, and anything
 * she types into the column herself is read whatever it says. */
var RELATIONSHIP_WORDS_ = ['married', 'divorced', 'separated', 'single',
  'partnered', 'widowed', 'remarried', 'never married', 'domestic partnership',
  'domestic partners', 'civil union', 'cohabiting', 'engaged', 'unmarried'];

/** Is this cell a relationship status, and not something else? */
function looksLikeStatus_(text) {
  const t = norm_(text);
  if (!t) return false;
  return RELATIONSHIP_WORDS_.indexOf(t) !== -1;
}

/** "Yes" or "No", and nothing else. */
function looksLikeYesNo_(text) {
  const t = norm_(text);
  return t === 'yes' || t === 'no' || t === 'y' || t === 'n';
}

/** A header, as plainly as it can be compared. */
function headerKey_(h) {
  return String(h == null ? '' : h).toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Which column holds what, worked out from the headers themselves.
 *
 * The student can be one column or a first and a last. Parents can be
 * numbered (Parent 1), named by relation (Mother, Guardian), or the
 * only ones there; their addresses are matched to them the same way.
 */
function applicantColumns_(headers) {
  const keys = headers.map(headerKey_);
  const at = function (test) {
    for (let i = 0; i < keys.length; i++) { if (keys[i] && test(keys[i], i)) return i; }
    return -1;
  };
  /* What a parent column can be called. Sheets say it every way there
   * is: Parent, Guardian, Mother, Father, Contact, Adult, Household,
   * or just P1. Never the child's own columns. */
  const isParent = function (k) {
    if (/student|applicant|child|sibling/.test(k)) return false;
    if (/parent|guardian|mother|father|caregiver|carer|adult|contact|household/.test(k)) {
      return true;
    }
    if (/^p ?[12]\b/.test(k)) return true;
    return /^family (e ?mail|phone|contact|name 1)/.test(k);
  };
  const out = { student: -1, first: -1, pref: -1, last: -1, grade: -1, sent: -1,
    parents: [] };

  out.student = at(function (k) { return /(student|applicant|child)/.test(k) && /name/.test(k) &&
    !isParent(k) && !/first|last|middle|nick|preferred|goes by/.test(k); });
  if (out.student === -1) {
    out.student = at(function (k) { return k === 'student' || k === 'applicant' ||
      k === 'name' || k === 'child' || k === 'student name' || k === 'full name'; });
  }
  /* The name she goes by is read whether or not the whole name is in a
   * column of its own: with one it takes the place of the first name,
   * without one it is the first name. */
  out.pref = at(function (k) {
    return /preferred|nick|goes by|known as|familiar|informal/.test(k) && !isParent(k);
  });
  out.first = at(function (k) { return /(first|given)/.test(k) && /name/.test(k) &&
    !isParent(k); });
  out.last = at(function (k) { return /(last name|surname|family name)/.test(k) &&
    !isParent(k); });
  if (out.student === -1 && out.first === -1 && out.pref !== -1 && out.last === -1) {
    /* A preferred name and nothing else to go on is the whole name. */
    out.student = out.pref;
    out.pref = -1;
  }

  out.grade = at(function (k) { return /grade/.test(k) &&
    /(apply|applying|entering|seeking|desired|to)/.test(k); });
  if (out.grade === -1) out.grade = at(function (k) { return /grade|year|class of/.test(k); });

  out.sent = at(function (k) { return /sent/.test(k) &&
    /(scheduling|letter|email|mail)/.test(k); });

  /* What she writes on a basic info sheet by hand and is about to
   * paste in instead: whether the parents are married, and whether
   * there is a financial aid application. */
  out.marital = at(function (k) {
    return /marital|married|relationship/.test(k);
  });
  out.fa = at(function (k) {
    return k === 'fa' || /financial aid|^fa /.test(k) || / fa$/.test(k);
  });

  /* The parents. Numbered where they are numbered, and in the order
   * they appear where they are not, so the first name column goes with
   * the first address column. */
  const slots = {};
  const order = [];
  keys.forEach(function (k, i) {
    if (!k) return;
    const email = /e ?mail|address/.test(k) && !/home address|street|mailing/.test(k);
    if (!isParent(k) && !(email && /^e ?mail/.test(k))) return;
    if (!isParent(k) && !email) return;
    /* Which part of the name this column is. "Parent First Name" is a
     * first name, not parent number one, so the part is settled before
     * the parent is. */
    const role = email ? 'email' :
      (/preferred|nick|goes by|known as|familiar|informal/.test(k) ? 'pref' :
        (/(first|given)/.test(k) ? 'first' :
          (/(last name|surname|family name)/.test(k) ? 'last' : 'name')));
    let slot = (/(\d)/.exec(k) || [])[1];
    if (!slot) {
      if (/mother|^mom/.test(k)) slot = 'mother';
      else if (/father|^dad/.test(k)) slot = 'father';
      else if (/second|other/.test(k)) slot = '2';
      else if (role === 'name' && /primary/.test(k)) slot = '1';
      else if (role === 'name') slot = 'name';
      else if (role === 'email') slot = 'email';
      else slot = 'split';
    }
    if (!slots[slot]) {
      slots[slot] = { name: -1, pref: -1, first: -1, last: -1, email: -1, at: i };
      order.push(slot);
    }
    if (slots[slot][role] === -1) slots[slot][role] = i;
  });
  /* One parent whose name and address are in separate unnumbered
   * columns ("Parent Name", "Parent Email", or a first and a last with
   * an email beside them) is one parent, not two. */
  const hasName = function (x) {
    return x.name !== -1 || x.pref !== -1 || x.first !== -1 || x.last !== -1;
  };
  const named = order.filter(function (x) { return hasName(slots[x]) &&
    slots[x].email === -1 && !/^\d$/.test(x); });
  const mailed = order.filter(function (x) { return !hasName(slots[x]) &&
    slots[x].email !== -1 && !/^\d$/.test(x); });
  if (named.length === 1 && mailed.length === 1) {
    slots[named[0]].email = slots[mailed[0]].email;
    delete slots[mailed[0]];
    order.splice(order.indexOf(mailed[0]), 1);
  }
  /* Numbered columns go by their number, so moving Parent 2 in front
   * of Parent 1 on the sheet does not swap who is greeted first.
   * Columns with no number in them go by where they sit, which is the
   * order she reads them in. */
  const allNumbered = order.length > 0 && order.every(function (x) {
    return /^\d$/.test(x);
  });
  order.sort(function (a, b) {
    return allNumbered ? Number(a) - Number(b) : slots[a].at - slots[b].at;
  }).forEach(function (s) {
    if (out.parents.length < 2) out.parents.push(slots[s]);
  });
  /* The child's columns read like a parent's, so the same reader does
   * both: "name" is the whole name wherever there is one. */
  out.name = out.student;
  return out;
}

/**
 * The column a letter's date is written into, made if the tab has none.
 *
 * Her own sheet always has one. A tab of the formatter's gets one added
 * at the end the first time she writes to somebody on it.
 */
function applicantSentColumn_(family) {
  if (family.cols.sent !== -1) return family.cols.sent;
  const s = family.sheet;
  const at = Math.max(s.getLastColumn(), 1) + 1;
  s.getRange(1, at).setValue('Scheduling Email Sent');
  family.cols.sent = at - 1;
  return at - 1;
}

/* The fields she can put a column against by hand, in the order the
 * dialog lists them. */
var COLUMN_FIELDS_ = [
  { key: 'student', what: 'Student name (the whole name, or their first name)' },
  { key: 'first', what: 'Student first name, where it has a column of its own' },
  { key: 'last', what: 'Student last name, if it is in its own column' },
  { key: 'grade', what: 'Grade they are applying to' },
  { key: 'p1name', what: 'Parent 1 name' },
  { key: 'p1email', what: 'Parent 1 email' },
  { key: 'p2name', what: 'Parent 2 name' },
  { key: 'p2email', what: 'Parent 2 email' }
];

/** Where she has said, in Settings, which column is which on a tab. */
function columnsSetting_(tab) {
  return 'Columns on ' + tab;
}

function savedColumns_(tab) {
  const out = {};
  String(setting_(columnsSetting_(tab), '')).split(/\s*;\s*/).forEach(function (bit) {
    const at = bit.indexOf('=');
    if (at === -1) return;
    const key = norm_(bit.slice(0, at));
    const header = trim_(bit.slice(at + 1));
    if (key && header) out[key] = header;
  });
  return out;
}

/**
 * Her own answer, where the script's guess was wrong.
 *
 * Whatever she has put against a field in Settings wins, by the header
 * it names. A field she has left alone keeps whatever was worked out.
 */
function sayColumns_(tab, headers, cols) {
  const said = savedColumns_(tab);
  if (!Object.keys(said).length) return cols;
  const find = function (name) {
    let at = -1;
    headers.forEach(function (h, i) {
      if (at === -1 && norm_(h) === norm_(name)) at = i;
    });
    return at;
  };
  const slot = function (n) {
    while (cols.parents.length <= n) {
      cols.parents.push({ name: -1, pref: -1, first: -1, last: -1, email: -1,
        at: 99 + cols.parents.length });
    }
    return cols.parents[n];
  };
  Object.keys(said).forEach(function (key) {
    const at = find(said[key]);
    if (at === -1) return;
    if (key === 'student') { cols.student = at; cols.name = at; }
    else if (key === 'first') cols.first = at;
    else if (key === 'last') cols.last = at;
    else if (key === 'grade') cols.grade = at;
    else if (key === 'p1name') { slot(0).name = at; slot(0).first = -1; }
    else if (key === 'p1email') slot(0).email = at;
    else if (key === 'p2name') { slot(1).name = at; slot(1).first = -1; }
    else if (key === 'p2email') slot(1).email = at;
  });
  return cols;
}

/** The columns on a tab, as they are now, for her to put right. */
function api_applicantColumns(key) {
  const read = applicantsRead_(key);
  const cols = read.cols;
  const now = {
    student: cols.student, first: cols.first,
    last: cols.last, grade: cols.grade,
    p1name: cols.parents[0] ? (cols.parents[0].name !== -1 ? cols.parents[0].name :
      cols.parents[0].first) : -1,
    p1email: cols.parents[0] ? cols.parents[0].email : -1,
    p2name: cols.parents[1] ? (cols.parents[1].name !== -1 ? cols.parents[1].name :
      cols.parents[1].first) : -1,
    p2email: cols.parents[1] ? cols.parents[1].email : -1
  };
  const named = {};
  Object.keys(now).forEach(function (k) {
    named[k] = now[k] === -1 || now[k] === undefined ? '' :
      String(read.headers[now[k]] || '');
  });
  return {
    tab: read.where.tab, here: !!read.where.here, trouble: read.where.trouble || '',
    headers: read.headers.filter(function (h) { return trim_(h) !== ''; }),
    fields: COLUMN_FIELDS_, now: named, saved: savedColumns_(read.where.tab),
    firstRow: read.firstRow, rows: read.rows.length
  };
}

/**
 * What the script can see, in plain words, for her to copy out.
 *
 * Names and addresses are left out: the columns and the counts are
 * what anybody would need to see why it is reading a tab wrongly.
 */
function api_whatISee() {
  const lines = ['Process and Schedule, build ' + BUILD_];
  try { lines.push('Spreadsheet: ' + ss_().getName()); } catch (err) { /* headless */ }
  const letter = function (i) {
    let out = '';
    let n = i;
    while (n >= 0) { out = String.fromCharCode(65 + (n % 26)) + out; n = Math.floor(n / 26) - 1; }
    return out;
  };
  SCHEDULING_LETTERS_.forEach(function (l) {
    lines.push('');
    let read = null;
    try {
      read = applicantsRead_(l.key);
    } catch (err) {
      lines.push(l.key + ': ' + err.message);
      return;
    }
    const where = read.where;
    lines.push(l.key + ' (' + l.label + ')');
    if (where.trouble) lines.push('  trouble: ' + where.trouble);
    lines.push('  tab: ' + (where.missing ? '(none)' : where.tab) +
      (where.here ? ' (in this spreadsheet, not a division tab)' : ''));
    if (!read.sheet) return;
    lines.push('  ' + read.rows.length + ' applicant(s), first on row ' + read.firstRow);
    lines.push('  headers: ' + read.headers.map(function (h, i) {
      return trim_(h) ? letter(i) + '=' + h : '';
    }).filter(Boolean).join(', '));
    const cols = read.cols;
    const name = function (i) {
      return i === undefined || i === -1 ? '(none)' :
        letter(i) + '=' + (read.headers[i] || '?');
    };
    lines.push('  whole name: ' + name(cols.student) + ', first: ' + name(cols.first) +
      ', familiar: ' + name(cols.pref) + ', last: ' + name(cols.last));
    lines.push('  grade: ' + name(cols.grade) + ', letter sent: ' + name(cols.sent));
    lines.push('  relationship/marital status: ' + name(cols.marital) +
      ', FA: ' + name(cols.fa));
    cols.parents.forEach(function (p, i) {
      lines.push('  parent ' + (i + 1) + ': name ' + name(p.name) + ', first ' +
        name(p.first) + ', familiar ' + name(p.pref) + ', last ' + name(p.last) +
        ', email ' + name(p.email));
    });
    if (!cols.parents.length) lines.push('  parents: none found on this tab');
    const said = savedColumns_(where.tab);
    if (Object.keys(said).length) {
      lines.push('  you have set: ' + Object.keys(said).map(function (k) {
        return k + '=' + said[k];
      }).join(', '));
    }
  });
  return { text: lines.join('\n') };
}

/** Her answer, written to Settings so it holds from then on. */
function api_saveApplicantColumns(tab, map) {
  const bits = [];
  COLUMN_FIELDS_.forEach(function (f) {
    const header = trim_((map || {})[f.key]);
    if (header) bits.push(f.key + '=' + header);
  });
  setSetting_(columnsSetting_(trim_(tab)), bits.join('; '));
  clearReadCache_();
  return { saved: bits.length, tab: tab };
}

/** What the dialog shows about where it is reading from. */
function applicantSourceNote_(key) {
  const where = applicantsTab_(key);
  const read = applicantsRead_(key);
  const cols = read.cols;
  const name = function (i) { return i === -1 ? '' : String(read.headers[i]); };
  const parents = cols.parents.map(function (p) {
    return [name(p.name), name(p.first), name(p.pref), name(p.last), name(p.email)]
      .filter(Boolean).join(' + ');
  }).filter(Boolean);
  return {
    here: where.here,
    trouble: where.trouble || '',
    file: where.file,
    tab: where.tab,
    rows: read.rows.length,
    student: [name(cols.student), name(cols.first), name(cols.pref), name(cols.last)]
      .filter(Boolean).join(' + '),
    grade: name(cols.grade),
    parents: parents,
    sent: name(cols.sent),
    headers: read.headers.filter(function (h) { return trim_(h) !== ''; })
  };
}

/** The rows of the tab for one letter, with the headers worked out. */
function applicantsRead_(key) {
  return cached_('applicants:' + key, function () {
    const where = applicantsTab_(key);
    const s = where.sheet;
    if (!s) {
      return { where: where, sheet: null, headers: [], firstRow: 2,
        cols: applicantColumns_([]), rows: [] };
    }
    const last = s.getLastRow();
    const wide = Math.max(s.getLastColumn(), 1);
    const all = last < 1 ? [[]] : s.getRange(1, 1, last, wide).getValues();
    /* The headers are usually row 1 and sometimes are not: a title, a
     * blank line or a note above them is common enough. The row that
     * reads most like a header row is the one, out of the first few. */
    let at = 0;
    let best = -1;
    all.slice(0, Math.min(all.length, 10)).forEach(function (row, i) {
      const headers = row.map(trim_);
      const cols = applicantColumns_(headers);
      let score = 0;
      if (cols.student !== -1 || (cols.first !== -1 && cols.last !== -1)) score += 3;
      if (cols.grade !== -1) score += 1;
      cols.parents.forEach(function (p) { if (p.email !== -1) score += 2; });
      /* A row of names and addresses is applicants, not headers. */
      if (headers.some(function (h) { return /@/.test(h); })) score = 0;
      if (score > best) { best = score; at = i; }
    });
    const headers = (all[at] || []).map(function (h) { return trim_(h); });
    const cols = applicantColumns_(headers);
    sayColumns_(where.tab, headers, cols);
    let rows = all.slice(at + 1);
    /* Where the list of applicants stops. Two empty rows in a row end
     * it, so a note typed in somewhere far below them is not read as a
     * child, and the next applicant goes under the last one rather
     * than under the note. */
    const empty = function (r) {
      if (applicantName_(r, cols)) return false;
      return !cols.parents.some(function (p) {
        return p.email !== -1 && trim_(r[p.email]);
      });
    };
    for (let i = 0; i < rows.length - 1; i++) {
      if (empty(rows[i]) && empty(rows[i + 1])) { rows = rows.slice(0, i); break; }
    }
    return {
      where: where, sheet: s, headers: headers, cols: cols,
      /* The sheet row the first applicant sits on. */
      firstRow: at + 2,
      rows: rows
    };
  });
}

/**
 * The next row on that tab with nobody in it.
 *
 * The bottom of her applicants, not the bottom of the spreadsheet: a
 * note or a stray cell a hundred rows below them is not where the next
 * applicant goes.
 */
function nextApplicantRow_(read) {
  const cols = read.cols;
  let last = read.firstRow - 1;
  read.rows.forEach(function (r, i) {
    const name = applicantName_(r, cols);
    const anything = name || (cols.parents.some(function (p) {
      return p.email !== -1 && trim_(r[p.email]);
    }));
    if (anything) last = i + read.firstRow;
  });
  return last + 1;
}

/**
 * Every family a letter could go to for one division.
 *
 * Two places, read as one list: the tab on the formatter's spreadsheet
 * for that division, which is where the names come from so she does
 * not type them, and her own Applicants tab, which is where anything
 * the formatter cannot hold ends up. A student on both is listed once,
 * and the one that can actually be written to wins.
 */
function schedulingFamilies_(key) {
  const letter = schedulingLetter_(key);
  const out = [];
  const seen = {};
  const take = function (read, tag) {
    const cols = read.cols;
    read.rows.forEach(function (r, i) {
      const name = applicantName_(r, cols);
      if (!name) return;
      const names = [];
      const emails = [];
      cols.parents.forEach(function (p) {
        const who = applicantName_(r, p);
        if (who) names.push(who);
        if (p.email !== -1 && trim_(r[p.email])) emails.push(trim_(r[p.email]));
      });
      const grade = cols.grade === -1 ? '' : trim_(r[cols.grade]);
      const sent = cols.sent === -1 ? '' : trim_(r[cols.sent]);
      const missing = [];
      if (!names.length) missing.push('no parent name');
      if (!emails.length) missing.push('no parent email');
      const one = {
        id: tag + (i + read.firstRow), row: i + read.firstRow,
        sheet: read.sheet, cols: cols,
        mine: tag === 'm', student: name, first: firstNameOf_(name),
        // "Jo Rivera and Alex Rivera". Whatever she typed is what it
        // says, so a couple who go by one line can still be typed as one.
        parent: names.join(' and '), emails: emails, email: emails.join(', '),
        grade: grade, gradeNum: schedulingGrade_(grade), sent: sent,
        ready: missing.length === 0, missing: missing.join(' and ')
      };
      const was = seen[norm_(name)];
      if (was) {
        /* The same child on both sheets. Whichever of the two can be
         * written to is the one she wants; hers wins a tie, because it
         * is the one she filled in herself. */
        if (was.ready || !one.ready) return;
        out[out.indexOf(was)] = one;
        seen[norm_(name)] = one;
        return;
      }
      seen[norm_(name)] = one;
      out.push(one);
    });
  };
  /* The list she is really working from has plain row numbers for
   * ids; anything merged in beside it is marked, so the two cannot be
   * taken for each other. */
  const first = applicantsRead_(letter.key);
  take(first, '');
  /* Where the families are read from somewhere else, hers are merged
   * in beside them, but only if that tab is already there: a
   * spreadsheet without one is a spreadsheet that does not want one. */
  if (!first.where.here && ss_().getSheetByName(SHEETS.APPLICANTS)) {
    take(applicantsRead_('mine'), 'm');
  }
  return out;
}

/** The letter for one family, as the plain text she would have typed. */
/**
 * "Alana and Mattie": her parents as they are spoken to.
 *
 * A name that is not a name, which is what "Parent of Robin Chen" is,
 * is left exactly as she typed it: there is no first name in it to
 * take.
 */
function greetingName_(one) {
  const name = trim_(one);
  if (!name || /\bof\b/i.test(name)) return name;
  return firstNameOf_(name) || name;
}

function parentFirstNames_(family) {
  const names = (family.parent || '').split(/\s+and\s+/)
    .map(function (one) { return greetingName_(one); })
    .filter(Boolean);
  const seen = {};
  const kept = names.filter(function (n) {
    if (seen[norm_(n)]) return false;
    seen[norm_(n)] = true;
    return true;
  });
  return kept.length ? kept.join(' and ') : trim_(family.parent);
}

/** Her sign-off, hers to change on the Settings sheet. */
function emailSignature_() {
  return String(setting_('Email Signature', DEFAULT_SIGNATURE_));
}

/** "9:30AM-5:00PM", the way she writes it in the letter. */
function callingHoursWords_() {
  const from = trim_(setting_('Calling Hours Start', '9:30 AM'));
  const to = trim_(setting_('Calling Hours End', '5:00 PM'));
  const tight = function (t) { return t.replace(/\s+/g, ''); };
  return tight(from) + '-' + tight(to);
}

/**
 * The letter with her names in it, the italic marks still in place.
 *
 * Only the email itself can show italics, so the marks are carried
 * this far and taken out, or turned into italics, by whoever is asking.
 */
function schedulingFilled_(family, key) {
  return String(schedulingLetter_(key).body)
    .split('{hours}').join(callingHoursWords_())
    .split('{parents}').join(parentFirstNames_(family))
    .split('{parent}').join(family.parent)
    .split('{student}').join(family.first || family.student)
    .split('{signature}').join(emailSignature_());
}

function schedulingText_(family, key) {
  return schedulingFilled_(family, key).split('{i}').join('').split('{/i}').join('');
}

/** The same letter as the mail body, her line breaks kept. */
function schedulingHtml_(family, key) {
  /* Escaped first, so what she wrote is text and nothing else, and the
   * marks turned into italics after: they are the only tags that can
   * come out of this. */
  const said = linkify_(escapeHtml_(schedulingFilled_(family, key)))
    .split('{i}').join('<em>')
    .split('{/i}').join('</em>');
  return '<div style="' + MAIL_STYLE_ + '">' +
    said.split('\n').join('<br>') + '</div>';
}

/**
 * The website and the email address in her signature, as links.
 *
 * Run over text that has already been escaped, so what goes in is
 * hers and what comes out is only ever an anchor around it.
 */
function linkify_(escaped) {
  return String(escaped)
    .replace(/\b(www\.[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g,
      '<a href="https://$1">$1</a>')
    .replace(/\b([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})\b(?![^<]*<\/a>)/g,
      '<a href="mailto:$1">$1</a>');
}

function schedulingSubject_(key) { return schedulingLetter_(key).subject; }

/**
 * Writes to the families ticked, one letter each.
 *
 * Goes through sendMail_ like everything else, so a test copy comes to
 * her instead and a dry run stops it, and the date lands in Scheduling
 * Email Sent only on a real send: a test must not make a family look
 * written to.
 */
function sendSchedulingEmails(ids, test, drafts, key, typed) {
  clearReadCache_();
  const want = {};
  (ids || []).forEach(function (id) { want[String(id)] = true; });
  /* Hers off the sheet, and the ones she typed into the dialog, which
   * are the same thing to everything below here. */
  const chosen = schedulingFamilies_(key).concat(schedulingTypedAll_(typed))
    .filter(function (f) { return want[f.id]; });
  if (!chosen.length) throw new Error('Tick at least one family.');

  const notReady = chosen.filter(function (f) { return !f.ready; });
  if (notReady.length) {
    throw new Error('These are not ready to write to: ' +
      notReady.map(function (f) { return f.student + ' (' + f.missing + ')'; }).join('; '));
  }

  const subject = schedulingSubject_(key);
  const sent = [];
  const write = function () {
    chosen.forEach(function (f) {
      const to = f.emails.join(',');
      if (drafts) draftMail_(to, subject, schedulingHtml_(f, key));
      else sendMail_(to, subject, schedulingHtml_(f, key));
      sent.push(f);
    });
  };
  if (drafts) {
    write();
  } else if (test) {
    // asTest_ puts PREVIEW_TO_ back in a finally, so a letter that fails
    // part way cannot leave the next real send pointing at her.
    const label = TEST_LABEL_;
    TEST_LABEL_ = 'scheduling';
    try {
      asTest_(previewAddress_(), write);
    } finally {
      TEST_LABEL_ = label;
    }
  } else {
    write();
  }

  /* A test is marked nowhere, because a test must not make a family look
   * dealt with. A draft is marked as a draft, because it is waiting in
   * her Drafts and she needs to see which ones are, but it has not
   * reached anybody and must not read as though it had. */
  if (drafts || !test) {
    const stamp = (drafts ? 'drafted ' : '') + dateKey_(new Date()) +
      ' (' + schedulingLetter_(key).key + ')';
    /* Each one is marked on the sheet it came off, hers or the
     * formatter's. A family she typed in has no row at all, so there is
     * nothing to mark and the dialog says as much. */
    sent.forEach(function (f) {
      if (!f.row || !f.sheet) return;
      f.sheet.getRange(f.row, applicantSentColumn_(f) + 1).setValue(stamp);
    });
    clearReadCache_();
  }

  return {
    sent: sent.length,
    test: !!test && !drafts,
    drafts: !!drafts,
    typed: sent.filter(function (f) { return !f.row; }).length,
    to: sent.map(function (f) { return f.parent + ' (' + f.email + ')'; }),
    where: (test && !drafts) ? previewAddress_() : ''
  };
}

/**
 * A family she has typed into the dialog instead of onto the sheet.
 *
 * It comes back in the same shape as one read off Applicants, so the
 * letter, the preview and the send know no difference. The one
 * difference is `row`, which is 0: there is no row to write the date
 * against afterwards, and nothing is marked for them.
 */
function schedulingTyped_(fields, id) {
  const f = fields || {};
  const name = trim_(f.student);
  const names = [trim_(f.parent1), trim_(f.parent2)].filter(Boolean);
  const emails = [trim_(f.email1), trim_(f.email2)].filter(Boolean);
  const grade = trim_(f.grade);
  const missing = [];
  if (!name) missing.push('no student name');
  if (!names.length) missing.push('no parent name');
  if (!emails.length) missing.push('no parent email');
  if (emails.some(function (e) { return e.indexOf('@') === -1; })) {
    missing.push('an address with no @ in it');
  }
  return {
    id: String(id), row: 0, typed: true,
    student: name, first: firstNameOf_(name),
    parent: names.join(' and '), emails: emails, email: emails.join(', '),
    grade: grade, gradeNum: schedulingGrade_(grade), sent: '',
    ready: missing.length === 0, missing: missing.join(' and ')
  };
}

/**
 * The typed families as the dialog has them, numbered the same way it
 * numbers them, so a tick in the list means the same family here.
 */
function schedulingTypedAll_(typed) {
  return (typed || []).map(function (f, i) {
    return schedulingTyped_(f, 'x' + (i + 1));
  });
}

/**
 * A family typed into the dialog, written onto the Applicants sheet.
 *
 * Her own answer to "do I have to put it on the sheet first": she does
 * not, and if she wants the row anyway the dialog writes it for her, so
 * the record and the date it was written are there as always.
 */
/**
 * Columns to put a parent in, made on that tab if it has none.
 *
 * The K and Pre-K tab comes over with no parents on it at all. Rather
 * than keep those families somewhere else, the columns are added to the
 * end of the tab the children are already on, the same way the date a
 * letter went out is.
 */
function ensureParentColumns_(read, howMany) {
  const have = read.cols.parents.filter(function (p) {
    return p.name !== -1 || p.first !== -1 || p.pref !== -1 || p.email !== -1;
  });
  if (have.length >= howMany) return read.cols.parents;
  const s = read.sheet;
  let at = Math.max(s.getLastColumn(), read.headers.length);
  for (let n = have.length; n < howMany; n++) {
    const no = n + 1;
    s.getRange(1, at + 1).setValue('Parent ' + no + ' Name');
    s.getRange(1, at + 2).setValue('Parent ' + no + ' Email');
    read.cols.parents.push({ name: at, pref: -1, first: -1, last: -1,
      email: at + 1, at: at });
    read.headers[at] = 'Parent ' + no + ' Name';
    read.headers[at + 1] = 'Parent ' + no + ' Email';
    at += 2;
  }
  return read.cols.parents;
}

/**
 * A family she has typed in, written down.
 *
 * It goes onto the tab the children are read from: beside that child
 * where the tab has them, in a new row where it does not, and in
 * columns made for the purpose where the tab has nowhere to put a
 * parent at all. Only a spreadsheet with no such tab, which is her own
 * with no link set, falls back to the Applicants tab.
 */
function api_schedulingAddToSheet(fields, key) {
  const f = fields || {};
  const name = trim_(f.student);
  if (!name) throw new Error('Type the student\'s name first.');
  const letter = schedulingLetter_(key);
  const from = applicantsRead_(letter.key);
  if (!from.where.here) {
    const read = from;
    const cols = read.cols;
    const wanted = (trim_(f.parent2) || trim_(f.email2)) ? 2 : 1;
    const slots = ensureParentColumns_(read, wanted);
    if (slots.length) {
      let at = -1;
      read.rows.forEach(function (r, i) {
        if (at !== -1) return;
        const them = applicantNamesOf_(r, cols).map(norm_);
        if (them.indexOf(norm_(name)) !== -1) at = i + read.firstRow;
      });
      if (at === -1) {
        /* A child the processed tab does not have yet goes on the end
         * of it, in its own columns, rather than into a tab of her
         * own: everything about an applicant stays in one place. The
         * end means the next row with no applicant on it. */
        at = nextApplicantRow_(read);
        const line = [];
        const put = function (col, value) {
          if (col !== -1 && trim_(value)) line[col] = trim_(value);
        };
        nameIntoColumns_(cols, name).forEach(function (bit) {
          put(bit[0], bit[1]);
        });
        put(cols.grade, f.grade);
        put(cols.marital, f.marital);
        put(cols.fa, f.fa);
        const wide = Math.max(read.sheet.getLastColumn(), line.length, 1);
        for (let k = 0; k < wide; k++) { if (line[k] === undefined) line[k] = ''; }
        read.sheet.getRange(at, 1, 1, wide).setValues([line.slice(0, wide)]);
        read.rows[at - read.firstRow] = line;
      }
      if (at !== -1) {
        const line = read.rows[at - read.firstRow] || [];
        /* Where there is room. A parent already on that row stays
         * exactly as they are: this fills the gaps she is filling in,
         * it does not rewrite the formatter's work. */
        const already = {};
        const spare = [];
        slots.forEach(function (slot) {
          const who = applicantName_(line, slot);
          const mail = slot.email === -1 ? '' : trim_(line[slot.email]);
          if (who) already[norm_(who)] = slot;
          if (!who && !mail) spare.push(slot);
        });
        const put = function (slot, who, mail) {
          if (who && !applicantName_(line, slot)) {
            nameIntoColumns_(slot, who).forEach(function (bit) {
              read.sheet.getRange(at, bit[0] + 1).setValue(bit[1]);
            });
          }
          if (mail && slot.email !== -1 && !trim_(line[slot.email])) {
            read.sheet.getRange(at, slot.email + 1).setValue(mail);
          }
        };
        /* The two she keeps beside them: filled in where the cell is
         * empty, never written over where she has put something. */
        [[cols.marital, f.marital], [cols.fa, f.fa]].forEach(function (one) {
          if (one[0] === -1 || !trim_(one[1])) return;
          if (trim_(line[one[0]])) return;
          read.sheet.getRange(at, one[0] + 1).setValue(trim_(one[1]));
        });
        const full = [];
        [[f.parent1, f.email1], [f.parent2, f.email2]].forEach(function (pair) {
          const who = trim_(pair[0]);
          const mail = trim_(pair[1]);
          if (!who && !mail) return;
          const slot = (who && already[norm_(who)]) || spare.shift();
          if (!slot) { full.push(who || mail); return; }
          put(slot, who, mail);
        });
        clearReadCache_();
        return { row: at, id: String(at), student: name,
          where: read.where.tab, onFormatter: true,
          full: full.length ? full.join(' and ') : '' };
      }
    }
  }
  const N = SHEETS.APPLICANTS;
  const s = sheet_(N);
  const row = blankRow_(N);
  const put = function (header, value) {
    const at = optionalCol_(N, header);
    if (at !== -1 && trim_(value)) row[at] = trim_(value);
  };
  put('Student Name', name);
  put('Grade', f.grade);
  put('Parent 1 Name', f.parent1);
  put('Parent 1 Email', f.email1);
  put('Parent 2 Name', f.parent2);
  put('Parent 2 Email', f.email2);
  put('Relationship Status', f.marital);
  put('FA', f.fa);
  const at = Math.max(s.getLastRow(), 1) + 1;
  s.getRange(at, 1, 1, Math.max(s.getLastColumn(), HEADERS[N].length))
    .setValues([row.slice(0, Math.max(s.getLastColumn(), HEADERS[N].length))]);
  clearReadCache_();
  return { row: at, id: (from.where.here ? '' : 'm') + at, student: name,
    where: N, onFormatter: false };
}

/**
 * The spreadsheet the names are read from, changed from the dialog.
 *
 * A blank goes back to her own Applicants tab. The link is tried before
 * it is saved, so a wrong one says so there and then rather than
 * breaking the next thing she does.
 */
function api_schedulingSetSource(link) {
  const want = trim_(link);
  if (want && !parseSheetLink_(want)) {
    throw new Error('That does not look like a Google Sheets link.');
  }
  setSetting_('Applicants Spreadsheet Link', want);
  clearReadCache_();
  if (!want) return { link: '', file: '' };
  const book = applicantsBook_();
  return { link: want, file: book ? book.book.getName() : '' };
}

/**
 * Applicants copied out of Ravenna and pasted in, a row each.
 *
 * Two ways to read a paste, and it works out which it is looking at.
 *
 * With the header row copied too, the headers say what each column is,
 * the same way they do on the formatter's own sheet.
 *
 * Without it, the addresses are the anchor: the way she copies them the
 * parent block comes last, each parent written as their name, the name
 * they go by, and then their address. So each address found is a
 * parent, and the two cells in front of it are that parent's names. The
 * child is the first cell on the row, and the grade is the first thing
 * after it that reads like one.
 */
function parseApplicants_(text) {
  const lines = String(text == null ? '' : text).split(/[\r\n]+/)
    .filter(function (l) { return trim_(l) !== ''; });
  if (!lines.length) return [];
  const split = function (line) {
    return (line.indexOf('\t') === -1 ? line.split(/\s{2,}/) : line.split('\t'))
      .map(trim_);
  };
  const rows = lines.map(split);
  const head = rows[0].map(headerKey_);
  const looksLikeHeaders = head.some(function (h) { return /name/.test(h); }) &&
    head.some(function (h) { return /e ?mail|grade/.test(h); });
  const out = [];
  if (looksLikeHeaders) {
    const cols = applicantColumns_(rows[0]);
    rows.slice(1).forEach(function (r) {
      const name = applicantName_(r, cols);
      if (!name) return;
      const who = cols.parents.map(function (p) {
        return { name: applicantName_(r, p),
          email: p.email === -1 ? '' : trim_(r[p.email]) };
      }).filter(function (p) { return p.name || p.email; });
      out.push({
        student: name, grade: cols.grade === -1 ? '' : trim_(r[cols.grade]),
        parent1: (who[0] || {}).name || '', email1: (who[0] || {}).email || '',
        parent2: (who[1] || {}).name || '', email2: (who[1] || {}).email || '',
        marital: cols.marital === -1 ? '' : trim_(r[cols.marital]),
        fa: cols.fa === -1 ? '' : trim_(r[cols.fa])
      });
    });
    return out;
  }
  const isEmail = function (c) { return /^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(c); };
  rows.forEach(function (r) {
    const cells = r.filter(function (c) { return c !== ''; });
    if (!cells.length) return;
    /* "Walsh, Francesca" is Francesca Walsh: Ravenna writes a list that
     * way round and she copies it as it stands. */
    let student = preferredName_(looksLikeName_(cells[0]) ?
      flipName_(cells[0]) : cells[0]);
    if (!student || isEmail(student)) return;
    /* A copy that keeps the first name and the surname in two cells of
     * their own: "Maren" and then "Helmacy". Both are the child, and
     * the surname is not a grade, a school or anything else. */
    let took = 1;
    if (student.indexOf(' ') === -1 && cells.length > 2 &&
      looksLikePerson_(cells[1]) && cells[1].indexOf(' ') === -1 &&
      !looksLikeGrade_(cells[1])) {
      student = student + ' ' + trim_(cells[1]);
      took = 2;
    }
    const parents = [];
    cells.forEach(function (c, i) {
      if (!isEmail(c) || parents.length >= 2) return;
      /* "Katherine Walsh", "Katie", katie@... : the name she goes by
       * sits between the two, and is not a surname. Where the names
       * are not in front of the address they are behind it, which is
       * the other way she might copy them. */
      /* Never the first cell: that is the child, not a parent. */
      let whole = i >= 3 && looksLikePerson_(cells[i - 2]) ? cells[i - 2] : '';
      let goesBy = i >= 2 && looksLikePerson_(cells[i - 1]) ? cells[i - 1] : '';
      if (!whole && !goesBy) {
        whole = looksLikePerson_(cells[i + 1] || '') ? cells[i + 1] : '';
        goesBy = looksLikePerson_(cells[i + 2] || '') ? cells[i + 2] : '';
      }
      const name = whole ? goesByName_(whole, goesBy) : preferredName_(goesBy);
      parents.push({ name: name, email: c });
    });
    /* Everything else on the row is hers and is passed over: the
     * school, the grades they have been there, whatever she keeps
     * beside them. A grade is a grade on its own, so "K-5" is not one,
     * and the cell that sits immediately in front of the first parent
     * is the grades they have been at their last school, not the grade
     * they are applying to, even when it reads like one. */
    let firstParent = cells.length;
    cells.forEach(function (c, i) {
      if (firstParent < cells.length) return;
      if (isEmail(c)) firstParent = Math.max(1, i - 2);
    });
    let grade = '';
    cells.forEach(function (c, i) {
      if (grade || i < took || i >= firstParent - 1) return;
      if (looksLikeGrade_(c)) grade = c;
    });
    if (!grade) {
      cells.slice(took).forEach(function (c) {
        if (!grade && looksLikeGrade_(c)) grade = c;
      });
    }
    /* A line with no address on it is only an applicant if it still
     * reads like a row about a child: a name, and something else
     * beside it. A sentence pasted in by mistake is neither. */
    if (!parents.length && !(cells.length > 1 && looksLikePerson_(student))) return;
    /* Whether the parents are married, and whether there is a financial
     * aid application: a status is one of the words a status is, and FA
     * is a yes or a no, taken only where the row has exactly one of
     * them to take, so "Is Sibling: No" is never read as it. */
    /* She keeps them at the end of the row, after the parents, so the
     * cells past the last address are looked at first; anywhere else
     * on the row is the fallback. */
    let lastMail = -1;
    cells.forEach(function (c, i) { if (isEmail(c)) lastMail = i; });
    const tail = lastMail === -1 ? [] : cells.slice(lastMail + 1);
    const pickStatus = function (list) {
      let found = '';
      list.forEach(function (c) { if (!found && looksLikeStatus_(c)) found = c; });
      return found;
    };
    const pickYesNo = function (list) {
      const said = list.filter(looksLikeYesNo_);
      return said.length === 1 ? said[0] : '';
    };
    const marital = pickStatus(tail) || pickStatus(cells);
    const fa = pickYesNo(tail) || pickYesNo(cells);
    out.push({
      student: student, grade: grade,
      parent1: (parents[0] || {}).name || '', email1: (parents[0] || {}).email || '',
      parent2: (parents[1] || {}).name || '', email2: (parents[1] || {}).email || '',
      marital: marital, fa: fa
    });
  });
  return out;
}

/** What a paste would come out as, for her to look at before it lands. */
function api_parseApplicants(text) {
  return { rows: parseApplicants_(text) };
}

/** A pasted batch, written down the same way one typed in is. */
function api_schedulingAddMany(text, key) {
  const rows = parseApplicants_(text);
  if (!rows.length) throw new Error('Nothing in that paste looked like an applicant.');
  const done = [];
  const skipped = [];
  rows.forEach(function (one) {
    if (!trim_(one.student)) return;
    if (!trim_(one.email1) && !trim_(one.email2)) {
      skipped.push(one.student + ' (no email came over)');
      return;
    }
    const made = api_schedulingAddToSheet(one, key);
    done.push({ student: one.student, where: made.where,
      onFormatter: !!made.onFormatter });
  });
  return { added: done.length, done: done, skipped: skipped };
}

function api_schedulingFamilies(key) {
  const letter = schedulingLetter_(key);
  let source = null;
  let trouble = '';
  try {
    source = applicantSourceNote_(letter.key);
    trouble = source.trouble || '';
  } catch (err) {
    trouble = err.message;
  }
  return {
    source: source,
    trouble: trouble,
    link: setting_('Applicants Spreadsheet Link', ''),
    key: letter.key,
    /* The grades each letter is for come across as well as its name:
     * the dialog ticks the families in the band she has chosen, and
     * cannot do it without them. */
    letters: SCHEDULING_LETTERS_.map(function (l) {
      return { key: String(l.key), label: String(l.label), lo: l.lo, hi: l.hi };
    }),
    families: schedulingFamilies_(letter.key).map(function (f) {
      return {
        id: String(f.id), student: String(f.student), first: String(f.first),
        parent: String(f.parent), email: String(f.email), sent: String(f.sent),
        grade: String(f.grade), gradeNum: f.gradeNum === null ? '' : String(f.gradeNum),
        ready: !!f.ready, missing: String(f.missing), mine: !!f.mine
      };
    })
  };
}

function api_schedulingPreview(id, key, typed) {
  const all = schedulingFamilies_(key).concat(schedulingTypedAll_(typed));
  const one = all.filter(function (f) { return f.id === String(id); })[0];
  if (!one) throw new Error('That family is not on the sheet any more.');
  return {
    subject: String(schedulingSubject_(key)),
    text: String(schedulingText_(one, key))
  };
}

function api_sendScheduling(ids, test, drafts, key, typed) {
  return sendSchedulingEmails(ids, test, drafts, key, typed);
}

/** "Helmacy, Maren" as "Maren Helmacy". Anything without a comma is left. */
function flipName_(text) {
  const t = trim_(String(text == null ? '' : text)).replace(/\s+/g, ' ');
  if (!t) return '';
  const at = t.indexOf(',');
  if (at === -1) return t;
  const last = trim_(t.slice(0, at));
  const first = trim_(t.slice(at + 1));
  if (!first) return last;
  if (!last) return first;
  return first + ' ' + last;
}

/** True where a piece of the paste can only be a name. */
function looksLikeName_(text) {
  const t = trim_(text);
  if (!t || t.indexOf(',') === -1) return false;
  // A date ("Sep 13, 11:04 PM"), an address and an email address all have
  // a comma or look like they might. None of them is a person.
  if (/[0-9@]/.test(t)) return false;
  return /^[A-Za-z][A-Za-z '.\-]*,\s*[A-Za-z][A-Za-z '.\-]*$/.test(t);
}

/* What she writes under the sheet, as it comes out of the box. Hers to
 * change: the Settings sheet holds the same list, one line to a bar,
 * and the dialog can write her wording back into it. */
var BASIC_INFO_LINES_ = ['Marital Status:', 'Tour:', 'PI:', 'Assessment:',
  'FA:', 'SIB:', 'Notes'];

/* How big the lines are printed, in points. Medium is the size of her
 * own handwritten sheets. */
var BASIC_INFO_SIZES_ = [
  { name: 'Small', size: 15 },
  { name: 'Medium', size: 18 },
  { name: 'Large', size: 22 }
];

/* The two libraries, pinned to a version so an update cannot change
 * what her sheets look like. If her network will not reach them, the
 * script fetches them itself and hands them to the dialog. */
var BASIC_INFO_LIB_ = {
  pdflib: 'https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js',
  pdfjs: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
  worker: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'
};

/** Her lines, from Settings if she has changed them there. */
function basicInfoLines_() {
  const raw = setting_('Basic Info Sheet Lines', BASIC_INFO_LINES_.join(' | '));
  const out = String(raw).split(/\s*\|\s*|\n/).map(trim_)
    .filter(function (l) { return l !== ''; });
  return out.length ? out : BASIC_INFO_LINES_.slice();
}

function api_basicInfoSetup() {
  return {
    build: BUILD_,
    lines: basicInfoLines_(),
    sizes: BASIC_INFO_SIZES_,
    size: Number(setting_('Basic Info Sheet Size', '18')) || 18,
    lib: BASIC_INFO_LIB_
  };
}

/** Her wording, kept on the Settings sheet so it is hers to edit. */
function api_basicInfoSaveLines(text, size) {
  const lines = String(text || '').split('\n').map(trim_)
    .filter(function (l) { return l !== ''; });
  if (!lines.length) throw new Error('There is nothing to put on the sheets.');
  setSetting_('Basic Info Sheet Lines', lines.join(' | '));
  if (size) setSetting_('Basic Info Sheet Size', String(Number(size) || 18));
  return { lines: lines.length };
}

/**
 * What is already known about the children on a basic info sheet.
 *
 * The sheets come out of Ravenna with her lines blank underneath. Two
 * of those lines she now keeps on the processed tabs, Marital Status
 * and FA, so they can be printed in rather than written in. Everything
 * else on the stamp stays empty, which is the point of it.
 *
 * Asked for by name, because that is all a PDF page gives: every
 * division tab is looked through, and every form of a child's name on
 * it is an answer to that name.
 */
function api_basicInfoFacts(names) {
  const want = {};
  (names || []).forEach(function (n) {
    const name = trim_(n);
    if (!name) return;
    want[norm_(preferredName_(name))] = name;
    want[norm_(name)] = name;
  });
  const out = {};
  if (!Object.keys(want).length) return { facts: out };
  SCHEDULING_LETTERS_.forEach(function (l) {
    let read = null;
    try {
      read = applicantsRead_(l.key);
    } catch (err) {
      return;
    }
    if (!read.sheet) return;
    const cols = read.cols;
    read.rows.forEach(function (r) {
      const marital = cols.marital === -1 ? '' : trim_(r[cols.marital]);
      const fa = cols.fa === -1 ? '' : trim_(r[cols.fa]);
      /* Under every name the line might go by, so the sheet can say
       * Relationship Status and the printed line Marital Status, or
       * the other way round, and they still find each other. */
      const facts = {};
      ['marital status', 'marital', 'relationship status', 'relationship',
        'married'].forEach(function (k) { if (marital) facts[k] = marital; });
      ['fa', 'financial aid', 'f a'].forEach(function (k) {
        if (fa) facts[k] = fa;
      });
      /* Not lines on the sheet: what the file is called and which
       * folder it belongs in. */
      const grade = cols.grade === -1 ? '' : trim_(r[cols.grade]);
      facts.__grade = shortGrade_(grade);
      facts.__key = l.key;
      /* The name as her sheet has it, tidied: the file is called that,
       * not whatever Ravenna printed across the top of the page. */
      facts.__name = applicantName_(r, cols);
      applicantNamesOf_(r, cols).forEach(function (form) {
        const key = norm_(form);
        if (want[key] && !out[want[key]]) out[want[key]] = facts;
        const said = norm_(preferredName_(form));
        if (want[said] && !out[want[said]]) out[want[said]] = facts;
      });
    });
  });
  return { facts: out };
}

/**
 * A library, fetched by the script rather than by her browser.
 *
 * Only used where the school network will not reach the one it needs.
 * Google's side of things is doing the fetching, so a blocked network
 * on her end stops being the end of it.
 */
function api_basicInfoLibrary(which) {
  const url = BASIC_INFO_LIB_[which];
  if (!url) throw new Error('No library called ' + which);
  const got = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  if (got.getResponseCode() !== 200) {
    throw new Error('Could not fetch ' + which + ': ' + got.getResponseCode());
  }
  return got.getContentText();
}

/**
 * The folder her basic info sheets go in, made if it is not there.
 *
 * Named on the Settings sheet, so she can keep them wherever she
 * likes. A folder of that name she already has is the one used.
 */
/* A folder of their own inside hers, per division, so a sheet is
 * where she would look for it. Named plainly, because a folder cannot
 * have a slash in its name. */
var BASIC_INFO_FOLDERS_ = {
  '5-8': '5th-8th',
  '1-4': '1st-4th',
  'K/Pre-K': 'Pre-K and K'
};

/**
 * A folder by the name she put in Settings, made if it is not there.
 *
 * A link to a folder, or its id, means that folder and no other, which
 * is the way to say which one she means when she has two of a name.
 */
function folderNamed_(want, which) {
  const id = (/\/folders\/([a-zA-Z0-9_-]{15,})/.exec(want) || [])[1] ||
    (/^[a-zA-Z0-9_-]{25,}$/.test(want) ? want : '');
  if (id) {
    try {
      return DriveApp.getFolderById(id);
    } catch (err) {
      throw new Error('That folder link in Settings could not be opened. Check ' +
        which + '. (' + err.message + ')');
    }
  }
  const found = DriveApp.getFoldersByName(want);
  if (found.hasNext()) return found.next();
  return DriveApp.createFolder(want);
}

function basicInfoFolder_() {
  const want = trim_(setting_('Basic Info Sheets Folder', 'Basic Info Sheets')) ||
    'Basic Info Sheets';
  return folderNamed_(want, 'Basic Info Sheets Folder');
}

/**
 * One child's sheet, saved into that folder under their own name.
 *
 * A sheet of that name already in there is left exactly as it is and
 * said so: she writes on these while she is on the telephone, and a
 * sheet she has written on must never be written over.
 */
/** Her folder, or the division's folder inside it. */
function basicInfoSubfolder_(key) {
  const folder = basicInfoFolder_();
  const inside = BASIC_INFO_FOLDERS_[String(key || '')];
  if (!inside) return folder;
  const there = folder.getFoldersByName(inside);
  return there.hasNext() ? there.next() : folder.createFolder(inside);
}

function api_basicInfoSaveOne(name, b64, key) {
  const folder = basicInfoSubfolder_(key);
  const title = (trim_(name) || 'Basic info sheet') + '.pdf';
  const already = folder.getFilesByName(title);
  if (already.hasNext()) {
    const one = already.next();
    return { url: one.getUrl(), name: title, folder: folder.getUrl(),
      folderName: folder.getName(), already: true };
  }
  const file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(b64),
    'application/pdf', title));
  return { url: file.getUrl(), name: title, folder: folder.getUrl(),
    folderName: folder.getName(), already: false };
}

/**
 * One child's sheet as a Google Doc, for typing on rather than writing.
 *
 * The page itself goes in as a picture, so nothing about how Ravenna
 * laid it out can shift, and her own lines go underneath it as text
 * she can type into while she is on the telephone. What is already
 * known, the relationship status and the FA, is typed in for her.
 *
 * A doc of that name already in the folder is left exactly as it is:
 * it is the one she has been working in.
 */
function api_basicInfoDoc(name, pngB64, lines, key) {
  const folder = basicInfoSubfolder_(key);
  const title = trim_(name) || 'Basic info sheet';
  const already = folder.getFilesByName(title);
  if (already.hasNext()) {
    const one = already.next();
    return { url: one.getUrl(), name: title, folder: folder.getUrl(),
      folderName: folder.getName(), already: true };
  }
  const doc = DocumentApp.create(title);
  const body = doc.getBody();
  /* Letter paper with a small margin, so the page sits as wide as it
   * can and prints at the size she is used to. */
  body.setPageWidth(612).setPageHeight(792);
  body.setMarginTop(24).setMarginBottom(24).setMarginLeft(24).setMarginRight(24);
  dropBlankTop_(body);
  const png = Utilities.newBlob(Utilities.base64Decode(String(pngB64 || '')),
    'image/png', title + '.png');
  const wide = 612 - 48;
  const shown = body.appendImage(png);
  const was = shown.getWidth() || wide;
  const tall = shown.getHeight() || 0;
  shown.setWidth(wide);
  if (was && tall) shown.setHeight(Math.round(tall * (wide / was)));
  (lines || []).forEach(function (line) {
    const p = body.appendParagraph(String(line));
    p.editAsText().setFontSize(13).setBold(false);
  });
  doc.saveAndClose();
  try {
    DriveApp.getFileById(doc.getId()).moveTo(folder);
  } catch (err) { /* it stays in her Drive root, which is not a failure */ }
  return { url: doc.getUrl(), name: title, folder: folder.getUrl(),
    folderName: folder.getName(), already: false };
}

/**
 * The marked-up file, saved to her Drive so she can open and print it.
 *
 * It comes back from the dialog as text, because that is the only shape
 * a browser can hand a file back in.
 */
function api_basicInfoSave(name, b64) {
  const clean = trim_(String(name || '')).replace(/\.pdf$/i, '') || 'Basic Info Sheets';
  const title = clean + ' - marked up';
  const blob = Utilities.newBlob(Utilities.base64Decode(b64), 'application/pdf',
    title + '.pdf');
  const file = DriveApp.createFile(blob);
  return { url: file.getUrl(), name: file.getName() };
}

/**
 * The dialog she drops the download into.
 *
 * Everything in it happens in the browser until she presses save: the
 * file is read there, the lines are drawn there, and the page she sees
 * is the page that will print.
 */
function showBasicInfoDialog() {
  const setup = api_basicInfoSetup();
  const html =
    '<style>' + DIALOG_CSS_ +
    '.drop{border:2px dashed #bbb;border-radius:6px;padding:18px;text-align:center;' +
    'color:#555;background:#fafafa;}' +
    '.drop.over{border-color:#a8322a;background:#fff4f3;}' +
    '.sizes button{margin-right:6px;background:#fff;color:#a8322a;}' +
    '.sizes button.on{background:#a8322a;color:#fff;border-color:#a8322a;}' +
    'textarea{width:100%;box-sizing:border-box;font-family:inherit;font-size:13px;}' +
    '#sheet{margin-top:10px;text-align:center;}' +
    '#sheet canvas{max-width:100%;border:1px solid #ddd;box-shadow:0 1px 4px #0002;}' +
    '</style>' +
    '<h2>Basic info sheets</h2>' +
    '<p class="sub">Drop in the PDF you downloaded out of Ravenna and this puts ' +
    'your lines in the empty space under the siblings, on every page, without ' +
    'touching anything already on it. The photograph and the layout stay exactly ' +
    'as they are.</p>' +

    '<div class="drop" id="drop" onclick="ask()">' +
    '<b>Drop the PDF here</b><br><span class="muted">or click to find it</span>' +
    '<input type="file" id="f" accept="application/pdf,.pdf" multiple ' +
    'style="display:none" onchange="took()"></div>' +

    '<label for="lines" style="margin-top:12px;">What goes on every sheet</label>' +
    '<textarea id="lines" rows="7" oninput="redo()">' +
    escapeHtml_(setup.lines.join('\n')) + '</textarea>' +
    '<p class="sub" style="margin:4px 0 0;">One line each, in the order they print. ' +
    'Leave the space after a colon empty and you write the answer in by hand, ' +
    'the way you do now.</p>' +

    '<label style="margin-top:12px;">How big</label>' +
    '<div class="sizes" id="sizes"></div>' +

    '<div id="out" style="margin-top:12px;"></div>' +
    '<div id="sheet"></div>' +
    '<div id="done" style="margin-top:10px;"></div>' +

    '<script>' +
    'var SET=' + JSON.stringify(setup) + ';' +
    'var FILES=[];var SIZE=SET.size;var CDN=true;var READY=false;' +
    'function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;")' +
    '.replace(/</g,"&lt;").replace(/>/g,"&gt;");}' +
    'function say(id,h){document.getElementById(id).innerHTML=h;}' +
    'function fail(e){say("out","<div class=\'warn\'>"+esc(e&&e.message?e.message:e)+' +
    '"</div>");}' +
    'function lines(){return document.getElementById("lines").value.split("\\n")' +
    '.map(function(l){return l.replace(/\\s+$/,"");})' +
    '.filter(function(l){return l.trim()!=="";});}' +

    /* The two libraries, from the internet if her network allows it and
     * from the script itself if it does not. */
    'function grab(list,done){if(!list.length){done();return;}var one=list.shift();' +
    'var s=document.createElement("script");s.src=SET.lib[one];' +
    's.onload=function(){grab(list,done);};' +
    's.onerror=function(){CDN=false;' +
    'google.script.run.withSuccessHandler(function(code){' +
    'var t=document.createElement("script");t.text=code;document.head.appendChild(t);' +
    'grab(list,done);}).withFailureHandler(function(e){' +
    'fail(new Error("The PDF tools could not be loaded, from here or from Google. "+' +
    '"Try again, or on another network."));}).api_basicInfoLibrary(one);};' +
    'document.head.appendChild(s);}' +

    'function worker(done){if(CDN){window.pdfjsLib.GlobalWorkerOptions.workerSrc=' +
    'SET.lib.worker;done();return;}' +
    'google.script.run.withSuccessHandler(function(code){' +
    'var url=URL.createObjectURL(new Blob([code],{type:"text/javascript"}));' +
    'window.pdfjsLib.GlobalWorkerOptions.workerSrc=url;done();})' +
    '.withFailureHandler(fail).api_basicInfoLibrary("worker");}' +

    'function ready(then){if(READY){then();return;}' +
    'say("out","<p class=\'muted\'>Getting the PDF tools...</p>");' +
    'grab(["pdflib","pdfjs"],function(){worker(function(){READY=true;' +
    'say("out","");then();});});}' +

    /* Where the printing on a page runs out, so the lines go under it
     * rather than over it. */
    'function room(bytes){return window.pdfjsLib.getDocument({data:bytes.slice(0)})' +
    '.promise.then(function(doc){var jobs=[];' +
    'for(var n=1;n<=doc.numPages;n++){jobs.push(doc.getPage(n));}' +
    'return Promise.all(jobs).then(function(pages){' +
    'return Promise.all(pages.map(function(p){' +
    'var box=p.getViewport({scale:1});' +
    'return p.getTextContent().then(function(t){' +
    'var low=box.height,left=box.width;' +
    /* The child this page is about: the first line of real text under
     * the printed-at line and the title at the very top. */
    'var top=[];' +
    't.items.forEach(function(it){var said=(it.str||"").trim();if(!said)return;' +
    'var y=it.transform[5],x=it.transform[4];' +
    'if(y>box.height*0.9){top.push({y:y,x:x,said:said});}' +
    'if(y<box.height*0.08)return;' +
    'if(y>box.height*0.94)return;' +
    'if(y<low)low=y;if(x<left)left=x;});' +
    'top.sort(function(a,b){return b.y-a.y||a.x-b.x;});' +
    'var who="";' +
    'top.forEach(function(one){if(who)return;' +
    'if(/^\\d{1,2}\\/\\d{1,2}\\/\\d{2,4}/.test(one.said))return;' +
    'if(/print form|ravenna|^page |^\\d+\\/\\d+$/i.test(one.said))return;' +
    'if(one.said.length<3||/[@0-9]/.test(one.said))return;' +
    'who=one.said;});' +
    'return {bottom:low,left:left,height:box.height,width:box.width,who:who};});}));});});}' +

    /* Her line with what is known after the colon, where anything is:
     * "Marital Status: Married". The rest stay as she wrote them. */
    'function filled(line,facts){if(!facts)return line;' +
    'var at=line.indexOf(":");if(at===-1)return line;' +
    'var label=line.slice(0,at).toLowerCase().replace(/[^a-z0-9]+/g," ").trim();' +
    'var said=facts[label];' +
    'return said?line.slice(0,at+1)+" "+said:line;}' +
    'function stamp(f,want){var L=window.PDFLib;var bytes=f.bytes;' +
    'return Promise.resolve(f.rooms).then(function(where){' +
    'return L.PDFDocument.load(bytes.slice(0)).then(function(doc){' +
    'return doc.embedFont(L.StandardFonts.Helvetica).then(function(font){' +
    'var pages=doc.getPages();' +
    'pages.forEach(function(page,i){' +
    'var seen=where[i]||{bottom:page.getHeight()*0.5,left:60};' +
    /* A page with more on it than usual leaves less white space, so the
     * lines are set smaller rather than written over the printing. */
    'var foot=page.getHeight()*0.07;' +
    'var size=SIZE;var step=size*1.5;var tall=step*(want.length-1)+size;' +
    'var spare=(seen.bottom-24)-foot;' +
    'if(tall>spare&&spare>0){size=Math.max(9,size*(spare/tall));' +
    'step=size*1.5;tall=step*(want.length-1)+size;}' +
    'var top=seen.bottom-(size<SIZE?18:36);' +
    'var floor=foot+tall;' +
    'if(top<floor)top=floor;' +
    'if(top>page.getHeight()-72)top=page.getHeight()-72;' +
    'var x=Math.max(54,Math.min(seen.left,page.getWidth()*0.2));' +
    'var facts=(window.__facts||{})[seen.who||""];' +
    'want.forEach(function(line,k){page.drawText(String(filled(line,facts)),' +
    '{x:x,y:top-k*step,size:size,font:font,color:L.rgb(0,0,0)});});});' +
    'return doc.save();});});});}' +

    /* The first page of the first file, drawn so she can see it before
     * she saves anything. */
    'function look(bytes){var box=document.getElementById("sheet");box.innerHTML="";' +
    'return window.pdfjsLib.getDocument({data:bytes.slice(0)}).promise' +
    '.then(function(doc){return doc.getPage(1);}).then(function(page){' +
    'var view=page.getViewport({scale:1.4});' +
    'var c=document.createElement("canvas");c.width=view.width;c.height=view.height;' +
    'box.appendChild(c);' +
    'return page.render({canvasContext:c.getContext("2d"),viewport:view}).promise;});}' +

    'function ask(){document.getElementById("f").click();}' +
    'function took(){var picked=document.getElementById("f").files;' +
    'if(!picked||!picked.length)return;FILES=[];' +
    'var names=[];for(var i=0;i<picked.length;i++){names.push(picked[i].name);}' +
    'say("done","");' +
    'say("out","<p class=\'muted\'>Reading "+esc(names.join(", "))+"...</p>");' +
    'ready(function(){var jobs=[];' +
    'for(var i=0;i<picked.length;i++){(function(file){' +
    'jobs.push(file.arrayBuffer().then(function(buf){' +
    'FILES.push({name:file.name,bytes:new Uint8Array(buf)});}));})(picked[i]);}' +
    'Promise.all(jobs).then(function(){' +
    'return Promise.all(FILES.map(function(f){return room(f.bytes).then(function(r){' +
    'f.rooms=r;f.pageCount=r.length;' +
    'f.who=r.map(function(one){return one.who;});});}));})' +
    '.then(redo).catch(fail);});}' +

    'function redo(){if(!FILES.length||!READY)return;var want=lines();' +
    'if(!want.length){fail(new Error("Put at least one line in the box above."));return;}' +
    'say("out","<p class=\'muted\'>Marking them up...</p>");' +
    'var who=[];' +
    'FILES.forEach(function(f){(f.who||[]).forEach(function(n){' +
    'if(n&&who.indexOf(n)===-1)who.push(n);});});' +
    'if(who.length&&!window.__facts){' +
    'google.script.run.withSuccessHandler(function(r){window.__facts=r.facts||{};' +
    'redo();}).withFailureHandler(function(){window.__facts={};redo();})' +
    '.api_basicInfoFacts(who);return;}' +
    'var jobs=FILES.map(function(f){return stamp(f,want).then(function(out){' +
    'f.marked=out;return out;});});' +
    'Promise.all(jobs).then(function(all){' +
    'var known=who.filter(function(n){return (window.__facts||{})[n];});' +
    'var h="<div class=\'free\'><b>"+FILES.length+" file"+' +
    '(FILES.length===1?"":"s")+" marked up.</b> This is the first page as it will ' +
    'print. <button onclick=\'eachOne()\'>Save one file per child</button>' +
    '<button onclick=\'asDocs()\'>Save as Google Docs to type on</button>' +
    '<button class=\'ghost\' onclick=\'keep()\'>Save the batch as one file</button>";' +
    /* Which children it found on the processed tabs, and which it did
     * not, because a blank line on a printed sheet is otherwise the
     * first she hears of it. */
    'if(who.length){h+="<div style=\'margin-top:8px;\'>";' +
    'who.forEach(function(n){var f=(window.__facts||{})[n];' +
    'var said=f?["marital status","fa"].filter(function(k){return f[k];})' +
    '.map(function(k){return (k==="fa"?"FA":"Relationship status")+" "+f[k];})' +
    '.join(", "):"";' +
    'if(f&&f.__grade){said=(said?said+", ":"")+"grade "+f.__grade;}' +
    'h+="<div class=\'muted\'>"+esc(n)+": "+(said||"nothing on your tabs yet")+' +
    '"</div>";});h+="</div>";}' +
    'h+="<span class=\'muted\'>Build "+esc(SET.build||"?")+"</span></div>";' +
    'say("out",h);' +
    'return look(all[0]);}).catch(fail);}' +

    'function pick(n){SIZE=n;var kids=document.getElementById("sizes").children;' +
    'for(var i=0;i<kids.length;i++){' +
    'kids[i].className=Number(kids[i].getAttribute("data-size"))===n?"on":"";}' +
    'redo();}' +

    /* One file per child, into her folder: she writes on them while
     * she is on the telephone, so each one is its own sheet and a
     * sheet already in there is never written over. */
    'function eachOne(){var all=[];' +
    'FILES.forEach(function(f){var n=f.pageCount||(f.who||[]).length||1;' +
    'for(var i=0;i<n;i++){all.push({f:f,page:i,who:(f.who||[])[i]||""});}});' +
    'if(!all.length){fail(new Error("Nothing to save yet."));return;}' +
    'var made=0,had=0,where="",name="",bad=0,at=0,busy=0,done=0;' +
    'function one(){' +
    'if(done>=all.length){' +
    'say("done","<div class=\'free\'><b>"+made+" sheet(s) saved"+(had?", "+had+' +
    '" already there and left alone":"")+(bad?", "+bad+" that would not save":"")+' +
    '".</b><br>"+(where?"<a href=\'"+where+"\' target=\'_blank\'>Open "+esc(name)+' +
    '"</a><br>":"")+"<span class=\'muted\'>Write on them there, then print at 100%, ' +
    'no scaling.</span></div>");return;}' +
    'if(at>=all.length)return;' +
    'var i=at++;busy++;var it=all[i];' +
    'say("done","<p class=\'muted\'>Saving "+(done+1)+" of "+all.length+' +
    '"... you can leave this open and carry on in the spreadsheet.</p>");' +
    'onePage(it.f,it.page).then(function(bytes){' +
    'var f=(window.__facts||{})[it.who||""]||{};' +
    'var title=it.who?((f.__name||it.who)+(f.__grade?" "+f.__grade:"")):' +
    '((it.f.name||"Basic info sheet").replace(/\\.pdf$/i,"")+" page "+(it.page+1));' +
    'google.script.run.withSuccessHandler(function(r){' +
    'if(r.already){had++;}else{made++;}where=r.folder;name=r.folderName;' +
    'busy--;done++;one();})' +
    '.withFailureHandler(function(e){bad++;busy--;done++;' +
    'say("out","<div class=\'warn\'><b>"+esc(e&&e.message?e.message:e)+"</b></div>");' +
    'one();}).api_basicInfoSaveOne(title,asText(bytes),f.__key||"");})' +
    '.catch(function(){bad++;busy--;done++;one();});}' +
    /* Three at a time: the saving is a wait on Google, not work here,
     * so three waits at once take a third of the afternoon. */
    'one();one();one();}' +
    /* The same sheets as Google Docs: the page as a picture, so
     * nothing about it shifts, and her lines under it as text she can
     * type into. */
    'function asDocs(){var all=[];' +
    'FILES.forEach(function(f){var n=f.pageCount||(f.who||[]).length||1;' +
    'for(var i=0;i<n;i++){all.push({f:f,page:i,who:(f.who||[])[i]||""});}});' +
    'if(!all.length){fail(new Error("Nothing to save yet."));return;}' +
    'var made=0,had=0,where="",name="",bad=0,at=0,done=0;var want=lines();' +
    'function one(){' +
    'if(done>=all.length){' +
    'say("done","<div class=\'free\'><b>"+made+" doc(s) made"+(had?", "+had+' +
    '" already there and left alone":"")+(bad?", "+bad+" that would not save":"")+' +
    '".</b><br>"+(where?"<a href=\'"+where+"\' target=\'_blank\'>Open "+esc(name)+' +
    '"</a><br>":"")+"<span class=\'muted\'>Type on them there, then print.</span>' +
    '</div>");return;}' +
    'if(at>=all.length)return;' +
    'var i=at++;var it=all[i];' +
    'say("done","<p class=\'muted\'>Making doc "+(done+1)+" of "+all.length+' +
    '"... you can leave this open and carry on in the spreadsheet.</p>");' +
    'var f=(window.__facts||{})[it.who||""]||{};' +
    'var title=it.who?((f.__name||it.who)+(f.__grade?" "+f.__grade:"")):' +
    '((it.f.name||"Basic info sheet").replace(/\\.pdf$/i,"")+" page "+(it.page+1));' +
    'picture(it.f,it.page).then(function(png){' +
    'google.script.run.withSuccessHandler(function(r){' +
    'if(r.already){had++;}else{made++;}where=r.folder;name=r.folderName;' +
    'done++;one();})' +
    '.withFailureHandler(function(e){bad++;done++;' +
    'say("out","<div class=\'warn\'><b>"+esc(e&&e.message?e.message:e)+"</b></div>");' +
    'one();}).api_basicInfoDoc(title,png,want.map(function(l){' +
    'return filled(l,f);}),f.__key||"");})' +
    '.catch(function(){bad++;done++;one();});}' +
    /* Two at a time here: each one carries a picture of a page, so
     * three at once is more than her connection wants. */
    'one();one();}' +
    /* The printed part of a page, as a picture: everything down to
     * where the printing stops, and none of the white space under it. */
    'function picture(f,i){var seen=(f.rooms||[])[i]||{};' +
    'return window.pdfjsLib.getDocument({data:f.bytes.slice(0)}).promise' +
    '.then(function(doc){return doc.getPage(i+1);}).then(function(page){' +
    'var scale=2;var view=page.getViewport({scale:scale});' +
    'var c=document.createElement("canvas");' +
    'c.width=Math.ceil(view.width);c.height=Math.ceil(view.height);' +
    'return page.render({canvasContext:c.getContext("2d"),viewport:view}).promise' +
    '.then(function(){' +
    'var keepTo=seen.bottom?Math.ceil((seen.height-seen.bottom+12)*scale):c.height;' +
    'if(keepTo>c.height)keepTo=c.height;' +
    'var cut=document.createElement("canvas");' +
    'cut.width=c.width;cut.height=keepTo;' +
    'cut.getContext("2d").drawImage(c,0,0);' +
    'return cut.toDataURL("image/png").split(",")[1];});});}' +

    /* One page of a marked up file, as a file of its own, with nothing
     * about the page itself touched. */
    'function onePage(f,i){var L=window.PDFLib;' +
    'return L.PDFDocument.load(f.marked.slice(0)).then(function(src){' +
    'return L.PDFDocument.create().then(function(out){' +
    'return out.copyPages(src,[i]).then(function(got){' +
    'out.addPage(got[0]);return out.save();});});});}' +
    'function asText(b){var s="";' +
    'for(var i=0;i<b.length;i+=8192){' +
    's+=String.fromCharCode.apply(null,b.subarray(i,i+8192));}' +
    'return btoa(s);}' +
    'function keep(){say("done","<p class=\'muted\'>Saving...</p>");' +
    'var left=FILES.slice();var links=[];' +
    'function next(){if(!left.length){say("done","<div class=\'free\'>"+links.join("<br>")+' +
    '"<br><span class=\'muted\'>Print it at 100%, no scaling.</span></div>");return;}' +
    'var f=left.shift();' +
    'google.script.run.withSuccessHandler(function(r){' +
    'links.push("<a href=\'"+r.url+"\' target=\'_blank\'>Open "+esc(r.name)+"</a>");' +
    'next();}).withFailureHandler(fail).api_basicInfoSave(f.name,asText(f.marked));}' +
    'next();}' +

    'function mine(){google.script.run.withSuccessHandler(function(){' +
    'say("done","<div class=\'free\'>Saved. Those lines and that size are what ' +
    'the box starts with from now on.</div>");}).withFailureHandler(fail)' +
    '.api_basicInfoSaveLines(document.getElementById("lines").value,SIZE);}' +

    'var row="";SET.sizes.forEach(function(s){' +
    'row+="<button data-size=\'"+s.size+"\' class=\'"+(s.size===SIZE?"on":"")+"\' ' +
    'onclick=\'pick("+s.size+")\'>"+s.name+"</button>";});' +
    'row+="<button class=\'ghost\' onclick=\'mine()\'>Save these as my own</button>";' +
    'document.getElementById("sizes").innerHTML=row;' +

    'var zone=document.getElementById("drop");' +
    '["dragenter","dragover"].forEach(function(e){zone.addEventListener(e,function(ev){' +
    'ev.preventDefault();zone.className="drop over";});});' +
    '["dragleave","drop"].forEach(function(e){zone.addEventListener(e,function(ev){' +
    'ev.preventDefault();zone.className="drop";});});' +
    'zone.addEventListener("drop",function(ev){' +
    'if(!ev.dataTransfer||!ev.dataTransfer.files.length)return;' +
    'document.getElementById("f").files=ev.dataTransfer.files;took();});' +
    '<\/script>';
  dialog_(html, 'Basic Info Sheets', 680, 720, true);
}

/** Pre-K before K, K before the first grade, numbers after that. */
function gradeRank_(said) {
  const t = trim_(said).toLowerCase();
  if (/^pre-?k$|^pk$/.test(t)) return -1;
  if (/^k$|^kindergarten$/.test(t)) return 0;
  const n = parseInt(t, 10);
  return isNaN(n) || n < 1 || n > 12 ? null : n;
}

/* The autumn, the winter, the spring and the summer, however the
 * school that wrote the transcript happens to name them. */
var TERM_WORDS_ = [
  [/\bfall\b|\bautumn\b|\bq1\b|\bquarter 1\b|\bt1\b|\btrimester 1\b|\bsemester 1\b|\bsem 1\b|\bfirst (?:quarter|trimester|semester)\b/, 1],
  [/\bwinter\b|\bq2\b|\bquarter 2\b|\bt2\b|\btrimester 2\b|\bsecond (?:quarter|trimester)\b/, 2],
  [/\bspring\b|\bq3\b|\bquarter 3\b|\bt3\b|\btrimester 3\b|\bsemester 2\b|\bsem 2\b|\bthird (?:quarter|trimester)\b|\bsecond semester\b/, 3],
  [/\bsummer\b|\bq4\b|\bquarter 4\b|\bfourth quarter\b/, 4]
];

var TERM_SAID_ = { 1: 'Fall', 2: 'Winter', 3: 'Spring', 4: 'Summer' };

/**
 * When one file is from: the school year, the part of the year, and
 * the grade, read off its name first and its first page second.
 *
 * The name wins, because she is the one who wrote "Bergman 2023-2024
 * Grade 6" on it. The page is asked only where the name says nothing,
 * and there the earliest year is taken: a transcript lists every year
 * the child has been at the school, and the first of them is where it
 * starts.
 */
function transcriptWhen_(name, text) {
  const read = function (raw, earliest) {
    const said = (' ' + String(raw == null ? '' : raw) + ' ')
      .replace(/[_.,()\[\]]+/g, ' ').replace(/\s+/g, ' ').toLowerCase();
    const got = { year: null, month: null, term: null, grade: null };

    /* A school year, written any of the ways a school writes one:
     * 2023-2024, 2023-24, 2023/24. */
    let m = /\b(19|20)(\d{2}) ?[-\/] ?(?:19|20)?\d{2}\b/.exec(said);
    if (m) {
      got.year = Number(m[1] + m[2]);
    } else if ((m = /\b(\d{1,2})[-\/](\d{1,2})[-\/]((?:19|20)\d{2})\b/.exec(said))) {
      got.year = Number(m[3]);
      got.month = Number(m[1]);
    } else if ((m = /\b((?:19|20)\d{2})[-\/](\d{1,2})[-\/](\d{1,2})\b/.exec(said))) {
      got.year = Number(m[1]);
      got.month = Number(m[2]);
    } else {
      const years = said.match(/\b(?:19|20)\d{2}\b/g);
      if (years && years.length) {
        const nums = years.map(Number);
        got.year = earliest ? Math.min.apply(null, nums) : nums[0];
      }
    }

    // A month by name, which places a file inside its year.
    if (got.month === null) {
      MONTHS_.forEach(function (mon, i) {
        if (got.month !== null) return;
        const short = mon.toLowerCase().slice(0, 3);
        if (new RegExp('\\b' + short + '[a-z]* ').test(said)) got.month = i + 1;
      });
    }

    TERM_WORDS_.forEach(function (pair) {
      if (got.term === null && pair[0].test(said)) got.term = pair[1];
    });

    /* The grade, but only where the word grade is beside it: a K on its
     * own is somebody's middle initial as often as it is kindergarten.
     */
    m = /\bgrade ?(pre-?k|k|\d{1,2})\b/.exec(said) ||
      /\b(pre-?k|k|\d{1,2})(?:st|nd|rd|th)? grade\b/.exec(said) ||
      /\bgr\.? ?(pre-?k|k|\d{1,2})\b/.exec(said) ||
      /\bg(\d{1,2})\b/.exec(said) ||
      /\b(pre-?k|kindergarten)\b/.exec(said);
    if (m) got.grade = gradeRank_(m[1]);
    return got;
  };

  const byName = read(name, false);
  const byPage = read(text, true);
  const out = {};
  ['year', 'month', 'term', 'grade'].forEach(function (k) {
    const mine = byName[k];
    out[k] = (mine === null || mine === undefined) ? byPage[k] : mine;
  });
  return out;
}

/** What it found on a file, in the words she would use for it. */
function whenSaid_(when) {
  const bits = [];
  const w = when || {};
  if (w.term !== null && w.term !== undefined) bits.push(TERM_SAID_[w.term]);
  else if (w.month) bits.push(MONTHS_[w.month - 1]);
  if (w.year) bits.push(String(w.year));
  if (w.grade !== null && w.grade !== undefined) {
    bits.push(w.grade === -1 ? 'Pre-K' : (w.grade === 0 ? 'kindergarten'
      : 'grade ' + w.grade));
  }
  return bits.join(', ');
}

/**
 * The pile in the order it happened.
 *
 * It sorts on one thing, whichever the files themselves agree on: the
 * school year where two of them name different years, the grade where
 * two of them name different grades, and otherwise nothing at all,
 * which leaves the pile in the order she picked it and says so.
 */
function orderTranscripts_(items) {
  const list = [].concat(items || []).map(function (it, i) {
    const one = it || {};
    const when = transcriptWhen_(one.name, one.text);
    return { at: i, name: trim_(one.name), when: when, said: whenSaid_(when) };
  });

  const differs = function (key) {
    const seen = {};
    let n = 0;
    list.forEach(function (one) {
      const v = one.when[key];
      if (v === null || v === undefined) return;
      if (!seen[v]) { seen[v] = true; n++; }
    });
    return n > 1;
  };
  const by = differs('year') ? 'year' : (differs('grade') ? 'grade' : '');

  const has = function (v) { return v !== null && v !== undefined; };
  const sorted = list.slice().sort(function (a, b) {
    if (!by) return a.at - b.at;
    const ra = a.when[by], rb = b.when[by];
    // A file with nothing to place it by waits at the end.
    if (!has(ra) && !has(rb)) return a.at - b.at;
    if (!has(ra)) return 1;
    if (!has(rb)) return -1;
    if (ra !== rb) return ra - rb;
    const then = by === 'year' ? ['grade', 'term', 'month'] : ['term', 'month'];
    let out = 0;
    then.forEach(function (k) {
      if (out) return;
      const va = a.when[k], vb = b.when[k];
      if (!has(va) || !has(vb) || va === vb) return;
      out = va - vb;
    });
    return out || (a.at - b.at);
  });

  return {
    by: by,
    placed: list.filter(function (one) { return by && has(one.when[by]); }).length,
    files: sorted.map(function (one) {
      return { at: one.at, name: one.name, said: one.said,
        placed: !!(by && has(one.when[by])) };
    })
  };
}

function api_transcriptOrder(items) { return orderTranscripts_(items); }

/* Words that are a label on a transcript rather than part of a name,
 * so a title that ends in one is cut back to the name. */
var TITLE_TAIL_ = new RegExp('^(?:grade|gr|year|yr|sy|transcript|transcripts|' +
  'report|reports|card|cards|term|semester|trimester|quarter|marking|period|' +
  'fall|autumn|winter|spring|summer|final|official|copy|and|the|for)$', 'i');

/**
 * What a pile of file names have in common, which is usually the child.
 *
 * "Bergman Charlie Grade 5.pdf" and "Bergman Charlie Grade 6.pdf" give
 * "Bergman Charlie", which is what the one file should be called.
 */
function commonName_(names) {
  const list = [].concat(names || []).map(function (n) {
    return trim_(n).replace(/\.pdf$/i, '');
  }).filter(function (n) { return n !== ''; });
  if (!list.length) return '';
  let out = list[0];
  list.forEach(function (n) {
    let i = 0;
    while (i < out.length && i < n.length &&
      out.charAt(i).toLowerCase() === n.charAt(i).toLowerCase()) i++;
    out = out.slice(0, i);
  });
  out = trim_(out.replace(/[_]+/g, ' ').replace(/\s+/g, ' '));
  /* A word left on the end that is a label rather than a name is no
   * use in a title: "Bergman Charlie Grade" is what two files called
   * "... Grade 5" and "... Grade 6" have in common, and she wants
   * "Bergman Charlie". */
  let last = '';
  while (out !== last) {
    last = out;
    out = trim_(out.replace(/[\s_\-,.]+$/, ''));
    const bits = out.split(' ');
    if (bits.length > 1 && TITLE_TAIL_.test(bits[bits.length - 1])) {
      bits.pop();
      out = bits.join(' ');
    }
  }
  // Two letters in common means they have nothing in common.
  return out.length < 3 ? '' : out;
}

var COMBINED_FOLDER_ = 'Combined Transcripts';

function combinedFolder_() {
  const want = trim_(setting_('Combined PDFs Folder', COMBINED_FOLDER_)) ||
    COMBINED_FOLDER_;
  return folderNamed_(want, 'Combined PDFs Folder');
}

function api_combineSetup() {
  return {
    lib: BASIC_INFO_LIB_,
    build: BUILD_,
    folder: trim_(setting_('Combined PDFs Folder', COMBINED_FOLDER_)) ||
      COMBINED_FOLDER_
  };
}

/** The name on the one file, from the names of the ones that made it. */
function api_combineName(names) {
  const common = commonName_(names);
  return { name: common ? common + ' transcripts' : 'Transcripts' };
}

/**
 * The one file, saved into her folder.
 *
 * A file of that name already in there is never written over: she may
 * have been through it and written on it. The new one is numbered, and
 * the dialog says that is what happened.
 */
function api_combineSave(name, b64) {
  const folder = combinedFolder_();
  const clean = (trim_(name) || 'Transcripts').replace(/\.pdf$/i, '');
  let title = clean + '.pdf';
  let n = 1;
  while (folder.getFilesByName(title).hasNext() && n < 100) {
    n++;
    title = clean + ' (' + n + ').pdf';
  }
  const file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(b64),
    'application/pdf', title));
  return { url: file.getUrl(), name: title, folder: folder.getUrl(),
    folderName: folder.getName(), renamed: n > 1 };
}

/**
 * The dialog she drops the pile into.
 *
 * The files are read in her browser and put together there: nothing
 * goes to Google until she presses the button, and then only the one
 * file that comes out.
 */
function showCombineDialog() {
  const setup = api_combineSetup();
  const html =
    '<style>' + DIALOG_CSS_ +
    '.drop{border:2px dashed #bbb;border-radius:6px;padding:18px;text-align:center;' +
    'color:#555;background:#fafafa;}' +
    '.drop.over{border-color:#a8322a;background:#fff4f3;}' +
    'input[type=text]{width:100%;box-sizing:border-box;font:inherit;padding:6px;' +
    'border:1px solid #bbb;border-radius:4px;}' +
    'td button{padding:2px 8px;margin-right:4px;font-size:12px;}' +
    '</style>' +
    '<h2>Combine PDFs into one</h2>' +
    '<p class="sub">Drop in a pile of transcripts and this puts them together as ' +
    'one PDF, earliest first. It reads the school year and the grade off the file ' +
    'names and off the first page of each one, shows you the order it worked out, ' +
    'and lets you move anything that has landed in the wrong place before it makes ' +
    'the file. Nothing is changed inside the pages themselves.</p>' +

    '<div class="drop" id="drop" onclick="ask()">' +
    '<b>Drop the PDFs here</b><br><span class="muted">or click to find them</span>' +
    '<input type="file" id="f" accept="application/pdf,.pdf" multiple ' +
    'style="display:none" onchange="took()"></div>' +

    '<div id="list"></div>' +

    '<label for="title" style="margin-top:12px;">What to call the one file</label>' +
    '<input type="text" id="title" value="">' +

    '<div id="out" style="margin-top:12px;"></div>' +
    '<div id="done" style="margin-top:10px;"></div>' +

    '<script>' +
    'var SET=' + JSON.stringify(setup) + ';' +
    'var FILES=[];var CDN=true;var READY=false;var BY="";' +
    'function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;")' +
    '.replace(/</g,"&lt;").replace(/>/g,"&gt;");}' +
    'function say(id,h){document.getElementById(id).innerHTML=h;}' +
    'function fail(e){say("out","<div class=\'warn\'><b>"+' +
    'esc(e&&e.message?e.message:e)+"</b></div>");}' +

    /* The same two libraries the basic info sheets use, from the
     * internet if the school network reaches it and from the script
     * itself if it does not. */
    'function pull(list,done){if(!list.length){done();return;}var one=list.shift();' +
    'var s=document.createElement("script");s.src=SET.lib[one];' +
    's.onload=function(){pull(list,done);};' +
    's.onerror=function(){CDN=false;' +
    'google.script.run.withSuccessHandler(function(code){' +
    'var t=document.createElement("script");t.text=code;document.head.appendChild(t);' +
    'pull(list,done);}).withFailureHandler(function(e){' +
    'fail(new Error("The PDF tools could not be loaded, from here or from Google. "+' +
    '"Try again, or on another network."));}).api_basicInfoLibrary(one);};' +
    'document.head.appendChild(s);}' +
    'function worker(done){if(CDN){window.pdfjsLib.GlobalWorkerOptions.workerSrc=' +
    'SET.lib.worker;done();return;}' +
    'google.script.run.withSuccessHandler(function(code){' +
    'var url=URL.createObjectURL(new Blob([code],{type:"text/javascript"}));' +
    'window.pdfjsLib.GlobalWorkerOptions.workerSrc=url;done();})' +
    '.withFailureHandler(fail).api_basicInfoLibrary("worker");}' +
    'function ready(then){if(READY){then();return;}' +
    'say("out","<p class=\'muted\'>Getting the PDF tools...</p>");' +
    'pull(["pdflib","pdfjs"],function(){worker(function(){READY=true;' +
    'say("out","");then();});});}' +

    /* The first page of a file as plain words, which is where the year
     * is when it is not in the name, and how many pages it has. */
    'function reading(bytes){return window.pdfjsLib.getDocument(' +
    '{data:bytes.slice(0)}).promise.then(function(doc){' +
    'return doc.getPage(1).then(function(p){return p.getTextContent();})' +
    '.then(function(t){return {pages:doc.numPages,' +
    'text:t.items.map(function(i){return i.str;}).join(" ").slice(0,4000)};});});}' +

    'function ask(){document.getElementById("f").click();}' +
    'function took(){var picked=document.getElementById("f").files;' +
    'if(!picked||!picked.length)return;say("done","");' +
    'say("out","<p class=\'muted\'>Reading "+picked.length+" file(s)...</p>");' +
    'ready(function(){var jobs=[];FILES=[];' +
    'for(var i=0;i<picked.length;i++){(function(file,at){' +
    'jobs.push(file.arrayBuffer().then(function(buf){' +
    'var bytes=new Uint8Array(buf);' +
    'return reading(bytes).then(function(r){' +
    'FILES[at]={name:file.name,bytes:bytes,pages:r.pages,text:r.text};})' +
    '.catch(function(){FILES[at]={name:file.name,bytes:bytes,pages:0,text:"",' +
    'bad:true};});}));})(picked[i],i);}' +
    'Promise.all(jobs).then(sortThem).catch(fail);});}' +

    /* The order, worked out by the script rather than here, so that the
     * same rules are the ones the tests hold down. */
    'function sortThem(){var bad=FILES.filter(function(f){return f.bad;});' +
    'if(bad.length){say("out","<div class=\'warn\'><b>"+bad.length+" file(s) ' +
    'would not open as a PDF and have been left out: "+' +
    'esc(bad.map(function(f){return f.name;}).join(", "))+"</b></div>");' +
    'FILES=FILES.filter(function(f){return !f.bad;});}' +
    'if(!FILES.length){draw();return;}' +
    'google.script.run.withSuccessHandler(function(r){' +
    'BY=r.by;var out=[];' +
    'r.files.forEach(function(one){var f=FILES[one.at];' +
    'if(!f)return;f.said=one.said;f.placed=one.placed;out.push(f);});' +
    'FILES=out;name_it();draw();})' +
    '.withFailureHandler(fail).api_transcriptOrder(FILES.map(function(f){' +
    'return {name:f.name,text:f.text};}));}' +

    'function name_it(){var box=document.getElementById("title");' +
    'if(box.value)return;' +
    'google.script.run.withSuccessHandler(function(r){' +
    'if(!box.value)box.value=r.name;}).api_combineName(' +
    'FILES.map(function(f){return f.name;}));}' +

    'function draw(){if(!FILES.length){say("list","");say("out","");return;}' +
    'var pages=0;FILES.forEach(function(f){pages+=(f.pages||0);});' +
    'var h="<div class=\'out\'><table>' +
    '<tr><th>#</th><th>File</th><th>What it says</th><th>Pages</th><th></th></tr>";' +
    'FILES.forEach(function(f,i){' +
    'h+="<tr><td>"+(i+1)+"</td><td>"+esc(f.name)+"</td><td>"+' +
    '(f.said?esc(f.said):"<span class=\'muted\'>nothing on it to go by</span>")+' +
    '"</td><td>"+(f.pages||"?")+"</td><td style=\'white-space:nowrap\'>"+' +
    '"<button class=\'ghost\' onclick=\'lift("+i+")\'>up</button>"+' +
    '"<button class=\'ghost\' onclick=\'lower("+i+")\'>down</button>"+' +
    '"<button class=\'ghost\' onclick=\'toss("+i+")\'>out</button></td></tr>";});' +
    'h+="</table></div>";say("list",h);' +
    'var how=BY==="year"?"In order of school year, earliest first."' +
    ':(BY==="grade"?"In order of grade, lowest first."' +
    ':"Nothing on these said when they are from, so they are in the order you ' +
    'picked them. Move them yourself.");' +
    'var loose=FILES.filter(function(f){return !f.placed;}).length;' +
    'say("out","<div class=\'free\'><b>"+FILES.length+" file(s), "+pages+" page(s).' +
    '</b> "+esc(how)+(loose&&BY?" "+loose+" could not be placed and "+' +
    '(loose===1?"is":"are")+" at the end.":"")+"<div style=\'margin-top:8px\'>"+' +
    '"<button onclick=\'keep()\'>Save the one file to Drive</button>"+' +
    '"<button class=\'ghost\' onclick=\'grabIt()\'>Download it</button>"+' +
    '"</div><span class=\'muted\'>Into "+esc(SET.folder)+". Build "+' +
    'esc(SET.build||"?")+"</span></div>");}' +

    'function lift(i){if(i<1)return;var one=FILES[i];FILES[i]=FILES[i-1];' +
    'FILES[i-1]=one;draw();}' +
    'function lower(i){if(i>=FILES.length-1)return;var one=FILES[i];' +
    'FILES[i]=FILES[i+1];FILES[i+1]=one;draw();}' +
    'function toss(i){FILES.splice(i,1);draw();}' +

    /* The one file: every page of every file, in the order on the
     * screen, with nothing about the pages themselves touched. */
    'function merge(){var L=window.PDFLib;' +
    'return L.PDFDocument.create().then(function(out){' +
    'var i=0;function next(){if(i>=FILES.length)return out.save();' +
    'var f=FILES[i++];return L.PDFDocument.load(f.bytes.slice(0))' +
    '.then(function(src){return out.copyPages(src,src.getPageIndices());})' +
    '.then(function(got){got.forEach(function(p){out.addPage(p);});' +
    'return next();});}return next();});}' +

    'function asText(b){var s="";' +
    'for(var i=0;i<b.length;i+=8192){' +
    's+=String.fromCharCode.apply(null,b.subarray(i,i+8192));}return btoa(s);}' +
    'function titleNow(){return (document.getElementById("title").value||"")' +
    '.replace(/\\.pdf$/i,"")||"Transcripts";}' +

    'function keep(){if(!FILES.length){fail(new Error("Nothing to put together ' +
    'yet."));return;}' +
    'say("done","<p class=\'muted\'>Putting them together...</p>");' +
    'merge().then(function(bytes){' +
    'google.script.run.withSuccessHandler(function(r){' +
    'say("done","<div class=\'free\'><b>Saved as "+esc(r.name)+".</b>"+' +
    '(r.renamed?" A file of that name was already there, so this one is numbered ' +
    'and the old one is untouched.":"")+"<br><a href=\'"+r.url+"\' target=\'_blank\'>' +
    'Open it</a> &nbsp; <a href=\'"+r.folder+"\' target=\'_blank\'>Open "+' +
    'esc(r.folderName)+"</a></div>");})' +
    '.withFailureHandler(fail).api_combineSave(titleNow(),asText(bytes));})' +
    '.catch(fail);}' +

    'function grabIt(){if(!FILES.length){fail(new Error("Nothing to put together ' +
    'yet."));return;}' +
    'say("done","<p class=\'muted\'>Putting them together...</p>");' +
    'merge().then(function(bytes){' +
    'var a=document.createElement("a");' +
    'a.href=URL.createObjectURL(new Blob([bytes],{type:"application/pdf"}));' +
    'a.download=titleNow()+".pdf";document.body.appendChild(a);a.click();' +
    'say("done","<div class=\'free\'>Downloaded. If nothing came down, use the ' +
    'save button instead: a download out of a dialog is the browser\\u2019s to ' +
    'allow.</div>");}).catch(fail);}' +

    'var zone=document.getElementById("drop");' +
    '["dragenter","dragover"].forEach(function(e){zone.addEventListener(e,' +
    'function(ev){ev.preventDefault();zone.className="drop over";});});' +
    '["dragleave","drop"].forEach(function(e){zone.addEventListener(e,' +
    'function(ev){ev.preventDefault();zone.className="drop";});});' +
    'zone.addEventListener("drop",function(ev){' +
    'if(!ev.dataTransfer||!ev.dataTransfer.files.length)return;' +
    'document.getElementById("f").files=ev.dataTransfer.files;took();});' +
    '<\/script>';
  dialog_(html, 'Combine PDFs', 720, 700, true);
}

function dialog_(html, title, width, height, loose) {
  const out = HtmlService.createHtmlOutput(html).setWidth(width).setHeight(height);
  /* A dialog that is going to be working for a while is opened loose,
   * so the spreadsheet is hers to use while it gets on with it. The
   * work still lives in the window: closing it stops it. */
  if (loose) {
    SpreadsheetApp.getUi().showModelessDialog(out, title);
    return;
  }
  SpreadsheetApp.getUi().showModalDialog(out, title);
}

var DIALOG_CSS_ =
  'body{font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#222;margin:0;padding:16px;}' +
  'h2{font-size:15px;margin:0 0 4px;}' +
  'p.sub{color:#666;margin:0 0 14px;}' +
  'label{display:block;font-weight:bold;margin:12px 0 4px;}' +
  'input[type=date]{font:inherit;padding:6px;border:1px solid #bbb;border-radius:4px;}' +
  'button{font:inherit;padding:8px 16px;border-radius:4px;border:1px solid #a8322a;' +
  'background:#a8322a;color:#fff;cursor:pointer;margin-right:8px;}' +
  'button.ghost{background:#fff;color:#a8322a;}' +
  'button[disabled]{opacity:.5;cursor:default;}' +
  '.out{margin-top:14px;max-height:300px;overflow:auto;border:1px solid #e0e0e0;' +
  'border-radius:6px;padding:12px;background:#fafafa;}' +
  'table{border-collapse:collapse;width:100%;font-size:12px;}' +
  'th{background:#a8322a;color:#fff;text-align:left;padding:4px 8px;}' +
  'td{border:1px solid #e0e0e0;padding:4px 8px;vertical-align:top;}' +
  'h3{font-size:13px;margin:14px 0 6px;}' +
  '.warn{background:#fdf3e7;border:1px solid #e8c89a;border-radius:6px;padding:10px;margin-top:12px;}' +
  '.warn b{color:#8a5a12;}' +
  '.free{background:#eef5ee;border:1px solid #bcd6bf;border-radius:6px;padding:10px;margin-top:12px;}' +
  '.panel{display:flex;flex-wrap:wrap;gap:4px 14px;margin:8px 0;}' +
  '.panel label{display:flex;align-items:center;gap:6px;font-weight:normal;margin:0;' +
  'width:calc(50% - 14px);cursor:pointer;}' +
  '.panel input{width:15px;height:15px;cursor:pointer;}' +
  /* The colour the warnings in these dialogs are written in: a class
   * over its limit, a priority family, a row missing its homeroom. */
  '.yel{color:#8a5a12;}' +
  '.byhand{border:1px solid #e0e0e0;border-radius:6px;padding:10px 12px;margin-top:14px;' +
  'background:#fafafa;}' +
  '.byhand label:first-child{margin-top:0;}' +
  '.step{display:inline-block;width:19px;height:19px;line-height:19px;text-align:center;' +
  'border-radius:50%;background:#a8322a;color:#fff;font-size:11px;margin-right:6px;}' +
  'label.opt{display:flex;align-items:flex-start;gap:8px;font-weight:normal;' +
  'margin:12px 0 0;cursor:pointer;line-height:1.45;}' +
  'label.opt input{width:16px;height:16px;margin-top:1px;flex:none;cursor:pointer;}' +
  'label.opt b{font-weight:bold;}' +
  'select{font:inherit;padding:6px;border:1px solid #bbb;border-radius:4px;}' +
  'textarea{font-family:inherit;}' +
  '.muted{color:#777;}';

/* A gap worth sending into has to be this long, in minutes, and inside
 * the hours the letter says she can be reached on. */
var SEND_LOOK_DAYS_ = 5;

var SEND_GRACE_ = 10;        // minutes after a meeting before she is free

var SEND_BACK_TO_BACK_ = 15; // a gap shorter than this is still the same block

/** Her own calendar, or nothing at all where there is none to read. */
function myCalendar_() {
  try {
    return CalendarApp.getDefaultCalendar();
  } catch (err) {
    return null;
  }
}

/**
 * The calendars a busy hour can come from.
 *
 * Her own, the ones named in Settings (the MS interviews calendar), and
 * every other calendar she can see, which is read for one thing only:
 * anything with her name in the title, because a "Parent interview with
 * Maren" on somebody else's calendar is still an hour she cannot answer
 * the telephone in.
 */
function sendCalendars_() {
  const out = [];
  const seen = {};
  const add = function (cal, all) {
    if (!cal) return;
    let name = '';
    try { name = cal.getName(); } catch (err) { return; }
    if (seen[norm_(name)]) {
      if (all) seen[norm_(name)].all = true;
      return;
    }
    seen[norm_(name)] = { cal: cal, name: name, all: all };
    out.push(seen[norm_(name)]);
  };
  add(myCalendar_(), true);
  const wanted = String(setting_('Other Calendars', 'MS Interviews'))
    .split(/\s*[,;|]\s*/).map(trim_).filter(Boolean);
  let every = [];
  try {
    every = (CalendarApp.getAllCalendars && CalendarApp.getAllCalendars()) || [];
  } catch (err) { every = []; }
  every.forEach(function (cal) {
    let name = '';
    try { name = cal.getName(); } catch (err) { return; }
    const named = wanted.some(function (w) {
      return norm_(w) === norm_(name) || norm_(name).indexOf(norm_(w)) !== -1;
    });
    add(cal, named);
  });
  return out;
}

/** The titles that are busy wherever they turn up: "with Maren". */
function busyTitleRe_() {
  const words = String(setting_('Also Busy If Title Says', 'with Maren'))
    .split(/\s*[,;|]\s*/).map(trim_).filter(Boolean);
  if (!words.length) return null;
  const safe = words.map(function (w) {
    return w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  });
  return new RegExp(safe.join('|'), 'i');
}

/**
 * What she is busy with between two times.
 *
 * All-day things are not busy: a birthday or a holiday banner does not
 * stop her answering the telephone. Nor is anything she has turned
 * down. A calendar that is not one of hers counts only where the title
 * names her.
 */
function calendarBusy_(from, to) {
  const out = [];
  const titleRe = busyTitleRe_();
  sendCalendars_().forEach(function (mine) {
    let events = [];
    try {
      events = mine.cal.getEvents(from, to) || [];
    } catch (err) {
      return;
    }
    events.forEach(function (e) {
      try {
        if (e.isAllDayEvent()) return;
        const no = CalendarApp.GuestStatus ? CalendarApp.GuestStatus.NO : 'NO';
        if (e.getMyStatus && e.getMyStatus() === no) return;
        const title = e.getTitle();
        if (!mine.all && !(titleRe && titleRe.test(title))) return;
        out.push({ start: e.getStartTime(), end: e.getEndTime(), title: title,
          where: mine.name });
      } catch (err) { /* an event that will not answer is not worth stopping for */ }
    });
  });
  out.sort(function (a, b) { return a.start - b.start; });
  /* The same meeting on two of her calendars is one meeting. */
  const once = [];
  out.forEach(function (b) {
    const last = once[once.length - 1];
    if (last && +last.start === +b.start && +last.end === +b.end &&
      norm_(last.title) === norm_(b.title)) {
      return;
    }
    once.push(b);
  });
  return once;
}

/** The minute of the day a Date sits at. */
function minutesOfDay_(d) { return d.getHours() * 60 + d.getMinutes(); }

/** That day at that minute. */
function atMinute_(day, mins) {
  const out = new Date(day.getTime());
  out.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
  return out;
}

/**
 * The runs of free time in her calling hours over the next few days,
 * each one knowing what it comes after.
 */
function freeRuns_(from) {
  const startMin = toMinutes_(setting_('Calling Hours Start', '9:30 AM'));
  const endMin = toMinutes_(setting_('Calling Hours End', '4:30 PM'));
  const least = Number(setting_('Shortest Free Run', '45')) || 45;
  if (startMin == null || endMin == null || endMin <= startMin) return [];
  const out = [];
  for (let d = 0; d < SEND_LOOK_DAYS_; d++) {
    const day = new Date(from.getTime());
    day.setDate(day.getDate() + d);
    const name = WEEKDAYS_[day.getDay()];
    if (SCHEDULE_DAYS_.indexOf(name) === -1) continue;   // not a working day
    const open = atMinute_(day, startMin);
    const shut = atMinute_(day, endMin);
    if (shut <= from) continue;
    const busy = calendarBusy_(open, shut);
    /* Meetings that touch, or nearly touch, are one block: that is what
     * "three back to back" means, and what she wants to be the far side
     * of. */
    const blocks = [];
    busy.forEach(function (b) {
      const last = blocks[blocks.length - 1];
      if (last && b.start - last.end <= SEND_BACK_TO_BACK_ * 60000) {
        if (b.end > last.end) last.end = b.end;
        last.count++;
        last.titles.push(b.title);
        return;
      }
      blocks.push({ start: b.start, end: b.end, count: 1, titles: [b.title] });
    });
    let at = open > from ? open : new Date(from.getTime());
    blocks.forEach(function (block, i) {
      if (block.start > at) {
        out.push({ day: day, start: new Date(at.getTime()), end: new Date(block.start),
          after: i === 0 ? null : blocks[i - 1], before: block });
      }
      if (block.end > at) at = new Date(block.end.getTime());
    });
    if (shut > at) {
      out.push({ day: day, start: new Date(at.getTime()), end: shut,
        after: blocks.length ? blocks[blocks.length - 1] : null, before: null });
    }
  }
  return out.filter(function (run) {
    const begins = run.after ? new Date(run.start.getTime() + SEND_GRACE_ * 60000) :
      run.start;
    run.at = roundUp5_(begins);
    run.minutes = Math.round((run.end - run.at) / 60000);
    return run.minutes >= least;
  });
}

/** The next five minute mark, because 1:15 reads better than 1:13. */
function roundUp5_(d) {
  const out = new Date(d.getTime());
  out.setSeconds(0, 0);
  const over = out.getMinutes() % 5;
  if (over) out.setMinutes(out.getMinutes() + (5 - over));
  return out;
}

/** "Thursday 1:15 PM", and "today" and "tomorrow" where they are. */
function whenWords_(when, now) {
  const day = new Date(when.getTime());
  day.setHours(0, 0, 0, 0);
  const today = new Date(now.getTime());
  today.setHours(0, 0, 0, 0);
  const days = Math.round((day - today) / 86400000);
  const label = days === 0 ? 'today' : (days === 1 ? 'tomorrow' :
    WEEKDAYS_[when.getDay()]);
  return label + ' at ' + timeLabel_(minutesOfDay_(when));
}

/**
 * A few times worth sending at, best first, each with its reason.
 *
 * What makes a time good: a long clear run, and being on the far side
 * of a morning she has spent in meetings. What makes it bad: being
 * minutes away from the next thing in her diary.
 */
function sendSuggestions_(now) {
  const when = now || new Date();
  const runs = freeRuns_(new Date(when.getTime() + 5 * 60000));
  const scored = runs.map(function (run) {
    /* An hour clear is enough to take a telephone call, so more than
     * two counts for little; coming out of a morning of meetings
     * counts for a great deal, because that is when she can answer. */
    let score = Math.min(run.minutes, 120);
    const after = run.after;
    const heavy = after && (after.count >= 2 ||
      (after.end - after.start) >= 90 * 60000);
    if (heavy) score += 120;
    else if (after) score += 20;
    const hours = (run.at - when) / 3600000;
    score -= Math.min(hours, 96) * 1.5;        // sooner is better
    if (run.minutes >= 120) score += 10;
    let why;
    if (heavy) {
      why = 'straight after ' + (after.count > 1 ?
        countWord_(after.count) + ' back to back meetings' : 'a long meeting') +
        ', with ' + runWords_(run.minutes) + ' clear after it';
    } else if (after) {
      why = 'after ' + plainTitle_(after.titles[after.titles.length - 1]) +
        ', with ' + runWords_(run.minutes) + ' clear';
    } else {
      why = runWords_(run.minutes) + ' clear to start the day';
    }
    if (run.before) {
      why += ', and nothing until ' + timeLabel_(minutesOfDay_(run.before.start));
    } else {
      why += ', and nothing else booked';
    }
    return { at: run.at, minutes: run.minutes, score: score, why: why,
      words: whenWords_(run.at, when) };
  });
  scored.sort(function (a, b) { return b.score - a.score; });
  /* One a day at most, so three suggestions are three real choices
   * rather than three slices of the same quiet afternoon. */
  const seen = {};
  const best = [];
  scored.forEach(function (s) {
    const key = dateKey_(s.at);
    if (seen[key] || best.length >= 3) return;
    seen[key] = true;
    best.push(s);
  });
  best.sort(function (a, b) { return a.at - b.at; });
  return best;
}

function countWord_(n) {
  const words = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
  return words[n] || String(n);
}

function runWords_(mins) {
  if (mins >= 120) {
    const hours = Math.floor(mins / 60);
    return hours + ' hours';
  }
  if (mins >= 90) return 'an hour and a half';
  if (mins >= 60) return 'an hour';
  return mins + ' minutes';
}

/** A meeting's name, short enough to sit in a sentence. */
function plainTitle_(title) {
  const t = trim_(title).replace(/\s+/g, ' ');
  if (!t) return 'your last meeting';
  return t.length > 38 ? t.slice(0, 36) + '...' : t;
}

/** What the dialog shows: the suggestions, and anything already waiting. */
function api_sendTimes() {
  const now = new Date();
  const read = sendCalendars_();
  const whole = read.filter(function (c) { return c.all; })
    .map(function (c) { return c.name; });
  return {
    calendar: whole.join(' and '),
    others: read.length - whole.length,
    titles: setting_('Also Busy If Title Says', 'with Maren'),
    hours: setting_('Calling Hours Start', '9:30 AM') + ' to ' +
      setting_('Calling Hours End', '4:30 PM'),
    times: sendSuggestions_(now).map(function (s) {
      return { iso: isoLocal_(s.at), words: s.words, why: s.why,
        minutes: s.minutes };
    }),
    waiting: pendingSend_()
  };
}

/** A date as the browser writes one in a datetime box, in her own time. */
function isoLocal_(d) {
  const two = function (n) { return (n < 10 ? '0' : '') + n; };
  return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()) +
    'T' + two(d.getHours()) + ':' + two(d.getMinutes());
}

function fromIsoLocal_(text) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{1,2}):(\d{2})/.exec(trim_(text));
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]),
    Number(m[4]), Number(m[5]), 0, 0);
}

var SCHEDULED_SEND_KEY_ = 'scheduledSchedulingSend';

function sendStore_() { return PropertiesService.getDocumentProperties(); }

/** The send that is waiting to go, if there is one. */
function pendingSend_() {
  const raw = sendStore_().getProperty(SCHEDULED_SEND_KEY_);
  if (!raw) return null;
  let job = null;
  try { job = JSON.parse(raw); } catch (err) { return null; }
  if (!job || !job.at) return null;
  const at = fromIsoLocal_(job.at);
  return { at: job.at, words: at ? whenWords_(at, new Date()) : job.at,
    families: (job.ids || []).length, letter: job.key || '' };
}

/** Every trigger this feature has made, so none is ever left behind. */
function dropSendTriggers_() {
  let gone = 0;
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'sendScheduledLetters') {
      ScriptApp.deleteTrigger(t);
      gone++;
    }
  });
  return gone;
}

/**
 * Hold these letters until the time she picked.
 *
 * The families are kept as they are now, the ones she typed in
 * included, so the send is the send she looked at rather than whatever
 * the sheet says by then.
 */
function api_scheduleScheduling(ids, key, typed, whenText) {
  const at = fromIsoLocal_(whenText);
  if (!at) throw new Error('That is not a time I can read.');
  if (at - new Date() < 60000) {
    throw new Error('That time has gone by. Pick a later one, or send them now.');
  }
  const chosen = (ids || []).map(String);
  if (!chosen.length) throw new Error('Tick at least one family.');
  dropSendTriggers_();
  sendStore_().setProperty(SCHEDULED_SEND_KEY_, JSON.stringify({
    at: isoLocal_(at), ids: chosen, key: String(key || ''), typed: typed || []
  }));
  ScriptApp.newTrigger('sendScheduledLetters').timeBased().at(at).create();
  return { waiting: pendingSend_() };
}

/** Call it off, and leave nothing behind. */
function api_cancelScheduledSend() {
  sendStore_().deleteProperty(SCHEDULED_SEND_KEY_);
  dropSendTriggers_();
  return { waiting: null };
}

/**
 * The send itself, when the time comes.
 *
 * It clears up after itself first: whatever happens to the letters, the
 * waiting send and its trigger are gone, so nothing can go out twice.
 */
function sendScheduledLetters() {
  const raw = sendStore_().getProperty(SCHEDULED_SEND_KEY_);
  sendStore_().deleteProperty(SCHEDULED_SEND_KEY_);
  dropSendTriggers_();
  if (!raw) return;
  let job = null;
  try { job = JSON.parse(raw); } catch (err) { return; }
  if (!job || !(job.ids || []).length) return;
  sendSchedulingEmails(job.ids, false, false, job.key, job.typed || []);
}

/** Which letter, and so which processed tab, a grade belongs to. */
function divisionForGrade_(grade) {
  const n = schedulingGrade_(grade);
  if (n === null) return '';
  let found = '';
  SCHEDULING_LETTERS_.forEach(function (l) {
    if (!found && n >= l.lo && n <= l.hi) found = l.key;
  });
  return found;
}

/**
 * A pasted block, read and sorted, with nothing written down yet.
 *
 * Every row comes back with the tab it would go on, or the reason it
 * cannot: a grade that is not a grade, or nothing to write to.
 */
function pastedApplicants_(text) {
  const rows = parseApplicants_(text);
  const tabs = {};
  return rows.map(function (one) {
    const key = divisionForGrade_(one.grade);
    const out = {
      student: one.student, grade: one.grade,
      parent1: one.parent1, email1: one.email1,
      parent2: one.parent2, email2: one.email2,
      marital: one.marital || '', fa: one.fa || '',
      key: key, where: '', trouble: ''
    };
    if (!key) {
      out.trouble = one.grade ? 'grade "' + one.grade + '" is not one I know' :
        'no grade came over, so I cannot tell which tab';
      return out;
    }
    if (tabs[key] === undefined) {
      try {
        const where = applicantsTab_(key);
        /* No tab for that division, and no Applicants tab of her own to
         * fall back on, means there is nowhere to put them: better said
         * out loud than written somewhere she will not look. */
        const nowhere = where.missing || where.trouble;
        tabs[key] = nowhere ? '' : where.tab;
        if (nowhere) {
          tabs[key + ':why'] = where.trouble ||
            'no tab here for ' + schedulingLetter_(key).label;
        }
      } catch (err) {
        tabs[key] = '';
        tabs[key + ':why'] = err.message;
      }
    }
    out.where = tabs[key];
    if (!out.where) out.trouble = tabs[key + ':why'] || 'no tab for ' + key;
    return out;
  });
}

function api_pastedApplicants(text) {
  const rows = pastedApplicants_(text);
  const tabs = {};
  rows.forEach(function (r) {
    if (!r.where) return;
    tabs[r.where] = (tabs[r.where] || 0) + 1;
  });
  return {
    rows: rows,
    tabs: Object.keys(tabs).map(function (t) { return { tab: t, rows: tabs[t] }; }),
    ready: rows.filter(function (r) { return r.where; }).length,
    stuck: rows.filter(function (r) { return !r.where; }).length
  };
}

/**
 * Write them in.
 *
 * Each one goes through the same door a family typed into the dialog
 * goes through, so a child already on that tab has their parents filled
 * in beside them rather than being added twice, and a child the tab has
 * never seen is added to the end of it.
 */
function api_pasteApplicants(text) {
  const rows = pastedApplicants_(text);
  if (!rows.length) throw new Error('Nothing in that paste looked like an applicant.');
  const done = [];
  const left = [];
  rows.forEach(function (one) {
    if (!one.where) {
      left.push(one.student + ' (' + one.trouble + ')');
      return;
    }
    const made = api_schedulingAddToSheet(one, one.key);
    done.push({ student: one.student, where: made.where, key: one.key,
      id: made.id, row: made.row, email: one.email1 || one.email2,
      added: !made.full });
  });
  clearReadCache_();
  const tabs = {};
  done.forEach(function (d) {
    if (!tabs[d.where]) tabs[d.where] = [];
    tabs[d.where].push(d.row);
  });
  return {
    added: done.length,
    rows: done.map(function (d) { return d.student + ' on ' + d.where +
      ', row ' + d.row; }),
    tabs: Object.keys(tabs).map(function (t) {
      const rows = tabs[t].sort(function (a, b) { return a - b; });
      return t + ': ' + rows.length + (rows.length === 1 ? ' (row ' + rows[0] + ')' :
        ' (rows ' + rows[0] + ' to ' + rows[rows.length - 1] + ')');
    }),
    skipped: left,
    /* Who they are, so the next thing she can do is write to them
     * without going looking for them again. */
    wrote: done.filter(function (d) { return d.email; }).map(function (d) {
      return { id: d.id, key: d.key, student: d.student };
    })
  };
}

/**
 * The letters to the families she has just pasted in, and nothing else.
 *
 * They can span divisions, since a paste can hold a 7th grader and a
 * Pre-K child, so each one gets the letter for the division it belongs
 * to.
 */
function api_writeToPasted(list, drafts, whenText) {
  const want = (list || []).filter(function (one) { return one && one.id && one.key; });
  if (!want.length) throw new Error('There is nobody to write to.');
  if (whenText) {
    /* Held for a time off her calendar, the same as from the other
     * dialog. One division at a time, because one letter is one
     * division; the first is held and the rest go with it. */
    const byKey = {};
    want.forEach(function (one) {
      byKey[one.key] = (byKey[one.key] || []).concat([String(one.id)]);
    });
    const keys = Object.keys(byKey);
    if (keys.length > 1) {
      throw new Error('These are in ' + keys.length + ' different divisions, which ' +
        'take different letters. Hold them from Scheduling Emails a division at a ' +
        'time, or write to them now.');
    }
    return api_scheduleScheduling(byKey[keys[0]], keys[0], [], whenText);
  }
  const byKey = {};
  want.forEach(function (one) {
    byKey[one.key] = (byKey[one.key] || []).concat([String(one.id)]);
  });
  let sent = 0;
  const to = [];
  Object.keys(byKey).forEach(function (key) {
    const did = sendSchedulingEmails(byKey[key], false, !!drafts, key, []);
    sent += did.sent;
    did.to.forEach(function (one) { to.push(one); });
  });
  return { sent: sent, drafts: !!drafts, to: to };
}

/** The box she pastes a morning's applications into. */
function showPasteDialog() {
  const html =
    '<style>' + DIALOG_CSS_ +
    'textarea{width:100%;box-sizing:border-box;font:inherit;padding:6px;' +
    'border:1px solid #bbb;border-radius:4px;}' +
    'table.saw td{font-size:12px;}' +
    'td.bad{color:#8a5a12;}' +
    '</style>' +
    '<h2>Paste applicants in</h2>' +
    '<p class="sub">Copy as many rows as you like out of Ravenna and drop them in. ' +
    'Each child is sorted onto the processed tab for their grade, with their parents ' +
    'in the parent columns and the names they go by used. Nothing is written until ' +
    'you press the button, and you see the whole lot first.</p>' +
    '<label for="paste">What you copied</label>' +
    '<textarea id="paste" rows="8" oninput="look()"></textarea>' +
    '<p class="sub" style="margin:4px 0 0;">Copy the header row too if you have it and ' +
    'it will go by that. Otherwise it reads them the way you copy them: the child first, ' +
    'then each parent as their name, the name they go by, and their email. Anything ' +
    'else on the row is left alone.</p>' +
    '<div id="out"></div>' +
    '<div style="margin-top:12px;">' +
    '<button id="go" onclick="put()" disabled>Add them</button>' +
    '<button class="ghost" onclick="cols()">Which column is which</button>' +
    '<button class="ghost" onclick="sawIt()">What the script sees</button></div>' +
    '<div id="map"></div>' +
    '<div id="done"></div>' +
    '<script>' +
    'function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;")' +
    '.replace(/</g,"&lt;").replace(/>/g,"&gt;");}' +
    'function fail(e){document.getElementById("out").innerHTML=' +
    '"<div class=\'warn\'><b>"+esc(e&&e.message?e.message:e)+"</b></div>";}' +
    'function look(){var t=document.getElementById("paste").value;' +
    'if(!t.trim()){document.getElementById("out").innerHTML="";' +
    'document.getElementById("go").disabled=true;return;}' +
    'google.script.run.withSuccessHandler(show).withFailureHandler(fail)' +
    '.api_pastedApplicants(t);}' +
    'function show(p){var r=p.rows||[];' +
    'document.getElementById("go").disabled=!p.ready;' +
    'document.getElementById("done").innerHTML="";' +
    'if(!r.length){document.getElementById("out").innerHTML=' +
    '"<p class=\'muted\'>Nothing in that looks like an applicant yet.</p>";return;}' +
    'var h="<div class=\'free\'><b>"+p.ready+" of "+r.length+" ready to go in</b>";' +
    'if((p.tabs||[]).length){h+=": "+p.tabs.map(function(t){' +
    'return t.rows+" onto "+esc(t.tab);}).join(", ");}' +
    'h+=".</div>";' +
    'h+="<div class=\'out\'><table class=\'saw\'><tr><th>Student</th><th>Grade</th>' +
    '<th>Parents</th><th>Status / FA</th><th>Goes on</th></tr>";' +
    'r.forEach(function(x){' +
    'h+="<tr><td>"+esc(x.student)+"</td><td>"+esc(x.grade)+"</td><td>"+' +
    'esc([x.parent1,x.parent2].filter(Boolean).join(" and ")||"nobody")+' +
    '"<br><span class=\'muted\'>"+esc([x.email1,x.email2].filter(Boolean).join(", ")||' +
    '"no email")+"</span></td>"+' +
    '"<td>"+esc([x.marital,x.fa?("FA "+x.fa):""].filter(Boolean).join(", ")||"-")+' +
    '"</td>"+(x.where?"<td>"+esc(x.where)+"</td>":' +
    '"<td class=\'bad\'>"+esc(x.trouble)+"</td>")+"</tr>";});' +
    'h+="</table></div>";' +
    'document.getElementById("out").innerHTML=h;}' +
    /* Which column on a tab holds what, and her chance to say so where
     * the guess is wrong. Whatever she picks is kept in Settings. */
    'function cols(){var box=document.getElementById("map");' +
    'if(box.innerHTML){box.innerHTML="";return;}' +
    'box.innerHTML="<p class=\'muted\'>Reading the tabs...</p>";' +
    'window.__maps={};window.__keys=["5-8","1-4","K/Pre-K"];' +
    'window.__got=[];nextMap(0);}' +
    'function nextMap(i){if(i>=window.__keys.length){drawMaps();return;}' +
    'google.script.run.withSuccessHandler(function(m){window.__got.push(m);' +
    'nextMap(i+1);}).withFailureHandler(function(e){window.__got.push(' +
    '{tab:window.__keys[i],trouble:e.message,headers:[],fields:[],now:{}});' +
    'nextMap(i+1);}).api_applicantColumns(window.__keys[i]);}' +
    'function drawMaps(){var h="";' +
    'window.__got.forEach(function(m,n){' +
    'if(m.trouble&&!m.headers.length){h+="<div class=\'warn\'><b>"+' +
    'esc(window.__keys[n])+":</b> "+esc(m.trouble)+"</div>";return;}' +
    'h+="<div class=\'byhand\'><label style=\'margin-top:0;\'>"+esc(m.tab)+' +
    '"</label><p class=\'sub\' style=\'margin:0 0 6px;\'>"+m.rows+" applicant(s), ' +
    'starting on row "+m.firstRow+". Change anything that is wrong and it is ' +
    'remembered.</p>";' +
    '(m.fields||[]).forEach(function(f){' +
    'h+="<div style=\'margin:4px 0;\'><span class=\'muted\'>"+esc(f.what)+' +
    '"</span><br><select data-tab=\'"+esc(m.tab)+"\' data-field=\'"+esc(f.key)+' +
    '"\' class=\'mapsel\' style=\'font:inherit;padding:4px;max-width:100%;\'>";' +
    'h+="<option value=\'\'>(none)</option>";' +
    '(m.headers||[]).forEach(function(c){' +
    'h+="<option"+(c===m.now[f.key]?" selected":"")+" value=\'"+esc(c)+"\'>"+' +
    'esc(c)+"</option>";});' +
    'h+="</select></div>";});' +
    'h+="<button onclick=\'keepCols("+n+")\'>Save these for "+esc(m.tab)+' +
    '"</button><span class=\'muted\' id=\'mapsaid"+n+"\'></span></div>";});' +
    'document.getElementById("map").innerHTML=h;}' +
    'function keepCols(n){var m=window.__got[n];var map={};' +
    'var sel=document.querySelectorAll(".mapsel");' +
    'for(var i=0;i<sel.length;i++){' +
    'if(sel[i].getAttribute("data-tab")===m.tab){' +
    'map[sel[i].getAttribute("data-field")]=sel[i].value;}}' +
    'google.script.run.withSuccessHandler(function(){' +
    'document.getElementById("mapsaid"+n).innerHTML=" Saved.";look();})' +
    '.withFailureHandler(fail).api_saveApplicantColumns(m.tab,map);}' +

    /* Everything it can see about the tabs, in plain words, so a tab it
     * is reading wrongly can be shown to somebody rather than guessed
     * at. No names and no addresses are in it. */
    'function sawIt(){var box=document.getElementById("map");' +
    'box.innerHTML="<p class=\'muted\'>Looking...</p>";' +
    'google.script.run.withSuccessHandler(function(r){' +
    'box.innerHTML="<div class=\'byhand\'><label style=\'margin-top:0;\'>' +
    'What the script sees</label><p class=\'sub\' style=\'margin:0 0 6px;\'>Copy ' +
    'this and send it on if a tab is being read wrongly. No names or addresses ' +
    'are in it.</p><textarea rows=\'14\' id=\'sawbox\'></textarea></div>";' +
    'document.getElementById("sawbox").value=r.text;' +
    'document.getElementById("sawbox").select();})' +
    '.withFailureHandler(fail).api_whatISee();}' +
    'function put(){document.getElementById("go").disabled=true;' +
    'document.getElementById("done").innerHTML="<p class=\'muted\'>Writing them in...</p>";' +
    'google.script.run.withSuccessHandler(function(r){' +
    'window.__wrote=r.wrote||[];' +
    'var h="<div class=\'free\'><b>"+r.added+" written in</b>"+' +
    '((r.tabs||[]).length?" ("+esc(r.tabs.join("; "))+")":"")+".";' +
    'if((r.skipped||[]).length){h+="<br><span class=\'muted\'>Left out: "+' +
    'esc(r.skipped.join("; "))+"</span>";}' +
    'h+="</div>";' +
    /* They are on the sheet now; writing to them is the next thing she
     * would do, so it is offered here rather than in another dialog. */
    'if(window.__wrote.length){h+="<div class=\'byhand\'><label style=\'margin-top:0;\'>' +
    'Write to them</label><p class=\'sub\' style=\'margin:0 0 8px;\'>The scheduling ' +
    'letter to the "+window.__wrote.length+" of them with an address: call me and we ' +
    'will book the parent interview and the student assessment. Each gets the letter ' +
    'for their own division.</p>' +
    '<button onclick=\'letters(1)\'>Put their letters in my Drafts</button>' +
    '<button class=\'ghost\' onclick=\'letters(0)\'>Send them now</button>' +
    '<p class=\'sub\' style=\'margin:8px 0 0;\'>Or leave it: Scheduling Emails has ' +
    'the test send, the calendar times and the rest of your applicants.</p>' +
    '<div id=\'wrote\'></div></div>";}' +
    'document.getElementById("done").innerHTML=h;' +
    'document.getElementById("paste").value="";' +
    'document.getElementById("out").innerHTML="";})' +
    '.withFailureHandler(function(e){document.getElementById("go").disabled=false;' +
    'fail(e);}).api_pasteApplicants(document.getElementById("paste").value);}' +
    /* Not called write(): an inline onclick called write resolves to
     * document.write, which blanks the page instead. */
    'function letters(drafts){var box=document.getElementById("wrote");' +
    'box.innerHTML="<p class=\'muted\'>"+(drafts?"Writing the drafts...":' +
    '"Sending...")+"</p>";' +
    'google.script.run.withSuccessHandler(function(r){' +
    'box.innerHTML="<div class=\'free\'><b>"+r.sent+" letter(s) "+(r.drafts?' +
    '"waiting in your Drafts":"sent")+".</b><br><span class=\'muted\'>"+' +
    'esc((r.to||[]).join("; "))+"</span></div>";})' +
    '.withFailureHandler(function(e){box.innerHTML="";fail(e);})' +
    '.api_writeToPasted(window.__wrote,!!drafts,"");}' +
    '<\/script>';
  dialog_(html, 'Paste Applicants', 720, 720);
}

function showSchedulingDialog() {
  const html =
    '<style>' + DIALOG_CSS_ +
    '.fam label{display:flex;align-items:flex-start;gap:8px;font-weight:normal;margin:0;' +
    'padding:3px 0;cursor:pointer;}' +
    '.fam input{width:15px;height:15px;margin-top:2px;flex:none;cursor:pointer;}' +
    '.fam .gap{color:#8a5a12;}' +
    '.fam .done{color:#777;}' +
    'pre.letter{white-space:pre-wrap;font-family:Arial,Helvetica,sans-serif;font-size:13px;' +
    'background:#fafafa;border:1px solid #e0e0e0;border-radius:6px;padding:12px;margin:6px 0 0;}' +
    '.two{display:flex;gap:8px;}.two>div{flex:1;}' +
    '.byhand input[type=text]{width:100%;box-sizing:border-box;font:inherit;padding:6px;' +
    'border:1px solid #bbb;border-radius:4px;}' +
    '.byhand label{margin:8px 0 3px;}' +
    '.fam a{color:#a8322a;cursor:pointer;text-decoration:underline;}' +
    '</style>' +
    '<h2>Scheduling emails</h2>' +
    '<p class="sub">One letter per family: call me and we will book the parent interview ' +
    'and the student assessment. Everyone on the <b>Applicants</b> sheet is here already, ' +
    'and anybody who is not can be typed in below. They go to your Gmail drafts, so you ' +
    'send them yourself.</p>' +
    '<label for="div">Which grades you are scheduling</label>' +
    '<select id="div" onchange="divChanged()"></select>' +
    '<div id="src" class="muted" style="margin-top:6px;"></div>' +
    '<div id="srcbox" style="display:none;margin-top:6px;">' +
    '<input type="text" id="link" placeholder="Paste the spreadsheet link" ' +
    'style="width:100%;box-sizing:border-box;font:inherit;padding:6px;' +
    'border:1px solid #bbb;border-radius:4px;">' +
    '<div style="margin-top:6px;"><button onclick="useLink()">Read from this one</button>' +
    '<button class="ghost" onclick="hideLink()">Leave it</button></div>' +
    '<p class="sub" style="margin:6px 0 0;">Empty it and press the button to go back to ' +
    'the Applicants tab in this spreadsheet.</p></div>' +

    '<div class="byhand">' +
    '<label style="margin-top:0;">Type a family in</label>' +
    '<p class="sub" style="margin:0 0 4px;">Nothing has to be on a sheet first. Type them ' +
    'here and they join the list underneath, ticked and ready, like everybody else.</p>' +
    '<div class="two"><div><label for="ts">Student name</label>' +
    '<input type="text" id="ts"></div>' +
    '<div><label for="tg">Grade</label><input type="text" id="tg" placeholder="6"></div>' +
    '</div>' +
    '<div class="two"><div><label for="tp1">Parent name</label>' +
    '<input type="text" id="tp1"></div>' +
    '<div><label for="te1">Their email</label><input type="text" id="te1"></div></div>' +
    '<div class="two"><div><label for="tp2">Second parent, if there is one</label>' +
    '<input type="text" id="tp2"></div>' +
    '<div><label for="te2">Their email</label><input type="text" id="te2"></div></div>' +
    '<label class="opt"><input type="checkbox" id="tkeep" checked><span>' +
    '<b>Put them on the Applicants sheet as well.</b> The row is written for you, so the ' +
    'letter is recorded against them the way everybody else\'s is. Unticked, they are in ' +
    'this dialog only and nothing is written down anywhere.</span></label>' +
    '<div style="margin-top:10px;"><button onclick="addFam()">Add this family</button>' +
    '<span class="muted" id="added"></span></div>' +

    '<label style="margin-top:14px;">Or paste a batch in</label>' +
    '<p class="sub" style="margin:0 0 4px;">Copy the rows out of Ravenna and paste them ' +
    'here, header row and all if you have it. Otherwise it reads them the way you copy ' +
    'them: the child first, and each parent as their name, the name they go by, and ' +
    'their email.</p>' +
    '<textarea id="pasted" rows="4" style="width:100%;box-sizing:border-box;font:inherit;' +
    'padding:6px;border:1px solid #bbb;border-radius:4px;" oninput="sawPaste()"></textarea>' +
    '<div id="pastesaw" class="muted" style="margin-top:4px;"></div>' +
    '<div style="margin-top:8px;"><button id="pasteGo" onclick="addMany()" disabled>' +
    'Add them all</button></div></div>' +

    '<div id="who"><p class="muted">Loading...</p></div>' +
    '<div id="out"></div>' +
    '<script>' +
    'function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;")' +
    '.replace(/>/g,"&gt;").replace(/"/g,"&quot;");}' +
    'function fail(e){document.getElementById("out").innerHTML=' +
    '"<div class=\'warn\'><b>"+esc(e.message)+"</b></div>";}' +
    'function load(){google.script.run.withSuccessHandler(got).withFailureHandler(fail)' +
    '.api_schedulingFamilies(divKey());}' +
    /* Where the names came from, and which column it read as what, so
     * a wrong guess is something she can see rather than wonder about. */
    'function source(d){var box=document.getElementById("src");' +
    'var change=" <a onclick=\'showLink()\'>change</a>";' +
    'if(d.trouble){box.innerHTML="<div class=\'warn\'><b>"+esc(d.trouble)+"</b></div>"+' +
    'change;return;}' +
    'var s=d.source||{};' +
    'if(s.here){box.innerHTML="Read off the <b>Applicants</b> tab in this spreadsheet."+' +
    'change;return;}' +
    'var h="Read off <b>"+esc(s.tab)+"</b> in "+esc(s.file)+": "+s.rows+" row(s), ' +
    'name from <b>"+esc(s.student||"nothing")+"</b>";' +
    'if(s.grade){h+=", grade from <b>"+esc(s.grade)+"</b>";}' +
    'h+=", parents from <b>"+esc((s.parents||[]).join("; ")||"nothing on that tab")+' +
    '"</b>."+change;' +
    'if(!s.student||!(s.parents||[]).length){' +
    'h+="<div class=\'warn\'>"+(s.student?"":"<b>No column on that tab looks like the ' +
    'student\'s name.</b> ")+((s.parents||[]).length?"":"<b>No parent columns on that ' +
    'tab.</b> Type the parents in below and they will be remembered. ")+' +
    '"The columns it can see are: "+esc((s.headers||[]).join(", "))+"</div>";}' +
    'box.innerHTML=h;}' +
    'function showLink(){document.getElementById("srcbox").style.display="block";' +
    'document.getElementById("link").value=window.__link||"";}' +
    'function hideLink(){document.getElementById("srcbox").style.display="none";}' +
    'function useLink(){google.script.run.withSuccessHandler(function(){' +
    'hideLink();load();}).withFailureHandler(fail)' +
    '.api_schedulingSetSource(document.getElementById("link").value);}' +
    'window.__typed=[];' +
    'function val(id){return document.getElementById(id).value;}' +
    /* The families she has typed in, in the shape the list draws. They
     * are numbered the way the script numbers them, so a tick means the
     * same family at both ends. */
    'function typedRows(){return (window.__typed||[]).map(function(f,i){' +
    'var names=[f.parent1,f.parent2].filter(function(x){return (x||"").trim();});' +
    'var mails=[f.email1,f.email2].filter(function(x){return (x||"").indexOf("@")!==-1;});' +
    'return {id:"x"+(i+1),student:(f.student||"").trim(),grade:(f.grade||"").trim(),' +
    'gradeNum:(f.grade||"").replace(/[^0-9]/g,""),parent:names.join(" and "),' +
    'email:mails.join(", "),sent:"",ready:!!(names.length&&mails.length),' +
    'missing:names.length?(mails.length?"":"no parent email"):"no parent name",' +
    'typed:true};});}' +
    'function addFam(){var f={student:val("ts"),grade:val("tg"),parent1:val("tp1"),' +
    'email1:val("te1"),parent2:val("tp2"),email2:val("te2")};' +
    'if(!f.student.trim()){fail({message:"Type the student name."});return;}' +
    'if(!f.parent1.trim()&&!f.parent2.trim()){' +
    'fail({message:"Type at least one parent name."});return;}' +
    'if(f.email1.indexOf("@")===-1&&f.email2.indexOf("@")===-1){' +
    'fail({message:"Type at least one email address."});return;}' +
    'document.getElementById("out").innerHTML="";' +
    'if(document.getElementById("tkeep").checked){' +
    'google.script.run.withSuccessHandler(function(r){clearFam();' +
    'document.getElementById("added").innerHTML=" "+esc(r.student)+" is written down on ' +
    '"+esc(r.where)+(r.onFormatter?", beside the name that was already there.":".");' +
    'load();})' +
    '.withFailureHandler(fail).api_schedulingAddToSheet(f,divKey());return;}' +
    'window.__typed.push(f);clearFam();' +
    'document.getElementById("added").innerHTML=" Added to the list below only.";' +
    'show(window.__fam||[]);}' +
    'function clearFam(){["ts","tg","tp1","te1","tp2","te2"].forEach(function(id){' +
    'document.getElementById(id).value="";});}' +
    /* The child is already on the sheet and only the parents are
     * missing, which is every K and Pre-K family: the boxes are filled
     * in with what is known so she types the parents and nothing else. */
    'function fillIn(student,grade){document.getElementById("ts").value=student;' +
    'document.getElementById("tg").value=grade||"";' +
    'document.getElementById("tp1").focus();' +
    'document.getElementById("added").innerHTML=" Type "+esc(student)+"\'s parents ' +
    'above and press Add this family.";}' +
    /* What the paste looks like before any of it lands, because a
     * column out of place should be seen rather than written down. */
    'function sawPaste(){var t=document.getElementById("pasted").value;' +
    'if(!t.trim()){document.getElementById("pastesaw").innerHTML="";' +
    'document.getElementById("pasteGo").disabled=true;return;}' +
    'google.script.run.withSuccessHandler(function(p){var r=p.rows||[];' +
    'document.getElementById("pasteGo").disabled=!r.length;' +
    'if(!r.length){document.getElementById("pastesaw").innerHTML=' +
    '"<span class=\'muted\'>Nothing in that looks like an applicant yet.</span>";return;}' +
    'var h="<b>"+r.length+" read:</b><ul style=\'margin:4px 0 0;padding-left:18px;\'>";' +
    'r.slice(0,6).forEach(function(x){h+="<li>"+esc(x.student)+(x.grade?" ("+esc(x.grade)+")":"")+' +
    '" to "+esc([x.parent1,x.parent2].filter(Boolean).join(" and ")||"nobody")+' +
    '" <span class=\'muted\'>"+esc([x.email1,x.email2].filter(Boolean).join(", ")||' +
    '"no email")+"</span></li>";});' +
    'if(r.length>6){h+="<li class=\'muted\'>and "+(r.length-6)+" more</li>";}' +
    'document.getElementById("pastesaw").innerHTML=h+"</ul>";})' +
    '.withFailureHandler(fail).api_parseApplicants(t);}' +
    'function addMany(){document.getElementById("pasteGo").disabled=true;' +
    'google.script.run.withSuccessHandler(function(r){' +
    'document.getElementById("pasted").value="";' +
    'var h="<b>"+r.added+" written down.</b>";' +
    'if(r.skipped&&r.skipped.length){h+="<br><span class=\'muted\'>Left out: "+' +
    'esc(r.skipped.join("; "))+"</span>";}' +
    'document.getElementById("pastesaw").innerHTML=h;load();})' +
    '.withFailureHandler(function(e){document.getElementById("pasteGo").disabled=false;' +
    'fail(e);}).api_schedulingAddMany(document.getElementById("pasted").value,divKey());}' +
    'function dropFam(i){window.__typed.splice(i,1);' +
    'document.getElementById("added").innerHTML="";show(window.__fam||[]);}' +
    'function divKey(){return document.getElementById("div").value;}' +
    'function got(d){window.__bands={};window.__link=d.link||"";source(d);' +
    'd.letters.forEach(function(l){window.__bands[l.key]=l;});' +
    'var sel=document.getElementById("div");' +
    'if(!sel.options.length){d.letters.forEach(function(l){' +
    'var o=document.createElement("option");o.value=l.key;o.text=l.label;sel.add(o);});}' +
    'show(d.families);}' +
    /* Each division is its own tab on the formatter's spreadsheet, so
     * changing it reads that tab rather than filtering what is here. */
    'function divChanged(){armed=0;document.getElementById("out").innerHTML="";' +
    'document.getElementById("who").innerHTML="<p class=\'muted\'>Reading...</p>";' +
    'load();}' +

    'function show(list){window.__fam=list;' +
    'var typed=typedRows();' +
    /* A family she typed in who is on the sheet as well is the same
     * child twice: the typed one, which has their parents, stands in
     * for the row that has not. */
    'var mine={};typed.forEach(function(t){mine[t.student.toLowerCase()]=1;});' +
    'var all=list.filter(function(f){return !mine[(f.student||"").toLowerCase()];})' +
    '.concat(typed);' +
    'if(!all.length){document.getElementById("who").innerHTML=' +
    '"<div class=\'warn\'><b>Nobody on the Applicants sheet yet.</b> Type a family in ' +
    'above and they will appear here.</div>";return;}' +
    'var ready=0,gaps=0;' +
    'var inBand=function(f){if(f.gradeNum==="")return false;' +
    'var g=Number(f.gradeNum),L=window.__bands&&window.__bands[divKey()];' +
    'return L?(g>=L.lo&&g<=L.hi):false;};' +
    'var h="<label>Who hears from you</label>";' +
    'h+="<div style=\'margin-bottom:6px;\'>' +
    '<button class=\'ghost\' onclick=\'tickAll(1)\'>Tick all</button>' +
    '<button class=\'ghost\' onclick=\'tickAll(0)\'>Untick all</button>' +
    '<button class=\'ghost\' onclick=\'unwritten()\'>Not written to yet</button>' +
    '<button class=\'ghost\' onclick=\'theseGrades()\'>Only these grades</button></div>";' +
    'h+="<div class=\'fam\' style=\'max-height:220px;overflow:auto;\'>";' +
    'all.forEach(function(f){' +
    'if(f.ready){ready++;}else{gaps++;}' +
    'h+="<label><input type=\'checkbox\' class=\'f\' value=\'"+esc(f.id)+"\'"+' +
    '(f.ready&&!f.sent&&inBand(f)?" checked":"")+(f.ready?"":" disabled")+' +
    '" data-sent=\'"+esc(f.sent)+"\' data-band=\'"+(inBand(f)?"1":"0")+"\' ' +
    'onchange=\'peek(this.value);capped();\'>";' +
    'h+="<span><b>"+esc(f.student)+"</b>";' +
    'if(f.grade){h+="<span class=\'muted\'> ("+esc(f.grade)+")</span>";}' +
    'if(f.ready){h+="<span class=\'muted\'> to "+esc(f.parent)+", "+esc(f.email)+"</span>";}' +
    'else{h+="<span class=\'gap\'> "+esc(f.missing)+"</span>";}' +
    'if(f.sent){h+="<span class=\'done\'> written to "+esc(f.sent)+"</span>";}' +
    'if(f.typed){h+="<span class=\'muted\'> typed in</span> ' +
    '<a onclick=\'dropFam("+Number(f.id.slice(1)-1)+")\'>take off</a>";}' +
    'else if(!f.ready){h+=" <a onclick=\'fillIn("+esc(JSON.stringify(f.student))+","+' +
    'esc(JSON.stringify(f.grade||""))+")\'>add their parents</a>";}' +
    'h+="</span></label>";});' +
    'h+="</div>";' +
    'if(gaps){h+="<div class=\'warn\'><b>"+gaps+" family/families cannot be written to ' +
    'yet.</b> Type the missing parent name or address against them on the Applicants ' +
    'sheet and reopen this.</div>";}' +
    'h+="<label>What happens to them</label>";' +
    'h+="<label class=\'opt\'><input type=\'radio\' name=\'how\' value=\'draft\' ' +
    'checked onchange=\'howChanged()\'><span><b>Put them in my Drafts.</b> One draft per ' +
    'family in Gmail, from your own address, for you to read over and send yourself. ' +
    'Nothing leaves until you send it.</span></label>";' +
    'h+="<label class=\'opt\'><input type=\'radio\' name=\'how\' value=\'send\' ' +
    'onchange=\'howChanged()\'><span><b>Send them from here.</b> They go straight to the ' +
    'parents.</span></label>";' +
    'h+="<label class=\'opt\' id=\'testWrap\' style=\'display:none;\'>' +
    '<input type=\'checkbox\' id=\'test\' checked onchange=\'goText()\'><span>' +
    '<b>Test first.</b> Every letter comes to you instead, each one marked as a test and ' +
    'naming the family it would really go to. Nothing reaches a parent, and nobody is ' +
    'marked as written to.</span></label>";' +
    'h+="<div id=\'whenWrap\' style=\'display:none;\'><label>When it goes out</label>' +
    '<div id=\'when\'><span class=\'muted\'>Reading your calendar...</span></div></div>";' +
    /* Every letter is a telephone call to answer, so she can take the
     * batch in handfuls rather than all at once. */
    'h+="<label class=\'opt\'><input type=\'number\' id=\'cap\' min=\'1\' ' +
    'style=\'width:64px;height:auto;font:inherit;padding:4px;border:1px solid #bbb;' +
    'border-radius:4px;\' oninput=\'capped()\'><span><b>How many go this time.</b> ' +
    'Leave it empty and every family ticked above hears from you. Put 5 in it and the ' +
    'first five do, and the rest are still here waiting when you come back.' +
    '<span id=\'capsaid\' class=\'muted\'></span></span></label>";' +
    'h+="<div style=\'margin-top:12px;\'><button id=\'go\' onclick=\'send()\'>' +
    'Put them in my Drafts</button></div>";' +
    'h+="<label style=\'margin-top:14px;\'>What one of them says</label><div id=\'peek\'>' +
    '<p class=\'muted\'>Tick a family to read their letter.</p></div>";' +
    'document.getElementById("who").innerHTML=h;' +
    'var first=typed.filter(function(f){return f.ready;})[0]||' +
    'list.filter(function(f){return f.ready&&!f.sent;})[0]||' +
    'list.filter(function(f){return f.ready;})[0];' +
    'if(first){peek(first.id);}capped();}' +

    'function howNow(){var r=document.querySelectorAll("input[name=how]");' +
    'for(var i=0;i<r.length;i++){if(r[i].checked){return r[i].value;}}return "draft";}' +
    'function howChanged(){var d=howNow()==="draft";armed=0;' +
    'document.getElementById("testWrap").style.display=d?"none":"flex";' +
    'document.getElementById("whenWrap").style.display=d?"none":"block";' +
    'document.getElementById("out").innerHTML="";' +
    'if(!d&&!window.__times){times();}goText();}' +

    /* When to send, out of her own calendar: a letter that asks a
     * parent to telephone her wants to land when she can answer. */
    'function times(){google.script.run.withSuccessHandler(drawTimes)' +
    '.withFailureHandler(function(e){document.getElementById("when").innerHTML=' +
    '"<span class=\'muted\'>Your calendar could not be read, so it can only go now. ' +
    '("+esc(e.message)+")</span>";}).api_sendTimes();}' +
    'function drawTimes(d){window.__times=d;' +
    'var h="";' +
    'if(d.waiting){h+="<div class=\'warn\'><b>"+d.waiting.families+" letter(s) are ' +
    'already waiting to go "+esc(d.waiting.words)+".</b> <button class=\'ghost\' ' +
    'onclick=\'callOff()\'>Call it off</button></div>";}' +
    'h+="<label class=\'opt\'><input type=\'radio\' name=\'whenGo\' value=\'now\' ' +
    'checked onchange=\'goText()\'><span><b>Now.</b> They go as soon as you press the ' +
    'button.</span></label>";' +
    '(d.times||[]).forEach(function(t){' +
    'h+="<label class=\'opt\'><input type=\'radio\' name=\'whenGo\' value=\'"+' +
    'esc(t.iso)+"\' onchange=\'goText()\'><span><b>"+esc(t.words)+"</b> "+esc(t.why)+' +
    '"</span></label>";});' +
    'if(!(d.times||[]).length){h+="<p class=\'muted\'>No clear run of time came back ' +
    'from "+esc(d.calendar||"your calendar")+" between "+esc(d.hours)+" over the next ' +
    'few days.</p>";}' +
    'h+="<label class=\'opt\'><input type=\'radio\' name=\'whenGo\' value=\'pick\' ' +
    'onchange=\'goText()\'><span><b>At a time I pick.</b> <input type=\'datetime-local\' ' +
    'id=\'pickWhen\' onchange=\'pickIt()\' style=\'font:inherit;padding:4px;' +
    'border:1px solid #bbb;border-radius:4px;\'></span></label>";' +
    'if(d.calendar){h+="<p class=\'muted\' style=\'margin:4px 0 0;\'>Read off "+' +
    'esc(d.calendar)+(d.titles?", plus anything on your other calendars that says "+' +
    'esc(d.titles):"")+", between "+esc(d.hours)+" only. Nothing is written to your ' +
    'calendar.</p>";}' +
    'document.getElementById("when").innerHTML=h;goText();}' +
    'function whenNow(){var r=document.querySelectorAll("input[name=whenGo]");' +
    'for(var i=0;i<r.length;i++){if(r[i].checked){return r[i].value;}}return "now";}' +
    'function pickIt(){var r=document.querySelectorAll("input[name=whenGo]");' +
    'for(var i=0;i<r.length;i++){if(r[i].value==="pick"){r[i].checked=true;}}goText();}' +
    'function goWhen(){var v=whenNow();' +
    'if(v==="pick"){return document.getElementById("pickWhen").value;}' +
    'return v==="now"?"":v;}' +
    'function goText(){var b=document.getElementById("go");if(!b)return;' +
    'if(howNow()==="draft"){b.innerHTML="Put them in my Drafts";return;}' +
    'var t=document.getElementById("test");' +
    'if(t&&t.checked){b.innerHTML="Send me a test";return;}' +
    'var when=goWhen();' +
    'if(!when){b.innerHTML="Send them";return;}' +
    'var said=(window.__times&&(window.__times.times||[]).filter(function(t){' +
    'return t.iso===when;})[0]);' +
    'b.innerHTML="Hold them until "+esc(said?said.words:when.replace("T"," "));}' +
    'function callOff(){google.script.run.withSuccessHandler(function(){' +
    'window.__times=null;times();}).withFailureHandler(fail)' +
    '.api_cancelScheduledSend();}' +
    'function tickAll(on){var b=document.querySelectorAll("input.f");' +
    'for(var i=0;i<b.length;i++){if(!b[i].disabled){b[i].checked=!!on;}}capped();}' +
    'function unwritten(){var b=document.querySelectorAll("input.f");' +
    'for(var i=0;i<b.length;i++){if(!b[i].disabled){' +
    'b[i].checked=!b[i].getAttribute("data-sent");}}capped();}' +
    'function theseGrades(){var b=document.querySelectorAll("input.f");' +
    'for(var i=0;i<b.length;i++){if(!b[i].disabled){' +
    'b[i].checked=b[i].getAttribute("data-band")==="1";}}capped();}' +

    'function peek(id){google.script.run.withSuccessHandler(function(p){' +
    'document.getElementById("peek").innerHTML="<div class=\'muted\'>Subject: "+' +
    'esc(p.subject)+"</div><pre class=\'letter\'>"+esc(p.text)+"</pre>";})' +
    '.withFailureHandler(fail).api_schedulingPreview(id,divKey(),window.__typed);}' +

    /* How many of the ticked ones this run takes, and what that leaves. */
    'function capNow(){var c=parseInt(document.getElementById("cap").value,10);' +
    'return c>0?c:0;}' +
    'function ticked(){var out=[],b=document.querySelectorAll("input.f");' +
    'for(var i=0;i<b.length;i++){if(b[i].checked){out.push(b[i].value);}}return out;}' +
    'function capped(){var all=ticked().length,c=capNow();' +
    'var said=document.getElementById("capsaid");' +
    'if(!c||c>=all){said.innerHTML=all?" All "+all+" of them.":"";}' +
    'else{said.innerHTML=" The first "+c+" of the "+all+" ticked, leaving "+(all-c)+' +
    '" for next time.";}goText();}' +
    'function send(){var ids=ticked();' +
    'if(!ids.length){fail({message:"Tick at least one family."});return;}' +
    'var cap=capNow();' +
    'if(cap&&ids.length>cap){ids=ids.slice(0,cap);}' +
    'var drafts=howNow()==="draft";' +
    'var test=!drafts&&document.getElementById("test").checked;' +
    'var when=drafts?"":goWhen();' +
    'if(!drafts&&!test&&!confirmReal(ids.length)){return;}' +
    'if(when&&!test){document.getElementById("go").disabled=true;' +
    'google.script.run.withSuccessHandler(function(r){' +
    'document.getElementById("go").disabled=false;' +
    'document.getElementById("out").innerHTML="<div class=\'free\'><b>"+ids.length+' +
    '" letter(s) will go "+esc(r.waiting?r.waiting.words:"as arranged")+".</b>' +
    '<br><span class=\'muted\'>Leave the spreadsheet be; it does not have to be open. ' +
    'Open this again to call it off.</span></div>";window.__times=null;times();})' +
    '.withFailureHandler(function(e){document.getElementById("go").disabled=false;' +
    'fail(e);}).api_scheduleScheduling(ids,divKey(),window.__typed,when);return;}' +
    'document.getElementById("go").disabled=true;' +
    'document.getElementById("out").innerHTML="<p class=\'muted\'>"+' +
    '(drafts?"Writing the drafts...":"Sending...")+"</p>";' +
    'google.script.run.withSuccessHandler(function(r){' +
    'document.getElementById("go").disabled=false;' +
    'var h="<div class=\'free\'><b>"+r.sent+" letter(s) "+(r.drafts?"waiting in your Drafts":' +
    '(r.test?"sent to you as a test":"sent"))+".</b>";' +
    'if(r.drafts){h+="<br>"+esc(r.to.join("; "))+"<br><span class=\'muted\'>Open Gmail, ' +
    'read them over and send them yourself. They are marked as drafted on the Applicants ' +
    'sheet, not as sent.</span>";}' +
    'else if(r.test){h+="<br><span class=\'muted\'>They went to "+esc(r.where)+". Nobody ' +
    'on the list has been written to, and nothing was marked. Untick Test to send them for ' +
    'real.</span>";}' +
    'else{h+="<br>"+esc(r.to.join("; "))+"<br><span class=\'muted\'>Today\'s date is now ' +
    'against each of them in Scheduling Email Sent.</span>";}' +
    'var left=ticked().length-r.sent;' +
    'if(left>0&&!r.test){h+="<br><span class=\'muted\'>"+left+" more are still ticked ' +
    'and have not been written to. Press it again when you are ready for them.</span>";}' +
    'if(r.typed&&!r.test){h+="<br><span class=\'muted\'>"+r.typed+" of them "+' +
    '(r.typed===1?"was":"were")+" typed in rather than on the Applicants sheet, so ' +
    'there is no row to mark and nothing was written down for "+' +
    '(r.typed===1?"them":"those")+".</span>";}' +
    'h+="</div>";document.getElementById("out").innerHTML=h;' +
    'if(!r.test){window.__typed=[];document.getElementById("added").innerHTML="";load();}})' +
    '.withFailureHandler(function(e){document.getElementById("go").disabled=false;fail(e);})' +
    '.api_sendScheduling(ids,test,drafts,divKey(),window.__typed);}' +

    // A dialog cannot use confirm(), so the second press is the check.
    'var armed=0;' +
    'function confirmReal(n){if(armed){armed=0;return true;}armed=1;' +
    'document.getElementById("out").innerHTML="<div class=\'warn\'><b>This goes to "+n+' +
    '" real family/families.</b><br>Press Send them again to go ahead, or tick Test ' +
    'first.</div>";return false;}' +
    'load();' +
    '<\/script>';
  dialog_(html, 'Scheduling Emails', 680, 760);
}

/**
 * The menu, which is the whole of this script's front door.
 *
 * Pasting a morning of applicants in, putting her lines on a basic info
 * sheet, putting a pile of transcripts together as one file, and the
 * scheduling letters. The applicants are read off the processed tabs in
 * this spreadsheet, so nothing here keeps a list of its own.
 */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Process and Schedule')
    .addItem('Paste Applicants In...', 'showPasteDialog')
    .addItem('Basic Info Sheets...', 'showBasicInfoDialog')
    .addItem('Combine PDFs...', 'showCombineDialog')
    .addItem('Scheduling Emails...', 'showSchedulingDialog')
    .addSeparator()
    .addItem('Make a Settings Tab', 'setUpProcessAndSchedule')
    .addToUi();
}

/**
 * A Settings tab, only if she wants one.
 *
 * Nothing needs it: every setting answers from its own default until
 * there is a tab to say otherwise. Run this to get the tab, and the
 * wording of the letters, the sender name and the lines that go on a
 * basic info sheet become hers to edit.
 */
var PROCESS_SETTINGS_ = ['Sender Display Name', 'Reply-To Email', 'Email Signature',
  'Applicants Spreadsheet Link', 'Applicants Tab 5-8', 'Applicants Tab 1-4',
  'Applicants Tab K/Pre-K', 'Calling Hours Start', 'Calling Hours End',
  'Shortest Free Run', 'Other Calendars', 'Also Busy If Title Says',
  'Basic Info Sheet Lines', 'Basic Info Sheet Size', 'Basic Info Sheets Folder',
  'Combined PDFs Folder'];

/** Only the settings this script actually reads, in her own words. */
function processSettings_() {
  return DEFAULT_SETTINGS.filter(function (d) {
    return PROCESS_SETTINGS_.indexOf(d[0]) !== -1;
  });
}

function setUpProcessAndSchedule() {
  const had = !!ss_().getSheetByName(SHEETS.SETTINGS);
  const s = sheet_(SHEETS.SETTINGS);
  const mine = processSettings_();
  if (!had) {
    s.getRange(2, 2, Math.max(mine.length, 20), 1).setNumberFormat('@');
    s.getRange(2, 1, mine.length, 2).setValues(mine);
    s.setColumnWidth(1, 240);
    s.setColumnWidth(2, 420);
  } else {
    /* Anything of this script's that is not on her tab yet is added;
     * nothing of hers is touched, and nothing about tours is brought
     * over, because none of it belongs in this spreadsheet. */
    const have = {};
    rows_(SHEETS.SETTINGS).forEach(function (r) { have[norm_(r[0])] = true; });
    const add = mine.filter(function (d) { return !have[norm_(d[0])]; });
    if (add.length) {
      const at = Math.max(s.getLastRow(), 1) + 1;
      s.getRange(at, 2, add.length, 1).setNumberFormat('@');
      s.getRange(at, 1, add.length, 2).setValues(add);
    }
  }
  clearReadCache_();
  SpreadsheetApp.getUi().alert(had ?
    'The Settings tab was already here. Anything missing has been added to it.' :
    'A Settings tab has been added. Nothing else on this spreadsheet was touched.');
}

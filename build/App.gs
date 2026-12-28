/**
 * Middle School tours: everything that decides or does something.
 *
 * A tour is usually on a Wednesday and can be on any day of the week.
 * Everything that depends on the day - which classes the routes walk
 * past, who is out of which lesson, which class a visitor is taken into
 * at the end - is read from the bell schedule for the day the tour is
 * on, not from Wednesday's.
 *
 * Pairs with Data.gs, which holds the school data and nothing else.
 * Apps Script puts both files in one shared namespace, so they can call
 * each other freely.
 *
 * The workflow this supports, start to finish:
 *   1. Type the visiting students onto Prospective Students.
 *   2. Run "Staff a Tour", or pick the day from "Staff a Tour On". It
 *      pairs each visitor with two guides, gives each pair one of that
 *      day's routes, and picks the greeters. It does NOT pick panelists
 *      - it lists who is still free so you can.
 *   3. Emails go out on their own, counted from the tour and not from a
 *      Wednesday: teachers the day before at 8:30am and the morning of
 *      at 7:45am, students the day before at noon and the morning of at
 *      7:45am.
 */

/* =========================================================
 * Configuration
 * ========================================================= */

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

/** Everything about reaching a family rather than about a tour. Kept to the right. */
var CONTACT_COLUMNS_ = ['Student Email', 'Parent 1 Name', 'Parent 1 Email',
  'Parent 2 Name', 'Parent 2 Email'];

/** Written by the script after a tour is staffed or confirmed. */
var COUNT_COLUMNS_ = ['Signed Up', 'Confirmed', 'Jobs Done'];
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

/* A child can have two parents, and the letter goes to both of them.
 * Named as on Ambassadors, which has carried a second parent all along. */
var APPLICANT_PARENTS_ = ['Parent 1 Name', 'Parent 1 Email',
  'Parent 2 Name', 'Parent 2 Email'];
HEADERS[SHEETS.APART] = ['Ambassador', 'And', 'Notes'];
HEADERS[SHEETS.TRACKER] = ['Tour Date', 'Ambassador', 'Job', 'Prospective Student(s)', 'Route',
  'Class Visit', 'Showed Up', 'Notes'];
var CLASS_VISIT_WITH_GUIDE = 'With tour guide';
HEADERS[SHEETS.JOBS] = ['Job Name', 'Description', 'Active', 'Out of Class From', 'Out of Class To'];
HEADERS[SHEETS.ELIGIBILITY] = ['Ambassador', 'Panelist', 'Lobby Greeter', 'Table Greeter', 'Tour Guide'];
HEADERS[SHEETS.TEACHERS] = ['Teacher Name', 'Initials', 'Teacher Email', 'Room / Notes'];
HEADERS[SHEETS.BELL] = ['Day', 'Grade', 'Homeroom', 'Split', 'Start', 'End',
  'What / Teacher / Room'];

/* One schedule sheet per grade, because one sheet for all four is too long
 * to read. Every row is one split group at one block, so 6B's day reads
 * straight down with nothing left blank to work out. */
var BELL_GRADES_ = ['5', '6', '7', '8'];
function bellSheet_(grade) { return SHEETS.BELL + ' ' + grade; }
BELL_GRADES_.forEach(function (g) {
  HEADERS[bellSheet_(g)] = ['Day', 'Grade', 'Homeroom', 'Split', 'Start', 'End',
    'What / Teacher / Room'];
});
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

/**
 * How long each job actually keeps somebody out of class.
 *
 * This is what a teacher wants to know, and it is not the length of the
 * period they are missing - a greeter is back well before the bell. The
 * Jobs sheet holds the real values and can be edited there; these are
 * only what a new sheet starts with.
 */
/* Hours this script set for these jobs in an earlier version. A cell
 * still holding one of them is the script's own old answer, not hers, so
 * setup may bring it up to date. Anything else on the Jobs sheet is
 * something she has decided, and is never overwritten. */
var JOB_HOURS_WAS_ = {};

var JOB_HOURS_ = {};
JOB_HOURS_[JOBS.PANELIST] = ['8:25 AM', '9:05 AM'];
JOB_HOURS_[JOBS.LOBBY] = ['8:15 AM', '8:45 AM'];
JOB_HOURS_[JOBS.TABLE] = ['8:15 AM', '8:45 AM'];
JOB_HOURS_[JOBS.GUIDE] = ['8:25 AM', '9:05 AM'];
JOB_HOURS_[JOBS.BUDDY] = ['9:05 AM', '9:25 AM'];
/* The greeting crews are downstairs before anybody else: the first
 * families are at the door at 8:15, ten minutes before the ambassadors
 * meet in the cafeteria. */
JOB_HOURS_WAS_[JOBS.LOBBY] = { from: ['8:25 AM'], to: ['9:05 AM', '8:55 AM'] };
JOB_HOURS_WAS_[JOBS.TABLE] = { from: ['8:25 AM'], to: ['9:05 AM', '8:55 AM'] };
/* Nothing for Pass Off on purpose. Being handed a family does not take
 * that student out of anything: they are sitting in their own class and
 * the family comes to them. So no teacher is told they are missing. */

var YES_NO = ['Yes', 'No'];
var SPLITS = ['A', 'B', 'C'];
var PODS = ['MMS', 'DJM', 'AOS', 'CCM', 'EEL', 'MSB', 'CJM', 'RSS'];
var GRADES = ['5', '6', '7', '8'];
// The Middle School starts at fifth. A rising fifth grader is in fourth,
// and there is no fourth grade here, so nobody below this can ever guide.
var LOWEST_GRADE_ = 5;
var HIGHEST_GRADE_ = 8;
var GENDERS = ['Female', 'Male', 'Non-binary', 'Other'];

/* Both of these are dropdowns that allow anything, so the list is a
 * starting point rather than a limit - type a value that is not on it
 * and it is kept, not rejected. */
var PRESENTING_OPTIONS = ['White presenting', 'Student of color'];

/**
 * How much of a showing an ambassador gives a family.
 *
 * This is who she would put in front of a family she especially wants to
 * land.
 */
var STRENGTH_OPTIONS = ['High', 'Medium', 'Low'];
var RACE_OPTIONS = ['White', 'African American', 'Asian'];
/* Where a family comes in from. Two letters where one would be unclear:
 * LI is Long Island, which is neither a borough nor New Jersey but is
 * where a good few of them travel from. */
var BOROUGHS = ['M', 'B', 'Q', 'X', 'S', 'J', 'LI'];
var BOROUGH_NAMES = { M: 'Manhattan', B: 'Brooklyn', Q: 'Queens', X: 'Bronx',
  S: 'Staten Island', J: 'New Jersey', LI: 'Long Island' };

/** The list as it goes in a note on the column heading. */
function boroughKey_() {
  return Object.keys(BOROUGH_NAMES).map(function (c) {
    return c + ' = ' + BOROUGH_NAMES[c];
  }).join('\n');
}

/** The class-visit choices offered for a rising 5th grader. */
function classVisitOptions_() {
  const out = [CLASS_VISIT_WITH_GUIDE];
  Object.keys(FIFTH_LANGUAGE_CLASSES_).forEach(function (k) {
    out.push('5th grade ' + FIFTH_LANGUAGE_CLASSES_[k].language);
  });
  return out;
}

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
  ['Sender Display Name', 'LREI Middle School Tours'],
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
  ['Applicants Spreadsheet Link',
    'https://docs.google.com/spreadsheets/d/' +
    '1L-HLs6A_EgMC7GJqd5aQQlkk6BXgzG6AePrsBYD0mpY/edit'],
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

var HANDLER_TEACHER_EMAILS = 'sendTeacherEmailsForNextTour';
var HANDLER_STUDENT_EMAILS = 'sendStudentEmailsForNextTour';

/* =========================================================
 * Small helpers
 * ========================================================= */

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

/** Headings that appear more than once on a sheet, which is always a trap. */
function duplicateHeaders_(name) {
  const s = sheet_(name);
  const width = Math.max(s.getLastColumn(), HEADERS[name].length);
  const row = s.getRange(1, 1, 1, width).getValues()[0];
  const seen = {};
  const dupes = [];
  row.forEach(function (cell) {
    const key = trim_(cell);
    if (!key) return;
    if (seen[key] && dupes.indexOf(key) === -1) dupes.push(key);
    seen[key] = true;
  });
  return dupes;
}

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

/** A cell from a row by column name, or '' where the sheet lacks that column. */
function cell_(row, name, header) {
  const i = optionalCol_(name, header);
  return i === -1 ? '' : row[i];
}

function col_(name, header) {
  const map = headerIndex_(name);
  if (map[header] === undefined) {
    throw new Error('The ' + name + ' sheet has no column headed "' + header + '". ' +
      'Check the spelling in row 1 - it has to match exactly.');
  }
  return map[header];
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
/* A Yes column read the way it gets typed: Yes, yes, Y, a ticked box.
 * Anything else, blank included, is a No. */
function isYes_(v) {
  const t = norm_(v);
  return t === 'yes' || t === 'y' || t === 'true' || t === 'x';
}

/**
 * 3 High, 2 Medium, 1 Low. A blank counts as Medium: not somebody she
 * has picked out, but not somebody to keep away from a family either.
 */
function strengthRank_(v) {
  const t = norm_(v);
  if (t === 'high') return 3;
  if (t === 'low') return 1;
  return 2;
}

/**
 * What the script read off the sheet for one guide, in their own words.
 *
 * Printed under every pair, so a cell that says something other than
 * what she thinks it says is visible at the moment it matters instead
 * of being noticed weeks later.
 */
function guideRead_(a) {
  return a.name + ': ' + (trim_(a.gender) || 'no gender') + ', ' +
    (trim_(a.presenting) || 'no race') + ', ' + (trim_(a.borough) || 'no borough');
}

/** A family worth putting her strongest ambassadors in front of. */
function isPriorityVisitor_(v) { return !!(v.fullPay || v.wellConnected); }

/** Why this family counts as one, in words, or '' when they do not. */
function priorityWhy_(v) {
  const why = [];
  if (v.fullPay) why.push('full pay');
  if (v.wellConnected) why.push('well connected');
  return why.join(', ');
}

function capitalize_(v) { const t = trim_(v); return t ? t.charAt(0).toUpperCase() + t.slice(1) : t; }

/** "6B", "6 B", "b" -> "B". The office writes the grade in front of it. */
function splitLetter_(v) {
  const m = /([A-Ca-c])\s*$/.exec(trim_(v));
  return m ? m[1].toUpperCase() : '';
}

function fullName_(first, last) { return (trim_(first) + ' ' + trim_(last)).trim(); }

function splitName_(full) {
  const parts = trim_(full).split(' ');
  return { first: parts.shift() || '', last: parts.join(' ') };
}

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

function toDate_(value) {
  if (value instanceof Date) return value;
  const s = trim_(value);
  if (!s) return null;
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

function sameDay_(a, b) {
  return a && b && a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function dateKey_(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' +
    String(d.getDate()).padStart(2, '0');
}

var WEEKDAYS_ = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
var MONTHS_ = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];

function longDate_(d) {
  return WEEKDAYS_[d.getDay()] + ', ' + MONTHS_[d.getMonth()] + ' ' + d.getDate();
}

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

function toast_(msg) {
  try { ss_().toast(msg, 'Middle School Tours', 6); } catch (err) { /* headless */ }
}

function alert_(msg) { SpreadsheetApp.getUi().alert(msg); }

/* =========================================================
 * First-time setup
 * ========================================================= */

function setupSpreadsheet() {
  // Only a workbook with nothing in it yet gets its tabs arranged and its
  // columns sized. Run this again later and it fills gaps without
  // touching a single thing already there.
  clearReadCache_();

  // Before anything reads a column by name, put back any heading that
  // has gone missing - otherwise every lookup below falls back to the
  // order this script expects, which may not be hers.
  const repaired = [];
  Object.keys(SHEETS).map(function (k) { return SHEETS[k]; })
    .concat(BELL_GRADES_.map(bellSheet_))
    .forEach(function (name) {
      repairHeaders_(name).forEach(function (h) { repaired.push(h + ' on ' + name); });
    });

  const before = ss_().getSheetByName(SHEETS.AMBASSADORS);
  const firstRun = !before || before.getLastRow() < 2;
  // Every sheet but the old single Bell Schedule, which the four
  // per-grade ones replace. Hers is left alone where she still has it,
  // and an empty one is never made.
  Object.keys(SHEETS).forEach(function (k) {
    if (SHEETS[k] !== SHEETS.BELL) sheet_(SHEETS[k]);
  });

  // These are added to a sheet however old it is, because they are new
  // columns rather than formatting. Nothing else about the sheet changes.
  const added = [];
  repaired.forEach(function (h) { added.push('put back the heading ' + h); });
  if (ensureColumn_(SHEETS.AMBASSADORS, 'Race (Presenting)', PRESENTING_OPTIONS)) {
    added.push('Race (Presenting) on Ambassadors');
  }
  if (ensureColumn_(SHEETS.PROSPECTIVE, 'Race', RACE_OPTIONS)) {
    added.push('Race on Prospective Students');
  }
  if (ensureColumn_(SHEETS.BUDDIES, 'Gender', GENDERS)) {
    added.push('Gender on 5th Grade Buddies');
  }
  refreshBoroughOptions_();
  if (ensureJobHourColumns_()) {
    added.push('Out of Class From/To on Jobs');
  } else {
    const hours = refreshJobHours_();
    if (hours.length) added.push(hours.join(', '));
  }
  const stops = refreshRouteStops_();
  if (stops.length) added.push(stops.join(', '));
  if (ensureRouteDayColumn_()) added.push('Day on ' + SHEETS.ROUTES);
  if (ensureColumn_(SHEETS.AMBASSADORS, 'Strength', STRENGTH_OPTIONS)) {
    added.push('Strength on Ambassadors');
  }
  if (ensureColumn_(SHEETS.AMBASSADORS, 'Can Solo', YES_NO)) {
    added.push('Can Solo on Ambassadors');
  }
  if (ensureColumn_(SHEETS.PROSPECTIVE, 'Full Pay', YES_NO)) {
    added.push('Full Pay on Prospective Students');
  }
  if (ensureColumn_(SHEETS.PROSPECTIVE, 'Well Connected', YES_NO)) {
    added.push('Well Connected on Prospective Students');
  }
  if (ensureColumn_(SHEETS.PROSPECTIVE, 'Class Visit To')) {
    added.push('Class Visit To on Prospective Students');
  }
  if (ensureColumn_(SHEETS.PROSPECTIVE, 'Pass Off', YES_NO)) {
    added.push('Pass Off on Prospective Students');
  }
  if (ensureColumn_(SHEETS.PROSPECTIVE, 'Tour With')) {
    added.push('Tour With on Prospective Students');
  }
  COUNT_COLUMNS_.forEach(function (h) {
    if (ensureColumn_(SHEETS.AMBASSADORS, h)) added.push(h + ' on Ambassadors');
  });
  if (ensureColumn_(SHEETS.TRACKER, 'Class Visit')) {
    added.push('Class Visit on Tour Tracker');
  }
  if (ensureColumn_(SHEETS.TRACKER, 'Showed Up', YES_NO)) {
    added.push('Showed Up on Tour Tracker');
  }
  if (ensureBellGrade_()) {
    added.push('Grade on Bell Schedule');
  }
  if (tidyAmbassadorColumns_()) {
    added.push('contact details moved to the right of the Ambassadors sheet');
  }
  refreshCounts_();
  clearReadCache_();               // columns just changed under it

  setupAmbassadors_();
  setupProspective_();
  sheet_(SHEETS.APPLICANTS);
  APPLICANT_PARENTS_.forEach(function (h) {
    if (ensureColumn_(SHEETS.APPLICANTS, h)) added.push(h + ' on ' + SHEETS.APPLICANTS);
  });
  setupTracker_();
  setupBuddies_();
  setupJobs_();
  setupKeepApart_();
  setupEligibility_();
  setupTeachers_();
  const toppedUp = topUpTeachers_();
  if (toppedUp) added.push(toppedUp + ' teacher initials filled in');
  const bells = setupBellSchedules_();
  if (bells.length) added.push(bells.join(', '));
  setupRoutes_();
  setupSettings_();

  if (firstRun) {
    const order = [SHEETS.PROSPECTIVE, SHEETS.APPLICANTS, SHEETS.TRACKER, SHEETS.AMBASSADORS,
        SHEETS.ELIGIBILITY,
        SHEETS.JOBS, SHEETS.APART, SHEETS.BUDDIES, SHEETS.TEACHERS, SHEETS.ROUTES,
        SHEETS.SETTINGS].concat(BELL_GRADES_.map(bellSheet_));
    order.forEach(function (name, i) {
      const s = ss_().getSheetByName(name);
      if (s) ss_().setActiveSheet(s).moveActiveSheet(i + 1);
    });
    ss_().setActiveSheet(ss_().getSheetByName(SHEETS.PROSPECTIVE));
  }

  alert_((bells.length ? 'New tabs, at the right-hand end of the row: ' +
      bells.join(', ') + '.\n\n' : '') +
    (added.length ? 'Added: ' + added.join(', ') + '.\n\n' : '') +
    (firstRun ? 'Setup complete.' :
    'Setup checked over. Everything already there was left exactly as it was - ' +
    'no columns resized, no formatting changed.') + '\n\n' +
    'Three things to fill in before anything can send:\n\n' +
    '1. Ambassadors - the 31 names are there. Add Homeroom, Split, Grade, ' +
    'Advisor, Borough, Gender and Student Email.\n' +
    '2. Teachers - the names and initials are there. Add each email address. ' +
    'Nothing emails a teacher without one.\n' +
    '3. Settings - check the sender name and reply-to.\n\n' +
    'Then type your visitors onto Prospective Students and run ' +
    '"Staff a Tour".');
}

function setupAmbassadors_() {
  const s = sheet_(SHEETS.AMBASSADORS);
  const h = HEADERS[SHEETS.AMBASSADORS];
  const fresh = s.getLastRow() < 2;
  if (fresh) {
    const rows = AMBASSADOR_NAMES_.map(function (n) {
      const p = splitName_(n);
      const row = blankRow_(SHEETS.AMBASSADORS);
      row[col_(SHEETS.AMBASSADORS, 'First Name')] = p.first;
      row[col_(SHEETS.AMBASSADORS, 'Last Name')] = p.last;
      row[col_(SHEETS.AMBASSADORS, 'Active')] = 'Yes';
      return row;
    });
    s.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
  }
  if (!fresh) return;   // an existing sheet keeps its own formatting
  const last = Math.max(s.getLastRow(), 2);
  dropdown_(s, last, col_(SHEETS.AMBASSADORS, 'Homeroom') + 1, PODS);
  dropdown_(s, last, col_(SHEETS.AMBASSADORS, 'Split') + 1, SPLITS);
  dropdown_(s, last, col_(SHEETS.AMBASSADORS, 'Grade') + 1, GRADES);
  dropdown_(s, last, col_(SHEETS.AMBASSADORS, 'Gender') + 1, GENDERS, true);
  dropdown_(s, last, col_(SHEETS.AMBASSADORS, 'Borough') + 1, BOROUGHS);
  dropdown_(s, last, col_(SHEETS.AMBASSADORS, 'Strength') + 1, STRENGTH_OPTIONS, true);
  dropdown_(s, last, col_(SHEETS.AMBASSADORS, 'Can Solo') + 1, YES_NO, true);
  dropdown_(s, last, col_(SHEETS.AMBASSADORS, 'Active') + 1, YES_NO);

  note_(s, SHEETS.AMBASSADORS, 'Split',
    'A, B or C - the group the office lists them in (5A, 6C and so on: just the letter).\n\n' +
    'This is what decides which class they are missing. Half the week runs in ' +
    'split groups and half in homeroom groups, and the two do not line up, so ' +
    'their homeroom alone gives the wrong teacher for more than half of them.');
  note_(s, SHEETS.AMBASSADORS, 'Homeroom',
    'MMS, DJM, AOS, CCM, EEL, MSB, CJM or RSS.\n' +
    'Used for the periods that run in homeroom groups rather than split groups.');
  note_(s, SHEETS.AMBASSADORS, 'Advisor',
    'First name as the office writes it - Carrie, Chantilly, Mo. ' +
    'They get the "your advisee is out" email, so the name must match the ' +
    'Teachers sheet.');
  note_(s, SHEETS.AMBASSADORS, 'Borough', boroughKey_());
  note_(s, SHEETS.AMBASSADORS, 'Race (Presenting)',
    'WP or SOC is fine - so are W, White, White presenting, POC and ' +
    'Student of color. They all read correctly.\n\n' +
    'Anything filled in that is not white presenting counts as a student ' +
    'of color. Blank means they are left out of the balancing.');
  note_(s, SHEETS.AMBASSADORS, 'Strength',
    'How good a showing this one gives a family. High means put them in front of ' +
    'anyone. A visitor marked Full Pay or Well Connected is given High guides first, ' +
    'where the grade and gender rules still allow it. Leave it blank and they are ' +
    'treated as Medium.');
  note_(s, SHEETS.AMBASSADORS, 'Can Solo',
    'Yes means this one is steady enough to walk a family round on their own.\n\n'
    + 'Everybody is paired up first. Only when there is nobody left to pair them with '
    + 'does a Yes here let them take the family by themselves, and the tour is marked '
    + 'so you can see it happened. Blank or No means they are never sent out alone.');
  note_(s, SHEETS.AMBASSADORS, 'Student Email',
    'Their lrei.org address. Without it they never get told they are on duty.');
  s.autoResizeColumns(1, h.length);
}

function setupProspective_() {
  const s = sheet_(SHEETS.PROSPECTIVE);
  const h = HEADERS[SHEETS.PROSPECTIVE];
  if (s.getLastRow() > 1) return;
  const last = Math.max(s.getLastRow(), 2);
  dropdown_(s, last, col_(SHEETS.PROSPECTIVE, 'Grade') + 1, GRADES, true);
  dropdown_(s, last, col_(SHEETS.PROSPECTIVE, 'Gender') + 1, GENDERS, true);
  dropdown_(s, last, col_(SHEETS.PROSPECTIVE, 'Borough') + 1, BOROUGHS, true);
  dropdown_(s, last, col_(SHEETS.PROSPECTIVE, 'Full Pay') + 1, YES_NO, true);
  dropdown_(s, last, col_(SHEETS.PROSPECTIVE, 'Well Connected') + 1, YES_NO, true);
  s.getRange(2, col_(SHEETS.PROSPECTIVE, 'Tour Date') + 1, Math.max(last - 1, 200), 1)
    .setNumberFormat('yyyy-mm-dd');
  note_(s, SHEETS.PROSPECTIVE, 'Tour Date', 'The day they are visiting.');
  note_(s, SHEETS.PROSPECTIVE, 'Class Visit To',
    'Filled in by the script: who walks this family into class at the end, ' +
    'the class it is, and the teacher whose room that is.\n\n' +
    'Type a different ambassador\'s name here and they take the family ' +
    'instead. That is the last word, over anything the script worked out.\n\n' +
    '"Your pick: " in front means you chose this one yourself, in the ' +
    'staffing dialog or in this column, and the script leaves it alone. ' +
    'Two names mean both of them walk the family down together.');
  note_(s, SHEETS.PROSPECTIVE, 'Pass Off',
    'Yes where the family is handed to somebody who was not guiding them, ' +
    'so the guide goes back to their own class at the door.\n\n' +
    'Written by the script from whoever is in Class Visit To. It is what ' +
    'the route sheets and the teacher emails are built from.');
  note_(s, SHEETS.PROSPECTIVE, 'Grade',
    'The grade they are APPLYING FOR, not the one they are in now.\n' +
    'A student applying for 7th is in 6th at the moment, so they get one ' +
    'guide in 6th and one in 7th. Rising 5th graders get two 6th graders, ' +
    'since there is no grade below that here.');
  dropdown_(s, last, col_(SHEETS.PROSPECTIVE, 'Class Visit') + 1, classVisitOptions_(), true);
  note_(s, SHEETS.PROSPECTIVE, 'Class Visit',
    'Where this visitor spends the end of the morning.\n\n' +
    'Leave blank or choose "' + CLASS_VISIT_WITH_GUIDE + '" and they go to class ' +
    'with one of their guides, as usual.\n\n' +
    'For a rising 5th grader you can instead pick one of the 5th grade ' +
    'language classes. A 5th grader from that class collects them from the ' +
    'guides and walks them to ' + endPlace_() + ' at the end.');
  note_(s, SHEETS.PROSPECTIVE, 'Tour With',
    'To send two visiting students round together, on one pair of guides, ' +
    'put the other one\'s name here. Either row will do: naming them on one ' +
    'is enough, and naming each other on both is fine too.\n\n' +
    'They share the guides and the route. Everything else stays each ' +
    'student\'s own, the class visit included, so you can still send one of ' +
    'them to a different class at the end.\n\n' +
    'Leave it blank and they go round on their own, which is the usual way.');
  note_(s, SHEETS.PROSPECTIVE, 'Full Pay',
    'Yes on either this or Well Connected and their guides are picked from the ' +
    'High Strength ambassadors first. It never overrides the grade, gender or ' +
    'race rules - it only decides who is chosen among the ones who already fit.');
  note_(s, SHEETS.PROSPECTIVE, 'Race',
    'WP or SOC is fine, so are White, African American, Asian and the rest.\n\n' +
    'A visitor who is a student of color is given one guide who is too, and ' +
    'one who is white presenting. No pair is two students of color unless ' +
    'there is no other way to fill it.');
  note_(s, SHEETS.PROSPECTIVE, 'Class Buddy', 'Filled in by Staff a Tour - do not type here.');
  note_(s, SHEETS.PROSPECTIVE, 'Route', 'Filled in by Staff a Tour - do not type here.');
  note_(s, SHEETS.PROSPECTIVE, 'Tour Guides', 'Filled in by Staff a Tour - do not type here.');
  s.autoResizeColumns(1, h.length);
}

function setupTracker_() {
  const s = sheet_(SHEETS.TRACKER);
  if (s.getLastRow() > 1) return;
  const last = Math.max(s.getLastRow(), 2);
  s.getRange(2, col_(SHEETS.TRACKER, 'Tour Date') + 1, Math.max(last - 1, 200), 1)
    .setNumberFormat('yyyy-mm-dd');
  note_(s, SHEETS.TRACKER, 'Prospective Student(s)',
    'Who this ambassador guided. Blank for greeters and panelists.');
  note_(s, SHEETS.TRACKER, 'Class Visit',
    'Where this row\'s family goes at the end, written by the script.\n\n' +
    'A guide reads "Takes them to Math in M311" or, where the family is ' +
    'handed to somebody else, "PASS OFF to Jane Moss". That student has a ' +
    'row of their own saying "Given Robin Visitor in Math in M311".');
  note_(s, SHEETS.TRACKER, 'Job',
    'Staffing writes the guides and greeters. Add panelists here yourself - ' +
    'type the row and they are counted like any other job.');
  s.autoResizeColumns(1, HEADERS[SHEETS.TRACKER].length);
}

/**
 * The 5th graders who can host a visiting student in their own class.
 *
 * Fifth grade rotates through the three languages roughly every four
 * weeks, so this sheet is meant to be edited: when the rotation turns
 * over, change the Language column and the visits follow it.
 */
function setupBuddies_() {
  const s = sheet_(SHEETS.BUDDIES);
  const fresh = s.getLastRow() < 2;
  if (fresh) {
    const rows = FIFTH_LANGUAGE_STUDENTS_.map(function (st) {
      const c = FIFTH_LANGUAGE_CLASSES_[st.lang] || {};
      return [st.name, '', c.language || '', c.teacher || '', c.room || '', st.canHost ? 'Yes' : 'No'];
    });
    s.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
  }
  if (!fresh) return;
  const last = Math.max(s.getLastRow(), 2);
  dropdown_(s, last, col_(SHEETS.BUDDIES, 'Gender') + 1, GENDERS, true);
  note_(s, SHEETS.BUDDIES, 'Gender',
    'A visiting girl is offered a girl to sit with, and a boy a boy, wherever ' +
    'the class has one free. It is a preference, not a rule - a class with ' +
    'nobody of that gender still hosts rather than turning the visitor away, ' +
    'and the preview says when that happened.');
  dropdown_(s, last, col_(SHEETS.BUDDIES, 'Language') + 1,
    Object.keys(FIFTH_LANGUAGE_CLASSES_).map(function (k) { return FIFTH_LANGUAGE_CLASSES_[k].language; }), true);
  dropdown_(s, last, col_(SHEETS.BUDDIES, 'Can Host a Visitor') + 1, YES_NO);
  note_(s, SHEETS.BUDDIES, 'Language',
    'Fifth grade rotates through all three languages, so this changes every ' +
    'few weeks. Update it here when the rotation turns over and the class ' +
    'visits follow - the Teacher and Room should change with it.');
  note_(s, SHEETS.BUDDIES, 'Can Host a Visitor',
    'Yes means this student can have a visiting student join them in class. ' +
    'They collect the visitor from the tour guides and walk them to ' +
    endPlace_() + ' at the end.');
  s.autoResizeColumns(1, HEADERS[SHEETS.BUDDIES].length);
}

function setupJobs_() {
  const s = sheet_(SHEETS.JOBS);
  const fresh = s.getLastRow() < 2;
  if (!fresh) return;
  const rows = [
    [JOBS.PANELIST, 'Speaks on the student panel. Chosen by hand, not by the staffing command.', 'Yes'],
    [JOBS.LOBBY, 'Greets visiting families as they arrive in the lobby. Covered by ' +
      'two of the panelists, who are downstairs from 8:25 anyway.', 'Yes'],
    [JOBS.TABLE, 'Staffs the welcome and sign-in table.', 'Yes'],
    [JOBS.GUIDE, 'Walks a prospective student round the building on a set route.', 'Yes'],
    [JOBS.BUDDY, 'A 5th grader hosting a visiting student in their own class after the tour.', 'Yes'],
    [JOBS.PASSOFF, 'Given a visiting student at the end of a tour they did not guide, ' +
      'and takes them to ' + endPlace_() + ' at the end.', 'Yes']
  ].map(function (r) {
    const hours = JOB_HOURS_[r[0]] || ['', ''];
    return r.concat([hours[0], hours[1]]);
  });
  s.getRange(2, 4, rows.length, 2).setNumberFormat('@');
  s.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
  dropdown_(s, Math.max(s.getLastRow(), 2), 3, YES_NO);
  note_(s, SHEETS.JOBS, 'Out of Class From',
    'When this job takes somebody out of class, and when they are back. This is what ' +
    'the teacher email says - not the length of the period they are missing.');
  s.autoResizeColumns(1, 5);
}

/**
 * The out-of-class window for each job, from the Jobs sheet, falling
 * back to the defaults where a cell is blank or the sheet predates the
 * columns.
 */
function jobHours_() {
  return cached_('jobHours', function () {
    const N = SHEETS.JOBS;
    const out = {};
    Object.keys(JOB_HOURS_).forEach(function (j) {
      out[norm_(j)] = { from: JOB_HOURS_[j][0], to: JOB_HOURS_[j][1] };
    });
    rows_(N).forEach(function (r) {
      const job = trim_(r[col_(N, 'Job Name')]);
      if (!job) return;
      const from = timeCell_(cell_(r, N, 'Out of Class From'));
      const to = timeCell_(cell_(r, N, 'Out of Class To'));
      if (!from && !to) return;
      const have = out[norm_(job)] || { from: '', to: '' };
      out[norm_(job)] = { from: from || have.from, to: to || have.to };
    });
    return out;
  });
}

/** A time cell, however Sheets chose to store it. */
function timeCell_(v) {
  if (v instanceof Date) return timeLabel_(v.getHours() * 60 + v.getMinutes());
  return trim_(v);
}

/** The whole time somebody is away, across every job they are doing. */
function awayMinutes_(jobNames) {
  const hours = jobHours_();
  let from = null;
  let to = null;
  jobNames.forEach(function (j) {
    const h = hours[norm_(j)];
    if (!h) return;
    const a = toMinutes_(h.from);
    const b = toMinutes_(h.to);
    if (a != null && (from === null || a < from)) from = a;
    if (b != null && (to === null || b > to)) to = b;
  });
  if (from === null || to === null) return null;
  return { from: from, to: to };
}

function awayWindow_(jobNames) {
  const w = awayMinutes_(jobNames);
  return w ? timeLabel_(w.from) + ' - ' + timeLabel_(w.to) : '';
}

/**
 * Every ambassador has a row on Eligibility, new ones included.
 *
 * She adds a name to the Ambassadors sheet and expects it to turn up
 * here, so this runs at the start of staffing as well as at setup.
 * Rows already there are never touched: a No she has set stays set.
 */
/**
 * Pairs who are never put together: not in one guide pair, not on one
 * greeting crew.
 *
 * First names are enough, because that is how she thinks of them and
 * how she typed the list. A name is matched against the Ambassadors
 * sheet at the moment of staffing, so new ambassadors are covered
 * without anything here changing.
 *
 * Panelists are exempt: she picks those herself.
 */
var KEEP_APART_SEED_ = [
  ['Laura', 'Oscar'],
  ['Mika', 'Emma'],
  ['Logan', 'Kayla'],
  ['Logan', 'Margo'],
  ['Margo', 'Kayla'],
  ['Sanai', 'Logan'],
  ['Sanai', 'Margo'],
  ['Reagan', 'Afia'],
  ['Reagan', 'Ama'],
  ['Ama', 'Afia'],
  ['Michelle', 'Reagan'],
  ['Michelle', 'Afia'],
  ['Michelle', 'Ama']
];

function setupKeepApart_() {
  const s = sheet_(SHEETS.APART);
  if (s.getLastRow() > 1) return;
  const rows = KEEP_APART_SEED_.map(function (p) { return [p[0], p[1], '']; });
  s.getRange(2, 1, rows.length, 3).setValues(rows);
  note_(s, SHEETS.APART, 'Ambassador',
    'Two ambassadors who are never put together: never the same pair of tour guides, ' +
    'never the same greeting crew. They can both work on the same tour, as long as ' +
    'they are not side by side - two of them may guide, with different families. ' +
    'First names are enough unless two ambassadors share one, in which case write ' +
    'the full name. Panelists are not affected, since you pick those by hand.');
  s.autoResizeColumns(1, 3);
}

/**
 * The list, with each name resolved to somebody on the Ambassadors
 * sheet. A name that matches nobody, or matches two people, is reported
 * rather than guessed at.
 */
function keepApart_() {
  return cached_('keepApart', function () {
    const N = SHEETS.APART;
    const people = ambassadors_();
    const byFull = {};
    const byFirst = {};
    people.forEach(function (a) {
      byFull[norm_(a.name)] = a.name;
      // "Afia" has to find Afia-Kusiwaa Twumasi, so a double first name
      // is indexed whole and in pieces.
      const first = norm_(a.name.split(' ')[0]);
      const keys = [first].concat(first.split('-'));
      keys.forEach(function (k) {
        if (!k) return;
        const list = byFirst[k] = byFirst[k] || [];
        if (list.indexOf(a.name) === -1) list.push(a.name);
      });
    });

    const pairs = [];
    const unknown = [];
    const ambiguous = [];
    const resolve = function (raw) {
      const key = norm_(raw);
      if (!key) return '';
      if (byFull[key]) return byFull[key];
      const hits = byFirst[key] || [];
      if (hits.length === 1) return hits[0];
      if (hits.length > 1) {
        if (ambiguous.indexOf(trim_(raw)) === -1) ambiguous.push(trim_(raw));
        return '';
      }
      if (unknown.indexOf(trim_(raw)) === -1) unknown.push(trim_(raw));
      return '';
    };

    rows_(N).forEach(function (r) {
      const a = resolve(r[col_(N, 'Ambassador')]);
      const b = resolve(r[col_(N, 'And')]);
      if (!a || !b || norm_(a) === norm_(b)) return;
      pairs.push([a, b]);
    });

    const apart = {};
    pairs.forEach(function (p) {
      apart[norm_(p[0]) + '|' + norm_(p[1])] = true;
      apart[norm_(p[1]) + '|' + norm_(p[0])] = true;
    });
    return { apart: apart, pairs: pairs, unknown: unknown, ambiguous: ambiguous };
  });
}

/**
 * Where a visiting family is taken at the end and left with her.
 *
 * One place, read from Settings, so the emails, the locker slips, the
 * route sheets and the tracker notes cannot drift apart from each other
 * or from where she is actually standing at 9:25.
 */
function endPlace_() {
  return setting_('Visitors End In', 'the co-lab');
}

/** True if these two are on the list. */
function keptApart_(a, b) {
  return keepApart_().apart[norm_(a) + '|' + norm_(b)] === true;
}

/**
 * True if giving this person this job would put them on a crew with
 * somebody they are kept apart from.
 *
 * Crews work as a group, so this looks at everyone already given that
 * job. Guides are handled separately, pair by pair: two of them may
 * both guide, as long as they are not guiding the same family.
 * Panelists are never checked.
 */
function apartClash_(name, job, used) {
  if (job === JOBS.PANELIST) return false;
  const list = keepApart_().apart;
  if (!Object.keys(list).length) return false;
  return Object.keys(used).some(function (other) {
    return used[other] === job && keptApart_(name, other);
  });
}

function setupEligibility_() {
  const s = sheet_(SHEETS.ELIGIBILITY);
  const h = HEADERS[SHEETS.ELIGIBILITY];
  const fresh = s.getLastRow() < 2;
  const A = SHEETS.AMBASSADORS;
  const names = rows_(A)
    .map(function (r) {
      return fullName_(r[col_(A, 'First Name')], r[col_(A, 'Last Name')]);
    })
    .filter(function (n) { return n !== ''; });
  const existing = {};
  rows_(SHEETS.ELIGIBILITY).forEach(function (r, i) { existing[norm_(r[0])] = i + 2; });
  const add = [];
  names.forEach(function (n) {
    if (existing[norm_(n)]) return;
    existing[norm_(n)] = true;          // a name twice on the sheet gets one row
    add.push(n);
  });
  if (add.length) {
    const start = s.getLastRow() + 1;
    s.getRange(start, 1, add.length, h.length).setValues(add.map(function (n) {
      return [n, 'Yes', 'Yes', 'Yes', 'Yes'];
    }));
    // No dropdown call here: the validation laid down at setup already
    // covers 200 rows, and re-applying it would tread on anything she
    // has set by hand since.
    delete READ_CACHE_.eligibility;
  }
  if (!fresh) return;
  const last = Math.max(s.getLastRow(), 2);
  for (let c = 2; c <= h.length; c++) dropdown_(s, last, c, YES_NO);
  note_(s, SHEETS.ELIGIBILITY, 'Ambassador',
    'One row per ambassador, refreshed whenever you run setup or staffing. ' +
    'Set a job to No and they are never offered for it.');
  s.autoResizeColumns(1, h.length);
}

/**
 * Initials learned since her Teachers sheet was made.
 *
 * Only ever adds: a set of initials she has typed is never replaced,
 * and a teacher already on the sheet keeps their row, their email and
 * their note. Without this, every initial we work out together would
 * have to be retyped by hand.
 */
function topUpTeachers_() {
  const N = SHEETS.TEACHERS;
  const s = sheet_(N);
  if (s.getLastRow() < 2) return 0;
  const iCol = col_(N, 'Initials');
  const nCol = col_(N, 'Teacher Name');
  const data = rows_(N);
  const at = {};
  data.forEach(function (r, i) {
    const name = trim_(r[nCol]);
    if (name) at[norm_(name)] = i;
  });

  const known = {};
  Object.keys(TEACHER_INITIALS_).forEach(function (n) { known[n] = TEACHER_INITIALS_[n]; });
  EXTRA_TEACHERS_.forEach(function (t) { if (!known[t.name]) known[t.name] = t.initials; });

  const column = data.map(function (r) { return [r[iCol]]; });
  const add = [];
  let changed = 0;
  Object.keys(known).forEach(function (name) {
    const want = String(known[name]).split(',').map(trim_).filter(Boolean);
    const i = at[norm_(name)];
    if (i === undefined) {
      add.push([name, known[name], '', 'Added when the schedule was checked.']);
      return;
    }
    const have = String(column[i][0]).split(',').map(trim_).filter(Boolean);
    const missing = want.filter(function (code) {
      return !have.some(function (x) { return norm_(x) === norm_(code); });
    });
    if (!missing.length) return;
    column[i] = [have.concat(missing).join(', ')];
    changed++;
  });

  if (changed) s.getRange(2, iCol + 1, column.length, 1).setValues(column);
  if (add.length) {
    s.getRange(s.getLastRow() + 1, 1, add.length, add[0].length).setValues(add);
  }
  if (changed || add.length) clearReadCache_();
  return changed + add.length;
}

function setupTeachers_() {
  const s = sheet_(SHEETS.TEACHERS);
  const h = HEADERS[SHEETS.TEACHERS];
  const fresh = s.getLastRow() < 2;
  if (fresh) {
    const seen = {};
    const rows = [];
    Object.keys(TEACHER_INITIALS_).forEach(function (name) {
      seen[name] = true;
      rows.push([name, TEACHER_INITIALS_[name], '', 'From the 2026-27 schedule.']);
    });
    EXTRA_TEACHERS_.forEach(function (t) {
      if (!seen[t.name]) { seen[t.name] = true; rows.push([t.name, t.initials, '', t.note]); }
    });
    // Some advisors teach nothing that appears in the schedule grid, so they
    // carry no initials. They still need a row, or their advisees' advisor
    // can never be emailed.
    const advisors = {};
    MS_ROSTER_.forEach(function (st) { if (st.advisor) advisors[st.advisor] = true; });
    Object.keys(advisors).sort().forEach(function (name) {
      if (!seen[name]) {
        seen[name] = true;
        rows.push([name, '', '', 'Advisor. Teaches nothing that shows on the schedule, so no initials.']);
      }
    });
    s.getRange(2, 1, rows.length, h.length).setValues(rows);
  }
  if (!fresh) return;
  note_(s, SHEETS.TEACHERS, 'Initials',
    'How this teacher appears on the Bell Schedule (CB, LH, SdB). The World ' +
    'Language teachers and Art are keyed by room instead - those blocks print ' +
    'no initials at all, so the room is the only handle.\n' +
    'Several sets of initials for one person: separate with commas.');
  note_(s, SHEETS.TEACHERS, 'Teacher Email',
    'Required. A teacher with no address here is reported back to you instead ' +
    'of being emailed, so nobody is silently missed.');
  s.autoResizeColumns(1, h.length);
}

/** A time cell, however it is stored, written back as 8:15. */
function clockText_(v) {
  if (v instanceof Date) {
    return v.getHours() + ':' + ('0' + v.getMinutes()).slice(-2);
  }
  return trim_(v);
}

/**
 * Every block on the timetable before it is split into groups:
 * day -> homeroom -> [{split, start, end, what}], the split letter blank
 * where the whole homeroom goes together.
 *
 * Her own Bell Schedule sheet is read first where she still has one, so
 * corrections made there are carried into the per-grade sheets. Failing
 * that it comes from the copy in Data.gs.
 */
function bellSource_() {
  const out = {};
  const add = function (day, pod, split, start, end, what) {
    if (!day || !pod || !trim_(what)) return;
    if (!out[day]) out[day] = {};
    if (!out[day][pod]) out[day][pod] = [];
    out[day][pod].push({ split: split, start: start, end: end, what: what });
  };
  const old = ss_().getSheetByName(SHEETS.BELL);
  if (old && old.getLastRow() > 1) {
    const N = SHEETS.BELL;
    rows_(N).forEach(function (r) {
      const what = trim_(r[col_(N, 'What / Teacher / Room')]);
      add(trim_(r[col_(N, 'Day')]), trim_(r[col_(N, 'Homeroom')]).toUpperCase(),
        splitLetter_(r[col_(N, 'Split')]) || splitLetterOf_(what),
        clockText_(r[col_(N, 'Start')]), clockText_(r[col_(N, 'End')]), what);
    });
    return out;
  }
  SCHEDULE_DAYS_.forEach(function (day) {
    PODS.forEach(function (pod) {
      (BELL_SCHEDULE_[day][pod] || []).forEach(function (e) {
        add(day, pod, splitLetterOf_(e[2]), e[0], e[1], e[2]);
      });
    });
  });
  return out;
}

/** The split letters a grade actually runs, off its own blocks. */
function bellLetters_(grade, src) {
  const pods = GRADE_PODS_[grade] || [];
  const letters = [];
  SCHEDULE_DAYS_.forEach(function (day) {
    pods.forEach(function (pod) {
      (((src[day] || {})[pod]) || []).forEach(function (b) {
        const L = splitLetter_(b.split);
        if (L && letters.indexOf(L) === -1) letters.push(L);
      });
    });
  });
  return letters.sort();
}

/**
 * One grade's sheet: a row for every split group at every block, so a
 * student's day reads straight down with nothing left blank.
 *
 * A student's day is the blocks their own homeroom attends together plus
 * the blocks their split letter attends. The lettered ones are printed
 * under whichever homeroom column the school chose, but they belong to
 * the whole grade, so they are repeated under each homeroom here: 6A in
 * AOS does the same Math A as 6A in DJM.
 */
function bellRowsFor_(grade, src) {
  const pods = GRADE_PODS_[grade] || [];
  if (!pods.length) return [];
  const letters = bellLetters_(grade, src);
  const groups = letters.length ? letters : [''];

  const rows = [];
  pods.forEach(function (pod) {
    groups.forEach(function (letter) {
      SCHEDULE_DAYS_.forEach(function (day) {
        const mine = [];
        (((src[day] || {})[pod]) || []).forEach(function (b) {
          if (!splitLetter_(b.split)) mine.push(b);
        });
        if (letter) {
          pods.forEach(function (other) {
            (((src[day] || {})[other]) || []).forEach(function (b) {
              if (splitLetter_(b.split) === letter) mine.push(b);
            });
          });
        }
        mine.sort(function (a, b) {
          const x = toMinutes_(a.start), y = toMinutes_(b.start);
          return (x == null ? 0 : x) - (y == null ? 0 : y);
        });
        mine.forEach(function (b) {
          rows.push([day, grade, pod, letter, b.start, b.end, b.what]);
        });
      });
    });
  });
  return rows;
}

/** Builds any per-grade schedule sheet that is not there yet. */
function setupBellSchedules_() {
  const src = bellSource_();
  const made = [];
  const built = [];
  BELL_GRADES_.forEach(function (g) {
    const name = bellSheet_(g);
    const s = sheet_(name);
    if (s.getLastRow() > 1) return;              // hers already: left alone
    const rows = bellRowsFor_(g, src);
    if (!rows.length) return;
    const width = HEADERS[name].length;
    // Plain text, so 8:15 stays 8:15 instead of becoming a date.
    s.getRange(2, col_(name, 'Start') + 1, rows.length, 2).setNumberFormat('@');
    s.getRange(2, 1, rows.length, width).setValues(rows);
    note_(s, name, 'Split',
      'Which split group this row is for. Filter Homeroom and Split to one ' +
      'student\'s pair of letters and the whole week reads down the sheet in order.\n\n' +
      'A block the whole homeroom attends together is written out once for each ' +
      'group, so nothing is ever blank. Correcting one of those means correcting ' +
      'the same row under each letter.');
    note_(s, name, 'Homeroom',
      'The student\'s own homeroom. Blocks taught in split groups run across the ' +
      'whole grade, so they appear under every homeroom in it.');
    note_(s, name, 'What / Teacher / Room',
      'Read off the 2026-27 schedule. Correct anything here and the lookups ' +
      'follow this sheet, not the code.');
    s.setColumnWidth(col_(name, 'What / Teacher / Room') + 1, 420);
    s.autoResizeColumns(1, 6);
    made.push(name);
    built.push(s);
  });

  // Google puts a new tab at the end of the strip, which on a workbook
  // with a dozen of them is off the right-hand edge and looks like
  // nothing happened. Put them together in grade order and leave her
  // looking at the first one.
  if (built.length) {
    const total = ss_().getSheets().length;
    built.forEach(function (s, i) {
      ss_().setActiveSheet(s).moveActiveSheet(total - built.length + i + 1);
    });
    ss_().setActiveSheet(built[0]);
  }
  return made;
}

/**
 * Takes the Co-Lab off the routes on her own Tour Routes sheet.
 *
 * The itinerary is seeded once and never written again, because she
 * edits it: changing it in the script does nothing to a sheet that
 * already has rows. So those lines are taken out, and only those lines.
 * Everything else in the cell is left exactly as she has it, and a stop
 * cannot come back, because this is looked at every time.
 *
 * Two stops go. The Co-Lab, which is where the morning ends rather than
 * somewhere they walk through. And Choices, which a worked-out route for
 * a day put on: it is the students' own project period, there is nothing
 * for a family to watch, and she does not take them in.
 *
 * The last line of every route is the end of the morning, and that is
 * still the co-lab: a line that names the old place is brought up to
 * date from Visitors End In at the same time.
 */
function refreshRouteStops_() {
  const N = SHEETS.ROUTES;
  const col = col_(N, 'Itinerary');
  if (col === -1) return [];
  const s = sheet_(N);
  const said = [];
  const ends = endPlace_();
  rows_(N).forEach(function (r, i) {
    const was = String(r[col] || '');
    if (!was) return;
    const kept = [];
    let dropped = 0;
    let choices = 0;
    was.split('\n').forEach(function (line) {
      // A stop is a time and a place. Only the Co-Lab's own line goes.
      if (/^\s*\d{1,2}:\d{2}\s*-?\s*co-?\s?lab\b\s*$/i.test(line)) {
        dropped++;
        return;
      }
      /* A Choices stop, in the shape a worked-out route writes it: the
       * time, the grade, the word, and the room. */
      if (/^\s*\d{1,2}:\d{2}\s+(?:\d+(?:st|nd|rd|th)\s+Grade\s+)?Choices\b/i.test(line)) {
        choices++;
        return;
      }
      kept.push(line);
    });
    let text = kept.join('\n');
    /* Where the morning ends, which is not where it used to end. Only
     * the last line is touched, and only where it still says the old
     * place, so a sentence she has written herself is left alone. */
    const moved = text.replace(
      /(Bring visitors? down to )(?:the )?cafeteria\b/i,
      '$1' + ends);
    const endMoved = moved !== text;
    if (endMoved) text = moved;
    if (!dropped && !choices && !endMoved) return;
    s.getRange(i + 2, col + 1).setValue(text);
    const dcol = optionalCol_(N, 'Day');
    const route = (trim_(r[col_(N, 'Route')]) || String(i + 1)) +
      (dcol === -1 ? '' : ' (' + (trim_(r[dcol]) || 'Wednesday') + ')');
    if (dropped) {
      said.push('the Co-Lab stop came off route ' + route);
    }
    if (choices) {
      said.push('Choices came off route ' + route);
    }
    if (endMoved) {
      said.push('route ' + route + ' now ends in ' + ends);
    }
  });
  // What was read a moment ago is now a run behind the sheet itself.
  if (said.length) clearReadCache_();
  return said;
}

function setupRoutes_() {
  const s = sheet_(SHEETS.ROUTES);
  if (s.getLastRow() > 1) return;
  {
    /* The seven she has always had, which are Wednesday's: they walk
     * past the classes that are on at a quarter to nine on a Wednesday.
     * Another day's routes are worked out from the bell schedule when
     * she first staffs a tour on it. */
    const rows = TOUR_ROUTES_.map(function (r) {
      return [r.route, r.direction, r.humanities, r.language, r.itinerary, 'Wednesday'];
    });
    s.getRange(2, 1, rows.length, 6).setValues(rows);
    s.getRange(2, 5, rows.length, 1).setWrap(true).setVerticalAlignment('top');
    s.setRowHeights(2, rows.length, 180);
    s.setColumnWidth(5, 520);
    dropdown_(s, Math.max(s.getLastRow(), 2), 6, SCHEDULE_DAYS_, true);
  }
  s.autoResizeColumns(1, 4);
}

/* =========================================================
 * Tour routes for any day of the week
 *
 * The seven routes she has always had are Wednesday's: they walk past
 * the classes that are on at a quarter to nine on a Wednesday. A tour on
 * a Tuesday passes different rooms, so that day's routes are worked out
 * from the bell schedule the same way she builds them by hand.
 *
 * The floors, as she describes them: the room number says which one. A
 * room starting with 3 is the top floor, 2 the second, 1 the first, and
 * the lobby floor is the places with no room number of their own - the
 * library, the auditorium, the co-lab and the board by the front desk.
 * Bottom-Up starts in the lobby and climbs. Top-Down starts at the top
 * and comes down.
 *
 * A day that already has rows on her Tour Routes sheet is left exactly
 * as it is. The sheet wins, as it does everywhere else, so an itinerary
 * she has edited is never written over, and Wednesday's seven are hers.
 * ========================================================= */

/* The stops that are not a class and are on the route whatever the day:
 * the two downstairs, which fill the walk while the school is still in
 * homeroom, and the Learning Center, which sits between the science lab
 * and the maths room upstairs. */
var ROUTE_FIXED_STOPS_ = [
  { label: 'Library', floor: 0, order: 10 },
  { label: 'Sports Bulletin Board (next to front desk, talk about sports)',
    floor: 0, order: 20 },
  { label: 'Learning Center', floor: 3, order: 307.5 }
];

/* Blocks that are not a stop whatever room they are in. Choices is the
 * students' own project period: there is nothing for a visiting family
 * to watch, and she does not take them in. */
var ROUTE_SKIP_SUBJECTS_ = ['choices'];

/* Rooms the school calls something other than their number. */
var ROUTE_ROOM_NAMES_ = { 'M306': 'Art', 'M307': 'Main Science Lab' };

/* What the guides talk about at a stop, beside saying where they are. */
var ROUTE_ROOM_NOTES_ = { 'M307': ' - talk about robotics' };

/* Something the whole middle school is at together rather than a
 * lesson: the Monday meeting. A tour walking at that hour has no class
 * to look into and no class to take the visitors to at the end, so it
 * shows them the rooms and takes them to the meeting instead. */
var MEETING_RE_ = /MS Meeting|Assembly|Town Hall/i;

/**
 * What the whole school is at between two times, or nothing.
 *
 * Only where every homeroom is at the same thing and none of them has a
 * lesson: that is the difference between the Monday meeting, which a
 * visitor can be taken to, and one grade being at something of its own.
 */
function wholeSchoolAt_(dateVal, startMin, endMin) {
  const day = WEEKDAYS_[dateVal.getDay()];
  const sched = (bellSchedule_().byDay || {})[day];
  if (!sched) return '';
  let said = '';
  let every = true;
  PODS.forEach(function (pod) {
    if (!every) return;
    const blocks = (sched[pod] || []).filter(function (b) {
      const s = toMinutes_(b.start);
      const e = toMinutes_(b.end);
      return s != null && e != null && s < endMin && startMin < e;
    });
    const meeting = blocks.filter(function (b) { return MEETING_RE_.test(b.what); })[0];
    const lesson = blocks.filter(function (b) { return !NON_CLASS_RE_.test(b.what); })[0];
    if (!blocks.length || !meeting || lesson) { every = false; return; }
    const what = cleanBlock_(meeting.what);
    if (!said) said = what;
    else if (norm_(said) !== norm_(what)) every = false;
  });
  return every ? said : '';
}

/** The floor a room is on, or null for somewhere a tour does not walk. */
function routeFloorOf_(room) {
  const m = /^M(\d)\d\d$/.exec(trim_(room));
  return m ? Number(m[1]) : null;
}

/** Where a room sorts on its own floor: by its number. */
function routeOrderOf_(room) {
  const m = /^M(\d\d\d)$/.exec(trim_(room));
  return m ? Number(m[1]) : 999;
}

/** 8:32, written the way the routes on her sheet are written. */
function routeClock_(mins) {
  let h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  if (h > 12) h -= 12;
  if (h === 0) h = 12;
  return h + ':' + String(m).padStart(2, '0');
}

/**
 * A teacher's first name from the initials on the schedule.
 *
 * The routes name a teacher where a class is taught in two rooms at
 * once, because that is the only way to tell the two stops apart:
 * "7th Grade Humanities - Elizabeth (M107)". First names, as she writes
 * them, from the script's own list, and from her Teachers sheet for
 * anybody the script does not know.
 */
function routeTeacherFirstName_(initials) {
  const want = trim_(initials).toUpperCase();
  if (!want) return '';
  let out = '';
  Object.keys(TEACHER_INITIALS_).forEach(function (name) {
    String(TEACHER_INITIALS_[name]).split(',').forEach(function (part) {
      if (!out && trim_(part).toUpperCase() === want) out = name;
    });
  });
  if (out) return out;
  const hit = teachersByInitials_()[want];
  return hit ? trim_(String(hit.name).split(' ')[0]) : '';
}

/**
 * The classes a tour could walk past on a given day, as stops.
 *
 * Everything on the bell schedule that is on while the guides are
 * walking, happens in a room in this building, and is a class somebody
 * could be shown. Homeroom, lunch, recess and the Monday meeting are
 * not; neither is PE in the gym, or an elective that scatters a grade
 * over six rooms at once.
 *
 * The sections of one class are one stop, not several: the two 7th grade
 * Humanities rooms, the three 6th grade ones, the three world language
 * rooms. A route takes one room from each, which is what gives the seven
 * routes something different to see. Where there is more than one room
 * to choose between, the stop names the teacher, because the room on its
 * own does not say which class it is.
 */
/**
 * The classes on while a tour walks on one day, gathered a room at a
 * time: what it is, who teaches it, and which grade is in it.
 *
 * The sections of one class come back together, so the seven routes can
 * each take a different room out of it.
 */
function routeClassesOn_(day, groups, byKey, seenRoom) {
  const byDay = (bellSchedule_().byDay || {})[day];
  if (!byDay) return groups;
  const startMin = toMinutes_(setting_('Tour Start Time', '8:30'));
  const endMin = toMinutes_(setting_('Class Visit Handoff Time', '9:06'));
  if (startMin == null || endMin == null) return groups;
  PODS.forEach(function (pod) {
    (byDay[pod] || []).forEach(function (b) {
      if (NON_CLASS_RE_.test(b.what)) return;
      const what = cleanBlock_(b.what);
      if (!what || isOpenChoice_(what)) return;
      const s = toMinutes_(b.start);
      const e = toMinutes_(b.end);
      if (s == null || e == null || !(s < endMin && startMin < e)) return;
      const rooms = roomsIn_(what).filter(function (r) {
        return routeFloorOf_(r) !== null;
      });
      if (!rooms.length) return;
      const grade = POD_GRADE_[pod] || '';
      const subject = trim_(classLabel_(what).replace(/\s+in\s+\S[\s\S]*$/, '')) || 'Class';
      if (ROUTE_SKIP_SUBJECTS_.indexOf(norm_(subject)) !== -1) return;
      const key = (grade || '?') + '|' + norm_(subject);
      if (!byKey[key]) {
        byKey[key] = { grade: grade, subject: subject, what: what, rooms: [] };
        groups.push(byKey[key]);
      }
      const initials = initialsIn_(what);
      rooms.forEach(function (room, i) {
        if (seenRoom[room]) return;
        seenRoom[room] = true;
        byKey[key].rooms.push({ room: room, who: routeTeacherFirstName_(initials[i] || '') });
      });
    });
  });
  return groups;
}

/**
 * The rooms her own routes already walk through, in the order she has
 * them, for a day that has to be built without a class to go on.
 *
 * Read off the Tour Routes sheet rather than listed here, so a stop she
 * has added or taken off is on the quiet day's route too. Wednesday's
 * are asked for first, since those are the seven she has always had;
 * any other day with routes will do if Wednesday has none.
 */
function usualRouteRooms_(skipDay) {
  const out = [];
  const seen = {};
  const look = ['Wednesday'].concat(SCHEDULE_DAYS_);
  look.forEach(function (day) {
    if (out.length || norm_(day) === norm_(skipDay)) return;
    const mine = routesForDay_(day);
    mine.numbers.forEach(function (n) {
      String(mine.byNumber[n].itinerary).split('\n').forEach(function (line) {
        (trim_(line).match(/\bM\d{3}\b/g) || []).forEach(function (room) {
          if (seen[room]) return;
          seen[room] = true;
          out.push(room);
        });
      });
    });
  });
  return out;
}

function dayRouteStops_(day) {
  const groups = [];
  const byKey = {};
  const seenRoom = {};
  routeClassesOn_(day, groups, byKey, seenRoom);

  /* A day with no class on at all while the tour walks, which is a
   * Monday: the whole school is in its meeting. The walk is still the
   * walk she knows, so it goes to the same rooms it always goes to, and
   * each one is named for the class that is usually in it, taken from
   * the rest of the week. The rooms are empty that morning and the
   * guides talk them through instead, which the first line says.
   *
   * Which rooms those are is hers, not the script's: they are read off
   * the routes already on her Tour Routes sheet. */
  let usual = [];
  if (!groups.length) {
    SCHEDULE_DAYS_.forEach(function (other) {
      if (norm_(other) === norm_(day)) return;
      routeClassesOn_(other, groups, byKey, seenRoom);
    });
    usual = usualRouteRooms_(day);
    if (usual.length) {
      const want = {};
      usual.forEach(function (r) { want[r] = true; });
      groups.forEach(function (g) {
        g.rooms = g.rooms.filter(function (r) { return want[r.room]; });
      });
      const kept = groups.filter(function (g) { return g.rooms.length; });
      groups.length = 0;
      kept.forEach(function (g) { groups.push(g); });
    }
  }

  groups.forEach(function (g) {
    /* Humanities always names its teacher: every grade has two or three
     * sections of it and she says whose room it is. Anything else names
     * one only where the stop is a choice of rooms. */
    const named = g.rooms.length > 1 || /^hum/i.test(g.subject);
    g.stops = g.rooms.map(function (r) {
      const language = LANGUAGE_ROOMS_[r.room];
      const isLanguage = !!language && new RegExp('\\b' + language + '\\b').test(g.what);
      let label;
      if (isLanguage) {
        label = language + ' (' + r.room + ') - talk about world languages';
      } else if (ROUTE_ROOM_NAMES_[r.room]) {
        label = ROUTE_ROOM_NAMES_[r.room] + ' (' + r.room + ')' +
          (ROUTE_ROOM_NOTES_[r.room] || '');
      } else {
        label = (g.grade ? g.grade + 'th Grade ' : '') + g.subject +
          (named && r.who ? ' - ' + r.who : '') + ' (' + r.room + ')' +
          (ROUTE_ROOM_NOTES_[r.room] || '');
      }
      return {
        label: label, room: r.room, floor: routeFloorOf_(r.room),
        order: routeOrderOf_(r.room),
        language: isLanguage ? language : '',
        humanities: /^hum/i.test(g.subject) && g.rooms.length > 1 ?
          (r.who || r.room) + ' (' + r.room + ')' : ''
      };
    });
  });

  /* A room her routes always walk through that no class fills at that
   * hour on any day of the week, which is what the world language
   * rooms are: the stop is the room, and the guides say what happens
   * in it. The language rooms are one stop between them, so the seven
   * routes still take a different door each. Only reached on a day
   * built without classes, since `usual` is empty otherwise. */
  const taken = {};
  groups.forEach(function (g) {
    g.stops.forEach(function (s) { taken[s.room] = true; });
  });
  const languages = [];
  usual.forEach(function (room) {
    if (taken[room]) return;
    const language = LANGUAGE_ROOMS_[room];
    const named = language ?
      language + ' (' + room + ') - talk about world languages' :
      (ROUTE_ROOM_NAMES_[room] ? ROUTE_ROOM_NAMES_[room] + ' (' + room + ')' +
        (ROUTE_ROOM_NOTES_[room] || '') : '');
    if (!named) return;
    const stop = {
      label: named, room: room, floor: routeFloorOf_(room),
      order: routeOrderOf_(room), language: language || '', humanities: ''
    };
    if (language) languages.push(stop);
    else groups.push({ grade: '', subject: named, what: named, stops: [stop] });
  });
  if (languages.length) {
    groups.push({ grade: '', subject: 'World Language',
      what: 'World Language', stops: languages });
  }

  return groups.filter(function (g) { return g.stops.length; });
}

/**
 * The seven routes for a day, worked out from that day's classes.
 *
 * Odd numbers go Bottom-Up and even numbers Top-Down, as hers do, and
 * each one takes a different room where a class is taught in two. The
 * times are spread evenly between when they leave the cafeteria and when
 * the visitors go to class, which is what the last two lines are about.
 */
function generateDayRoutes_(day) {
  const groups = dayRouteStops_(day);
  const startMin = toMinutes_(setting_('Tour Start Time', '8:30'));
  const handMin = toMinutes_(setting_('Class Visit Handoff Time', '9:06'));
  const endMin = toMinutes_(setting_('Tour End Time', '9:25'));
  if (startMin == null || handMin == null) return [];
  const waitFor = setting_('Wait For', 'Maren');
  const ends = endPlace_();
  /* Where the visitors go when the walking is over. A class, normally.
   * On a morning when the whole school is together it is that instead,
   * and the line says so rather than sending them to a class that is
   * not sitting. */
  const meeting = wholeSchoolAt_(toDate_(nextWeekday_(day)), handMin,
    endMin == null ? handMin + 19 : endMin);
  const howMany = TOUR_ROUTES_.length;
  const out = [];
  for (let i = 0; i < howMany; i++) {
    const up = i % 2 === 0;
    const picked = groups.map(function (g) { return g.stops[i % g.stops.length]; });
    const stops = picked.concat(ROUTE_FIXED_STOPS_);
    stops.sort(function (a, b) {
      if (a.floor !== b.floor) return up ? a.floor - b.floor : b.floor - a.floor;
      if (a.order !== b.order) return up ? a.order - b.order : b.order - a.order;
      return a.label < b.label ? -1 : 1;
    });
    const first = startMin + 2;
    const last = handMin - 3;
    const gap = stops.length > 1 ?
      Math.max(2, Math.floor((last - first) / (stops.length - 1))) : 0;
    const lines = [routeClock_(startMin) + ' Leave cafeteria to start tour' +
      (meeting ? ' - the whole school is at ' + meeting + ' this morning, so the ' +
        'rooms are empty: tell them what happens in each one' : '')];
    stops.forEach(function (stop, k) {
      lines.push(routeClock_(Math.min(first + k * gap, handMin - 1)) + ' ' + stop.label);
    });
    lines.push(routeClock_(handMin) + ' Bring visitors to ' +
      (meeting || 'class') + ' - Bring the clock and tour route with you.');
    if (endMin != null) {
      lines.push(routeClock_(endMin) + ' Bring visitor down to ' + ends +
        ' (wait with them for ' + waitFor + ' and parents to get back downstairs)');
    }
    /* The two columns beside the route: whose Humanities room this one
     * goes into, and which language room. Empty where the day has
     * neither on while the tour walks, which is most days. */
    const humanities = picked.filter(function (s) { return s.humanities; })
      .map(function (s) { return s.humanities; });
    const language = picked.filter(function (s) { return s.language; })
      .map(function (s) { return s.language; });
    out.push({
      day: day, route: String(i + 1), direction: up ? 'Bottom-Up' : 'Top-Down',
      humanities: humanities.join(', '), language: language.join(', '),
      itinerary: lines.join('\n')
    });
  }
  return out;
}

/**
 * The Day column on her Tour Routes sheet, and what it says about the
 * routes that were already there.
 *
 * Everything on that sheet before today is a Wednesday route, so that is
 * what the column is filled in with. A blank is read as Wednesday too,
 * so a row she adds without picking a day still works.
 */
function ensureRouteDayColumn_() {
  const N = SHEETS.ROUTES;
  const made = ensureColumn_(N, 'Day', SCHEDULE_DAYS_);
  const at = optionalCol_(N, 'Day');
  if (at === -1) return made;
  const s = sheet_(N);
  let filled = 0;
  rows_(N).forEach(function (r, i) {
    if (!trim_(r[col_(N, 'Route')])) return;
    if (trim_(r[at])) return;
    s.getRange(i + 2, at + 1).setValue('Wednesday');
    filled++;
  });
  if (made || filled) clearReadCache_();
  return made;
}

/**
 * Routes for a day that has none, written onto her sheet.
 *
 * Called by everything that needs a route rather than by setup alone,
 * so a tour on a Tuesday has its routes the moment she staffs it and
 * nothing has to be run first. It only ever adds: a day with rows is
 * left alone, and Wednesday's seven are hers for good.
 */
/**
 * What the whole middle school is at while a tour walks on a weekday,
 * or '' if they are all in their own classes, which is every day but
 * Monday.
 */
function quietMorningAt_(day) {
  const walkFrom = toMinutes_(setting_('Tour Start Time', '8:30'));
  const walkTo = toMinutes_(setting_('Class Visit Handoff Time', '9:06'));
  if (walkFrom == null || walkTo == null) return '';
  return wholeSchoolAt_(toDate_(nextWeekday_(day)), walkFrom, walkTo);
}

/**
 * A route the script itself wrote before it knew to name the classes
 * that are usually in the rooms.
 *
 * Two ways to tell: a stop that is a room with no class on it at all
 * ("Humanities room (M107)"), or a first line that does not say why the
 * rooms are empty, which every quiet morning's route says now. Both are
 * the script's own words, so there is nothing of hers to lose.
 */
function staleQuietRoute_(text) {
  const t = String(text || '');
  if (/^\d{1,2}:\d\d (?:Humanities|World Language|Art|Math|Science|Learning) ?room \(M\d\d\d\)\s*$/m
      .test(t)) {
    return true;
  }
  return /^\d{1,2}:\d\d Leave cafeteria to start tour\s*$/m.test(t);
}

function ensureDayRoutes_(day) {
  if (SCHEDULE_DAYS_.indexOf(day) === -1) return [];
  ensureRouteDayColumn_();
  const N = SHEETS.ROUTES;
  const at = optionalCol_(N, 'Day');
  if (at === -1) return [];
  const have = [];
  const atRoute = {};
  rows_(N).forEach(function (r, i) {
    const no = trim_(r[col_(N, 'Route')]);
    if (!no) return;
    if (norm_(trim_(r[at]) || 'Wednesday') !== norm_(day)) return;
    const h = { row: i + 2, no: no, itinerary: String(r[col_(N, 'Itinerary')] || '') };
    have.push(h);
    if (!atRoute[no]) atRoute[no] = h;
  });
  /* Routes already on her sheet are hers and are left alone, with one
   * exception: a quiet morning's route that is the script's own older
   * answer, from before it knew to name the classes that are usually in
   * the rooms. Those are worked out again, in the rows they are already
   * in, and a row she has touched herself is not one of them. Her
   * Wednesday routes are never a quiet morning, so they are never
   * touched. */
  const quiet = !!quietMorningAt_(day);
  const stale = quiet && have.some(function (h) {
    return staleQuietRoute_(h.itinerary);
  });
  if (have.length && !stale) return [];
  const made = generateDayRoutes_(day);
  if (!made.length) return [];
  const s = sheet_(N);
  const width = Math.max(s.getLastColumn(), HEADERS[N].length);
  const rows = made.map(function (r) {
    const row = blankRow_(N);
    row[col_(N, 'Route')] = r.route;
    row[col_(N, 'Direction')] = r.direction;
    row[col_(N, 'Humanities Teacher')] = r.humanities;
    row[col_(N, 'Language')] = r.language;
    row[col_(N, 'Itinerary')] = r.itinerary;
    row[at] = r.day;
    return row;
  });
  /* Route 3 is written back into the row route 3 is already in, so
   * anything she keeps beside it stays where she put it, and a route
   * the sheet does not have yet is added at the bottom. */
  let done = 0;
  const fresh = [];
  rows.forEach(function (row, i) {
    const mine = atRoute[made[i].route];
    if (!mine) { fresh.push(row); return; }
    if (!staleQuietRoute_(mine.itinerary)) return;
    s.getRange(mine.row, 1, 1, width).setValues([row]);
    s.getRange(mine.row, col_(N, 'Itinerary') + 1).setWrap(true)
      .setVerticalAlignment('top');
    done++;
  });
  if (fresh.length) {
    const start = Math.max(s.getLastRow(), 1) + 1;
    s.getRange(start, 1, fresh.length, width).setValues(fresh);
    s.getRange(start, col_(N, 'Itinerary') + 1, fresh.length, 1)
      .setWrap(true).setVerticalAlignment('top');
    s.setRowHeights(start, fresh.length, 180);
  }
  if (!done && !fresh.length) return [];
  clearReadCache_();
  const said = done ?
    done + ' tour route' + (done === 1 ? '' : 's') + ' for ' + day +
      ' worked out again on ' + SHEETS.ROUTES +
      ', with the classes that are usually in each room' +
      (fresh.length ? ' and ' + fresh.length + ' added' : '') :
    fresh.length + ' tour routes worked out for ' + day +
      ' and added to ' + SHEETS.ROUTES;
  /* Monday morning is the whole middle school in its meeting, so there
   * is no class to walk past at tour time. The routes still walk the
   * same places in the same order, each stop named for the class that
   * is usually in that room, and she should know that is what they
   * are. */
  const meeting = quietMorningAt_(day);
  if (meeting) {
    return [said + ' - the whole school is at ' + meeting + ' while the tour walks ' +
      'that day, so the rooms are empty and each stop is named for the class ' +
      'that is usually in it'];
  }
  return [said];
}

/** The routes on her sheet for one day: the numbers, and each itinerary. */
function routesForDay_(day) {
  const N = SHEETS.ROUTES;
  const at = optionalCol_(N, 'Day');
  const numbers = [];
  const byNumber = {};
  rows_(N).forEach(function (r) {
    const no = trim_(r[col_(N, 'Route')]);
    if (!no) return;
    // A row with no day on it is one of Wednesday's, which is all the
    // sheet held before there were other days on it.
    const mine = at === -1 ? 'Wednesday' : (trim_(r[at]) || 'Wednesday');
    if (norm_(mine) !== norm_(day)) return;
    if (byNumber[no]) return;
    byNumber[no] = { direction: trim_(r[col_(N, 'Direction')]),
      itinerary: String(r[col_(N, 'Itinerary')] || '') };
    numbers.push(no);
  });
  return { numbers: numbers, byNumber: byNumber };
}

/**
 * The routes for a tour date, worked out first if that day has none.
 *
 * A date that is not a school day - she has run a tour on one - has no
 * schedule to build from, so Wednesday's routes stand in rather than
 * leaving every guide without one.
 */
function routesForDate_(dateVal) {
  const day = WEEKDAYS_[dateVal.getDay()];
  ensureDayRoutes_(day);
  /* And a stop that should not be on a route comes off it here too, not
   * only in setup: she should not have to run anything for a route sheet
   * to stop sending them to Choices. Only a line this script wrote is
   * touched, so an itinerary of her own is left exactly as it is. */
  refreshRouteStops_();
  const mine = routesForDay_(day);
  if (mine.numbers.length) return mine;
  return norm_(day) === norm_('Wednesday') ? mine : routesForDay_('Wednesday');
}

/**
 * Settings added since her sheet was made, put on the end of it.
 *
 * Only ever adds. A value she has changed is left exactly as it is, and
 * the order of what is already there does not move. Without this a new
 * setting works off its default and she can never see it, let alone
 * change it.
 */
/**
 * The old name for a setting, renamed in place on her own sheet.
 *
 * It was called Max Visitors Per Class, which read like a limit and was
 * never one: nothing was refused or moved because of it. The number is
 * hers and is kept; only the name changes, so the Settings sheet says
 * what it really does.
 */
var SETTING_RENAMES_ = [
  { from: 'Max Visitors Per Class', to: 'Warn Above Visitors Per Class' }
];

function refreshSettingNames_() {
  const s = sheet_(SHEETS.SETTINGS);
  if (s.getLastRow() < 2) return [];
  const said = [];
  SETTING_RENAMES_.forEach(function (r) {
    const rows = s.getRange(2, 1, s.getLastRow() - 1, 2).getValues();
    let at = -1;
    let already = false;
    rows.forEach(function (row, i) {
      if (norm_(row[0]) === norm_(r.from)) at = i + 2;
      if (norm_(row[0]) === norm_(r.to)) already = true;
    });
    if (at === -1) return;
    if (already) {
      // Both there: the new one is the one being read, so the old row is
      // only something to be puzzled by.
      s.deleteRow(at);
    } else {
      s.getRange(at, 1).setValue(r.to);
    }
    said.push(r.from + ' is now called ' + r.to);
  });
  if (said.length) clearReadCache_();
  return said;
}

function ensureSettings_() {
  const s = sheet_(SHEETS.SETTINGS);
  if (s.getLastRow() < 2) return 0;
  const have = {};
  s.getRange(2, 1, s.getLastRow() - 1, 1).getValues().forEach(function (r) {
    have[norm_(r[0])] = true;
  });
  const add = DEFAULT_SETTINGS.filter(function (d) { return !have[norm_(d[0])]; });
  if (!add.length) return 0;
  const at = s.getLastRow() + 1;
  s.getRange(at, 2, add.length, 1).setNumberFormat('@');
  s.getRange(at, 1, add.length, 2).setValues(add);
  return add.length;
}

function setupSettings_() {
  const s = sheet_(SHEETS.SETTINGS);
  if (s.getLastRow() > 1) { refreshSettingNames_(); ensureSettings_(); return; }
  // Plain text, or Sheets reads "6 and 6" style values as dates and the
  // grades come back as a day and a year.
  s.getRange(2, 2, Math.max(DEFAULT_SETTINGS.length, 200), 1).setNumberFormat('@');
  s.getRange(2, 1, DEFAULT_SETTINGS.length, 2).setValues(DEFAULT_SETTINGS);
  note_(s, SHEETS.SETTINGS, 'Value',

    'Reply-To Email: leave blank and replies come back to whoever sends. ' +
    'Set it to an admissions address to collect replies there instead.\n\n' +
    'Guide Grades for Rising N: which grade each of a visitor\'s guides comes ' +
    'from, one per guide, written as "6 and 7".\n\n' +
    'A rising 5th grader gets two 6th graders - they are in 4th now, and there ' +
    'is no 4th grade here, so nothing below 5th is ever asked for whatever ' +
    'this says.');
  s.autoResizeColumns(1, 2);
}

/**
 * Makes sure a sheet has a column, adding it on the end if it does not.
 *
 * Only ever adds: an existing column is left exactly where it is, and
 * nothing else on the sheet is touched. The new header copies the
 * formatting of the one beside it so it matches the rest of the row.
 */
/**
 * The two out-of-class columns on a Jobs sheet that was made before
 * they existed, filled in for the jobs we know about. Anything she has
 * added herself is left blank for her to fill.
 */
/**
 * Contact details to the right of everything about tours.
 *
 * moveColumns carries the values, the formatting and the validation
 * with them, so nothing is retyped and nothing is lost. It runs only
 * when a column is not already where it belongs, so running setup
 * again does nothing.
 */
function tidyAmbassadorColumns_() {
  const N = SHEETS.AMBASSADORS;
  const s = sheet_(N);
  let moved = 0;
  CONTACT_COLUMNS_.forEach(function (header) {
    const width = s.getLastColumn();
    const at = optionalCol_(N, header);
    if (at === -1) return;
    if (at + 1 === width) return;            // already the rightmost
    s.moveColumns(s.getRange(1, at + 1, 1, 1), width + 1);
    delete HEADER_CACHE_[N];
    moved++;
  });
  if (moved) clearReadCache_();
  return moved;
}

/**
 * The three count columns, written from the Tour Tracker.
 *
 * Signed Up is everything she has given them, which is the number to
 * look at before a tour. Confirmed is what she has since ticked off,
 * which is the one that counts afterwards. Jobs Done breaks the
 * confirmed ones out by job.
 */
function refreshCounts_() {
  const N = SHEETS.AMBASSADORS;
  const s = sheet_(N);
  const data = rows_(N);
  if (!data.length) return 0;
  const cols = COUNT_COLUMNS_.map(function (h) { return optionalCol_(N, h); });
  if (cols.some(function (c) { return c === -1; })) return 0;

  delete READ_CACHE_.jobHistory;
  const hist = jobHistory_();
  const first = Math.min.apply(null, cols);
  const last = Math.max.apply(null, cols);
  const width = last - first + 1;
  const block = data.map(function (r) {
    const name = fullName_(r[col_(N, 'First Name')], r[col_(N, 'Last Name')]);
    const h = hist[norm_(name)] || { signedUp: 0, confirmed: 0, byJobDone: {} };
    const row = [];
    for (let i = 0; i < width; i++) row.push(r[first + i]);
    row[cols[0] - first] = h.signedUp;
    row[cols[1] - first] = h.confirmed;
    row[cols[2] - first] = jobBreakdown_(h.byJobDone);
    return row;
  });
  s.getRange(2, first + 1, block.length, width).setValues(block);
  return block.length;
}

/** The Grade column on a Bell Schedule made before it existed. */
function ensureBellGrade_() {
  const N = SHEETS.BELL;
  // Only where she still has that sheet. A fresh spreadsheet gets the
  // per-grade sheets instead, and no empty one of these.
  const had = ss_().getSheetByName(N);
  if (!had || had.getLastRow() < 2) return false;
  if (!ensureColumn_(N, 'Grade')) return false;
  const s = sheet_(N);
  const at = col_(N, 'Grade');
  const data = rows_(N);
  if (data.length) {
    s.getRange(2, at + 1, data.length, 1).setValues(data.map(function (r) {
      return [POD_GRADE_[trim_(r[col_(N, 'Homeroom')])] || ''];
    }));
  }
  clearReadCache_();
  return true;
}

/**
 * Brings the Jobs sheet's hours up to date where they still hold an
 * answer this script gave in an older version.
 *
 * The sheet wins over the script, which is what lets her change a job's
 * hours herself. That also means changing them here does nothing on its
 * own: her sheet keeps saying what it said. So a cell still holding a
 * value this script used to write is updated, and a cell holding
 * anything else, including a time she has typed, is left alone. A job she
 * has added herself is not touched at all.
 */
function refreshJobHours_() {
  const N = SHEETS.JOBS;
  // optionalCol_, not col_: a sheet made before those columns existed
  // has nothing to bring up to date, and asking must not throw. This is
  // called from everything that prints or sends now, not only setup.
  if (optionalCol_(N, 'Out of Class From') === -1 ||
      optionalCol_(N, 'Out of Class To') === -1) return [];
  const s = sheet_(N);
  const fromCol = col_(N, 'Out of Class From') + 1;
  const toCol = col_(N, 'Out of Class To') + 1;
  const said = [];
  rows_(N).forEach(function (r, i) {
    const job = trim_(r[col_(N, 'Job Name')]);
    const now = JOB_HOURS_[job];
    if (!now) return;
    const was = JOB_HOURS_WAS_[job] || {};
    const check = [
      { at: fromCol, has: timeCell_(cell_(r, N, 'Out of Class From')),
        want: now[0], old: was.from || [] },
      { at: toCol, has: timeCell_(cell_(r, N, 'Out of Class To')),
        want: now[1], old: was.to || [] }
    ];
    check.forEach(function (c) {
      if (norm_(c.has) === norm_(c.want)) return;
      if (c.has && c.old.map(norm_).indexOf(norm_(c.has)) === -1) return;
      s.getRange(i + 2, c.at).setNumberFormat('@');
      s.getRange(i + 2, c.at).setValue(c.want);
      said.push(job + ' ' + (c.at === fromCol ? 'starts' : 'finishes') + ' at ' + c.want);
    });
  });
  // The cached read of this sheet is now a run behind the sheet itself,
  // and the hours are read again a moment later to build the thing that
  // asked for them.
  if (said.length) clearReadCache_();
  return said;
}

/**
 * The borough list, put back on both sheets.
 *
 * A dropdown made before a code was added still offers the old list, so a
 * code typed anyway sits there under a warning triangle. The list is the
 * script's rather than hers, so setup puts the current one back. Only the
 * dropdown and the note on the heading are touched, never a value.
 */
function refreshBoroughOptions_() {
  [SHEETS.AMBASSADORS, SHEETS.PROSPECTIVE].forEach(function (name) {
    const sheet = ss_().getSheetByName(name);
    if (!sheet || col_(name, 'Borough') === -1) return;
    dropdown_(sheet, Math.max(sheet.getLastRow(), 2), col_(name, 'Borough') + 1, BOROUGHS,
      name === SHEETS.PROSPECTIVE);
    note_(sheet, name, 'Borough', boroughKey_());
  });
}

function ensureJobHourColumns_() {
  const N = SHEETS.JOBS;
  const a = ensureColumn_(N, 'Out of Class From');
  const b = ensureColumn_(N, 'Out of Class To');
  if (!a && !b) return false;
  const s = sheet_(N);
  const from = col_(N, 'Out of Class From') + 1;
  const to = col_(N, 'Out of Class To') + 1;
  const data = rows_(N);
  if (data.length) {
    s.getRange(2, from, data.length, 1).setNumberFormat('@');
    s.getRange(2, to, data.length, 1).setNumberFormat('@');
  }
  data.forEach(function (r, i) {
    const hours = JOB_HOURS_[trim_(r[col_(N, 'Job Name')])];
    if (!hours) return;
    if (a) s.getRange(i + 2, from).setValue(hours[0]);
    if (b) s.getRange(i + 2, to).setValue(hours[1]);
  });
  return true;
}

/**
 * Puts back a heading that has gone missing from row 1.
 *
 * A sheet whose headings are blank still holds every row of data, but
 * nothing can be read from it, because every lookup here goes by the
 * name in row 1. The data is fine and only the labels are gone, so the
 * labels come back.
 *
 * It only ever fills a blank cell, and only with a heading that is not
 * already somewhere else in the row, in the order this script uses. A
 * heading she has renamed herself is never touched.
 */
function repairHeaders_(name) {
  const want = HEADERS[name];
  if (!want) return [];
  const s = ss_().getSheetByName(name);
  if (!s) return [];
  const width = Math.max(s.getLastColumn(), want.length);
  const row = s.getRange(1, 1, 1, width).getValues()[0];

  const present = {};
  row.forEach(function (cell) {
    const key = trim_(cell);
    if (key) present[norm_(key)] = true;
  });
  // A heading she has renamed to one of the names this script also
  // answers to - "Date" for "Tour Date" - is already there.
  const missing = want.filter(function (h) {
    if (present[norm_(h)]) return false;
    const alts = HEADER_ALIASES_[h] || [];
    return !alts.some(function (alt) { return present[norm_(alt)]; });
  });
  if (!missing.length) return [];

  const blanks = [];
  row.forEach(function (cell, i) { if (!trim_(cell)) blanks.push(i); });
  if (!blanks.length) return [];

  // A row with nothing in it at all is the standard set, in order.
  // A row with gaps takes the missing names into those gaps, in order.
  const fixed = [];
  const howMany = Math.min(blanks.length, missing.length);
  for (let i = 0; i < howMany; i++) {
    s.getRange(1, blanks[i] + 1).setValue(missing[i]);
    fixed.push(missing[i]);
  }
  if (fixed.length) {
    s.getRange(1, 1, 1, width).setFontWeight('bold')
      .setBackground('#a8322a').setFontColor('#ffffff');
    delete HEADER_CACHE_[name];
    clearReadCache_();
  }
  return fixed;
}

function ensureColumn_(name, header, options) {
  const s = sheet_(name);
  if (headerIndex_(name)[header] !== undefined) return false;
  const at = Math.max(s.getLastColumn(), 1) + 1;
  s.getRange(1, at).setValue(header);
  try {
    s.getRange(1, at - 1).copyFormatToRange(s, at, at, 1, 1);
  } catch (err) {
    // A sheet with nothing to copy from is fine; the header still lands.
  }
  delete HEADER_CACHE_[name];
  if (options) dropdown_(s, Math.max(s.getLastRow(), 2), at, options, true);
  return true;
}

function dropdown_(sheet, lastRow, col, values, allowOther) {
  const rule = SpreadsheetApp.newDataValidation()
    .requireValueInList(values, true).setAllowInvalid(true).build();
  sheet.getRange(2, col, Math.max(lastRow - 1, 200), 1).setDataValidation(rule);
}

function note_(sheet, sheetName, header, text) {
  sheet.getRange(1, col_(sheetName, header) + 1).setNote(text);
}

/* =========================================================
 * Reading the bell schedule
 *
 * Every student sits in two groups that cut across each other: their
 * homeroom, which is their advisory, and their split (A/B/C), which runs
 * across the whole grade. Roughly half the week happens in each.
 *
 * A block carrying a section letter - "Math A", "Art B", "Science C" -
 * belongs to the SPLIT group that letter names, wherever it is drawn.
 * A block with no letter - "Hum DR M211" - belongs to the homeroom.
 *
 * What hides this is that each homeroom column carries exactly one letter
 * all week (DJM=A, AOS=B, CCM=C, EEL=A, MSB=B, CJM=A, RSS=B), so the
 * column reads like the homeroom until you meet a student whose split is
 * not their column's letter - which is more than half of them.
 * ========================================================= */

var ROOM_RE_ = /^(M\d{3}|L\d{3}|TSAC|PAPAS|Charlton|Thompson|Auditorium)$/;

/* Words in a block that are never a teacher's initials. "MS" is absent on
 * purpose - it is Marco Sanchez, not "MS Meeting", which is skipped by
 * phrase where blocks are read. */
var NOT_INITIALS_ = ['Hum', 'Math', 'Science', 'PE', 'Art', 'Music', 'Choices', 'Lunch', 'Recess',
  'Morning', 'Homeroom', 'Meeting', 'IWP', 'Majors', 'Electives', 'Affinity', 'Groups', 'Olympic',
  'Teams', 'Dance', 'Drama', 'Instrumental', 'Portfolio', 'Vocal', 'Room', 'Modern', 'Band',
  'Animation', 'Ensemble', 'Movement', 'Lab', 'Storytelling', 'Mix', 'Up', 'Ceramics', 'Photography',
  'Production', 'French', 'Mandarin', 'Spanish', 'A', 'B', 'C', 'As', 'Bs', 'Cs', 'CAP', 'Period',
  'Activity', 'Bring', 'the', 'and', 'to', 'with'];

var NON_CLASS_RE_ = /Morning Homeroom|MS Meeting|Lunch|Recess|IWP/;

/** The split letter a block belongs to, or '' when the whole homeroom attends. */
function splitLetterOf_(text) {
  const t = trim_(text);
  let m = /\(split ([A-C])\)\s*$/.exec(t);
  if (m) return m[1];
  m = /^(?:Hum|Math|Science|PE|Art|Music|Choices)\s+([A-C])s?\b/.exec(t);
  return m ? m[1] : '';
}

/** The block text with any "(split A)" marker taken off. */
function cleanBlock_(text) {
  return trim_(String(text).replace(/\s*\(split [A-C]\)\s*$/, ''));
}

function roomsIn_(text) {
  const out = [];
  trim_(text).split(/[\s(),:+\/]+/).forEach(function (tok) {
    if (ROOM_RE_.test(tok) && out.indexOf(tok) === -1) out.push(tok);
  });
  return out;
}

/**
 * Teacher handles in a block: initials where there are any, room codes
 * where there are not. World Language and Art print no initials at all,
 * so the room is what identifies the teacher.
 */
function initialsIn_(text) {
  const out = [];
  trim_(text).split(/[\s(),:]+/).forEach(function (tok) {
    if (!tok || ROOM_RE_.test(tok) || NOT_INITIALS_.indexOf(tok) !== -1) return;
    tok.split(/[+\/]/).forEach(function (part) {
      if (/^[A-Z][A-Za-z]{0,3}$/.test(part) && NOT_INITIALS_.indexOf(part) === -1 &&
          out.indexOf(part) === -1) out.push(part);
    });
  });
  return out.length ? out : roomsIn_(text);
}

/** initials (upper case) -> {name, email}, from the Teachers sheet. */
function teachersByInitials_() {
  return cached_('teacherInitials', function () {
    const map = {};
    rows_(SHEETS.TEACHERS).forEach(function (r) {
      const name = trim_(r[0]);
      if (!name) return;
      trim_(r[1]).split(',').forEach(function (raw) {
        const key = trim_(raw).toUpperCase();
        if (key) map[key] = { name: name, email: trim_(r[2]) };
      });
    });
    return map;
  });
}

/** advisor name (normalised) -> email, from the Teachers sheet. */
function teachersByName_() {
  return cached_('teacherNames', function () {
    const map = {};
    rows_(SHEETS.TEACHERS).forEach(function (r) {
      const name = trim_(r[0]);
      if (name) map[norm_(name)] = { name: name, email: trim_(r[2]) };
    });
    return map;
  });
}

/**
 * The bell schedule: the per-grade sheets first, so hand corrections
 * stick, then the single Bell Schedule sheet if she still has one, then
 * the copy in Data.gs before setup has ever run.
 *
 * `expanded` says which shape came back. The per-grade sheets hold a row
 * per split group, already tied to the student's own homeroom. The two
 * older sources hold a row per block, where a lettered block belongs to
 * the whole grade whichever homeroom column it was printed under, so it
 * has to be matched across all of them.
 */
function bellSchedule_() {
  return cached_('bell', function () {
    const out = {};
    const add = function (day, pod, split, start, end, what) {
      if (!day || !pod) return;
      if (!out[day]) out[day] = {};
      if (!out[day][pod]) out[day][pod] = [];
      out[day][pod].push({ split: split, start: start, end: end, what: what });
    };

    // By header name throughout, so a column added to the left of these
    // moves nothing that reads them.
    let expanded = false;
    BELL_GRADES_.forEach(function (g) {
      const N = bellSheet_(g);
      const sheet = ss_().getSheetByName(N);
      if (!sheet || sheet.getLastRow() < 2) return;
      expanded = true;
      rows_(N).forEach(function (r) {
        add(trim_(r[col_(N, 'Day')]), trim_(r[col_(N, 'Homeroom')]).toUpperCase(),
          splitLetter_(r[col_(N, 'Split')]), r[col_(N, 'Start')], r[col_(N, 'End')],
          trim_(r[col_(N, 'What / Teacher / Room')]));
      });
    });
    if (expanded) return { byDay: out, expanded: true };

    const sheet = ss_().getSheetByName(SHEETS.BELL);
    if (sheet && sheet.getLastRow() > 1) {
      const N = SHEETS.BELL;
      rows_(N).forEach(function (r) {
        add(trim_(r[col_(N, 'Day')]), trim_(r[col_(N, 'Homeroom')]),
          splitLetter_(r[col_(N, 'Split')]), r[col_(N, 'Start')], r[col_(N, 'End')],
          trim_(r[col_(N, 'What / Teacher / Room')]));
      });
      return { byDay: out, expanded: false };
    }
    SCHEDULE_DAYS_.forEach(function (day) {
      PODS.forEach(function (pod) {
        (BELL_SCHEDULE_[day][pod] || []).forEach(function (e) {
          add(day, pod, splitLetterOf_(e[2]), e[0], e[1], e[2]);
        });
      });
    });
    return { byDay: out, expanded: false };
  });
}

/**
 * What a student is missing between two times, and who teaches it.
 *
 * Lettered blocks are matched on the student's split, across every
 * homeroom column in their grade. Unlettered blocks are matched on their
 * own homeroom. Anything the schedule genuinely leaves open comes back
 * with needsYou set rather than being guessed at.
 */
function classesMissed_(pod, split, grade, dateVal, startMin, endMin, keepNonClass) {
  const day = WEEKDAYS_[dateVal.getDay()];
  const schedule = bellSchedule_();
  const byDay = schedule.byDay;
  if (!byDay[day]) return [];

  const myGrade = grade || POD_GRADE_[pod] || '';
  // A row on the per-grade sheets is already this student's own homeroom.
  // On the older single sheet a lettered block has to be looked for in
  // every homeroom column of the grade.
  const columns = schedule.expanded ? (pod ? [pod] : [])
    : (GRADE_PODS_[myGrade] || (pod ? [pod] : []));
  const mySplit = splitLetter_(split);

  // No Split on file, against sheets that hold a row per group: every
  // group's rows are sitting there and there is no telling which is
  // theirs. The ones all the groups share are identical, so they collapse
  // to one; what is left differs by group and comes back needing her.
  const oneOfEach = function (list) {
    const seen = {}, kept = [];
    list.forEach(function (b) {
      const key = String(b.start) + '|' + String(b.end) + '|' + norm_(b.what);
      if (seen[key]) return;
      seen[key] = true;
      kept.push(b);
    });
    return kept;
  };
  const byInitials = teachersByInitials_();
  const found = [];

  columns.forEach(function (column) {
    let blocks = byDay[day][column] || [];
    if (schedule.expanded && !mySplit) blocks = oneOfEach(blocks);
    blocks.forEach(function (b) {
      const s = toMinutes_(b.start);
      const e = toMinutes_(b.end);
      if (s == null || e == null || !(s < endMin && startMin < e)) return;
      // Lunch, recess and homeroom are not a class anyone is pulled out
      // of, so a tour email never mentions them. Asked whether somebody
      // is free at a time, though, they are exactly the answer.
      if (!keepNonClass && NON_CLASS_RE_.test(b.what)) return;

      const letter = splitLetter_(b.split) || splitLetterOf_(b.what);
      if (letter) {
        // A split-group block. Only this student's own letter counts.
        if (!mySplit) {
          if (!schedule.expanded && column !== pod) return;
        } else if (letter !== mySplit) {
          return;
        }
      } else if (column !== pod) {
        return;                                   // homeroom block belonging to another homeroom
      }

      const what = cleanBlock_(b.what);
      const teachers = [];
      const unresolved = [];
      initialsIn_(what).forEach(function (i) {
        const hit = byInitials[i.toUpperCase()];
        if (hit && hit.email) teachers.push(hit);
        else unresolved.push(i);
      });

      found.push({
        what: what,
        start: timeLabel_(s),
        end: timeLabel_(e),
        teachers: teachers,
        unresolved: unresolved,
        free: NON_CLASS_RE_.test(b.what),
        // A student with no split on file, on a lettered block, is a guess
        // we refuse to make.
        needsYou: (!!letter && !mySplit) || isOpenChoice_(what)
      });
    });
  });

  found.sort(function (a, b) { return toMinutes_(a.start) - toMinutes_(b.start); });
  return found;
}

/** Blocks the schedule never resolves to one class for one student. */
function isOpenChoice_(text) {
  const t = trim_(text);
  if (/Majors|Electives/.test(t)) return true;
  // The language period prints all three options at once.
  return /\bFrench\b/.test(t) && /\bMandarin\b/.test(t) && /\bSpanish\b/.test(t);
}

/* =========================================================
 * Who is available, and what they have done
 * ========================================================= */

/** Every ambassador row as an object, whether or not it is filled in. */
function ambassadors_() {
  return cached_('ambassadors', function () {
    const N = SHEETS.AMBASSADORS;
    return rows_(N).map(function (r) {
      return {
        name: fullName_(r[col_(N, 'First Name')], r[col_(N, 'Last Name')]),
        pod: trim_(r[col_(N, 'Homeroom')]).toUpperCase(),
        split: splitLetter_(r[col_(N, 'Split')]),
        grade: trim_(r[col_(N, 'Grade')]).replace(/[^0-9]/g, ''),
        advisor: trim_(r[col_(N, 'Advisor')]),
        borough: trim_(r[col_(N, 'Borough')]).toUpperCase(),
        gender: trim_(r[col_(N, 'Gender')]),
        presenting: trim_(cell_(r, N, 'Race (Presenting)')),
        email: trim_(r[col_(N, 'Student Email')]),
        strength: trim_(cell_(r, N, 'Strength')),
        canSolo: isYes_(cell_(r, N, 'Can Solo')),
        active: norm_(r[col_(N, 'Active')]) === 'yes'
      };
    }).filter(function (a) { return a.name !== ''; });
  });
}

/** name -> {Job: count}, plus a total, read off the Tour Tracker. */
/**
 * What each ambassador has done, from the Tour Tracker.
 *
 *   signed up   given the job, whether or not the day has happened
 *   confirmed   she has since ticked them as having turned up
 *   total       what fairness counts: everything except a no-show,
 *               so a child she pulled on the day is still first in
 *               line next time rather than being charged for it
 */
function jobHistory_() {
  return cached_('jobHistory', function () {
    const N = SHEETS.TRACKER;
    const hist = {};
    rows_(N).forEach(function (r) {
      const who = norm_(r[col_(N, 'Ambassador')]);
      const job = trim_(r[col_(N, 'Job')]);
      if (!who || !job) return;
      const showed = norm_(cell_(r, N, 'Showed Up'));
      if (!hist[who]) {
        hist[who] = { total: 0, signedUp: 0, confirmed: 0, byJob: {}, byJobDone: {} };
      }
      const h = hist[who];
      h.signedUp += 1;
      h.byJob[job] = (h.byJob[job] || 0) + 1;
      if (showed === 'no') return;
      h.total += 1;
      if (showed === 'yes') {
        h.confirmed += 1;
        h.byJobDone[job] = (h.byJobDone[job] || 0) + 1;
      }
    });
    return hist;
  });
}

/** "2 Tour Guide, 1 Lobby Greeter", commonest first. */
function jobBreakdown_(byJob) {
  return Object.keys(byJob || {}).sort(function (a, b) {
    if (byJob[a] !== byJob[b]) return byJob[b] - byJob[a];
    return a < b ? -1 : 1;
  }).map(function (j) { return byJob[j] + ' ' + j; }).join(', ');
}

/** name -> {Job: true}, read off the Eligibility sheet. Missing row = eligible. */
function eligibility_() {
  return cached_('eligibility', function () {
    const N = SHEETS.ELIGIBILITY;
    const map = {};
    rows_(N).forEach(function (r) {
      const who = norm_(r[col_(N, 'Ambassador')]);
      if (!who) return;
      map[who] = {};
      [JOBS.PANELIST, JOBS.LOBBY, JOBS.TABLE, JOBS.GUIDE].forEach(function (job) {
        map[who][job] = norm_(r[col_(N, job)]) !== 'no';
      });
    });
    return map;
  });
}

function activeJobs_() {
  return cached_('activeJobs', function () {
    const on = {};
    rows_(SHEETS.JOBS).forEach(function (r) {
      if (norm_(r[2]) !== 'no') on[trim_(r[0])] = true;
    });
    return on;
  });
}

/**
 * Which grade each of a visitor's guides comes from, in order.
 *
 * The Grade on Prospective Students is the grade being applied for, so a
 * visitor applying for seventh is in sixth now. They get one guide in
 * their own grade, who is going through what they are going through, and
 * one in the grade they are about to enter, who can say what it is like.
 *
 * Fifth is the exception: a rising fifth grader is in fourth, and there
 * is no fourth grade here, so both guides are sixth graders.
 *
 * Each of these is a row on the Settings sheet - one grade per guide,
 * in order. Two guides and one grade listed means both come from it.
 */
/**
 * Which grade each of a visitor's guides comes from, one entry per
 * guide, each entry the grades that will do in order of preference.
 *
 * Most tours are rising 6th graders, so that pair is the one that has
 * to bend: the first place is a 6th grader, and the second is another
 * 6th grader where there is one and an 8th grader where there is not.
 */
var BUILT_IN_GUIDE_GRADES_ = {
  '5': [['6'], ['6']],
  '6': [['6'], ['6', '8']],
  '7': [['6'], ['7']],
  '8': [['7'], ['8']]
};

function guideGradesFor_(applyingForGrade, howMany) {
  const g = gradeNumber_(applyingForGrade);
  const want = howMany || 2;
  const out = [];
  // No grade on the visitor: an empty slot means any grade will do.
  // A blank column is her leaving that rule out, not a reason to send
  // the family round with nobody.
  if (!g) {
    for (let i = 0; i < want; i++) out.push([]);
    return out;
  }
  const n = Number(g);
  const list = gradeList_(settingRaw_('Guide Grades for Rising ' + g));
  const fallback = BUILT_IN_GUIDE_GRADES_[g] || [];
  for (let i = 0; i < want; i++) {
    if (list.length) { out.push(list[Math.min(i, list.length - 1)]); continue; }
    if (fallback.length) { out.push(fallback[Math.min(i, fallback.length - 1)]); continue; }
    // Nothing to go on at all: their own grade and the one above it.
    out.push([String(i === 0 ? Math.max(n - 1, LOWEST_GRADE_) : Math.min(n, HIGHEST_GRADE_))]);
  }
  // Whatever the setting says, never ask for a grade this school does not
  // have. A rising fifth grader is never given a fourth grader.
  return out.map(function (slot) {
    const kept = [];
    slot.forEach(function (x) {
      let v = Number(x);
      if (!v) return;
      if (v < LOWEST_GRADE_) v = LOWEST_GRADE_ + 1;
      if (v > HIGHEST_GRADE_) v = HIGHEST_GRADE_;
      if (kept.indexOf(String(v)) === -1) kept.push(String(v));
    });
    return kept.length ? kept : [String(LOWEST_GRADE_ + 1)];
  });
}

/**
 * Swaps out any grade there is simply nobody in.
 *
 * A setting can ask for a grade the school has no ambassadors in - the
 * default for a rising 6th grader asks for a 5th grader, and there are
 * none. Rather than leave that place empty, it moves up to the nearest
 * grade that does have somebody. So a rising 5th grader gets two 6th
 * graders whatever the setting has been changed to.
 */
/**
 * The same list, with any grade nobody is in swapped for the nearest
 * grade somebody is in. A slot that already names a grade with people
 * in it is left exactly as it is.
 */
function usableGrades_(wanted, pool) {
  const have = {};
  pool.forEach(function (a) { if (a.grade) have[a.grade] = true; });
  if (!Object.keys(have).length) return wanted;
  return wanted.map(function (slot) {
    if (!slot.length) return slot;          // any grade will do
    const kept = slot.filter(function (g) { return have[g]; });
    if (kept.length) return kept;
    const g = slot[0];
    for (let up = Number(g) + 1; up <= HIGHEST_GRADE_; up++) {
      if (have[String(up)]) return [String(up)];
    }
    for (let down = Number(g) - 1; down >= LOWEST_GRADE_; down--) {
      if (have[String(down)]) return [String(down)];
    }
    return slot;
  });
}

/** "6th", 6, " 7 " -> "6". A date is not a grade, so it gives nothing. */
function gradeNumber_(value) {
  if (value instanceof Date) return '';
  const digits = trim_(value).replace(/[^0-9]/g, '');
  return digits.length <= 2 ? digits : '';
}

/**
 * "6 and 7" -> ['6', '7'].
 *
 * A Date here means Sheets has reinterpreted the cell - "6, 7" reads to
 * it as the 7th of June - so the value is refused rather than mined for
 * digits, which is how a grade once came out as 2026.
 */
/**
 * "6 and 6 or 8" -> [['6'], ['6', '8']].
 *
 * One entry per guide, split on "and". Inside an entry, "or" lists
 * grades that will do, best first: a rising 6th grader wants two 6th
 * graders, and takes an 8th grader for the second place when the 6th
 * grade is used up.
 */
function gradeList_(raw) {
  if (raw instanceof Date) return [];
  return trim_(raw).split(/\band\b|,|;|\+|&/i)
    .map(function (part) {
      return String(part).split(/[^0-9]+/)
        .filter(function (x) { return x !== '' && x.length <= 2; });
    })
    .filter(function (slot) { return slot.length > 0; });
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

/** Visitors on a given tour date. */
function prospectiveFor_(dateVal) {
  const N = SHEETS.PROSPECTIVE;
  const out = [];
  rows_(N).forEach(function (r, i) {
    const d = toDate_(r[col_(N, 'Tour Date')]);
    const name = trim_(r[col_(N, 'Name')]);
    if (!name || !sameDay_(d, dateVal)) return;
    out.push({
      row: i + 2,
      name: name,
      school: trim_(r[col_(N, 'School')]),
      grade: trim_(r[col_(N, 'Grade')]).replace(/[^0-9]/g, ''),
      gender: trim_(r[col_(N, 'Gender')]),
      race: trim_(cell_(r, N, 'Race')),
      /* The other visiting student this one goes round with, where she
       * has put two of them on one pair of guides. */
      tourWith: trim_(cell_(r, N, 'Tour With')),
      classVisit: trim_(cell_(r, N, 'Class Visit')),
      classVisitTo: trim_(cell_(r, N, 'Class Visit To')),
      passOff: isYes_(cell_(r, N, 'Pass Off')),
      fullPay: isYes_(cell_(r, N, 'Full Pay')),
      wellConnected: isYes_(cell_(r, N, 'Well Connected')),
      borough: trim_(r[col_(N, 'Borough')]).toUpperCase()
    });
  });
  return out;
}

/**
 * Who goes round with whom, off Tour With on Prospective Students.
 *
 * Two visiting students on one pair of guides share the guides and the
 * route and nothing else. Naming it on one of the two rows is enough,
 * and naming each other on both is fine: whoever is higher up the sheet
 * leads, so it reads the same way round either way.
 *
 * Returns the leader of each follower, the followers of each leader, and
 * anything she typed that cannot be acted on, because a group that
 * silently did not happen is a pair of guides walking one child while
 * another waits in the lobby.
 */
function visitorGroups_(visitors) {
  const leaderOf = {};
  const withMe = {};
  const problems = [];
  const byName = {};
  visitors.forEach(function (v) { byName[norm_(v.name)] = v; });
  visitors.forEach(function (v) {
    const said = trim_(v.tourWith);
    if (!said) return;
    const other = byName[norm_(said)];
    if (!other) {
      problems.push('"' + said + '" is in Tour With for ' + v.name +
        ', but nobody of that name is visiting that day. Check the spelling, or ' +
        'empty the cell. They are going round on their own.');
      return;
    }
    if (norm_(other.name) === norm_(v.name)) {
      problems.push(v.name + ' is in their own Tour With, which cannot be. ' +
        'They are going round on their own.');
      return;
    }
    const mine = norm_(v.name);
    const theirs = norm_(other.name);
    const lead = other.row < v.row ? theirs : mine;
    const follow = lead === mine ? theirs : mine;
    if (leaderOf[follow] && leaderOf[follow] !== lead) {
      problems.push(byName[follow].name + ' is named in more than one Tour With. ' +
        'They are going round with ' + byName[leaderOf[follow]].name + '.');
      return;
    }
    if (leaderOf[lead]) {
      problems.push(v.name + ' and ' + other.name + ' point at each other through ' +
        'somebody else, which cannot be worked out. Put the two of them in one ' +
        'Tour With and leave the rest blank.');
      return;
    }
    if (leaderOf[follow] === lead) return;      // both rows name each other
    leaderOf[follow] = lead;
    (withMe[lead] = withMe[lead] || []).push(follow);
  });
  return { leaderOf: leaderOf, withMe: withMe, problems: problems, byName: byName };
}

/** The 5th graders available to host, from the Buddies sheet. */
function buddies_() {
  return cached_('buddies', function () {
    const N = SHEETS.BUDDIES;
    return rows_(N).map(function (r) {
      return {
        name: trim_(r[col_(N, 'Student')]),
        gender: trim_(cell_(r, N, 'Gender')),
        language: trim_(r[col_(N, 'Language')]),
        teacher: trim_(r[col_(N, 'Teacher')]),
        room: trim_(r[col_(N, 'Room')]),
        canHost: norm_(r[col_(N, 'Can Host a Visitor')]) === 'yes'
      };
    }).filter(function (b) { return b.name !== ''; });
  });
}

/** "5th grade Mandarin" -> "mandarin". Blank for a guide visit. */
function classVisitLanguage_(choice) {
  const c = norm_(choice);
  if (!c || c === norm_(CLASS_VISIT_WITH_GUIDE)) return '';
  return c.replace(/^5th grade\s*/, '').replace(/\s*class$/, '');
}

/* =========================================================
 * Staffing a tour
 *
 * Guides are matched on grade and gender, which are requirements, and on
 * borough, which is a preference. Greeters are picked purely on who has
 * done least. Panelists are not picked at all - the office does that, so
 * the plan ends with everyone still free.
 * ========================================================= */

/**
 * What is already staffed for this date, so a second run can leave it be.
 *
 * Someone signs up on the Tuesday and only the new visitor needs a pair
 * and a route. Re-planning from scratch would reshuffle everybody, after
 * the routes are printed and the ambassadors have been told.
 */
function staffedAlready_(dateVal) {
  const out = { guides: {}, route: {}, buddy: {}, crew: {}, busy: {}, any: false };
  assignmentsOn_(dateVal).forEach(function (a) {
    out.busy[a.name] = a.job;
    out.any = true;
    const key = norm_(a.visitor);
    if (a.job === JOBS.GUIDE) {
      (out.guides[key] = out.guides[key] || []).push(a.name);
      if (a.route) out.route[key] = a.route;
    } else if (a.job === JOBS.BUDDY) {
      out.buddy[key] = a.name;
    } else {
      (out.crew[a.job] = out.crew[a.job] || []).push(a.name);
    }
  });
  return out;
}

/** The Tour Tracker note for a class visit. */
function buddyHandoff_(p, buddy, handoff, tourEnd) {
  return timeLabelOrRaw_(handoff) + ' - bring ' + p.visitor.name + ' to ' + buddy.name +
    ' in ' + buddy.room + ' (' + buddy.teacher + ', ' + buddy.language + '). Tour guides are ' +
    'finished and can go back to class. ' + buddy.name + ' brings ' + p.visitor.name +
    ' to ' + endPlace_() + ' at ' + timeLabelOrRaw_(tourEnd) + '.';
}

function planTour(dateStr, keepExisting) {
  clearReadCache_();
  /* The hours these jobs keep somebody out of class live on her Jobs
   * sheet, which wins over the script so she can change them. That also
   * means a change in the script reaches nothing until a cell still
   * holding the script's own older answer is brought up to date, which
   * setup does. She should not have to run setup for a greeter's slip to
   * say 8:15, so it is done here too: it writes only a cell that still
   * holds an answer this script used to give, and never a time she has
   * typed. */
  refreshJobHours_();
  const dateVal = toDate_(dateStr);
  if (!dateVal) throw new Error('Pick a tour date first.');

  const visitors = prospectiveFor_(dateVal);
  if (!visitors.length) {
    throw new Error('No visiting students listed for ' + longDate_(dateVal) +
      '. Add them to Prospective Students first, with that date in the Tour Date column.');
  }

  // A name typed onto the Ambassadors sheet since the last run gets its
  // Eligibility row now, rather than being quietly left out.
  setupEligibility_();

  const all = ambassadors_();
  const elig = eligibility_();
  const hist = jobHistory_();
  const jobsOn = activeJobs_();
  const pool = all.filter(function (a) { return a.active; });

  // Anything already on the tracker for this date, when she is topping up
  // rather than starting over. Those people keep their jobs and are not
  // free to be given another.
  const kept = keepExisting ? staffedAlready_(dateVal) : null;

  const used = {};                       // name -> job already given on this tour
  if (kept) {
    Object.keys(kept.busy).forEach(function (n) { used[n] = kept.busy[n]; });
  }
  // The panel is hers and is never cleared by a re-run, so whoever is on
  // it is busy whatever else this run is doing. Without this, starting
  // the date over would hand a panelist a tour guide slot as well.
  assignmentsOn_(dateVal).forEach(function (a) {
    if (a.job === JOBS.PANELIST) used[a.name] = JOBS.PANELIST;
  });
  const canDo = function (a, job) {
    if (jobsOn[job] === undefined ? false : !jobsOn[job]) return false;
    const e = elig[norm_(a.name)];
    return !e || e[job] !== false;
  };
  const fairness = function (a, b) {
    const ha = (hist[norm_(a.name)] || {}).total || 0;
    const hb = (hist[norm_(b.name)] || {}).total || 0;
    if (ha !== hb) return ha - hb;
    return a.name < b.name ? -1 : 1;
  };

  /* ---- guides, two per visitor ---- */
  const perVisitor = Number(setting_('Tour Guides Per Visiting Student', '2')) || 2;
  const maxPerRoute = Number(setting_('Max Families Per Route', '1')) || 1;
  /* The routes for this day of the week. A Tuesday tour walks past
   * Tuesday's classes, so a day with no routes on her sheet yet has its
   * seven worked out from the bell schedule here, and they are hers to
   * edit from then on. */
  const routes = routesForDate_(dateVal).numbers;
  const routeUse = {};
  if (kept) {
    Object.keys(kept.route).forEach(function (k) {
      const r = kept.route[k];
      routeUse[r] = (routeUse[r] || 0) + 1;
    });
  }

  const byAmbName = {};
  all.forEach(function (a) { byAmbName[norm_(a.name)] = a; });

  /* Does she pick the guides, or does this?
   *
   * Hers by default. The rules are still worked out and still reported
   * against whoever she picks: what it stops doing is deciding. */
  const suggestGuides = isYes_(setting_('Script Suggests Tour Guides', 'No'));
  // The greeting crews, the same way: hers to pick unless she says not.
  const suggestGreeters = isYes_(setting_('Script Suggests Greeters', 'No'));

  /* The next route to hand out, up to Max Families Per Route each. Once
   * every route has had its share the list starts again at route 1
   * rather than leaving somebody without one: two families on the same
   * route is better than a blank where the route should be. */
  const nextRoute = function () {
    let route = '';
    let shared = false;
    for (let cap = maxPerRoute; !route && cap <= maxPerRoute * (visitors.length + 1);
         cap += maxPerRoute) {
      for (let i = 0; i < routes.length; i++) {
        if ((routeUse[routes[i]] || 0) < cap) {
          route = routes[i];
          shared = cap > maxPerRoute;
          routeUse[route] = (routeUse[route] || 0) + 1;
          break;
        }
      }
    }
    return { route: route, shared: shared };
  };

  /* ---- two students on one pair of guides ----
   *
   * Tour With on Prospective Students names the other student: they go
   * round together, on one pair of guides and one route, and everything
   * else stays each student's own, the class visit included. The one
   * higher up the sheet leads, and the other reads the guides and the
   * route off that row. */
  const groups = visitorGroups_(visitors);
  const leaderOf = groups.leaderOf;
  const withMe = groups.withMe;
  const groupProblems = groups.problems;
  const byVisitorName = groups.byName;

  // A family marked Full Pay or Well Connected is paired before the
  // others, so the High ambassadors are still there to give them. The
  // list is put back in sheet order afterwards. A student going round
  // with somebody else is left out of the pairing altogether: their
  // guides and their route come off the row that leads.
  const order = visitors.map(function (v, i) { return { v: v, i: i }; })
    .filter(function (e) { return !leaderOf[norm_(e.v.name)]; });
  order.sort(function (a, b) {
    const pa = isPriorityVisitor_(a.v) ? 0 : 1;
    const pb = isPriorityVisitor_(b.v) ? 0 : 1;
    if (pa !== pb) return pa - pb;
    return a.i - b.i;
  });

  const pairs = order.map(function (entry) {
    const v = entry.v;
    const wantGrades = usableGrades_(guideGradesFor_(v.grade, perVisitor), pool);
    const needsSoC = needsSoCGuide_(v.race);

    /* Already paired on a previous run: left exactly as it is.
     *
     * Where she has just put two students together, both children's
     * guides come onto the group rather than one set being dropped. She
     * gave Adam a guide and Fia a guide and then said the two of them go
     * round together: what she means is all four walking as one, not one
     * of the guides quietly going home. */
    const had = (function () {
      if (!kept) return null;
      const own = (kept.guides[norm_(v.name)] || []).slice();
      const mine = own.slice();
      (withMe[norm_(v.name)] || []).forEach(function (follow) {
        (kept.guides[follow] || []).forEach(function (g) {
          if (!mine.some(function (x) { return norm_(x) === norm_(g); })) mine.push(g);
        });
      });
      return mine;
    })();
    if (had && had.length) {
      const asAmb = had.map(function (n) {
        return byAmbName[norm_(n)] || { name: n, grade: '', gender: '', presenting: '' };
      });
      return {
        visitor: v, kept: true, order: entry.i,
        guides: asAmb.map(function (a) {
          return a.name + (a.grade ? ' (grade ' + a.grade + ')' : '');
        }),
        guideNames: asAmb.map(function (a) { return a.name; }),
        wantGrades: wantGrades, needsSoC: needsSoC,
        guideMix: traitMix_(asAmb.map(function (a) { return a.name; }), pool, 'presenting'),
        guideRead: asAmb.map(guideRead_).join('  |  '),
        guideSolo: asAmb.map(function (a) { return !!a.canSolo; }),
        priority: priorityWhy_(v),
        strengths: asAmb.map(function (a) {
          return a.name + ' (' + (trim_(a.strength) || 'no strength set') + ')';
        }).join(', '),
        weakGuide: false,
        route: kept.route[norm_(v.name)] || '', routeShared: false,
        socMet: needsSoC ? asAmb.filter(function (a) {
          return isStudentOfColor_(a.presenting);
        }).map(function (a) { return a.name; }).join(' and ') : '',
        genderMet: v.gender ? asAmb.filter(function (a) {
          return norm_(a.gender) === norm_(v.gender);
        }).map(function (a) { return a.name; }).join(' and ') : '',
        socShortfall: false, genderShortfall: false,
        short: Math.max(0, perVisitor - asAmb.length), why: ''
      };
    }
    /* Hers to fill.
     *
     * With Script Suggests Tour Guides set to No the places are left
     * empty and the dropdowns are what fills them. Everything else about
     * the family is still worked out: the grades to look for, the route,
     * and the rules, which are reported against whoever she picks rather
     * than used to pick for her.
     */
    if (!suggestGuides) {
      return {
        visitor: v, order: entry.i, yours: true,
        guides: [], guideNames: [], guideSolo: [],
        wantGrades: wantGrades, needsSoC: needsSoC, anyGrade: !v.grade,
        guideMix: '', guideRead: '', strengths: '',
        priority: priorityWhy_(v),
        weakGuide: false, stretched: '',
        route: nextRoute().route, routeShared: false,
        socMet: '', genderMet: '', socShortfall: false, genderShortfall: false,
        short: perVisitor, why: 'yours to pick'
      };
    }

    // Each guide comes from its own grade, so the places are filled one
    // at a time rather than taken off a single ranked list.
    const chosen = [];
    const missing = [];
    const stretched = [];
    let soloed = false;
    // Every grade this pair will accept anywhere, for the case where a
    // place would otherwise go empty. One guide from the year below
    // beats one guide and a gap.
    const anyGrade = [];
    wantGrades.forEach(function (slot) {
      slot.forEach(function (g) { if (anyGrade.indexOf(g) === -1) anyGrade.push(g); });
    });

    wantGrades.forEach(function (wantGrade, slot) {
      const freeIn = function (grades) {
        return pool.filter(function (a) {
          if (used[a.name] || !canDo(a, JOBS.GUIDE)) return false;
          if (!a.grade || !a.gender) return false;
          if (v.grade && grades.indexOf(a.grade) === -1) return false;
          // Kept apart means not in the same pair. Two of them may both
          // guide, as long as they are walking different families.
          if (chosen.some(function (x) { return keptApart_(a.name, x.name); })) return false;
          return true;
        });
      };
      // A slot may name more than one grade, best first: a rising 6th
      // grader takes a 6th grader while there is one and an 8th grader
      // after that. Only if the whole slot is empty does it widen to
      // what the other place would have taken.
      let candidates = [];
      for (let i = 0; i < wantGrade.length && !candidates.length; i++) {
        candidates = freeIn([wantGrade[i]]);
      }
      if (!candidates.length) candidates = freeIn(anyGrade);

      // Nobody is left to pair this one with. If everybody already on the
      // pair is marked Can Solo, she would rather send them out alone than
      // reach outside the rules for a second body, so that is tried first.
      if (!candidates.length && chosen.length &&
          chosen.every(function (a) { return a.canSolo; })) {
        soloed = true;
        return;
      }

      // Last resort. Every rule we have has failed to produce anybody,
      // so the grade goes too: a visitor walking round with one guide,
      // or none, is worse than a guide from the wrong year. Only the
      // three she sets by hand still hold - Active, a No on Eligibility,
      // and Keep Apart - because those are her decisions, not matching.
      let lastResort = false;
      if (!candidates.length) {
        candidates = pool.filter(function (a) {
          if (used[a.name] || !canDo(a, JOBS.GUIDE)) return false;
          return !chosen.some(function (x) { return keptApart_(a.name, x.name); });
        });
        lastResort = candidates.length > 0;
      }

      /* Two things a pair owes the visitor, each satisfied by one guide
       * rather than both:
       *
       *   gender  at least one guide of the visitor's own gender, so a
       *           girl is never given two boys and a boy never two girls.
       *           Two of her own is fine.
       *   race    at least one student of color, where the visitor's race
       *           calls for it. Two is fine.
       *
       * Each is preferred while places remain and required on the last
       * place, so a pair cannot be completed still owing one. A candidate
       * who settles both is taken first, which keeps the last place from
       * being asked for two things at once. */
      const haveSoC = chosen.some(function (x) { return isStudentOfColor_(x.presenting); });
      const owedGender = !!v.gender &&
        !chosen.some(function (x) { return norm_(x.gender) === norm_(v.gender); });
      const owedSoC = needsSoC && !haveSoC;
      const owedCount = (owedGender ? 1 : 0) + (owedSoC ? 1 : 0);
      const settles = function (a) {
        return (owedGender && norm_(a.gender) === norm_(v.gender) ? 1 : 0) +
               (owedSoC && isStudentOfColor_(a.presenting) ? 1 : 0);
      };
      // A pair should not be two students of color. Once one is on it, the
      // other place goes to somebody who is not, unless that would leave it
      // empty.
      const avoid = function (a) { return haveSoC && isStudentOfColor_(a.presenting); };

      // A family she especially wants: High first, Medium fine, and no
      // Low unless there is nobody else who fits at all.
      const priority = isPriorityVisitor_(v);
      const tooWeak = function (a) { return priority && strengthRank_(a.strength) === 1; };

      // Best available, relaxing only as far as it has to.
      const narrow = function (list, test) {
        const kept = list.filter(test);
        return kept.length ? kept : list;
      };
      // Best case first: somebody who settles everything still owed and
      // breaks nothing.
      candidates = narrow(candidates, function (a) {
        return settles(a) === owedCount && !avoid(a) && !tooWeak(a);
      });
      // Then gender, which is not negotiable. A girl is never given two
      // boys while any girl is free, even if taking her means a second
      // student of color or a Low on the pair.
      candidates = narrow(candidates, function (a) {
        return !owedGender || norm_(a.gender) === norm_(v.gender);
      });
      candidates = narrow(candidates, function (a) { return !avoid(a) && !tooWeak(a); });
      candidates = narrow(candidates, function (a) { return !tooWeak(a); });
      candidates = narrow(candidates, function (a) { return !avoid(a); });

      candidates.sort(function (a, b) {
        if (owedGender) {
          const ga = norm_(a.gender) === norm_(v.gender) ? 0 : 1;
          const gb = norm_(b.gender) === norm_(v.gender) ? 0 : 1;
          if (ga !== gb) return ga - gb;
        }
        if (owedCount) {
          const sa = settles(a), sb = settles(b);
          if (sa !== sb) return sb - sa;
        }
        const aa = avoid(a) ? 1 : 0, ab = avoid(b) ? 1 : 0;
        if (aa !== ab) return aa - ab;
        if (priority) {
          const ra = strengthRank_(a.strength), rb = strengthRank_(b.strength);
          if (ra !== rb) return rb - ra;
        }
        const ba = (v.borough && a.borough === v.borough) ? 0 : 1;
        const bb = (v.borough && b.borough === v.borough) ? 0 : 1;
        if (ba !== bb) return ba - bb;
        return fairness(a, b);
      });
      if (candidates.length) {
        used[candidates[0].name] = JOBS.GUIDE;
        chosen.push(candidates[0]);
        if (lastResort) {
          stretched.push(candidates[0].name + ' (grade ' + (candidates[0].grade || '?') + ')');
        }
      } else {
        missing.push(wantGrade);
      }
    });

    const gotRoute = nextRoute();
    const route = gotRoute.route;
    const routeShared = gotRoute.shared;

    return {
      visitor: v,
      order: entry.i,
      guides: chosen.map(function (a) {
        return a.name + ' (grade ' + a.grade + ')';
      }),
      guideNames: chosen.map(function (a) { return a.name; }),
      wantGrades: wantGrades,
      needsSoC: needsSoC,
      guideMix: traitMix_(chosen.map(function (a) { return a.name; }), pool, 'presenting'),
      guideRead: chosen.map(guideRead_).join('  |  '),
      guideSolo: chosen.map(function (a) { return !!a.canSolo; }),
      stretched: stretched.join(', '),
      solo: soloed ? chosen.map(function (a) { return a.name; }).join(', ') : '',
      priority: priorityWhy_(v),
      strengths: chosen.map(function (a) {
        return a.name + ' (' + (trim_(a.strength) || 'no strength set') + ')';
      }).join(', '),
      weakGuide: isPriorityVisitor_(v) &&
        chosen.some(function (a) { return strengthRank_(a.strength) === 1; }),
      route: route,
      routeShared: routeShared,
      socMet: needsSoC ? chosen.filter(function (a) {
        return isStudentOfColor_(a.presenting);
      }).map(function (a) { return a.name; }).join(' and ') : '',
      socShortfall: needsSoC && chosen.length > 0 &&
        !chosen.some(function (a) { return isStudentOfColor_(a.presenting); }),
      genderMet: v.gender ? chosen.filter(function (a) {
        return norm_(a.gender) === norm_(v.gender);
      }).map(function (a) { return a.name; }).join(' and ') : '',
      genderShortfall: !!v.gender && chosen.length > 0 &&
        !chosen.some(function (a) { return norm_(a.gender) === norm_(v.gender); }),
      short: soloed ? 0 : Math.max(0, perVisitor - chosen.length),
      anyGrade: !v.grade,
      why: missing.length
        ? guideMissReason_(v, missing, pool, used, canDo, all.length,
            chosen.map(function (a) { return a.name; }))
        : ''
    };
  });

  /* The students going round with somebody else, each reading their
   * guides and their route off the row that leads.
   *
   * They are a family like any other from here on: their own row in the
   * preview, their own class visit, their own rows on the Tour Tracker.
   * The only two things they do not have of their own are the two she
   * asked to share. */
  const leadPair = {};
  pairs.forEach(function (p) { leadPair[norm_(p.visitor.name)] = p; });
  Object.keys(leaderOf).forEach(function (follow) {
    const lead = leadPair[leaderOf[follow]];
    const v = byVisitorName[follow];
    if (!lead || !v) return;
    lead.withVisitors = (lead.withVisitors || []).concat([v.name]);
    pairs.push({
      visitor: v,
      order: visitors.indexOf(v),
      follows: lead.visitor.name,
      guides: lead.guides.slice(),
      guideNames: lead.guideNames.slice(),
      guideSolo: (lead.guideSolo || []).slice(),
      // Theirs is not the row the guides are picked on, so nothing about
      // the pairing rules is reported against it twice.
      wantGrades: [], needsSoC: false, anyGrade: false,
      guideMix: '', guideRead: '', strengths: '', stretched: '',
      priority: priorityWhy_(v),
      weakGuide: false,
      route: lead.route, routeShared: lead.routeShared,
      socMet: '', genderMet: '', socShortfall: false, genderShortfall: false,
      short: 0, why: 'going round with ' + lead.visitor.name
    });
  });

  // Back into the order she typed them in, whatever order they were
  // paired in.
  pairs.sort(function (a, b) { return a.order - b.order; });

  /* ---- 5th grade class visits ---- */
  const buddyPool = buddies_().filter(function (b) { return b.canHost; });
  const buddyUsed = {};
  const handoff = setting_('Class Visit Handoff Time', '9:06');
  const tourEnd = setting_('Tour End Time', '9:25');

  if (kept) {
    Object.keys(kept.buddy).forEach(function (k) { buddyUsed[kept.buddy[k]] = true; });
  }

  pairs.forEach(function (p) {
    const want = classVisitLanguage_(p.visitor.classVisit);
    if (!want) return;
    const hadBuddy = kept && kept.buddy[norm_(p.visitor.name)];
    if (hadBuddy) {
      const b = buddyPool.filter(function (x) { return norm_(x.name) === norm_(hadBuddy); })[0];
      if (b) {
        p.buddy = b;
        p.buddyKept = true;
        p.handoff = buddyHandoff_(p, b, handoff, tourEnd);
        return;
      }
    }
    const inClass = buddyPool.filter(function (b) {
      return !buddyUsed[b.name] && norm_(b.language) === want;
    });
    if (!inClass.length) {
      p.buddyProblem = buddyPool.filter(function (b) { return norm_(b.language) === want; }).length
        ? 'every 5th grader in that class is already hosting someone'
        : 'no 5th grader on the Buddies sheet is in that class and marked Can Host';
      return;
    }
    // A visiting girl is offered a girl and a boy a boy, where the class has
    // one free. A preference, not a rule: these classes are small, and one
    // with nobody of that gender still hosts rather than turning them away.
    inClass.sort(function (a, b) {
      if (p.visitor.gender) {
        const ga = norm_(a.gender) === norm_(p.visitor.gender) ? 0 : 1;
        const gb = norm_(b.gender) === norm_(p.visitor.gender) ? 0 : 1;
        if (ga !== gb) return ga - gb;
      }
      const ha = (hist[norm_(a.name)] || {}).total || 0;
      const hb = (hist[norm_(b.name)] || {}).total || 0;
      if (ha !== hb) return ha - hb;
      return a.name < b.name ? -1 : 1;
    });
    const pick = inClass[0];
    buddyUsed[pick.name] = true;
    p.buddy = pick;
    p.buddyGenderMiss = !!p.visitor.gender && !!pick.gender &&
      norm_(pick.gender) !== norm_(p.visitor.gender);
    p.buddyGenderUnknown = !!p.visitor.gender && !pick.gender;
    p.handoff = buddyHandoff_(p, pick, handoff, tourEnd);
  });

  /* ---- greeters ---- */
  /**
   * Picks a crew as evenly split by gender as the people available allow.
   *
   * Everyone eligible is put in a queue per gender, each ordered by who
   * has done fewest jobs. Each place then goes to whichever queue has
   * been drawn on least so far, so three places across two genders come
   * out 2-1 rather than 3-0, and two places come out 1-1. Where only one
   * gender is left the crew simply fills from it rather than going short.
   */
  /**
   * A crew, filled to the number she asks for.
   *
   * `seed` is for people who are on it by her decision rather than this
   * one's: the panelists who cover the greeting downstairs. They go on
   * first and the rest of the crew is filled around them, so the balance
   * of the crew is worked out knowing they are already standing there.
   */
  const crew = function (job, count, seed) {
    const available = pool.filter(function (a) {
      return !used[a.name] && canDo(a, job) && !apartClash_(a.name, job, used);
    }).sort(fairness);
    // Whoever is on this crew already stays on it, and only the gap is filled.
    const named = ((kept && kept.crew[job]) || []).slice();
    [].concat(seed || []).forEach(function (n) {
      if (!trim_(n)) return;
      if (named.some(function (x) { return norm_(x) === norm_(n); })) return;
      named.push(n);
    });
    /* Never more on the crew than the places it has. Whoever is on it
     * already comes first, because those are her own picks, and the
     * panel's two fill only what is left: she can staff the whole crew
     * herself and the panel then takes nothing. */
    if (named.length > count) named.length = count;
    const picked = named.map(function (n) {
      return byAmbName[norm_(n)] || { name: n, grade: '', gender: '', presenting: '' };
    });
    const keptCount = ((kept && kept.crew[job]) || []).length;
    /* Whoever is on the crew already stays on it, and so do the panel's
     * two, because she picked the panel. Every other place comes up
     * empty with a dropdown, the same as a guide place. */
    while (suggestGreeters && picked.length < count) {
      let best = null;
      let bestKey = null;
      available.forEach(function (a) {
        if (picked.indexOf(a) !== -1) return;
        // How many already on this crew share each trait. Lower is better,
        // so a trait is only doubled up once every other option is gone.
        const key = [
          picked.filter(function (x) { return sameTrait_(x.presenting, a.presenting); }).length,
          picked.filter(function (x) { return sameTrait_(x.gender, a.gender); }).length
        ];
        if (best === null ||
            key[0] < bestKey[0] ||
            (key[0] === bestKey[0] && key[1] < bestKey[1])) {
          best = a; bestKey = key;
        }
      });
      if (best === null) break;
      // The ones already on this crew count too, not only people who
      // were given the job earlier in the run.
      if (picked.some(function (x) { return keptApart_(x.name, best.name); })) {
        const i = available.indexOf(best);
        if (i !== -1) available.splice(i, 1);
        continue;
      }
      picked.push(best);
    }
    const chosen = picked.map(function (a) { return a.name; });
    chosen.forEach(function (n) { used[n] = job; });
    const added = chosen.slice(keptCount);
    let why = '';
    if (chosen.length < count) {
      if (!all.length) why = 'the Ambassadors sheet is empty';
      else if (!pool.length) why = 'nobody is marked Active - put Yes in the Active column';
      else if (!suggestGreeters) why = 'yours to pick';
      else why = 'everyone eligible is already on another job';
    }
    return {
      job: job, chosen: chosen, needed: count, added: added, keptCount: keptCount,
      short: Math.max(0, count - chosen.length), why: why,
      mix: genderMix_(chosen, pool),
      raceMix: traitMix_(chosen, pool, 'presenting')
    };
  };
  /* ---- the greeting crews ----
   *
   * One of them is the panel's. Those two are standing downstairs from
   * 8:25 anyway, so greeting costs them nothing, and it leaves two more
   * of the roster free for a tour. The panel is picked first and saved
   * before this runs, which is what makes it possible.
   */
  const panelJob = trim_(setting_('Greeting Done By Panelists', JOBS.LOBBY));
  const panelGreeters = Number(setting_('Panelists Greeting', '2'));
  const crewFor = function (job, count) {
    if (norm_(job) !== norm_(panelJob) || panelGreeters <= 0) return crew(job, count);
    // Whoever she put on the panel, in the order she picked them. The
    // first two of them are on this crew; the crew is still the size she
    // asks for, so the rest comes off the roster as usual.
    const onPanel = [];
    assignmentsOn_(dateVal).forEach(function (a) {
      if (a.job === JOBS.PANELIST && trim_(a.name)) onPanel.push(trim_(a.name));
    });
    const seed = onPanel.slice(0, panelGreeters);
    const c = crew(job, count, seed);
    // How many of them are really on it, which is not the same as how
    // many were offered: her own picks can have filled the crew first.
    c.fromPanel = seed.filter(function (n) {
      return c.chosen.some(function (x) { return norm_(x) === norm_(n); });
    }).length;
    /* The panel owes places it has nobody for. A crew she has filled
     * herself owes nothing, so that is not a shortage and is not said. */
    if (seed.length < panelGreeters && c.chosen.length < count) {
      c.panelShort = panelGreeters - seed.length;
      c.why = (onPanel.length
        ? 'the panel owes ' + c.panelShort + ' of these places and only ' +
          onPanel.length + ' are on it'
        : 'the panel covers ' + panelGreeters + ' of these places and no panel ' +
          'has been saved for this date yet') + (c.why ? '; ' + c.why : '');
    }
    return c;
  };
  const greeters = [
    crewFor(JOBS.LOBBY, Number(setting_('Lobby Greeters Needed', '3')) || 3),
    crewFor(JOBS.TABLE, Number(setting_('Table Greeters Needed', '2')) || 2)
  ];

  /* ---- the panel ----
   *
   * The panel is hers to pick, so every ambassador is offered, with
   * whoever is free first and anyone this run has already given a job
   * below them, marked with what that job is. Offering only the ones
   * left over made the list a record of what the command had done, and
   * the panel is where she changes her mind: somebody down as a guide is
   * exactly who she may want on it as well, and they keep the guiding.
   * Anyone already saved as a panelist is in it too, ticked.
   */
  const onPanel = {};
  assignmentsOn_(dateVal).forEach(function (a) {
    if (a.job === JOBS.PANELIST) onPanel[norm_(a.name)] = true;
  });
  // Which family each guide has, so the list can say what else ticking
  // them would have them doing.
  const guidingFor = {};
  pairs.forEach(function (p) {
    (p.guideNames || []).forEach(function (n) {
      guidingFor[norm_(n)] = p.visitor.name;
    });
  });
  const free = pool.filter(function (a) {
    if (onPanel[norm_(a.name)]) return true;
    return canDo(a, JOBS.PANELIST);
  }).sort(function (a, b) {
    // Whoever is free comes first, then the fairest pick among them.
    const ba = used[a.name] && !onPanel[norm_(a.name)] ? 1 : 0;
    const bb = used[b.name] && !onPanel[norm_(b.name)] ? 1 : 0;
    if (ba !== bb) return ba - bb;
    return fairness(a, b);
  }).map(function (a) {
    const h = hist[norm_(a.name)] || { total: 0 };
    return {
      name: a.name, grade: a.grade, tours: h.total,
      onPanel: !!onPanel[norm_(a.name)],
      // What this run has given them, so she can see what ticking them
      // would clash with rather than finding out on the tracker.
      busy: onPanel[norm_(a.name)] ? ''
        : (used[a.name] ? used[a.name] + (guidingFor[norm_(a.name)]
            ? ' for ' + guidingFor[norm_(a.name)] : '') : '')
    };
  });

  /* Everybody, for the dropdowns, so a pair or a crew can be changed in
   * the dialog before any of it reaches the sheet.
   *
   * Not only the ones left over. She works down the tour changing her
   * mind as she goes, and the person she wants is often somebody this
   * run has already put somewhere else. They are offered with the job
   * they already have written beside them, and sorted below everybody
   * who is free. Picking one adds this place to what they have, since
   * one student can do more than one job; the one exception is a guide
   * on another family, who is moved, because nobody can walk two
   * families at the same time. Either way it says what it did. */
  const spare = pool.slice().sort(function (a, b) {
    const ba = used[a.name] ? 1 : 0;
    const bb = used[b.name] ? 1 : 0;
    if (ba !== bb) return ba - bb;
    return fairness(a, b);
  }).map(function (a) {
    const h = hist[norm_(a.name)] || { total: 0 };
    // Which jobs this one is allowed, so a dropdown offers the right
    // people for the place it is standing in.
    const jobs = {};
    [JOBS.GUIDE, JOBS.LOBBY, JOBS.TABLE].forEach(function (j) {
      jobs[j] = canDo(a, j);
    });
    // What this run has already given them, so she can see what else
    // they would be doing.
    const busyWith = used[a.name]
      ? used[a.name] + (guidingFor[norm_(a.name)] ? ' for ' + guidingFor[norm_(a.name)] : '')
      : '';
    return {
      name: a.name,
      note: [a.grade ? 'gr ' + a.grade : '', a.gender, trim_(a.presenting),
        trim_(a.strength), h.total + ' job(s)'].filter(Boolean).join(', '),
      canSolo: !!a.canSolo,
      jobs: jobs,
      busy: busyWith
    };
  });

  /* Where each family ends up at 9:06, over the whole tour, so she can
   * see any teacher who has been given too many. Nothing is moved: a
   * class over the limit is reported and left as it is. A family going
   * to a 5th grade language class is settled already and is left out. */
  /* Where each family ends up, and who else could take them.
   *
   * A family a 5th grader is hosting goes in with no guides named. That
   * asks the question without answering it: nothing is counted against
   * their guides' rooms, which is right because they are not going
   * there, and the list of who else could take them still comes back, so
   * a class visit can be changed in the dialog like anything else. */
  const landing = handbackAllocate_(dateVal, pairs.map(function (p) {
    /* No guides named asks the question without answering it: nothing is
     * counted against anybody's room, and the list of who could take the
     * family still comes back. That is what a family she has not staffed
     * yet needs, and a family a 5th grader is hosting too. */
    return {
      visitor: p.visitor.name,
      guides: (p.buddy || !p.guideNames.length) ? [] : p.guideNames
    };
  }));
  pairs.forEach(function (p) {
    const c = landing.byVisitor[norm_(p.visitor.name)];
    if (!c) return;
    p.classVisit = c.where ? {
      takers: c.takers, where: c.where.label, teacher: c.where.teacher,
      count: c.count, over: c.over, meeting: !!c.where.meeting
    } : null;
    p.classOptions = (c.options || []).slice();
    // Whether "both of them take them" is one of the answers on offer.
    p.classBoth = !!c.canBoth;
  });

  const everyone = [];
  // A student going round with somebody else shares those guides, so
  // counting them again would say four guides are out when two are.
  pairs.forEach(function (p) {
    if (p.follows) return;
    p.guideNames.forEach(function (g) { everyone.push(g); });
  });
  greeters.forEach(function (c) { c.chosen.forEach(function (n) { everyone.push(n); }); });

  return {
    date: dateKey_(dateVal),
    dateLabel: longDate_(dateVal),
    keptAnything: !!(kept && kept.any),
    newPairs: pairs.filter(function (p) { return !p.kept; }).length,
    pairs: pairs,
    guidesPer: perVisitor,
    greeters: greeters,
    free: free,
    spare: spare,
    overallMix: genderMix_(everyone, pool),
    overallRaceMix: traitMix_(everyone, pool, 'presenting'),
    assignedCount: everyone.length,
    classLoad: landing.byClass,
    classCap: landing.cap,
    warnings: setupWarnings_(all, visitors).concat(landing.problems || [])
      .concat(groupProblems)
  };
}

/**
 * Whether this visitor is a student of color, and so should have one
 * guide who is too.
 *
 * Read exactly as the ambassadors' column is: anything filled in that is
 * not white presenting. SOC, POC, African American, Asian and the
 * spelled-out forms all count; WP, W and White do not; blank is unknown
 * and carries no requirement.
 */
function needsSoCGuide_(visitorRace) {
  return isStudentOfColor_(visitorRace);
}

/* The Race (Presenting) column gets written all sorts of ways - the full
 * words, or WP and SOC, or just W. All of these read the same. */
var WHITE_PRESENTING_ = ['wp', 'w', 'white', 'white presenting', 'whitepresenting',
  'white-presenting', 'white present', 'caucasian'];
var STUDENT_OF_COLOR_ = ['soc', 'poc', 's of c', 'student of color', 'student of colour',
  'students of color', 'of color', 'of colour', 'color', 'colour', 'studentofcolor'];

function isWhitePresenting_(presenting) {
  return WHITE_PRESENTING_.indexOf(norm_(presenting)) !== -1;
}

/** Anything filled in that is not white presenting counts as a student of color. */
function isStudentOfColor_(presenting) {
  const v = norm_(presenting);
  return v !== '' && !isWhitePresenting_(v);
}

/** A value in that column that matches neither list - most likely a typo. */
function unrecognisedPresenting_(presenting) {
  const v = norm_(presenting);
  return v !== '' && !isWhitePresenting_(v) && STUDENT_OF_COLOR_.indexOf(v) === -1;
}

/** Two blank traits do not count as a match, or blanks would all clump. */
function sameTrait_(a, b) {
  const x = norm_(a), y = norm_(b);
  return x !== '' && x === y;
}

/** "2 Female, 1 Male" for a list of names. */
function traitMix_(names, pool, field) {
  const by = {};
  names.forEach(function (n) {
    const a = pool.filter(function (x) { return x.name === n; })[0];
    const v = (a && trim_(a[field])) || 'not given';
    by[v] = (by[v] || 0) + 1;
  });
  return Object.keys(by).sort().map(function (v) { return by[v] + ' ' + v; }).join(', ');
}

function genderMix_(names, pool) { return traitMix_(names, pool, 'gender'); }

/** Which grade could not be filled, and why, in plain words. */
function guideMissReason_(v, missing, pool, used, canDo, total, withWhom) {
  withWhom = withWhom || [];
  if (!total) return 'the Ambassadors sheet is empty';
  if (!pool.length) return 'no ambassador is marked Active - put Yes in the Active column';
  const parts = missing.map(function (slot) {
    const grades = [].concat(slot);
    if (!grades.length) return 'nobody eligible is free';
    const label = 'grade ' + grades.join(' or ');
    const inGrade = pool.filter(function (a) { return grades.indexOf(a.grade) !== -1; });
    if (!inGrade.length) return 'no ' + label + ' ambassador on the sheet at all';
    const free = inGrade.filter(function (a) { return !used[a.name] && canDo(a, JOBS.GUIDE); });
    if (!free.length) return 'every ' + label + ' ambassador is already assigned';
    const allClash = withWhom.length && free.every(function (a) {
      return withWhom.some(function (n) { return keptApart_(a.name, n); });
    });
    if (allClash) {
      return 'every ' + label + ' ambassador left is kept apart from ' + withWhom.join(' and ');
    }

    const noDetails = free.filter(function (a) { return !a.grade || !a.gender; }).length;
    if (noDetails) return noDetails + ' ' + label + ' ambassador(s) have no Gender filled in';
    return 'no ' + label + ' ambassador available';
  });
  return parts.join('; ');
}

/** Why a visitor could not be given a full pair, in plain words. */
function shortfallReason_(v, pool, used, canDo, total, wantGrades) {
  if (!total) return 'the Ambassadors sheet is empty';
  if (!pool.length) {
    return 'no ambassador is marked Active - put Yes in the Active column';
  }
  const left = pool.filter(function (a) { return !used[a.name] && canDo(a, JOBS.GUIDE); });
  if (!left.length) {
    const noDetails = pool.filter(function (a) { return !a.grade || !a.gender; }).length;
    if (noDetails === pool.length) {
      return 'every ambassador is missing Grade or Gender, so none can be matched';
    }
    return 'everyone eligible is already assigned';
  }
  const noDetails = left.filter(function (a) { return !a.grade || !a.gender; }).length;
  const slots = wantGrades && wantGrades.length ? wantGrades : [[v.grade]];
  const want = [];
  slots.forEach(function (slot) {
    [].concat(slot).forEach(function (g) { if (want.indexOf(g) === -1) want.push(g); });
  });
  const label = 'grade ' + want.join(' or ');
  const gradeOk = left.filter(function (a) { return !v.grade || want.indexOf(a.grade) !== -1; });
  if (!gradeOk.length) {
    return 'nobody left in ' + label +
      (noDetails ? ' (' + noDetails + ' ambassador(s) have no grade or gender filled in)' : '');
  }
  const bothOk = gradeOk.filter(function (a) { return !v.gender || norm_(a.gender) === norm_(v.gender); });
  if (!bothOk.length) return 'nobody left in ' + label + ' of that gender';
  return '';
}

/** Anything missing that will bite later, checked before you commit. */
function setupWarnings_(all, visitors) {
  const w = [];
  const active = all.filter(function (a) { return a.active; });
  if (!all.length) {
    w.push('The Ambassadors sheet has no names on it. Run First-Time Setup, or type them in.');
    return w;
  }
  if (!active.length) {
    w.push('None of the ' + all.length + ' ambassadors is marked Active. Put Yes in the ' +
      'Active column - a blank there means "not available", so nobody can be picked.');
    return w;
  }
  /* Named, not counted. "3 active ambassadors have no Split" leaves her
   * hunting down the sheet for which three, and somebody missing from a
   * dropdown is usually one of them. */
  const missing = function (field, label) {
    const who = active.filter(function (a) { return !a[field]; })
      .map(function (a) { return a.name; });
    if (!who.length) return;
    const shown = who.slice(0, 8).join(', ') +
      (who.length > 8 ? ' and ' + (who.length - 8) + ' more' : '');
    w.push('No ' + label + ': ' + shown + '.');
  };
  // Race (Presenting) has its own line further down, which says what a
  // blank there actually does, so it is not listed twice.
  const odd = {};
  active.forEach(function (a) {
    if (unrecognisedPresenting_(a.presenting)) odd[trim_(a.presenting)] = true;
  });
  if (Object.keys(odd).length) {
    w.push('Race (Presenting) has value(s) I do not recognise: ' +
      Object.keys(odd).map(function (x) { return '"' + x + '"'; }).join(', ') +
      '. Anything that is not white presenting is counted as a student of color, ' +
      'so check those are not typos. WP, W, White and White presenting all read as ' +
      'white presenting; SOC, POC and Student of color all read as a student of color.');
  }
  missing('grade', 'Grade - they can never be picked as a guide');
  missing('gender', 'Gender - they can never be picked as a guide');
  missing('split', 'Split - their teacher cannot be worked out');
  missing('pod', 'Homeroom');
  missing('email', 'Student Email - they will not be told they are on duty');
  missing('advisor', 'Advisor - their advisor will not be told');

  // The single Bell Schedule sheet, still sitting there after the
  // per-grade ones have taken over. Nothing reads it any more, and a
  // correction made on it would look like it had worked.
  const oldBell = ss_().getSheetByName(SHEETS.BELL);
  const newBell = BELL_GRADES_.filter(function (g) {
    const sh = ss_().getSheetByName(bellSheet_(g));
    return sh && sh.getLastRow() > 1;
  });
  if (oldBell && oldBell.getLastRow() > 1 && newBell.length) {
    w.push('The old "' + SHEETS.BELL + '" sheet is still there, and nothing reads it now - ' +
      newBell.join(', ') + ' took over, and anything you have corrected on the old one was ' +
      'carried across when they were built. Correcting it again would change nothing, so ' +
      'delete it once you are happy with the new ones.');
  }

  // A blank Race cell reads as neither, so that ambassador can never
  // satisfy the student of color rule and never trips the two-of-them
  // rule either. Worth saying out loud, because it looks like nothing.
  const noRace = active.filter(function (a) { return !a.presenting; });
  if (noRace.length) {
    w.push(noRace.length + ' active ambassador(s) have nothing in Race (Presenting), so ' +
      'they count as neither: ' + noRace.slice(0, 8).map(function (a) { return a.name; }).join(', ') +
      (noRace.length > 8 ? ' and ' + (noRace.length - 8) + ' more' : '') + '.');
  }

  // Two columns with the same heading: the script reads the first, she
  // types in the other, and the values never arrive.
  const twice = duplicateHeaders_(SHEETS.AMBASSADORS);
  if (twice.length) {
    w.push('The Ambassadors sheet has two columns headed ' + twice.join(', ') +
      '. Only the leftmost is read, so anything typed in the other is ignored. ' +
      'Delete or rename the spare.');
  }

  const apart = keepApart_();
  if (apart.unknown.length) {
    w.push('Keep Apart names nobody on the Ambassadors sheet: ' +
      apart.unknown.join(', ') + '. Those pairs are being ignored - check the spelling.');
  }
  if (apart.ambiguous.length) {
    w.push('Keep Apart says ' + apart.ambiguous.join(', ') +
      ', and more than one ambassador goes by that name. Write the full name, or ' +
      'those pairs are ignored.');
  }

  const buddyNoGender = buddies_().filter(function (b) { return b.canHost && !b.gender; }).length;
  if (buddyNoGender && visitors.some(function (v) { return classVisitLanguage_(v.classVisit); })) {
    w.push(buddyNoGender + ' of the 5th graders who can host have no Gender on the ' +
      '5th Grade Buddies sheet, so a visiting girl cannot be matched with a girl.');
  }

  const noTeacherEmail = rows_(SHEETS.TEACHERS).filter(function (r) {
    return trim_(r[0]) && !trim_(r[2]);
  }).length;
  if (noTeacherEmail) w.push(noTeacherEmail + ' teacher(s) have no email address on the Teachers sheet.');

  const SUGGESTED_ = { '5': '6 and 6', '6': '6 and 6', '7': '6 and 7', '8': '7 and 8' };
  const spoiled = [];
  ['5', '6', '7', '8'].forEach(function (g) {
    if (settingRaw_('Guide Grades for Rising ' + g) instanceof Date) spoiled.push(g);
  });
  if (spoiled.length) {
    w.push('Google Sheets has turned ' + (spoiled.length === 1 ? 'one of the "Guide Grades" ' +
      'settings' : 'the "Guide Grades" settings') + ' into a date, because "6, 7" reads to ' +
      'it as the 7th of June. Nothing is broken - those tours are still being paired ' +
      'correctly - but to put it right: select column B on Settings, Format > Number > ' +
      'Plain text, then retype ' +
      spoiled.map(function (g) {
        return 'Rising ' + g + ' as "' + SUGGESTED_[g] + '"';
      }).join(', ') + '.');
  }

  // A slot that would go unfilled because the school has nobody in the
  // grades it asks for. A slot naming several grades is only a problem
  // when every one of them is empty, and a slot naming none at all - a
  // visitor with no Grade on file - asks for nothing in particular.
  const needed = {};
  visitors.forEach(function (v) {
    usableGrades_(guideGradesFor_(v.grade, 2), active).forEach(function (slot) {
      const grades = [].concat(slot).filter(Boolean);
      if (!grades.length) return;
      if (grades.some(function (g) {
        return active.some(function (a) { return a.grade === g; });
      })) return;
      needed[grades.join(' or ')] = true;
    });
  });
  Object.keys(needed).sort().forEach(function (label) {
    w.push('No grade ' + label + ' ambassador is on the sheet, and a visitor this week ' +
      'needs one. Put one on the Ambassadors sheet, or change "Guide Grades for ' +
      'Rising ..." on Settings.');
  });

  // Nothing here about a visitor with no Grade, Gender, Race or Borough.
  // A blank column is her leaving that rule out on purpose, and the
  // staffing dialog already says so on the visitor's own row.
  return w;
}

/**
 * Her own changes to a pair, made in the staffing dialog before anything
 * is written. Each one is {visitor, from, to}.
 *
 * The plan is what gets saved, so these are the last word: the only
 * things refused are the ones that would break the sheet rather than a
 * matching rule - somebody who is not there, not Active, already
 * working that tour, or kept apart from the guide they would stand
 * beside. Everything else goes through, and what it does to the pair is
 * handed back so it can be said out loud.
 */
function applySwaps_(plan, swaps, ignored) {
  /* Nothing is dropped in silence. Every change the dialog asks for that
   * cannot be done says why, and the answer prints it: a save that looks
   * like it worked and changed nothing is the one thing this must never
   * do again. */
  const note = function (x, why) {
    if (ignored) {
      ignored.push((trim_(x.to) || trim_(x.from) || 'a change') +
        (trim_(x.visitor) ? ' for ' + trim_(x.visitor)
          : (trim_(x.job) ? ' on the ' + trim_(x.job) + ' crew' : '')) + ': ' + why);
    }
    return false;
  };
  const list = [].concat(swaps || []).filter(function (x) {
    if (!x) return false;
    /* An empty place being filled: one on a family that has fewer guides
     * than it should, or one on a greeting crew, which says which crew
     * rather than which family. */
    if (x.add) return !!trim_(x.to) && (!!trim_(x.visitor) || !!trim_(x.job));
    if (x.drop) return !!trim_(x.from);      // this place taken off altogether
    if (!trim_(x.to)) return note(x, 'nobody was chosen for it');
    /* Nothing to do only where the plan's own name for that place is the
     * one she picked. Comparing the two names alone threw away every
     * change if anything had already written her pick into the plan, so
     * where the dialog says which place it means, that is read instead. */
    if (x.slot !== undefined && x.slot !== null && trim_(x.visitor)) {
      const p = (function () {
        const own = plan.pairs.filter(function (q) {
          return norm_(q.visitor.name) === norm_(x.visitor);
        })[0];
        if (!own || !own.follows) return own;
        return plan.pairs.filter(function (q) {
          return norm_(q.visitor.name) === norm_(own.follows);
        })[0] || own;
      })();
      const standing = p ? p.guideNames[Number(x.slot)] : '';
      if (standing) {
        if (norm_(x.to) === norm_(standing)) {
          return note(x, 'they are already on that place');
        }
        return true;
      }
      if (!p) return note(x, 'that family is not on this tour any more');
    }
    if (!trim_(x.from)) return note(x, 'the dialog did not say which place it was');
    if (norm_(x.to) === norm_(x.from)) return note(x, 'they are already on that place');
    return true;
  });
  if (!list.length) return [];

  const byName = {};
  ambassadors_().forEach(function (a) { byName[norm_(a.name)] = a; });

  /* Everybody the plan already has a job for. Picking one of them puts
   * them on the new place as well: nobody is taken off anything, because
   * one student can do more than one job on a tour. A greeter can guide,
   * and can be handed a family at the end of it.
   *
   * What else they are down for is said out loud instead, so a clash she
   * did not mean is on the screen in front of her rather than only on
   * the tracker. */
  const taken = {};
  const panel = {};
  (plan.free || []).forEach(function (f) { if (f.onPanel) panel[norm_(f.name)] = true; });
  plan.pairs.forEach(function (p) {
    /* A student going round with somebody else has no places of their
     * own: those guides stand on the row that leads, and that is the
     * row anything about them has to be done to. */
    if (p.follows) return;
    (p.guideNames || []).forEach(function (g) { taken[norm_(g)] = true; });
    if (p.buddy) taken[norm_(p.buddy.name)] = true;
  });
  plan.greeters.forEach(function (c) {
    c.chosen.forEach(function (n) { taken[norm_(n)] = true; });
  });

  /**
   * What else she has this one down for, said rather than undone.
   *
   * One student can hold more than one job on a tour: a greeter can
   * guide, and can be handed a family at the end of it. So a name picked
   * for a place keeps everything else it already has, and what that is
   * gets said out loud, so a clash she did not mean is on the screen in
   * front of her rather than only on the tracker afterwards.
   *
   * One thing cannot stack, and it is the same job twice rather than two
   * jobs: a guide cannot walk two families at the same time. Picking a
   * guide onto another family still moves them, which is what the
   * dropdowns are for, and still says what it left behind. Two children
   * who are to go round together on one pair of guides are asked for
   * with "goes round" instead, and that is what the refusal says.
   */
  const alsoDoing = function (name, forVisitor, forJob) {
    const said = [];
    let moved = '';
    plan.pairs.forEach(function (p) {
      if (p.follows) return;
      if (p.buddy && norm_(p.buddy.name) === norm_(name)) {
        said.push('hosting ' + p.visitor.name + ' for their class visit');
      }
      let at = -1;
      (p.guideNames || []).forEach(function (g, i) { if (norm_(g) === norm_(name)) at = i; });
      if (at === -1) return;
      if (!forVisitor) {
        // A crew place, or the panel: guiding is another job, so it stays.
        said.push('guiding ' + p.visitor.name);
        return;
      }
      /* Already on this very family. Moving them here would leave the
       * family with one guide by a side door, and there is a plain way
       * to ask for that, so it says so instead of quietly doing it. */
      if (norm_(p.visitor.name) === norm_(forVisitor)) {
        throw new Error(name + ' is already guiding ' + p.visitor.name +
          '. To make it one guide, pick "nobody" on the other place instead.');
      }
      if (p.guideNames.length < 2) {
        throw new Error(name + ' is the only guide ' + p.visitor.name + ' has, so ' +
          'moving them would leave ' + p.visitor.name + ' with nobody, and one guide ' +
          'cannot walk two families at the same time. If you want both children to go ' +
          'round together, on the same guides and the same route, set "goes round" to ' +
          '"with ' + p.visitor.name + '" on the other one\'s row instead. Otherwise ' +
          'give ' + p.visitor.name + ' somebody else first.');
      }
      p.guideNames.splice(at, 1);
      p.guides.splice(at, 1);
      if (p.guideSolo) p.guideSolo.splice(at, 1);
      p.solo = p.guideNames.join(', ');
      p.swapped = true;
      delete taken[norm_(name)];
      moved = name + ' comes off ' + p.visitor.name + ', who is down to ' +
        p.guideNames.join(' and ') + '. A guide cannot walk two families at once.';
    });
    plan.greeters.forEach(function (c) {
      // The crew she is picking on says it where it is picked.
      if (forJob && c.job === forJob) return;
      if (c.chosen.some(function (n) { return norm_(n) === norm_(name); })) {
        said.push('on the ' + c.job + ' crew');
      }
    });
    if (panel[norm_(name)]) said.push('on the panel');
    const note = said.length
      ? name + ' is also ' + said.join(' and ') +
        ', and stays on it: nobody is taken off a job for another one.'
      : '';
    return [moved, note].filter(Boolean).join(' ');
  };

  /* Where a family's guide places really are.
   *
   * Two children going round together share one set, kept on the row
   * that leads, and the dialog only draws dropdowns there. But she can
   * put them together in the same save as a guide she picked on the
   * other row a moment earlier, and that pick has to land on the places
   * that now exist rather than on a row that no longer has any. */
  const pairFor = function (visitor) {
    const p = plan.pairs.filter(function (q) {
      return norm_(q.visitor.name) === norm_(visitor);
    })[0];
    if (!p || !p.follows) return p;
    return plan.pairs.filter(function (q) {
      return norm_(q.visitor.name) === norm_(p.follows);
    })[0] || p;
  };

  const out = [];
  list.forEach(function (x) {
    const who = x.drop ? null : byName[norm_(x.to)];
    let moved = '';
    if (!x.drop) {
      if (!who) throw new Error(trim_(x.to) + ' is not on the Ambassadors sheet.');
      if (!who.active) throw new Error(who.name + ' is not marked Active.');
      /* Two empty places on one family and the same name chosen in both.
       * Said and skipped, before anything tries to move them off the
       * place they are already standing in, which is this one. */
      if (x.add && !x.job) {
        const already = pairFor(x.visitor);
        if (already && already.guideNames.some(function (g) {
          return norm_(g) === norm_(who.name);
        })) {
          note(x, 'they are already walking that family');
          return;
        }
      }
      /* The same thing on a crew: the same name chosen in two of its
       * empty places. Said and skipped before anything moves them off
       * the place they are already standing in, which is this one. */
      if (x.add && x.job) {
        const already = plan.greeters.filter(function (c) {
          return c.job === x.job;
        })[0];
        if (already && already.chosen.some(function (n) {
          return norm_(n) === norm_(who.name);
        })) {
          note(x, 'they are already on that crew');
          return;
        }
      }
      /* Already working this tour: they take this place as well, and
       * what else they are down for is said. */
      if (taken[norm_(who.name)]) moved = alsoDoing(who.name, x.visitor, x.job);
    }
    /* A second guide put back on a family that is walking with one.
     * The other way round from a drop, and the same in reverse: the
     * family has a pair again and nothing else about them changes. */
    if (x.add && !x.job) {
      const pair = pairFor(x.visitor);
      if (!pair) {
        throw new Error('Nobody called ' + trim_(x.visitor) + ' is visiting that day ' +
          'any more. Close this and run Staff a Tour again.');
      }
      if (pair.guideNames.length >= (plan.guidesPer || 2)) {
        throw new Error(pair.visitor.name + ' already has ' + pair.guideNames.length +
          ' guides. Close this and run Staff a Tour again.');
      }
      if (pair.guideNames.some(function (g) { return norm_(g) === norm_(who.name); })) {
        return note(x, 'they are already walking that family');
      }
      const clash = pair.guideNames.filter(function (g) { return keptApart_(who.name, g); });
      if (clash.length) {
        throw new Error(who.name + ' and ' + clash.join(' and ') +
          ' are on the Keep Apart list, so they cannot walk the same family.');
      }
      taken[norm_(who.name)] = true;
      pair.guideNames.push(who.name);
      pair.guides.push(who.name + ' (grade ' + (who.grade || '?') + ')');
      if (pair.guideSolo) pair.guideSolo.push(!!who.canSolo);
      pair.solo = '';
      pair.short = 0;
      pair.swapped = true;
      out.push({
        visitor: pair.visitor.name, from: '', to: who.name, added: true,
        problems: pairProblems_(pair.visitor, pair.guideNames).concat(moved ? [moved] : [])
      });
      return;
    }

    // A greeting crew: a flat list of names, no pair and no rules about
    // who stands next to whom. Taking one off just makes the crew smaller.
    if (x.job && x.job !== JOBS.GUIDE) {
      const cr = plan.greeters.filter(function (c) { return c.job === x.job; })[0];
      if (!cr) throw new Error('There is no ' + trim_(x.job) + ' crew on this tour.');
      /* An empty place on the crew. With the crews hers to pick this is
       * how they are staffed at all, so it is the ordinary case rather
       * than the exception. */
      if (x.add) {
        if (cr.chosen.length >= cr.needed) {
          throw new Error('The ' + cr.job + ' crew already has ' + cr.chosen.length +
            ' on it. Close this and run Staff a Tour again.');
        }
        const clash = cr.chosen.filter(function (n) { return keptApart_(who.name, n); });
        if (clash.length) {
          throw new Error(who.name + ' and ' + clash.join(' and ') +
            ' are on the Keep Apart list, so they cannot work the same crew.');
        }
        taken[norm_(who.name)] = true;
        cr.chosen.push(who.name);
        cr.short = Math.max(0, cr.needed - cr.chosen.length);
        cr.swapped = true;
        out.push({ visitor: '', job: cr.job, from: '', to: who.name, added: true,
          problems: moved ? [moved] : [] });
        return;
      }
      let where = -1;
      cr.chosen.forEach(function (n, i) { if (norm_(n) === norm_(x.from)) where = i; });
      if (where === -1) {
        throw new Error(trim_(x.from) + ' is not on the ' + x.job +
          ' crew any more. Close this and run Staff a Tour again.');
      }
      delete taken[norm_(cr.chosen[where])];
      if (x.drop) {
        out.push({ visitor: '', job: x.job, from: cr.chosen[where], to: '', problems: [] });
        cr.chosen.splice(where, 1);
      } else {
        taken[norm_(who.name)] = true;
        out.push({ visitor: '', job: x.job, from: cr.chosen[where], to: who.name,
          problems: moved ? [moved] : [] });
        cr.chosen[where] = who.name;
      }
      cr.short = Math.max(0, cr.needed - cr.chosen.length);
      cr.swapped = true;
      return;
    }

    const pair = pairFor(x.visitor);
    if (!pair) {
      throw new Error('Nobody called ' + trim_(x.visitor) + ' is visiting that day any more. ' +
        'Close this and run Staff a Tour again.');
    }
    /* Which of the family's places this is about.
     *
     * The name is looked for first, since that is what she saw. Where it
     * is not there any more the place she pointed at is used instead: a
     * change must never be dropped for a name that has moved on, which
     * is how a whole afternoon of changes once saved as the plan. */
    let at = -1;
    pair.guideNames.forEach(function (g, i) { if (norm_(g) === norm_(x.from)) at = i; });
    if (at === -1 && x.slot !== undefined && x.slot !== null &&
        pair.guideNames[Number(x.slot)]) {
      at = Number(x.slot);
    }
    if (at === -1) {
      throw new Error(trim_(x.from) + ' is not guiding ' + pair.visitor.name +
        ' any more. Close this and run Staff a Tour again.');
    }
    const beside = pair.guideNames.filter(function (g, i) { return i !== at; });

    // Taking a place off on purpose: one guide walks the family. The one
    // thing refused is emptying the pair, because then nobody is with
    // them at all.
    if (x.drop) {
      if (!beside.length) {
        throw new Error('Taking ' + pair.guideNames[at] + ' off would leave ' +
          pair.visitor.name + ' with nobody at all.');
      }
      const notes = pairProblems_(pair.visitor, beside);
      beside.forEach(function (g) {
        const a = byName[norm_(g)];
        if (a && !a.canSolo) notes.push(g + ' is not marked Can Solo on the Ambassadors sheet');
      });
      delete taken[norm_(pair.guideNames[at])];
      out.push({
        visitor: pair.visitor.name, from: pair.guideNames[at], to: '',
        solo: beside.join(' and '), problems: notes
      });
      pair.guideNames.splice(at, 1);
      pair.guides.splice(at, 1);
      if (pair.guideSolo) pair.guideSolo.splice(at, 1);
      pair.solo = beside.join(', ');
      pair.short = 0;
      pair.swapped = true;
      return;
    }

    const clash = beside.filter(function (g) { return keptApart_(who.name, g); });
    if (clash.length) {
      throw new Error(who.name + ' and ' + clash.join(' and ') +
        ' are on the Keep Apart list, so they cannot walk the same family.');
    }

    delete taken[norm_(pair.guideNames[at])];
    taken[norm_(who.name)] = true;
    out.push({
      visitor: pair.visitor.name, from: pair.guideNames[at], to: who.name,
      problems: pairProblems_(pair.visitor, beside.concat([who.name]))
        .concat(moved ? [moved] : [])
    });
    pair.guideNames[at] = who.name;
    pair.guides[at] = who.name + ' (grade ' + (who.grade || '?') + ')';
    pair.swapped = true;
  });

  // A swap after a place was taken off changes who is left walking the
  // family, so the answer is worked out once everything has been applied
  // rather than at the moment of the drop.
  plan.pairs.forEach(function (p) {
    if (!p.solo) return;
    p.solo = p.guideNames.join(', ');
    out.forEach(function (w) {
      if (!w.solo || norm_(w.visitor) !== norm_(p.visitor.name)) return;
      w.solo = p.guideNames.join(' and ');
      const notes = pairProblems_(p.visitor, p.guideNames);
      p.guideNames.forEach(function (g) {
        const a = byName[norm_(g)];
        if (a && !a.canSolo) notes.push(g + ' is not marked Can Solo on the Ambassadors sheet');
      });
      w.problems = notes;
    });
  });
  return out;
}

/**
 * Writes the Class Visit column on the Tour Tracker for one date.
 *
 * Read entirely off the sheets, so it is right whatever changed it: the
 * staffing dialog, a swap on Change Who Is Working, or a name she typed
 * into Class Visit To herself. Every one of those calls it, because a
 * column that quietly goes stale is worse than no column.
 */
function refreshClassVisits_(dateVal) {
  const N = SHEETS.TRACKER;
  const cvCol = optionalCol_(N, 'Class Visit');
  if (cvCol === -1) return 0;
  const tracker = sheet_(N);
  const landing = handbackChoices_(dateVal).byVisitor;

  // The 5th grade buddy each family is going to, off the tracker's own
  // Class Buddy rows rather than off a plan that may not exist.
  const buddyIndex = {};
  buddies_().forEach(function (b) { buddyIndex[norm_(b.name)] = b; });
  const buddyOf = {};
  const guidesOf = {};
  rows_(N).forEach(function (r) {
    if (!sameDay_(toDate_(r[col_(N, 'Tour Date')]), dateVal)) return;
    const job = trim_(r[col_(N, 'Job')]);
    const visitor = norm_(r[col_(N, 'Prospective Student(s)')]);
    if (job === JOBS.BUDDY) {
      const b = buddyIndex[norm_(r[col_(N, 'Ambassador')])];
      if (b) buddyOf[visitor] = b;
    } else if (job === JOBS.GUIDE) {
      (guidesOf[visitor] = guidesOf[visitor] || []).push(trim_(r[col_(N, 'Ambassador')]));
    }
  });

  let written = 0;
  rows_(N).forEach(function (r, i) {
    if (!sameDay_(toDate_(r[col_(N, 'Tour Date')]), dateVal)) return;
    const job = trim_(r[col_(N, 'Job')]);
    const who = trim_(r[col_(N, 'Ambassador')]);
    const visitor = trim_(r[col_(N, 'Prospective Student(s)')]);
    const b = buddyOf[norm_(visitor)];
    const c = landing[norm_(visitor)];
    let say = '';
    if (job === JOBS.BUDDY && b) {
      say = b.language + ' with ' + b.teacher + ' in ' + b.room;
    } else if (job === JOBS.PASSOFF && c && c.where) {
      say = 'Given ' + visitor + ' in ' + c.where.label;
    } else if (job === JOBS.GUIDE) {
      if (b) {
        say = 'Hands over to ' + b.name + ' - ' + b.language + ' in ' + b.room;
      } else if (c && c.where) {
        const mine = c.takers.some(function (n) { return norm_(n) === norm_(who); });
        const pair = guidesOf[norm_(visitor)] || [];
        const passed = !c.takers.some(function (n) {
          return pair.some(function (g) { return norm_(g) === norm_(n); });
        });
        if (mine) {
          say = 'Takes them to ' + c.where.label +
            (c.where.teacher ? ' (' + c.where.teacher + ')' : '');
        } else if (passed) {
          say = 'PASS OFF to ' + c.takers.join(' and ') + ' - ' + c.where.label;
        } else {
          say = 'Goes back to class - ' + c.takers.join(' and ') + ' takes them to ' +
            c.where.label;
        }
      }
    }
    // Cleared as well as set, so a row that no longer takes anybody
    // anywhere does not keep yesterday's answer.
    if (trim_(r[cvCol]) !== say) {
      tracker.getRange(i + 2, cvCol + 1).setValue(say);
      written++;
    }
  });
  clearReadCache_();
  return written;
}

/** Writes a plan to the Tour Tracker and back onto Prospective Students. */
function commitTour(dateStr, keepExisting, panelists, swaps, handoffs, groups) {
  /* The panel is written before anything is worked out.
   *
   * The greeting crew downstairs comes off the panel, so the panel has to
   * be on the tracker before the crews are picked. Saved afterwards, as
   * it was, a panel submitted at the same moment as everything else only
   * reached the crew on the next run.
   */
  const panelFirst = savePanel_(toDate_(dateStr) || nextTourDate_(), panelists, null);
  if (panelFirst) clearReadCache_();

  /* Who goes round with whom, before anything is worked out: the pairing
   * decides whose row the guide places are on and how many routes are
   * handed out, so it has to be on the sheet before the planning reads
   * it. */
  const grouped = saveGroups_(toDate_(dateStr) || nextTourDate_(), groups);
  if (grouped.length) clearReadCache_();

  const plan = planTour(dateStr, keepExisting);
  /* What the dialog asked for, and anything it asked for that could not
   * be done, both handed back so the answer can say so. */
  const asked = [].concat(swaps || []).filter(function (x) { return !!x; })
    .map(function (x) {
      return (x.drop ? trim_(x.from) + ' off'
        : (x.add ? 'add ' + trim_(x.to) : trim_(x.from) + ' to ' + trim_(x.to))) +
        (trim_(x.visitor) ? ' (' + trim_(x.visitor) + ')' : '');
    });
  const ignored = [];
  const swapped = applySwaps_(plan, swaps, ignored);
  /* A student going round with somebody else reads their guides off the
   * row that leads, so whatever she just changed there has to reach them
   * before any of it is written. The two of them share those guides: a
   * swap on the one row is a swap for both children. */
  {
    const lead = {};
    plan.pairs.forEach(function (p) { if (!p.follows) lead[norm_(p.visitor.name)] = p; });
    plan.pairs.forEach(function (p) {
      const with_ = p.follows && lead[norm_(p.follows)];
      if (!with_) return;
      p.guideNames = with_.guideNames.slice();
      p.guides = with_.guides.slice();
      p.guideSolo = (with_.guideSolo || []).slice();
      p.route = with_.route;
      p.swapped = with_.swapped;
    });
  }
  clearReadCache_();               // the tracker is about to change
  const dateVal = toDate_(plan.date);
  const N = SHEETS.TRACKER;
  const tracker = sheet_(N);

  // Starting this date over: clear out what the command put there before.
  // Panelists are hers, put in by hand, so they are never touched - and
  // when she is topping up, nothing is cleared at all.
  if (!keepExisting) {
    const mine = {};
    [JOBS.GUIDE, JOBS.BUDDY, JOBS.LOBBY, JOBS.TABLE, JOBS.PASSOFF]
      .forEach(function (j) { mine[j] = true; });
    const existing = rows_(N);
    for (let i = existing.length - 1; i >= 0; i--) {
      if (!sameDay_(toDate_(existing[i][col_(N, 'Tour Date')]), dateVal)) continue;
      if (!mine[trim_(existing[i][col_(N, 'Job')])]) continue;
      tracker.deleteRow(i + 2);
    }
  }

  /* Something she has changed that was already on the tracker. The new
   * name is about to be written, so the one it replaces has to come off,
   * or the old row would sit there beside it. Only the pairs and crews
   * she actually touched are looked at; the rest of the tour is left
   * exactly as it was. */
  if (keepExisting && swapped.length) {
    const wantGuide = {};
    plan.pairs.forEach(function (p) {
      if (!p.swapped) return;
      const set = {};
      (p.guideNames || []).forEach(function (g) { set[norm_(g)] = true; });
      wantGuide[norm_(p.visitor.name)] = set;
    });
    const wantCrew = {};
    plan.greeters.forEach(function (c) {
      if (!c.swapped) return;
      const set = {};
      c.chosen.forEach(function (n) { set[norm_(n)] = true; });
      wantCrew[c.job] = set;
    });
    const had = rows_(N);
    for (let i = had.length - 1; i >= 0; i--) {
      if (!sameDay_(toDate_(had[i][col_(N, 'Tour Date')]), dateVal)) continue;
      const job = trim_(had[i][col_(N, 'Job')]);
      const who = norm_(had[i][col_(N, 'Ambassador')]);
      if (job === JOBS.GUIDE) {
        const set = wantGuide[norm_(had[i][col_(N, 'Prospective Student(s)')])];
        if (set && !set[who]) tracker.deleteRow(i + 2);
      } else if (wantCrew[job] && !wantCrew[job][who]) {
        tracker.deleteRow(i + 2);
      }
    }
    clearReadCache_();
  }

  // A row already on the tracker is never written twice.
  const seenRow = {};
  rows_(N).forEach(function (r) {
    if (!sameDay_(toDate_(r[col_(N, 'Tour Date')]), dateVal)) return;
    seenRow[norm_(r[col_(N, 'Ambassador')]) + '|' + norm_(r[col_(N, 'Job')]) + '|' +
      norm_(r[col_(N, 'Prospective Student(s)')])] = true;
  });
  const fresh = function (row) {
    const key = norm_(row[col_(N, 'Ambassador')]) + '|' + norm_(row[col_(N, 'Job')]) + '|' +
      norm_(row[col_(N, 'Prospective Student(s)')]);
    if (seenRow[key]) return false;
    seenRow[key] = true;
    return true;
  };

  const out = [];
  plan.pairs.forEach(function (p) {
    (p.guideNames || p.guides).forEach(function (g) {
      const row = blankRow_(N);
      row[col_(N, 'Tour Date')] = dateVal;
      row[col_(N, 'Ambassador')] = g;
      row[col_(N, 'Job')] = JOBS.GUIDE;
      row[col_(N, 'Prospective Student(s)')] = p.visitor.name;
      row[col_(N, 'Route')] = p.route;
      if (fresh(row)) out.push(row);
    });
  });
  plan.pairs.forEach(function (p) {
    if (!p.buddy) return;
    const row = blankRow_(N);
    row[col_(N, 'Tour Date')] = dateVal;
    row[col_(N, 'Ambassador')] = p.buddy.name;
    row[col_(N, 'Job')] = JOBS.BUDDY;
    row[col_(N, 'Prospective Student(s)')] = p.visitor.name;
    row[col_(N, 'Notes')] = p.handoff;
    if (fresh(row)) out.push(row);
  });
  plan.greeters.forEach(function (c) {
    c.chosen.forEach(function (n) {
      const row = blankRow_(N);
      row[col_(N, 'Tour Date')] = dateVal;
      row[col_(N, 'Ambassador')] = n;
      row[col_(N, 'Job')] = c.job;
      if (fresh(row)) out.push(row);
    });
  });
  if (out.length) {
    tracker.getRange(tracker.getLastRow() + 1, 1, out.length, out[0].length).setValues(out);
    tracker.getRange(2, col_(N, 'Tour Date') + 1, tracker.getLastRow() - 1, 1)
      .setNumberFormat('yyyy-mm-dd');
  }

  /* The route on every guide row, kept in step with the plan.
   *
   * A row is only written once, so a family whose route has since
   * changed went on carrying the old number: putting two children
   * together gave them one route everywhere except on the tracker, which
   * is what the printouts and the emails read. */
  {
    const rcol = optionalCol_(N, 'Route');
    if (rcol !== -1) {
      const want = {};
      plan.pairs.forEach(function (p) { want[norm_(p.visitor.name)] = trim_(p.route); });
      let moved = 0;
      clearReadCache_();
      rows_(N).forEach(function (r, i) {
        if (!sameDay_(toDate_(r[col_(N, 'Tour Date')]), dateVal)) return;
        if (trim_(r[col_(N, 'Job')]) !== JOBS.GUIDE) return;
        const v = norm_(r[col_(N, 'Prospective Student(s)')]);
        if (want[v] === undefined || trim_(r[rcol]) === want[v]) return;
        tracker.getRange(i + 2, rcol + 1).setValue(want[v]);
        moved++;
      });
      if (moved) clearReadCache_();
    }
  }

  /* A row for whoever is handed a family at the end. They have a real
   * duty that morning, so they belong on the tracker like anyone else:
   * on the roster, in the counts, and there to tick off afterwards.
   * The landing is worked out below, after the guides are written, so
   * these rows go in there rather than here. */

  // Already written, before the plan was worked out, so the crew that
  // comes off the panel could see it.
  const panel = panelFirst;
  refreshCounts_();

  const P = SHEETS.PROSPECTIVE;
  const psheet = sheet_(P);
  const toCol = optionalCol_(P, 'Class Visit To');
  const passCol = optionalCol_(P, 'Pass Off');

  /* Her own answer to "who takes this family to class", picked in the
   * dialog. It is written before the landing is worked out, because
   * working out the landing reads this column back. */
  const wentFifth = {};              // visitor -> the 5th grader hosting them
  clearReadCache_();                 // the rows just written are what it reads
  if (toCol !== -1) {
    [].concat(handoffs || []).forEach(function (h) {
      if (!h || !trim_(h.visitor)) return;
      if (!h.clear && !trim_(h.to)) return;
      const v = prospectiveFor_(dateVal).filter(function (x) {
        return norm_(x.name) === norm_(h.visitor);
      })[0];
      if (!v) return;

      /* A 5th grader is not a hand-off at all: it is the class visit the
       * script has always had, so it is written as one. The Class Visit
       * column says which language class, a Class Buddy row says who is
       * hosting, and Class Visit To and Pass Off are left empty, because
       * from here on everything reads the buddy row. */
      const fifth = buddies_().filter(function (b) {
        return b.canHost && norm_(b.name) === norm_(h.to);
      })[0];
      if (!h.clear && fifth) {
        const cvCol = optionalCol_(P, 'Class Visit');
        if (cvCol !== -1) {
          psheet.getRange(v.row, cvCol + 1).setValue('5th grade ' + fifth.language);
        }
        psheet.getRange(v.row, toCol + 1).setValue('');
        if (passCol !== -1) psheet.getRange(v.row, passCol + 1).setValue('');
        // Whoever was hosting this family before gives way to the one she
        // has just picked, and a Pass Off left over from an earlier run
        // goes with them.
        const had = rows_(N);
        for (let i = had.length - 1; i >= 0; i--) {
          if (!sameDay_(toDate_(had[i][col_(N, 'Tour Date')]), dateVal)) continue;
          const job = trim_(had[i][col_(N, 'Job')]);
          if (job !== JOBS.BUDDY && job !== JOBS.PASSOFF) continue;
          if (norm_(had[i][col_(N, 'Prospective Student(s)')]) !== norm_(v.name)) continue;
          if (job === JOBS.BUDDY &&
              norm_(had[i][col_(N, 'Ambassador')]) === norm_(fifth.name)) continue;
          tracker.deleteRow(i + 2);
        }
        clearReadCache_();
        const already = rows_(N).some(function (r) {
          return sameDay_(toDate_(r[col_(N, 'Tour Date')]), dateVal) &&
            trim_(r[col_(N, 'Job')]) === JOBS.BUDDY &&
            norm_(r[col_(N, 'Ambassador')]) === norm_(fifth.name) &&
            norm_(r[col_(N, 'Prospective Student(s)')]) === norm_(v.name);
        });
        if (!already) {
          const row = blankRow_(N);
          row[col_(N, 'Tour Date')] = dateVal;
          row[col_(N, 'Ambassador')] = fifth.name;
          row[col_(N, 'Job')] = JOBS.BUDDY;
          row[col_(N, 'Prospective Student(s)')] = v.name;
          row[col_(N, 'Notes')] = buddyHandoff_({ visitor: { name: v.name } }, fifth,
            setting_('Class Visit Handoff Time', '9:06'), setting_('Tour End Time', '9:25'));
          tracker.getRange(tracker.getLastRow() + 1, 1, 1, row.length).setValues([row]);
          tracker.getRange(2, col_(N, 'Tour Date') + 1, tracker.getLastRow() - 1, 1)
            .setNumberFormat('yyyy-mm-dd');
        }
        clearReadCache_();
        wentFifth[norm_(v.name)] = fifth;
        return;
      }

      // Called off: the column is emptied so nothing is read back as an
      // instruction, and the family goes to their own guide again.
      psheet.getRange(v.row, toCol + 1).setValue(h.clear ? '' : trim_(h.to));
      // Pass Off is what turns the cell from a record of what happened
      // into an instruction, so it is set in the same breath.
      if (passCol !== -1) {
        psheet.getRange(v.row, passCol + 1).setValue(h.clear ? '' : 'Yes');
      }
    });
    clearReadCache_();
  }
  const landing = handbackChoices_(dateVal).byVisitor;

  /* A row on the tracker for whoever is handed a family at the end. They
   * have a real duty that morning, so they belong on it like anyone
   * else: on the roster, in the counts, and there to tick off
   * afterwards. Anyone already on the tracker for that family keeps
   * their own row instead. */
  const passRows = [];
  const already = {};
  rows_(N).forEach(function (r) {
    if (!sameDay_(toDate_(r[col_(N, 'Tour Date')]), dateVal)) return;
    already[norm_(r[col_(N, 'Ambassador')]) + '|' + norm_(r[col_(N, 'Job')]) + '|' +
      norm_(r[col_(N, 'Prospective Student(s)')])] = true;
  });
  const receivers = passOffReceivers_(dateVal);
  Object.keys(receivers).forEach(function (name) {
    receivers[name].forEach(function (r) {
      const key = norm_(name) + '|' + norm_(JOBS.PASSOFF) + '|' + norm_(r.visitor);
      if (already[key]) return;
      already[key] = true;
      const row = blankRow_(N);
      row[col_(N, 'Tour Date')] = dateVal;
      row[col_(N, 'Ambassador')] = name;
      row[col_(N, 'Job')] = JOBS.PASSOFF;
      row[col_(N, 'Prospective Student(s)')] = r.visitor;
      row[col_(N, 'Notes')] = (r.from ? 'From ' + r.from + '. ' : '') +
        'Takes them to ' + r.where + '.';
      passRows.push(row);
    });
  });
  // Any earlier hand-off row that is no longer the answer comes off.
  const wanted = {};
  Object.keys(receivers).forEach(function (name) {
    receivers[name].forEach(function (r) {
      wanted[norm_(name) + '|' + norm_(r.visitor)] = true;
    });
  });
  const had = rows_(N);
  for (let i = had.length - 1; i >= 0; i--) {
    if (!sameDay_(toDate_(had[i][col_(N, 'Tour Date')]), dateVal)) continue;
    if (trim_(had[i][col_(N, 'Job')]) !== JOBS.PASSOFF) continue;
    const key = norm_(had[i][col_(N, 'Ambassador')]) + '|' +
      norm_(had[i][col_(N, 'Prospective Student(s)')]);
    if (!wanted[key]) tracker.deleteRow(i + 2);
  }
  if (passRows.length) {
    tracker.getRange(tracker.getLastRow() + 1, 1, passRows.length, passRows[0].length)
      .setValues(passRows);
    tracker.getRange(2, col_(N, 'Tour Date') + 1, tracker.getLastRow() - 1, 1)
      .setNumberFormat('yyyy-mm-dd');
  }
  clearReadCache_();
  refreshCounts_();

  /* Where each row's family ends up, written onto the row itself, so the
   * tracker says what is happening without her having to hold the
   * Prospective Students sheet beside it. Only the rows it means
   * anything for: a greeter is not taking anybody anywhere. */
  refreshClassVisits_(dateVal);

  plan.pairs.forEach(function (p) {
    psheet.getRange(p.visitor.row, col_(P, 'Route') + 1).setValue(p.route);
    const c = landing[norm_(p.visitor.name)];
    const f5 = wentFifth[norm_(p.visitor.name)];
    // Handed to somebody who was not guiding them, which is the thing
    // she needs to see down the sheet at a glance.
    const handedOn = p.buddy || f5 || !!(c && c.takers.length && c.takers.some(function (n) {
      return (p.guideNames || []).indexOf(n) === -1;
    }));
    if (toCol !== -1) {
      /* Her name first, so it reads back as an instruction and the next
       * run takes it as one.
       *
       * "Your pick: " goes in front of an answer she chose herself and
       * that nothing else would mark. A hand-off to somebody who was not
       * guiding the family has the Pass Off column for that; one of the
       * family's own guides has nothing, and without a word to say so
       * the line is indistinguishable from the script's own record and
       * was being overruled by it on the next save. */
      const own = !!(c && c.hers && c.where && !handedOn);
      psheet.getRange(p.visitor.row, toCol + 1).setValue(
        f5 ? f5.name + ' - ' + f5.language + ' with ' + f5.teacher + ' in ' + f5.room
        : (p.buddy ? p.buddy.name + ' - ' + p.buddy.language + ' with ' +
            p.buddy.teacher + ' in ' + p.buddy.room
          : (c && c.where
              ? (own ? 'Your pick: ' : '') + c.takers.join(' and ') + ' - ' +
                c.where.label +
                (c.where.teacher ? ' (' + c.where.teacher + ')' : '')
              : '')));
    }
    if (passCol !== -1) {
      psheet.getRange(p.visitor.row, passCol + 1).setValue(
        (c && c.where) || p.buddy || f5 ? (handedOn ? 'Yes' : 'No') : '');
    }
    psheet.getRange(p.visitor.row, col_(P, 'Tour Guides') + 1)
      .setValue((p.guideNames || p.guides).join(', '));
    const bcol = optionalCol_(P, 'Class Buddy');
    if (bcol !== -1) {
      const host = f5 || p.buddy;
      psheet.getRange(p.visitor.row, bcol + 1)
        .setValue(host ? host.name + ' (' + host.room + ')' : '');
    }
  });

  return {
    written: out.length, panel: panel, plan: plan, swapped: swapped,
    asked: asked, ignored: ignored, grouped: grouped
  };
}

/**
 * Who goes round with whom, as she set it in the dialog.
 *
 * Tour With on Prospective Students is the record, so this writes that
 * column: the dialog is only a nicer way of filling it in than typing a
 * name into a cell. It runs before the tour is planned, because the
 * pairing decides the guide places and the route.
 *
 * The pairing is one fact about two children, so it is kept in the plain
 * shape every time: whatever named either of them before is cleared
 * first, and then one cell names the other. That is what stops a chain
 * forming out of two separate changes.
 */
function saveGroups_(dateVal, groups) {
  const list = [].concat(groups || []).filter(function (g) {
    return g && trim_(g.visitor) && (trim_(g.with) || g.alone);
  });
  if (!list.length) return [];
  const P = SHEETS.PROSPECTIVE;
  const said = [];
  /* Added here rather than waited for.
   *
   * It is a column setup adds, and she should not have to know that:
   * saying two children go round together and having nothing happen,
   * because a column she has never heard of is missing, is the worst
   * kind of silence. */
  if (optionalCol_(P, 'Tour With') === -1) {
    ensureColumn_(P, 'Tour With');
    clearReadCache_();
    said.push('Tour With was added to Prospective Students, which is where who ' +
      'goes round with whom is kept.');
  }
  const col = optionalCol_(P, 'Tour With');
  if (col === -1) {
    return said.concat(['Tour With could not be added to Prospective Students, ' +
      'so who goes round with whom was not saved.']);
  }
  const sheet = sheet_(P);
  const forget = function (name) {
    prospectiveFor_(dateVal).forEach(function (v) {
      if (norm_(v.name) !== norm_(name) &&
          norm_(v.tourWith) !== norm_(name)) return;
      if (!trim_(v.tourWith)) return;
      sheet.getRange(v.row, col + 1).setValue('');
    });
    clearReadCache_();
  };
  list.forEach(function (g) {
    const here = prospectiveFor_(dateVal);
    const byName = {};
    here.forEach(function (v) { byName[norm_(v.name)] = v; });
    const mine = byName[norm_(g.visitor)];
    if (!mine) return;
    if (g.alone) {
      const was = trim_(mine.tourWith) ||
        (here.filter(function (v) {
          return norm_(v.tourWith) === norm_(mine.name);
        })[0] || {}).name || '';
      forget(mine.name);
      if (was) said.push(mine.name + ' and ' + was + ' go round on their own now.');
      return;
    }
    const other = byName[norm_(g.with)];
    if (!other) {
      said.push('Nobody called "' + trim_(g.with) + '" is visiting that day, so ' +
        mine.name + ' was left as they were.');
      return;
    }
    if (norm_(other.name) === norm_(mine.name)) return;
    // Already the two of them, whichever row says so.
    if (norm_(mine.tourWith) === norm_(other.name) ||
        norm_(other.tourWith) === norm_(mine.name)) return;
    forget(mine.name);
    forget(other.name);
    sheet.getRange(mine.row, col + 1).setValue(other.name);
    clearReadCache_();
    said.push(mine.name + ' and ' + other.name +
      ' go round together now, on one pair of guides and one route.');
  });
  return said;
}

/**
 * The panel she ticked, written to the tracker.
 *
 * She picks the panel herself, so this only records it - but recording
 * it is what puts those ambassadors in both sends, the day before and
 * the morning of, along with everybody else, which is the whole point.
 *
 * Only the names she was offered are hers to take off again. Anyone
 * typed straight onto the tracker who is not on the Ambassadors sheet
 * is left alone, because the dialog never showed them.
 */
function savePanel_(dateVal, names, plan) {
  if (!names) return null;
  /* Whose rows are hers to lose: the people the dialog offered her. It
   * offers everybody active and allowed the job, so where no plan is to
   * hand that list is worked out the same way. */
  const offered = plan && plan.free
    ? plan.free.map(function (f) { return f.name; })
    : api_handChoices(dateKey_(dateVal), JOBS.PANELIST).rows
        .map(function (r) { return r.name; });
  return saveByHand_(dateVal, JOBS.PANELIST, names, offered);
}

/**
 * People she has put on a job herself, written to the tracker.
 *
 * Only names she was offered are hers to take off again: anyone typed
 * straight onto the tracker who was never in the list is left alone.
 */
function saveByHand_(dateVal, job, names, offeredNames) {
  const N = SHEETS.TRACKER;
  const tracker = sheet_(N);
  const want = {};
  (names || []).forEach(function (n) { if (trim_(n)) want[norm_(n)] = trim_(n); });

  const offered = {};
  (offeredNames || []).forEach(function (n) { offered[norm_(n)] = true; });

  let removed = 0;
  const have = {};
  const existing = rows_(N);
  for (let i = existing.length - 1; i >= 0; i--) {
    const r = existing[i];
    if (!sameDay_(toDate_(r[col_(N, 'Tour Date')]), dateVal)) continue;
    if (trim_(r[col_(N, 'Job')]) !== job) continue;
    const who = norm_(r[col_(N, 'Ambassador')]);
    if (want[who]) { have[who] = true; continue; }
    if (!offered[who]) continue;          // never offered, so not hers to lose
    tracker.deleteRow(i + 2);
    removed++;
  }

  const add = [];
  Object.keys(want).forEach(function (k) {
    if (have[k]) return;
    const row = blankRow_(N);
    row[col_(N, 'Tour Date')] = dateVal;
    row[col_(N, 'Ambassador')] = want[k];
    row[col_(N, 'Job')] = job;
    add.push(row);
  });
  if (add.length) {
    tracker.getRange(tracker.getLastRow() + 1, 1, add.length, add[0].length).setValues(add);
    tracker.getRange(2, col_(N, 'Tour Date') + 1, tracker.getLastRow() - 1, 1)
      .setNumberFormat('yyyy-mm-dd');
  }
  return { added: add.length, removed: removed, total: Object.keys(want).length };
}

/* =========================================================
 * The printable route sheets
 *
 * One page per visiting student, in a Google Doc so it can be corrected
 * on the morning before it goes to the printer.
 *
 * Where a visitor has a 5th grade class visit, the last two lines of the
 * route are replaced: the guides hand over at 9:06 and are finished, and
 * the sheet itself goes with the visitor to the 5th grader, whose own
 * instructions are printed underneath.
 * ========================================================= */

function routeSheetData_(dateVal) {
  const P = SHEETS.PROSPECTIVE;
  const visitors = prospectiveFor_(dateVal);
  const assignments = assignmentsOn_(dateVal);
  // This day of the week's routes, worked out first if it has none.
  const routes = routesForDate_(dateVal).byNumber;
  const buddyIndex = {};
  buddies_().forEach(function (b) { buddyIndex[norm_(b.name)] = b; });
  const ambIndex = {};
  ambassadors_().forEach(function (a) { ambIndex[norm_(a.name)] = a; });
  const groups = visitorGroups_(visitors);

  return visitors.map(function (v) {
    const mine = assignments.filter(function (a) { return norm_(a.visitor) === norm_(v.name); });
    const guides = mine.filter(function (a) { return a.job === JOBS.GUIDE; })
      .map(function (a) {
        const amb = ambIndex[norm_(a.name)];
        return a.name + (amb && amb.grade ? ' (' + amb.grade + 'th)' : '');
      });
    const buddyRow = mine.filter(function (a) { return a.job === JOBS.BUDDY; })[0];
    const buddy = buddyRow ? buddyIndex[norm_(buddyRow.name)] : null;
    const routeNo = trim_(readCell_(P, v.row, 'Route')) ||
      (mine.length ? trim_(mine[0].route) : '');
    const route = routes[routeNo] || { direction: '', itinerary: '' };
    /* Two students she has put on one pair of guides walk one route
     * together, so their pages are one page. Both land on the same key,
     * whichever of the two rows she filled in: the leader's name. */
    const group = groups.leaderOf[norm_(v.name)] || norm_(v.name);
    return {
      visitor: v, guides: guides, buddy: buddy,
      buddyName: buddyRow ? buddyRow.name : '',
      group: group,
      routeNo: routeNo, direction: route.direction,
      lines: route.itinerary.split('\n').map(function (x) { return trim_(x); }).filter(Boolean)
    };
  });
}

function readCell_(name, row, header) {
  const i = optionalCol_(name, header);
  if (i === -1) return '';
  return sheet_(name).getRange(row, i + 1).getValue();
}

/**
 * Where each guide goes when the walking is over, and who has the visitor.
 *
 * Both guides are out of the same period, so if that period is the same
 * class for both of them they simply take the visitor in together. Where
 * they are in different classes only one can, so one takes the visitor
 * and the other is finished.
 */
/**
 * Who walks the visitor to class, and who is finished.
 *
 * Both guides come out of the same period, so if that period is the
 * same class for both they simply take the visitor in together. Where
 * they are in different classes only one can, so one takes the visitor
 * and the other goes back alone.
 */
/* Words for a subject that is written short on the schedule. Anything
 * not here is printed as the schedule has it. */
var SUBJECT_WORDS_ = { 'hum': 'Humanities', 'sci': 'Science' };

/* A visiting family sees more of the school in a Humanities or a Maths
 * room than in Art or PE, so where there is a choice of which guide walks
 * them to class, the academic one wins. Anything not on this list counts
 * as the other kind. */
var ACADEMIC_SUBJECTS_ = ['hum', 'humanities', 'math', 'maths', 'science', 'sci',
  'english', 'history', 'social studies', 'french', 'mandarin', 'spanish',
  'world language', 'world languages'];

/** Whether a block off the schedule is an academic class. */
function isAcademicClass_(what) {
  const label = classLabel_(what);
  if (!label) return false;
  const subject = norm_(label.replace(/\s+in\s+\S.*$/, ''));
  return ACADEMIC_SUBJECTS_.indexOf(subject) !== -1;
}

/**
 * A class as a 12 year old would say it: the subject, and the room to
 * walk to. "Math A CB M311" becomes "Math in M311".
 *
 * The subject is the words before the first thing that is not one - a
 * split letter, a teacher's initials, a room. Blank if there is nothing
 * to go on, and the sheet then falls back to saying "to class".
 */
function classLabel_(what) {
  const text = cleanBlock_(what);
  if (!text) return '';
  // A word still part of the subject: "Groups/Olympic" counts, "DR" does not.
  const isWord = function (tok) {
    return tok.split('/').every(function (part) {
      return !part || NOT_INITIALS_.indexOf(part) !== -1;
    });
  };
  const words = [];
  text.split(/\s+/).some(function (tok) {
    if (ROOM_RE_.test(tok)) return true;
    if (/^[A-C]s?$/.test(tok)) return true;          // the split letter
    if (words.length && !isWord(tok)) return true;
    words.push(tok);
    return false;
  });
  if (!words.length) return '';
  const subject = SUBJECT_WORDS_[norm_(words.join(' '))] || words.join(' ');
  const rooms = roomsIn_(text);
  return rooms.length ? subject + ' in ' + rooms.join(' or ') : subject;
}

/**
 * Which class each visiting student is walked into at the end, decided
 * for the whole tour at once rather than one pair at a time.
 *
 * Each pair sends its visitor to one of its two guides' classes. Left to
 * itself that piles them up: four pairs whose guides all sit in the same
 * Humanities section put four visitors in one teacher's room. So the
 * choice is made across the tour, counting how many land in each room
 * and preferring an academic one where both guides are free.
 *
 * The count is never a limit. Nothing is refused and nothing is moved
 * because of it: it is said, above the number in Warn Above Visitors Per
 * Class, and what to do about it is hers.
 *
 * It never changes who is guiding. The only thing it decides is which of
 * the two already on the pair walks the family to class.
 */
function handbackChoices_(dateVal) {
  return cached_('handback:' + dateKey_(dateVal), function () {
    const entries = [];
    const seen = {};
    /* A family a 5th grader is hosting is settled already: the class
     * visit takes them, the buddy walks them down, and none of the
     * hand-off machinery applies. Leaving them in it gave their guide a
     * class to take them to and the 5th grader a Pass Off row. */
    const withBuddy = {};
    assignmentsOn_(dateVal).forEach(function (a) {
      if (a.job === JOBS.BUDDY && trim_(a.visitor)) withBuddy[norm_(a.visitor)] = true;
    });
    assignmentsOn_(dateVal).forEach(function (a) {
      if (a.job !== JOBS.GUIDE || !trim_(a.visitor)) return;
      if (withBuddy[norm_(a.visitor)]) return;
      const key = norm_(a.visitor);
      if (seen[key] === undefined) {
        seen[key] = entries.length;
        entries.push({ visitor: trim_(a.visitor), guides: [] });
      }
      entries[seen[key]].guides.push(a.name);
    });
    /* A family with nobody walking them yet is asked about too, with no
     * guides named. Nothing is counted against anybody's room, and
     * without an answer in Class Visit To nothing comes back, which is
     * what the whole of the rest of the script already expects. But if
     * she has picked who takes them, that answer is honoured, so a class
     * visit can be chosen before the guides are. Left out, it was
     * written straight back out as blank the next time she saved. */
    prospectiveFor_(dateVal).forEach(function (v) {
      const key = norm_(v.name);
      if (!key || withBuddy[key] || seen[key] !== undefined) return;
      seen[key] = entries.length;
      entries.push({ visitor: trim_(v.name), guides: [] });
    });
    return handbackAllocate_(dateVal, entries);
  });
}

/**
 * The sums behind it, on any list of {visitor, guides} - the tracker's,
 * or a plan she is still looking at and has not saved.
 */
function handbackAllocate_(dateVal, entries) {
  /* The old name for it is read as well, for a sheet setup has not
   * renamed yet, so the number she set is never quietly replaced by the
   * default. */
  const cap = Number(setting_('Warn Above Visitors Per Class',
    setting_('Max Visitors Per Class', '3'))) || 3;
  const startMin = toMinutes_(setting_('Class Visit Handoff Time', '9:06'));
  const endMin = toMinutes_(setting_('Tour End Time', '9:25'));
  const amb = {};
  ambassadors_().forEach(function (a) { amb[norm_(a.name)] = a; });

  /* Where the whole school is, on a morning when it is all in one
   * place. Then there is no class to take a family into and none to
   * count against, and the visitors go to that instead. */
  const meeting = wholeSchoolAt_(dateVal, startMin, endMin);

  // What each guide walks into, and the class it identifies.
  const classOf = function (name) {
    const a = amb[norm_(name)];
    if (!a || (!a.pod && !a.split)) return null;
    const blocks = classesMissed_(a.pod, a.split, a.grade, dateVal, startMin, endMin)
      .filter(function (b) { return !b.needsYou; });
    if (!blocks.length) {
      // Everybody is at the same thing, this one included, so everybody
      // lands in the same place and nobody is short of a class.
      return meeting
        ? { key: 'meeting', label: meeting, teacher: '', academic: false, meeting: true }
        : null;
    }
    const b = blocks[0];
    return {
      key: norm_(b.what),
      label: classLabel_(b.what) || cleanBlock_(b.what),
      teacher: b.teachers.map(function (t) { return t.name; }).join(' and ') ||
        b.unresolved.join('/'),
      academic: isAcademicClass_(b.what)
    };
  };

  /* Which schedule a guide follows, whether or not the block at 9:06
   * can be read.
   *
   * Two ambassadors in the same grade, the same homeroom and the same
   * split sit in the same room all morning. Comparing the block text
   * alone misses that whenever the period is an open choice (a language
   * or an elective), and a pair that is really together was being split
   * up, one of them sent back to a class they share with the other. */
  const groupOf = function (name) {
    const a = amb[norm_(name)];
    if (!a || (!a.pod && !a.split)) return '';
    return norm_(a.grade) + '|' + norm_(a.pod) + '|' + norm_(a.split);
  };

  const byVisitor = {};
  const order = [];
  (entries || []).forEach(function (e) {
    const key = norm_(e.visitor);
    if (byVisitor[key]) return;
    byVisitor[key] = { visitor: trim_(e.visitor), guides: (e.guides || []).slice() };
    order.push(key);
  });

  const load = {};              // class key -> how many are going there
  const classes = {};           // class key -> what it is
  const out = {};

  /* Anybody who could be handed a family instead: everyone working the
   * tour first, then everyone else active, each with the room they are
   * in at the time. She picks from this when a class has filled up. */
  const handedTo = {};
  const elsewhere = [];
  const onTour = {};
  assignmentsOn_(dateVal).forEach(function (a) { onTour[norm_(a.name)] = a.job; });
  ambassadors_().forEach(function (a) {
    if (!a.active) return;
    const w = classOf(a.name);
    if (!w) return;
    const one = { name: a.name, where: w, job: onTour[norm_(a.name)] || '' };
    handedTo[norm_(a.name)] = one;
    elsewhere.push(one);
  });

  /* The 5th graders marked Can Host a Visitor, offered the same way.
   * Sending a family to one of them is the class visit the script has
   * always had, not a hand-off: they host in their own language class
   * and walk the visitor down at the end. The list says which class, and
   * they come after the middle school, since it is a different kind of
   * answer. */
  buddies_().forEach(function (b) {
    if (!b.canHost || !b.name || !b.language) return;
    const w = {
      key: '5th ' + norm_(b.language),
      label: b.language + (b.room ? ' in ' + b.room : ''),
      teacher: b.teacher,
      academic: false,
      fifth: true
    };
    const one = { name: b.name, where: w, job: '', fifth: true, language: b.language };
    handedTo[norm_(b.name)] = one;
    elsewhere.push(one);
  });

  /* What she has already said, by name, in Class Visit To.
   *
   * Pass Off is what makes it an instruction rather than a record. The
   * script fills Class Visit To in on every family, so without that flag
   * a name left over from a guide she has since swapped out on the Tour
   * Tracker would quietly put them back in charge of the family. A name
   * that still belongs to one of the visitor's own guides is honoured
   * either way, because there is nothing stale about it. */
  const told = {};
  const problems = [];
  if (optionalCol_(SHEETS.PROSPECTIVE, 'Class Visit To') !== -1) {
    prospectiveFor_(dateVal).forEach(function (v) {
      // Going to a 5th grade class: the buddy has them, so nothing in
      // this column is an instruction about who takes them.
      if (classVisitLanguage_(v.classVisit)) return;
      const whole = trim_(String(v.classVisitTo || ''));
      /* "Your pick: " in front says she chose this one herself, and the
       * script wrote it back in her words rather than as its own record.
       * Without it there is no telling her answer from the script's,
       * and a guide she picked was replaced on the next save by the one
       * the script would have chosen. */
      const herPrefix = /^\s*your\s*pick\s*:/i.test(whole);
      const raw = whole.replace(/^\s*(?:pass\s*off|your\s*pick)\s*:?\s*/i, '');
      const said = trim_(raw.split(' - ')[0]);
      if (!said) return;
      /* One name, or two walking the family down together, which is how
       * a pair who share a class is written. */
      const saidNames = said.split(/\s+and\s+/)
        .map(function (n) { return trim_(n); }).filter(Boolean);
      // The script always writes "Name - Class (Teacher)". A bare name is
      // therefore hers, typed in to say who should take the family, and
      // is followed at once. The long form is only a record of what was
      // decided, so it is followed only where Pass Off says it is meant,
      // or where it still names the visitor's own guides. That is what
      // stops a name left over from a guide she has since swapped out
      // putting them quietly back in charge.
      const hers = herPrefix || raw.indexOf(' - ') === -1;
      const theirs = (byVisitor[norm_(v.name)] || { guides: [] }).guides;
      const stillGuiding = saidNames.every(function (n) {
        return theirs.some(function (g) { return norm_(g) === norm_(n); });
      });
      if (!(hers || v.passOff || stillGuiding)) return;
      /* An instruction, and it outranks everything below, a pair who
       * share a class included. The long form with nothing in front of
       * it is only the script's own record of what it worked out last
       * time, so it settles nothing: a homeroom she has since corrected
       * has to be able to change the answer. */
      if (hers || v.passOff) told[norm_(v.name)] = saidNames;
      // A name it cannot act on is said out loud rather than dropped.
      // Being quietly ignored is how an afternoon gets wasted.
      saidNames.forEach(function (one) {
        if (handedTo[norm_(one)]) return;
        const known = ambassadors_().filter(function (a) {
          return norm_(a.name) === norm_(one);
        })[0];
        problems.push('"' + one + '" is in Class Visit To for ' + v.name + ', but ' +
          (!known
            ? 'nobody by that name is on the Ambassadors sheet. Check the spelling.'
            : (!known.active
                ? 'they are not marked Active, so they cannot be given anybody.'
                : 'their class at that time cannot be worked out - they need ' +
                  'Homeroom, Split and Grade on the Ambassadors sheet.')) +
          ' The family is staying with their own guide.');
      });
    });
  }

  order.forEach(function (key) {
    const entry = byVisitor[key];
    const options = entry.guides.map(function (n) {
      return { name: n, where: classOf(n), group: groupOf(n) };
    });
    const known = options.filter(function (o) { return !!o.where; });

    /* The pair are in the same class, so they both stay with the family
     * and walk them down together at the end. Two ways of knowing
     * it: the block at 9:06 reads the same for both of them, or they are
     * in the same grade, homeroom and split, which puts them in the same
     * room even when the block itself cannot be read.
     *
     * Worked out before her own answer is read, because "both of them"
     * is one of the answers she can give, and the dialog has to know
     * whether to offer it. */
    const together = options.length > 1 && (
      (known.length === options.length && known.every(function (o) {
        return o.where.key === known[0].where.key;
      })) ||
      (!!options[0].group && options.every(function (o) {
        return o.group === options[0].group;
      })));

    /* Her own answer, typed into Class Visit To or picked in the dialog,
     * beats everything below it, including a pair who share a class. It
     * can name one of the family's own guides, which is how she says
     * which of the two takes them, or both, which is how a pair who
     * share a class is written. */
    const instruction = told[norm_(entry.visitor)] || [];
    const takers = instruction.map(function (n) { return handedTo[norm_(n)]; })
      .filter(Boolean);
    const oneRoom = takers.length > 0 && takers.every(function (t) {
      return t.where.key === takers[0].where.key;
    });
    if (instruction.length && takers.length === instruction.length && oneRoom) {
      const w = takers[0].where;
      const names = takers.map(function (t) { return t.name; });
      load[w.key] = (load[w.key] || 0) + 1;
      classes[w.key] = w;
      out[key] = {
        visitor: entry.visitor, takers: names,
        others: entry.guides.filter(function (n) {
          return !names.some(function (t) { return norm_(t) === norm_(n); });
        }),
        where: w, classKey: w.key, canBoth: together, hers: true,
        over: load[w.key] > cap, count: load[w.key]
      };
      return;
    }
    /* Two names in two different rooms cannot both walk the family down,
     * so it is said rather than half done. */
    if (instruction.length > 1 && takers.length === instruction.length && !oneRoom) {
      problems.push(instruction.join(' and ') + ' are in Class Visit To for ' +
        entry.visitor + ', but they are not in the same room at that time, so ' +
        'they cannot both take the family. Pick one of them.');
    }

    if (together) {
      const w = known.length ? known[0].where : null;
      if (w) {
        load[w.key] = (load[w.key] || 0) + 1;
        classes[w.key] = w;
      }
      out[key] = { visitor: entry.visitor,
        takers: entry.guides.slice(), others: [],
        where: w, classKey: w ? w.key : '', canBoth: together,
        over: w ? load[w.key] > cap : false, count: w ? load[w.key] : 0 };
      return;
    }

    // Nothing readable for any of them: the first one takes the family,
    // and the sheet says "class" because it has no room to name.
    if (!known.length) {
      out[key] = { visitor: entry.visitor, takers: entry.guides.slice(0, 1),
        others: entry.guides.slice(1), where: null, classKey: '',
        canBoth: together, over: false, count: 0 };
      return;
    }

    // Different rooms, so one of them takes the family: the academic one.
    // Nothing is moved to even the classes out. That is hers to decide,
    // off the counts below.
    known.sort(function (a, b) {
      return (a.where.academic ? 0 : 1) - (b.where.academic ? 0 : 1);
    });
    const pick = known[0];
    load[pick.where.key] = (load[pick.where.key] || 0) + 1;
    classes[pick.where.key] = pick.where;
    out[key] = {
      visitor: entry.visitor,
      takers: [pick.name],
      others: entry.guides.filter(function (n) { return n !== pick.name; }),
      where: pick.where,
      classKey: pick.where.key,
      canBoth: together,
      over: load[pick.where.key] > cap,
      count: load[pick.where.key]
    };
  });

  /* For each family, who could take them and where that would be.
   *
   * Everybody active whose class can be worked out is on this list, the
   * family's own guides first. They used to be left off it, on the
   * grounds that the answer above already named one of them: that was
   * no good the moment the two guides sit in different rooms, because
   * the script picks the academic one and she had no way of saying she
   * wanted the other. Picking a guide is not a hand-off, and nothing on
   * the tracker or in the emails treats it as one.
   * Somebody sitting in the room the family is walking into used to be
   * left off it, on the grounds that handing them over would not empty
   * the room out. That went wrong in the one way a list must not: a name
   * she went looking for was not there, with nothing on the screen to
   * say why. They are on it now, marked as being in that class and put
   * last, and the reason for picking them is hers. */
  order.forEach(function (key) {
    const mine = out[key];
    /* A morning with no class visit at all: the whole school is at the
     * meeting, the family goes to that with their own guides, and there
     * is nobody to hand them to instead. The line still says where they
     * are going; the list underneath is empty, because every answer in
     * it would be the same answer. */
    if (mine.where && mine.where.meeting) {
      mine.options = [];
      mine.over = false;
      mine.count = 0;
      mine.takers = (byVisitor[key] || { guides: [] }).guides.slice();
      mine.others = [];
      mine.canBoth = mine.takers.length > 1;
      return;
    }
    const hereKey = mine.where ? mine.where.key : '';
    const guiding = {};
    (byVisitor[key] || { guides: [] }).guides.forEach(function (n) {
      guiding[norm_(n)] = true;
    });
    mine.options = elsewhere.slice().sort(function (a, b) {
      // The family's own guides first: they are the likeliest answer of
      // all, and the only reason the list is open to her at all when the
      // two of them sit in different rooms.
      const ga = guiding[norm_(a.name)] ? 0 : 1;
      const gb = guiding[norm_(b.name)] ? 0 : 1;
      if (ga !== gb) return ga - gb;
      // A 5th grade class visit is a different kind of answer, so it sits
      // under the middle school. Then the room the family is already
      // going to, which is real but rarely what she wants. Then whoever
      // is working the tour, since they are out of class anyway and know
      // what the morning is, and then the emptiest room.
      const fa = a.fifth ? 1 : 0;
      const fb = b.fifth ? 1 : 0;
      if (fa !== fb) return fa - fb;
      const sa = a.where.key === hereKey ? 1 : 0;
      const sb = b.where.key === hereKey ? 1 : 0;
      if (sa !== sb) return sa - sb;
      const ja = a.job ? 0 : 1;
      const jb = b.job ? 0 : 1;
      if (ja !== jb) return ja - jb;
      const la = load[a.where.key] || 0;
      const lb = load[b.where.key] || 0;
      if (la !== lb) return la - lb;
      return a.name < b.name ? -1 : 1;
    }).map(function (o) {
      return {
        name: o.name, where: o.where.label, teacher: o.where.teacher,
        job: o.job, count: load[o.where.key] || 0,
        // How many are going there already, so she can see it. Nothing
        // is refused for being over the number she asked to be warned at.
        full: (load[o.where.key] || 0) >= cap,
        same: !guiding[norm_(o.name)] && !!hereKey && o.where.key === hereKey,
        own: !!guiding[norm_(o.name)],
        fifth: !!o.fifth
      };
    });
  });

  const byClass = Object.keys(classes).map(function (k) {
    return {
      label: classes[k].label,
      teacher: classes[k].teacher,
      count: load[k] || 0,
      over: (load[k] || 0) > cap,
      visitors: order.filter(function (v) {
        return out[v].where && out[v].where.key === k;
      }).map(function (v) { return out[v].visitor; })
    };
  }).sort(function (a, b) { return b.count - a.count; });

  return { cap: cap, byVisitor: out, byClass: byClass, problems: problems };
}
function handbackPlan_(page, dateVal) {
  const names = page.guides.map(function (g) { return g.replace(/\s*\(.*$/, ''); });

  const startMin = toMinutes_(setting_('Class Visit Handoff Time', '9:06'));
  const endMin = toMinutes_(setting_('Tour End Time', '9:25'));
  const amb = {};
  ambassadors_().forEach(function (a) { amb[norm_(a.name)] = a; });
  // The whole school in one place beats a class nobody is in: a Monday
  // tour hands the family over to the meeting rather than to a lesson.
  const meeting = wholeSchoolAt_(dateVal, startMin, endMin);
  const classOf = function (name) {
    const a = amb[norm_(name)];
    if (!a || (!a.pod && !a.split)) return meeting || '';
    const blocks = classesMissed_(a.pod, a.split, a.grade, dateVal, startMin, endMin);
    const usable = blocks.filter(function (b) { return !b.needsYou; });
    return usable.length ? usable[0].what : (meeting || '');
  };
  // Which class each of them walks into, so the sheet can name it rather
  // than say "class" and leave them to work it out.
  const where = {};
  names.forEach(function (n) { where[n] = classLabel_(classOf(n)); });

  /* What was decided for this family across the whole tour, which is
   * also how the count in one class is known and said.
   *
   * This is read first, before anything is worked out from the guides'
   * own schedules, because a family she has handed to somebody else has
   * an answer already. A guide walking a family on their own is not a
   * reason to skip it: a solo tour can be handed off like any other, and
   * skipping it was how a hand-off she had made and saved, sitting on
   * the Tour Tracker, never reached the route sheet. */
  const chosen = handbackChoices_(dateVal).byVisitor[norm_(page.visitor.name)];
  if (chosen && chosen.takers.length) {
    // Whoever takes them may be somebody she handed the family to, and
    // not on this pair at all, so their room comes from the answer
    // rather than from the two guides' own lookup.
    if (chosen.where) {
      chosen.takers.forEach(function (n) { where[n] = chosen.where.label; });
    }
    return {
      takers: chosen.takers, others: chosen.others, where: where,
      landing: chosen.where ? chosen.where.label : ''
    };
  }

  // Nothing decided for this family, so it falls back to the guides'
  // own schedules. On their own, they take the family in themselves.
  if (names.length < 2) return { takers: names, others: [], where: where };

  const first = classOf(names[0]);
  const second = classOf(names[1]);
  const groupOf = function (name) {
    const a = amb[norm_(name)];
    if (!a || (!a.pod && !a.split)) return '';
    return norm_(a.grade) + '|' + norm_(a.pod) + '|' + norm_(a.split);
  };
  // The same room, either because the block reads the same or because
  // they are in the same grade, homeroom and split.
  if ((first && second && norm_(first) === norm_(second)) ||
      (groupOf(names[0]) && groupOf(names[0]) === groupOf(names[1]))) {
    return { takers: names, others: [], where: where };
  }
  let leads = names[0];
  if (isAcademicClass_(second) && !isAcademicClass_(first)) leads = names[1];
  return {
    takers: [leads],
    others: names.filter(function (n) { return n !== leads; }),
    where: where
  };
}

/**
 * The last thing on one guide's sheet, written to that guide.
 *
 * Short sentences, one instruction each, and it always ends by saying
 * they are done - the question a 12 year old holding this actually has.
 */
function handbackFor_(page, name, dateVal) {
  const endsAt = timeLabelOrRaw_(setting_('Tour End Time', '9:25'));
  const wait = setting_('Wait For', 'Maren');
  const plan = handbackPlan_(page, dateVal);
  const where = plan.where || {};
  const takes = plan.takers.indexOf(name) !== -1;
  if (takes) {
    const withWhom = plan.takers.filter(function (n) { return n !== name; });
    const mine = where[name];
    return (withWhom.length ? 'You and ' + withWhom.join(' and ') + ' take ' : 'Take ') +
      page.visitor.name + ' to ' + (mine || 'your class') + ' with you. At ' + endsAt +
      ' take them to ' + endPlace_() + ' and wait with them for ' + wait + '.';
  }
  const theirs = where[plan.takers[0]];
  return plan.takers.join(' and ') + ' takes ' + page.visitor.name +
    ' to ' + (theirs ? theirs : 'class') + '. Go back to your own class, you are finished.';
}

/** The guides' line on a sheet that ends in a 5th grade class visit. */
function handoffForGuides_(page) {
  const b = page.buddy;
  const who = page.buddyName || (b && b.name) || '';
  const lang = b && b.language ? b.language.toUpperCase() : 'their class';
  return 'Take ' + page.visitor.name + ' to ' + lang + ' with ' + who + '.';
}

/* The hand-off, in as few words as it can be said in.
 *
 * These are the last lines on a guide's sheet and they are set large, so
 * every extra clause is two or three printed lines. The whole sheet has
 * to be one page: a second page is one a guide walks off without. */

/** The same two lines where the family is handed to another ambassador. */
function handoffToAmbassador_(page, to, where) {
  return 'Hand ' + page.visitor.name + ' to ' + to +
    (where ? ' (' + where + ')' : '') + '.';
}

/** What the guide does once they have handed the family over. */
var HANDOFF_ACTION_ = 'Give them the route, the clock and YOUR NAME TAG. ' +
  'Back to class, you are finished.';

/** What the student receiving them does, whoever they are. */
function handoffReceive_(page, visitorName) {
  const wait = setting_('Wait For', 'Maren');
  const endsAt = timeLabelOrRaw_(setting_('Tour End Time', '9:25'));
  return 'At ' + endsAt + ' take ' + (visitorName || 'them') +
    ' to ' + endPlace_() + ' and wait with them for ' + wait + '.';
}

/** What the 5th grader does once the sheet reaches them. */
function handoffForBuddy_(page) {
  return 'Say hello and tell ' + page.visitor.name + ' what you are doing. ' +
    handoffReceive_(page);
}

/**
 * A bold paragraph.
 *
 * A Document paragraph has no setBold of its own - bold lives on the
 * text inside it, which editAsText() reaches.
 */
function appendBold_(body, text) {
  const p = body.appendParagraph(text);
  p.editAsText().setBold(true);
  return p;
}

/** One line on a route sheet, double spaced so it can be read while walking. */
/** The same, but set large: the lines a guide must not misread. */
/* =========================================================
 * One page per guide
 *
 * A guide reads their sheet walking, holding a visiting family, so it is
 * large and airy. It also has to be ONE page: a second sheet is the one
 * they leave on the printer, and the end of the morning is on it.
 *
 * Google does not tell a script how a Doc will break, so the only way to
 * promise one page is to work it out here. The sheet is collected as
 * lines first, its height is worked out at the width it will have, and
 * the airiest look it fits in is the one used. A sheet with nothing much
 * on it stays double spaced; the heavy one, two children going round
 * together with a class visit each, closes up until it fits instead of
 * running onto a second page.
 * ========================================================= */

var SHEET_PAPER_ = { height: 792, width: 612 };     // Letter, in points

/* How much of the page a sheet may fill and still count as fitting.
 * The height here is worked out, not measured: Google lays the Doc out
 * its own way, and a sheet that only just fits on paper is one a long
 * name spills. So a line or two of the page is kept back. */
var SHEET_FIT_ = 0.94;

/* Tried in this order, airiest first. Only the last one is cramped, and
 * only a sheet that cannot fit any other way ever uses it. */
var SHEET_LOOKS_ = [
  { spacing: 2, body: 11, big: 14, margin: 54 },
  { spacing: 1.5, body: 11, big: 14, margin: 54 },
  { spacing: 1.3, body: 11, big: 14, margin: 54 },
  { spacing: 1.15, body: 11, big: 13, margin: 54 },
  { spacing: 1.15, body: 10, big: 12, margin: 36 },
  { spacing: 1, body: 10, big: 11, margin: 36 }
];

/**
 * How tall a sheet comes out, near enough to choose by.
 *
 * Each line is as many printed lines as its characters need at the width
 * it has, and each printed line is its own height. Deliberately a little
 * pessimistic: a sheet that only just fits is one a long name would push
 * over, so the estimate rounds against itself.
 */
function sheetHeight_(lines, look) {
  const usable = SHEET_PAPER_.width - look.margin * 2;
  let h = 0;
  (lines || []).forEach(function (l) {
    const size = l.head ? 20 : (l.big ? look.big : look.body);
    const wide = !!(l.head || l.big || l.bold);
    const perChar = size * (wide ? 0.58 : 0.54);
    const perLine = Math.max(10, Math.floor(usable / perChar));
    const rows = Math.max(1, Math.ceil(String(l.t || '').length / perLine));
    h += rows * size * 1.2 * (l.head ? 1.15 : look.spacing);
  });
  return h;
}

/** The airiest look this sheet fits on one page in. */
function sheetLook_(lines) {
  for (let i = 0; i < SHEET_LOOKS_.length; i++) {
    const look = SHEET_LOOKS_[i];
    const room = (SHEET_PAPER_.height - look.margin * 2) * SHEET_FIT_;
    if (sheetHeight_(lines, look) <= room) return look;
  }
  return SHEET_LOOKS_[SHEET_LOOKS_.length - 1];
}

/** One sheet's lines onto the page, in the look that was chosen. */
function sheetRender_(body, lines, look) {
  (lines || []).forEach(function (l) {
    const p = body.appendParagraph(String(l.t == null ? '' : l.t));
    if (l.head) {
      p.setHeading(DocumentApp.ParagraphHeading.HEADING1);
      return;
    }
    p.setLineSpacing(look.spacing);
    const text = p.editAsText();
    text.setFontSize(l.big ? look.big : look.body);
    if (l.big || l.bold) text.setBold(true);
  });
}

/**
 * A printable sheet for every guide, in route order.
 *
 * Each guide gets their own copy of their own route, so the stack comes
 * off the printer route 1, route 1, route 2, route 2 and can be handed
 * out without sorting. The sheet is addressed to that one guide and
 * tells them, in order, only what they have to do.
 */
function routeSheetPages_(dateVal) {
  const out = [];
  const seen = {};
  routeSheetData_(dateVal).forEach(function (page) {
    const names = page.guides.map(function (g) { return g.replace(/\s*\(.*$/, ''); });
    if (!names.length) {
      out.push({ page: page, guide: '', others: [], also: [] });
      return;
    }
    names.forEach(function (n) {
      /* Two students going round together are one walk, so the guide
       * gets one sheet with both of them on it rather than two sheets
       * with the same route printed twice. Each child keeps their own
       * 9:06, because the class visit is each child's own. */
      const key = page.group + '|' + norm_(n);
      if (seen[key]) {
        seen[key].also.push(page);
        return;
      }
      const made = {
        page: page, guide: n, also: [],
        others: names.filter(function (x) { return x !== n; })
      };
      seen[key] = made;
      out.push(made);
    });
  });
  // Route order, then by visitor, so the two copies of a route sit together.
  out.sort(function (a, b) {
    const ra = Number(a.page.routeNo) || 999;
    const rb = Number(b.page.routeNo) || 999;
    if (ra !== rb) return ra - rb;
    if (a.page.visitor.name !== b.page.visitor.name) {
      return a.page.visitor.name < b.page.visitor.name ? -1 : 1;
    }
    return a.guide < b.guide ? -1 : 1;
  });
  return out;
}

function buildRouteSheets(dateStr) {
  clearReadCache_();
  const dateVal = toDate_(dateStr);
  if (!dateVal) throw new Error('Pick a tour date first.');
  const sheets = routeSheetPages_(dateVal);
  if (!sheets.length) {
    throw new Error('No visiting students listed for ' + longDate_(dateVal) + '.');
  }

  const handoffAt = timeLabelOrRaw_(setting_('Class Visit Handoff Time', '9:06'));
  const reportAt = timeLabelOrRaw_(setting_('Ambassadors Report At', '8:25 AM'));
  const reportTo = setting_('Ambassadors Report To', 'the cafeteria');
  const title = 'Tour Routes - ' + longDate_(dateVal);
  const doc = DocumentApp.create(title);
  const body = doc.getBody();
  body.clear();

  /* Every sheet is collected as lines first and put on the page after,
   * because how airy it can be depends on how much of it there is. */
  const built = [];
  sheets.forEach(function (sheet) {
    const page = sheet.page;
    const lines = [];
    const say_ = function (unused, text, bold) { lines.push({ t: text, bold: !!bold }); };
    const shout_ = function (unused, text) { lines.push({ t: text, big: true }); };
    const body = null;

    lines.push({
      t: sheet.guide ? sheet.guide.toUpperCase() : page.visitor.name.toUpperCase(),
      head: true
    });

    say_(body, 'Route ' + (page.routeNo || '-') +
      (page.direction ? ' (' + page.direction + ')' : '') + '   -   ' + longDate_(dateVal));

    /* Every student on this walk: one of them usually, two where she has
     * put them on one pair of guides. */
    const mineToday = [page].concat(sheet.also || []);
    say_(body, 'You are taking: ' + mineToday.map(function (pg) {
      const about = [];
      if (pg.visitor.school) about.push('from ' + pg.visitor.school);
      if (pg.visitor.grade) about.push('applying for grade ' + pg.visitor.grade);
      return pg.visitor.name + (about.length ? ' (' + about.join(', ') + ')' : '');
    }).join(' and '), true);
    if (mineToday.length > 1) {
      say_(body, 'The two of them go round together, on this one route.');
    }
    if (sheet.others.length) {
      say_(body, 'With you: ' + sheet.others.join(' and '));
    } else if (!sheet.guide) {
      say_(body, 'No tour guide has been assigned yet.', true);
    }
    say_(body, 'Be in ' + reportTo + ' at ' + reportAt + '.');
    mineToday.forEach(function (pg) {
      if (!pg.buddy) return;
      say_(body, 'Class visit at the end' +
        (mineToday.length > 1 ? ' for ' + pg.visitor.name : '') + ': ' +
        pg.buddyName + ' - ' + pg.buddy.language + ' with ' + pg.buddy.teacher +
        ' in ' + pg.buddy.room + '.');
    });

    say_(body, 'YOUR WALK', true);

    // The walk itself. The last two lines of every route are about
    // handing the visitor back, which the sheet says in its own words
    // below, to this guide rather than to both of them.
    /* The last two lines of every route are about handing the visitor
      * back, whatever they are handed back to: a class, or the meeting
      * the whole school is at on a Monday. Any line that begins "Bring
      * visitor" after its time is one of them. */
    const closing = /^\s*\d{1,2}:\d{2}\s+Bring visitors?\b/;
    page.lines.forEach(function (line) {
      if (closing.test(line)) return;
      say_(body, line);
    });

    /* How the family leaves this guide. Three ways: to a 5th grade
     * language class with the buddy hosting them, to another
     * ambassador's class where she has handed them off, or to this
     * guide's own class. The first two end the same way, so they are
     * written the same way: what happens, what to hand over, and then
     * the block for whoever is receiving them. */
    /* The locker is the guide's own, so it is said once however many
     * children they are taking in. Each child's own 9:06 follows. */
    /* Their books, where the next thing that happens to them is a
      * lesson. On a morning when the whole school is together there is
      * no lesson to be ready for, so they are not sent to their locker
      * for one. */
    const anyTakes = mineToday.some(function (pg) {
      if (pg.buddy) return false;
      const plan = handbackPlan_(pg, dateVal);
      if (plan.where && plan.where[sheet.guide] &&
          MEETING_RE_.test(plan.where[sheet.guide])) return false;
      return plan.takers.indexOf(sheet.guide) !== -1;
    });
    if (sheet.guide && anyTakes) {
      shout_(body, handoffAt + '   Stop at your locker with your visitor ' +
        'if you need anything, then go to class.');
    }
    mineToday.forEach(function (page) {
    if (mineToday.length > 1) say_(body, page.visitor.name.toUpperCase(), true);
    const handoff = handbackPlan_(page, dateVal);
    const takes = handoff.takers.indexOf(sheet.guide) !== -1;
    /* Handed over only where nobody on this pair is taking the family.
     * When the other guide takes them, this guide keeps their name tag
     * and the sheet just tells them where the family has gone. */
    const mine = [sheet.guide].concat(sheet.others);
    const kept = handoff.takers.some(function (n) {
      return mine.some(function (g) { return norm_(g) === norm_(n); });
    });
    const toSomeoneElse = !page.buddy && sheet.guide && !takes && !kept &&
      handoff.takers.length;

    if (page.buddy) {
      shout_(body, handoffAt + '   ' + handoffForGuides_(page));
      shout_(body, HANDOFF_ACTION_);
      say_(body, 'FOR ' + page.buddyName.toUpperCase(), true);
      shout_(body, handoffForBuddy_(page));
    } else if (toSomeoneElse) {
      const to = handoff.takers.join(' and ');
      shout_(body, handoffAt + '   ' +
        handoffToAmbassador_(page, to, handoff.landing));
      shout_(body, HANDOFF_ACTION_);
      say_(body, 'FOR ' + to.toUpperCase(), true);
      shout_(body, 'Take ' + page.visitor.name + ' to ' +
        (handoff.landing || 'class') + '. ' + handoffReceive_(page));
    } else if (sheet.guide) {
      /* The guide who takes the family into their own class walks out of
       * the tour and straight into a period, so their books come first,
       * in the same large type as the rest of it, and the class visit
       * follows: one instruction, then the next.
       *
       * It used to send them to the cafeteria for them, because they
       * brought everything down at 8:25. They do not bring anything down
       * any more, so it is their locker they stop at, with the visitor. */
      shout_(body, (takes ? '' : handoffAt + '   ') +
        handbackFor_(page, sheet.guide, dateVal));
    }
    });
    built.push(lines);
  });

  /* The page itself. Each sheet takes the airiest look it fits on one
   * page in, and the document's margin is the smallest any of them
   * needs, since a margin belongs to the whole document rather than to
   * one page. A sheet printed with more room than it was measured for
   * only fits better. */
  const looks = built.map(function (lines) { return sheetLook_(lines); });
  const margin = looks.reduce(function (least, look) {
    return Math.min(least, look.margin);
  }, 54);
  body.setMarginTop(margin).setMarginBottom(margin)
    .setMarginLeft(margin).setMarginRight(margin);
  built.forEach(function (lines, i) {
    if (i > 0) body.appendPageBreak();
    sheetRender_(body, lines, looks[i]);
    if (i === 0) dropBlankTop_(body);
  });

  doc.saveAndClose();
  return {
    url: doc.getUrl(), name: title, pages: sheets.length,
    problems: handbackChoices_(dateVal).problems || []
  };
}

/* =========================================================
 * Locker slips
 *
 * What the student email says, on paper: one slip per ambassador, to
 * go on lockers the afternoon before. They come out as a Google Doc,
 * several to a page, each slip in its own bordered box so the page
 * cuts into strips.
 *
 * The date is always written out in full. A slip that said "tomorrow"
 * would be wrong the moment it outlived the day it was printed, and
 * these sit on a locker overnight.
 *
 * The 5th grade class-visit buddies are not included, the same as the
 * emails - they hear about it in person, and their instructions are
 * already printed on the visitor's route sheet.
 * ========================================================= */

/**
 * Students who are handed a visiting family at the end without having
 * guided them.
 *
 * They may be working the tour, or they may have been sitting in class
 * all morning. Either way somebody is about to arrive at their desk, so
 * they are told, by email and on a locker slip, like anybody else.
 *
 * name -> [{visitor, where, teacher, from}]
 */
function passOffReceivers_(dateVal) {
  const out = {};
  const guidesOf = {};
  assignmentsOn_(dateVal).forEach(function (a) {
    if (a.job !== JOBS.GUIDE || !trim_(a.visitor)) return;
    const k = norm_(a.visitor);
    (guidesOf[k] = guidesOf[k] || []).push(a.name);
  });
  const landed = handbackChoices_(dateVal);
  Object.keys(landed.byVisitor).forEach(function (k) {
    const c = landed.byVisitor[k];
    if (!c.where) return;
    const mine = guidesOf[k] || [];
    c.takers.forEach(function (n) {
      if (mine.some(function (g) { return norm_(g) === norm_(n); })) return;
      (out[n] = out[n] || []).push({
        visitor: c.visitor,
        where: c.where.label,
        teacher: c.where.teacher,
        from: mine.join(' and ')
      });
    });
  });
  return out;
}

/**
 * Who else is walking the same family, so a guide knows their partner
 * before the morning rather than finding out in the cafeteria.
 *
 * Tour guides only. A panel and a greeting crew are a group of people
 * standing in one place, and naming the rest of them on a slip is a list
 * nobody needs; a guide spends the whole morning with one other person.
 */
function guidePartners_(assignments) {
  const byVisitor = {};
  [].concat(assignments || []).forEach(function (a) {
    if (a.job !== JOBS.GUIDE || !trim_(a.visitor)) return;
    const k = norm_(a.visitor);
    (byVisitor[k] = byVisitor[k] || []).push(a.name);
  });
  return function (name, visitor) {
    return (byVisitor[norm_(visitor)] || []).filter(function (n) {
      return norm_(n) !== norm_(name);
    });
  };
}

/** "Tour Guide for Sam Visitor, with Charlotte Schwartz". */
function jobLine_(job, partnerOf) {
  let line = job.job + (job.visitor ? ' for ' + job.visitor : '');
  if (job.job === JOBS.GUIDE && partnerOf) {
    const with_ = partnerOf(job.name, job.visitor);
    if (with_.length) line += ', with ' + with_.join(' and ');
  }
  return line;
}

function lockerSlipData_(dateVal) {
  const assignments = assignmentsOn_(dateVal);
  const partnerOf = guidePartners_(assignments);
  const amb = {};
  ambassadors_().forEach(function (a) { amb[norm_(a.name)] = a; });

  const grouped = {};
  assignments.forEach(function (a) {
    if (a.job === JOBS.BUDDY) return;
    (grouped[a.name] = grouped[a.name] || []).push(a);
  });

  // Somebody handed a family at the end gets a slip of their own, even
  // where they had no job on the tour at all.
  const receiving = passOffReceivers_(dateVal);
  Object.keys(receiving).forEach(function (name) {
    if (!grouped[name]) grouped[name] = [];
  });

  const handoffAt = timeLabelOrRaw_(setting_('Class Visit Handoff Time', '9:06'));
  const tourEnd = timeLabelOrRaw_(setting_('Tour End Time', '9:25'));

  return Object.keys(grouped).sort().map(function (name) {
    const who = amb[norm_(name)];
    const mine = receiving[name] || [];
    // A hand-off does not take them out of class, so it does not put
    // "cafeteria 8:25, back in class by" on their slip either.
    const working = grouped[name].filter(function (j) {
      return j.job !== JOBS.PASSOFF;
    });
    return {
      passOff: mine.map(function (r) {
        return (r.from
          ? r.from + (r.from.indexOf(' and ') === -1 ? ' brings ' : ' bring ')
          : 'You are given ') + r.visitor +
          ' to you in ' + r.where + ' at ' + handoffAt +
          '. Take them to ' + endPlace_() + ' at ' + tourEnd + '.';
      }),
      working: working.length > 0,
      name: name,
      // Homeroom and advisor go on the slip because that is how a pile
      // of them gets sorted before it reaches the lockers.
      where: who ? [who.pod, who.advisor].filter(Boolean).join(' - ') : '',
      jobs: grouped[name].map(function (j) {
        // Same as the email: the route is on the sheet they are handed,
        // and a guide is told who they are walking with.
        return jobLine_(j, partnerOf);
      }),
      // The jobs themselves, not the written lines, so the slip can be
      // coloured by what the child is actually doing.
      kinds: grouped[name].map(function (j) { return j.job; }),
      // When this one starts and when they are actually finished, which
      // is their own job's hours and not the tour's. A greeter is at the
      // door at 8:15 and back in class at 8:45.
      comeAt: (function () {
        if (!working.length) return '';
        const w = awayMinutes_(working.map(function (j) { return j.job; }));
        return w ? timeLabel_(w.from) : '';
      })(),
      backBy: (function () {
        if (!working.length) return tourEnd;
        const w = awayMinutes_(working.map(function (j) { return j.job; }));
        return w ? timeLabel_(w.to) : '';
      })()
    };
  });
}

/* ---------------------------------------------------------
 * What a slip looks like
 *
 * These go on locker doors the afternoon before, in a corridor, among
 * everything else taped to a locker, and a plain box of bold text is
 * easy to walk straight past. Stars round the name, a colour for the
 * job and a line at the end that says thank you cost no extra paper.
 *
 * The stars are written as code points rather than as characters: these
 * files are pasted into the editor by hand, and anything that is not
 * plain ASCII corrupts on the way in.
 * --------------------------------------------------------- */

var SLIP_GLYPHS_ = { star: 9733, openStar: 9734, dot: 183, round: 8226 };

function glyph_(name) {
  return String.fromCharCode(SLIP_GLYPHS_[name] || 42);
}

/**
 * The same scattering every time, from a number.
 *
 * Math.random() would give her a different page each time she printed
 * the same morning, and a reprint at eight o'clock should be the print
 * she had at four.
 */
function starRand_(seed) {
  let s = (Math.abs(Math.round(seed)) % 2147483646) + 1;
  return function () { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

/**
 * A scattering of stars, laid out the way they fall on an old plate of
 * the Pleiades: a few large and open, more of them small and solid,
 * specks between, and the gaps uneven.
 *
 * Handed back as the line and the runs inside it, because each star is
 * sized and coloured on its own.
 */
function starField_(seed, count, indent, cap) {
  const r = starRand_(seed);
  const top = cap || 17;
  let text = new Array(Math.max(0, indent || 0) + 1).join(' ');
  const runs = [];
  for (let i = 0; i < count; i++) {
    if (i) text += new Array(2 + Math.floor(r() * 5)).join(' ');
    const roll = r();
    const big = roll > 0.82;
    const speck = roll > 0.52 && roll <= 0.68;
    const g = big ? glyph_('openStar') : speck ? glyph_('dot') : glyph_('star');
    /* Nothing inside a box is allowed to stand taller than the line it
     * sits on, or the slip grows and the morning takes another sheet of
     * paper. The large ones belong at the foot of a page, where the
     * room is free. */
    const size = Math.min(top, big ? 13 + Math.round(r() * 4)
      : speck ? 9 + Math.round(r() * 3)
      : 6 + Math.round(r() * 4));
    runs.push({ start: text.length, end: text.length + g.length - 1,
      size: size, faint: r() < 0.4 });
    text += g;
  }
  return { text: text, runs: runs };
}

/**
 * Stars on the end of a line that is already written, or on a line of
 * their own. Anything already on the paragraph keeps its own look: only
 * the stars are touched.
 */
function starsOnto_(para, seed, count, ink, indent, base, cap) {
  const was = String(para.getText ? para.getText() : '');
  const field = starField_(seed, count, indent, cap);
  const at = was.length;
  para.setText(was + field.text);
  const t = para.editAsText();
  /* A size for the whole line, set once there is something on the line
   * to set it on: an empty paragraph has no text to give a size to. */
  if (base) t.setFontSize(base);
  field.runs.forEach(function (run) {
    t.setFontSize(at + run.start, at + run.end, run.size);
    t.setForegroundColor(at + run.start, at + run.end,
      run.faint ? '#9c9c9c' : ink);
    t.setItalic(at + run.start, at + run.end, false);
    t.setBold(at + run.start, at + run.end, false);
  });
  return para;
}

/**
 * The colours on one slip, chosen by what the child is doing.
 *
 * It is decoration first, but a printed pile also sorts itself by eye:
 * the guides are blue, the panel green, the door orange. On a black and
 * white printer they all come out as a light grey box, which is the
 * same slip it was before.
 */
function slipLook_(slip) {
  const kinds = [].concat(slip && slip.kinds || []);
  const has = function (j) { return kinds.indexOf(j) !== -1; };
  if (has(JOBS.GUIDE)) {
    return { edge: '#3c78d8', tint: '#eef4fd', ink: '#13447e',
      cheer: 'Have a great tour!' };
  }
  if (has(JOBS.PANELIST)) {
    return { edge: '#6aa84f', tint: '#f0f7ec', ink: '#2e5b1c',
      cheer: 'Thank you for being on the panel!' };
  }
  if (has(JOBS.LOBBY) || has(JOBS.TABLE)) {
    return { edge: '#e69138', tint: '#fdf4e9', ink: '#8a4f08',
      cheer: 'Thank you for being the first face they see!' };
  }
  return { edge: '#8e7cc3', tint: '#f4f0fa', ink: '#4c2f83',
    cheer: 'Thank you for taking them on!' };
}

/**
 * Roughly how tall a slip will be, in points, so that one is never cut
 * in half by a page break. Letter paper less an inch of margin top and
 * bottom leaves 648, and the title takes the top off the first page.
 */
var SLIP_PAGE_ = 648;

function slipHeight_(slip) {
  /* A line in a Doc stands about half as tall again as its type, and a
   * line carrying stars stands as tall as the largest of them. So: the
   * name, the line the date shares with the stars and the thank you,
   * the lines of job, the hours, the smaller line about the locker, and
   * a hand-off at two lines because it always wraps.
   */
  let tall = 19 + 18;
  tall += (slip.jobs || []).length * 17;
  tall += slip.working ? 16 + 14 : 16;
  tall += (slip.passOff || []).length * 32;
  // The padding above and below, the border, and the small blank
  // paragraph that sits between one box and the next.
  return tall + 25;
}

function buildLockerSlips(dateStr) {
  clearReadCache_();
  refreshJobHours_();
  const dateVal = toDate_(dateStr);
  if (!dateVal) throw new Error('Pick a tour date first.');
  const slips = lockerSlipData_(dateVal);
  if (!slips.length) {
    throw new Error('Nothing is staffed for ' + longDate_(dateVal) +
      ' yet. Run "Staff a Tour..." first.');
  }

  // Five lines, because it is read in a corridor on the way past.
  const reportTo = setting_('Ambassadors Report To', 'the cafeteria')
    .replace(/^the\s+/i, '');
  const reportAt = timeLabelOrRaw_(setting_('Ambassadors Report At', '8:25 AM'));
  const endTime = timeLabelOrRaw_(setting_('Tour End Time', '9:25'));

  const title = 'Locker Slips - ' + longDate_(dateVal);
  const doc = DocumentApp.create(title);
  const body = doc.getBody();
  body.clear();

  body.appendParagraph(title).setHeading(DocumentApp.ParagraphHeading.HEADING1);
  dropBlankTop_(body);
  body.appendParagraph('Print and cut along the boxes.');
  starsOnto_(body.appendParagraph(''), 31337, 11, '#13447e', 1, 9);

  // The title, the line under it and the stars across it take the top
  // off the first page.
  let room = SLIP_PAGE_ - 90;

  slips.forEach(function (slip, at) {
    const look = slipLook_(slip);
    const seed = 7919 * (at + 3) + slip.name.length * 101;
    /* A slip that would hang off the bottom starts the next page whole.
     * They are printed to be cut up, and half a slip is no use to the
     * child whose locker it is. */
    const tall = slipHeight_(slip);
    if (tall < SLIP_PAGE_ && room - tall < 0) {
      fillTheSky_(body, room, seed, look.ink);
      body.appendPageBreak();
      room = SLIP_PAGE_;
    }
    room -= tall;

    const table = body.appendTable([['']]);
    table.setBorderWidth(1.5);
    if (table.setBorderColor) table.setBorderColor(look.edge);
    const cell = table.getCell(0, 0);
    cell.setPaddingTop(5).setPaddingBottom(5).setPaddingLeft(10).setPaddingRight(10);
    if (cell.setBackgroundColor) cell.setBackgroundColor(look.tint);

    const star = glyph_('star');
    const head = cell.getChild(0).asParagraph();
    head.setText(star + '  ' + slip.name.toUpperCase() +
      (slip.where ? '   (' + slip.where + ')' : '') + '  ' + star);
    head.editAsText().setBold(true).setFontSize(13).setForegroundColor(look.ink);

    /* The date, the stars and the thank you share one line.
     *
     * The right half of this line is empty on every slip there has ever
     * been, which is where the stars go, and putting the thank you on
     * the end of it rather than on a line of its own is what keeps the
     * morning on the same number of sheets of paper as before.
     */
    const when = cell.appendParagraph(longDate_(dateVal));
    when.editAsText().setBold(false).setFontSize(9.5).setForegroundColor('#666666');
    starsOnto_(when, seed + 1, 4, look.ink, 5, 0, 12);
    const said = when.getText() + '     ' + look.cheer;
    const from = when.getText().length + 5;
    when.setText(said);
    when.editAsText()
      .setItalic(from, said.length - 1, true)
      .setBold(from, said.length - 1, false)
      .setFontSize(from, said.length - 1, 10)
      .setForegroundColor(from, said.length - 1, look.ink);
    starsOnto_(when, seed + 2, 2, look.ink, 3, 0, 12);

    slip.jobs.forEach(function (j) {
      const p = cell.appendParagraph(star + ' ' + j);
      p.editAsText().setBold(true).setFontSize(11.5).setForegroundColor(look.ink);
    });
    if (slip.working) {
      cell.appendParagraph(capitalize_(reportTo) + ' ' + (slip.comeAt || reportAt) +
        '. Back in class by ' + (slip.backBy || endTime) + '.')
        .editAsText().setBold(true);
      /* They used to be told to bring everything for class down with
       * them, because they went straight from the tour into a lesson.
       * They can go to their locker on the way instead, which is one
       * less thing to carry round a tour. */
      cell.appendParagraph('Nothing to bring down. You can go to your locker ' +
        'after the tour.')
        .editAsText().setBold(false).setFontSize(9.5).setForegroundColor('#666666');
    } else {
      cell.appendParagraph('Stay in your class until the time below.')
        .editAsText().setBold(true);
    }
    (slip.passOff || []).forEach(function (line) {
      const p = cell.appendParagraph(line);
      p.editAsText().setBold(true);
    });

    /* The space between one box and the next, where she cuts. A space
     * rather than nothing, because a size has to be set on something,
     * and small because this is a gap, not a line. */
    body.appendParagraph(' ').editAsText().setFontSize(8);
  });
  // The foot of the last page, which is usually the emptiest of all.
  fillTheSky_(body, room, 104729, '#13447e');

  doc.saveAndClose();
  return { url: doc.getUrl(), name: title, slips: slips.length };
}

/**
 * What goes in the white space at the bottom of a page: a few lines of
 * stars, wider apart than the ones on a slip, each line starting
 * somewhere else across the page.
 *
 * Nothing is ever put between two boxes, where she cuts.
 */
function fillTheSky_(body, room, seed, ink) {
  const lines = Math.min(4, Math.floor((room - 24) / 26));
  if (lines < 1) return 0;
  const r = starRand_(seed + 13);
  for (let i = 0; i < lines; i++) {
    const p = body.appendParagraph('');
    p.setLineSpacing(1.4);
    /* Wide rather than tall: the room at the foot of a page is a strip,
     * so the stars run across it. */
    starsOnto_(p, seed + i * 37, 8 + Math.floor(r() * 6), ink,
      2 + Math.floor(r() * 18), 9);
  }
  return lines;
}

/* =========================================================
 * Swapping one person out
 *
 * A child is off sick, or she simply wants somebody else on a pair.
 * Editing the Tour Tracker by hand works - the emails and printouts all
 * read it - but it means finding the row, knowing who is free, and
 * knowing the rules well enough not to break one by accident. This does
 * all three: the list of who is on, who could take their place, and
 * what the swap does to the pair.
 * ========================================================= */

function rosterRows_(dateVal) {
  const N = SHEETS.TRACKER;
  const out = [];
  rows_(N).forEach(function (r, i) {
    if (!sameDay_(toDate_(r[col_(N, 'Tour Date')]), dateVal)) return;
    const name = trim_(r[col_(N, 'Ambassador')]);
    if (!name) return;
    out.push({
      row: i + 2,
      name: name,
      job: trim_(r[col_(N, 'Job')]),
      visitor: trim_(r[col_(N, 'Prospective Student(s)')]),
      route: trim_(r[col_(N, 'Route')])
    });
  });
  return out;
}

/** The other people on this person's pair or crew. */
function alongside_(roster, entry) {
  return roster.filter(function (r) {
    if (r.row === entry.row) return false;
    if (r.job !== entry.job) return false;
    if (entry.job === JOBS.GUIDE || entry.job === JOBS.BUDDY) {
      return norm_(r.visitor) === norm_(entry.visitor);
    }
    return true;
  });
}

/**
 * What a pair looks like once these people are on it, in her own terms.
 * Returns the things that are wrong, or an empty list.
 */
function pairProblems_(visitor, names) {
  const amb = {};
  ambassadors_().forEach(function (a) { amb[norm_(a.name)] = a; });
  const on = names.map(function (n) { return amb[norm_(n)] || { name: n }; });
  const out = [];
  if (!visitor) return out;

  if (visitor.gender && on.length &&
      !on.some(function (a) { return norm_(a.gender) === norm_(visitor.gender); })) {
    out.push('nobody on this pair is ' + visitor.gender.toLowerCase());
  }
  const socs = on.filter(function (a) { return isStudentOfColor_(a.presenting); });
  if (socs.length > 1) {
    out.push('both guides are students of color');
  }
  if (needsSoCGuide_(visitor.race) && !socs.length) {
    out.push('no student of color on the pair, and ' + visitor.name + ' is one');
  }
  if (isPriorityVisitor_(visitor) &&
      on.some(function (a) { return strengthRank_(a.strength) === 1; })) {
    out.push('a Low ambassador on a ' + priorityWhy_(visitor) + ' family');
  }
  const wanted = [];
  usableGrades_(guideGradesFor_(visitor.grade, on.length || 2), ambassadors_()
    .filter(function (a) { return a.active; }))
    .forEach(function (slot) {
      [].concat(slot).forEach(function (g) { if (wanted.indexOf(g) === -1) wanted.push(g); });
    });
  if (wanted.length) {
    const wrong = on.filter(function (a) {
      return a.grade && wanted.indexOf(a.grade) === -1;
    });
    wrong.forEach(function (a) {
      out.push(a.name + ' is grade ' + a.grade + ', not ' + wanted.join(' or '));
    });
  }
  return out;
}

function api_swapList(dateStr) {
  clearReadCache_();
  const dateVal = toDate_(dateStr);
  if (!dateVal) throw new Error('Pick a tour date first.');
  const roster = rosterRows_(dateVal);
  if (!roster.length) throw new Error('Nothing is staffed for ' + longDate_(dateVal) + '.');

  /* What each of them is already down for that morning, so the list can
   * offer everybody and still say what picking them would move. */
  const busy = {};
  roster.forEach(function (r) {
    const said = r.job + (r.visitor ? ' for ' + r.visitor : '');
    busy[norm_(r.name)] = busy[norm_(r.name)] ? busy[norm_(r.name)] + ' and ' + said : said;
  });
  const elig = eligibility_();
  const hist = jobHistory_();
  const pool = ambassadors_().filter(function (a) { return a.active; });
  const visitors = {};
  prospectiveFor_(dateVal).forEach(function (v) { visitors[norm_(v.name)] = v; });

  const out = roster.map(function (entry) {
    const with_ = alongside_(roster, entry);
    const withNames = with_.map(function (r) { return r.name; });
    /* Everybody who could stand here, not only the ones with nothing on.
     * She changes her mind as she goes, and the person she wants is often
     * already down for something else; they are offered with that written
     * beside them, below everybody who is free, and picking one moves
     * them off it. Only the person standing here already is left out. */
    const can = pool.filter(function (a) {
      if (norm_(a.name) === norm_(entry.name)) return false;
      const e = elig[norm_(a.name)];
      if (e && e[entry.job] === false) return false;
      return !withNames.some(function (n) { return keptApart_(a.name, n); });
    }).sort(function (a, b) {
      const ba = busy[norm_(a.name)] ? 1 : 0;
      const bb = busy[norm_(b.name)] ? 1 : 0;
      if (ba !== bb) return ba - bb;
      const ha = (hist[norm_(a.name)] || {}).total || 0;
      const hb = (hist[norm_(b.name)] || {}).total || 0;
      if (ha !== hb) return ha - hb;
      return a.name < b.name ? -1 : 1;
    }).map(function (a) {
      return {
        name: a.name,
        note: [a.grade ? 'gr ' + a.grade : '', a.gender, trim_(a.presenting),
          trim_(a.strength), ((hist[norm_(a.name)] || {}).total || 0) + ' job(s)']
          .filter(Boolean).join(', '),
        busy: busy[norm_(a.name)] || ''
      };
    });
    const amb = {};
    pool.forEach(function (a) { amb[norm_(a.name)] = a; });
    const leftSolo = entry.job === JOBS.GUIDE && withNames.length
      ? withNames.filter(function (n) { return true; }) : [];
    return {
      row: entry.row, name: entry.name, job: entry.job,
      visitor: entry.visitor, route: entry.route,
      alongside: withNames.join(', '),
      // Taking this place off leaves the rest of the pair to walk the
      // family alone. Only a guide, and never the last one on a family.
      canDrop: leftSolo.length > 0 || entry.job === JOBS.PASSOFF,
      soloIf: leftSolo.join(' and '),
      soloOk: leftSolo.every(function (n) {
        const a = amb[norm_(n)];
        return !!(a && a.canSolo);
      }),
      candidates: can
    };
  });

  /* Families walking with fewer guides than they should, so a second one
   * can be put back without starting the date over. The other direction
   * is already there: choosing "nobody" on a place takes it off. */
  const per = Number(setting_('Tour Guides Per Visiting Student', '2')) || 2;
  const guidesOf = {};
  roster.forEach(function (r) {
    if (r.job !== JOBS.GUIDE || !r.visitor) return;
    (guidesOf[norm_(r.visitor)] = guidesOf[norm_(r.visitor)] || []).push(r);
  });
  const short = [];
  Object.keys(guidesOf).forEach(function (key) {
    const have = guidesOf[key];
    if (have.length >= per) return;
    const withNames = have.map(function (r) { return r.name; });
    short.push({
      visitor: have[0].visitor,
      have: withNames.join(' and '),
      candidates: pool.filter(function (a) {
        if (withNames.some(function (n) { return norm_(n) === norm_(a.name); })) return false;
        const e = elig[norm_(a.name)];
        if (e && e[JOBS.GUIDE] === false) return false;
        return !withNames.some(function (n) { return keptApart_(a.name, n); });
      }).sort(function (a, b) {
        const ba = busy[norm_(a.name)] ? 1 : 0;
        const bb = busy[norm_(b.name)] ? 1 : 0;
        if (ba !== bb) return ba - bb;
        const ha = (hist[norm_(a.name)] || {}).total || 0;
        const hb = (hist[norm_(b.name)] || {}).total || 0;
        if (ha !== hb) return ha - hb;
        return a.name < b.name ? -1 : 1;
      }).map(function (a) {
        return {
          name: a.name,
          note: [a.grade ? 'gr ' + a.grade : '', a.gender, trim_(a.presenting),
            trim_(a.strength), ((hist[norm_(a.name)] || {}).total || 0) + ' job(s)']
            .filter(Boolean).join(', '),
          busy: busy[norm_(a.name)] || ''
        };
      })
    });
  });

  return { date: dateKey_(dateVal), dateLabel: longDate_(dateVal), rows: out, short: short };
}

/**
 * A second guide put back on a family that is walking with one, on a
 * tour that is already saved.
 *
 * The row goes straight on the Tour Tracker, which every email, route
 * sheet and locker slip is built from, so they all follow. Somebody
 * already working that morning keeps what they have and takes this
 * place as well, the same as a swap, and what else they are down for is
 * said in the answer.
 */
function api_addGuide(dateStr, visitor, newName) {
  clearReadCache_();
  const dateVal = toDate_(dateStr);
  if (!dateVal) throw new Error('Pick a tour date first.');
  if (!trim_(visitor)) throw new Error('Which family is it for?');
  if (!trim_(newName)) throw new Error('Choose who is walking with them.');
  const N = SHEETS.TRACKER;
  const roster = rosterRows_(dateVal);
  const have = roster.filter(function (r) {
    return r.job === JOBS.GUIDE && norm_(r.visitor) === norm_(visitor);
  });
  if (!have.length) {
    throw new Error('Nobody is guiding ' + trim_(visitor) + ' yet. Staff the tour first.');
  }
  const per = Number(setting_('Tour Guides Per Visiting Student', '2')) || 2;
  if (have.length >= per) {
    throw new Error(have[0].visitor + ' already has ' + have.length +
      ' guides. Reload the list.');
  }
  const who = ambassadors_().filter(function (a) {
    return norm_(a.name) === norm_(newName);
  })[0];
  if (!who) throw new Error(trim_(newName) + ' is not on the Ambassadors sheet.');
  if (!who.active) throw new Error(who.name + ' is not marked Active.');

  const beside = have.map(function (r) { return r.name; });
  const clash = beside.filter(function (n) { return keptApart_(who.name, n); });
  if (clash.length) {
    throw new Error(who.name + ' and ' + clash.join(' and ') +
      ' are on the Keep Apart list, so they cannot walk the same family.');
  }

  /* Already working that morning: they take this place as well and keep
   * what they have, because one student can do more than one job. What
   * else they are down for is said rather than undone. */
  if (have.some(function (r) { return norm_(r.name) === norm_(who.name); })) {
    throw new Error(who.name + ' is already guiding ' + have[0].visitor + '.');
  }
  const elsewhere = roster.filter(function (r) { return norm_(r.name) === norm_(who.name); });
  const moved = elsewhere.map(function (r) {
    return who.name + ' is also down as ' + r.job +
      (r.visitor ? ' for ' + r.visitor : '') + ', and stays on it.';
  });

  const tracker = sheet_(N);
  const row = blankRow_(N);
  row[col_(N, 'Tour Date')] = dateVal;
  row[col_(N, 'Ambassador')] = who.name;
  row[col_(N, 'Job')] = JOBS.GUIDE;
  row[col_(N, 'Prospective Student(s)')] = have[0].visitor;
  row[col_(N, 'Route')] = have[0].route;
  tracker.getRange(tracker.getLastRow() + 1, 1, 1, row.length).setValues([row]);
  tracker.getRange(2, col_(N, 'Tour Date') + 1, tracker.getLastRow() - 1, 1)
    .setNumberFormat('yyyy-mm-dd');
  clearReadCache_();
  refreshCounts_();
  refreshClassVisits_(dateVal);

  let v = null;
  prospectiveFor_(dateVal).forEach(function (x) {
    if (norm_(x.name) === norm_(have[0].visitor)) v = x;
  });
  return {
    added: true, to: who.name, job: JOBS.GUIDE, visitor: have[0].visitor,
    from: beside.join(' and '),
    problems: pairProblems_(v, beside.concat([who.name])).concat(moved)
  };
}

function api_swapAmbassador(dateStr, row, newName) {
  clearReadCache_();
  const dateVal = toDate_(dateStr);
  if (!dateVal) throw new Error('Pick a tour date first.');
  if (!trim_(newName)) throw new Error('Choose who is taking their place.');
  const N = SHEETS.TRACKER;
  const at = Number(row);
  const roster = rosterRows_(dateVal);
  const entry = roster.filter(function (r) { return r.row === at; })[0];
  if (!entry) throw new Error('That row is not on this tour any more - reload the list.');

  const who = ambassadors_().filter(function (a) {
    return norm_(a.name) === norm_(newName);
  })[0];
  if (!who) throw new Error(trim_(newName) + ' is not on the Ambassadors sheet.');
  /* Already working that morning: they keep what they have and take
   * this place as well, because one student can do more than one job.
   * What else they are down for is said in the answer rather than
   * quietly undone. The one thing refused is the same person in both of
   * one family's guide places. */
  const elsewhere = roster.filter(function (r) {
    return r.row !== at && norm_(r.name) === norm_(who.name);
  });
  elsewhere.forEach(function (r) {
    if (r.job !== JOBS.GUIDE) return;
    if (entry.job === JOBS.GUIDE && norm_(r.visitor) === norm_(entry.visitor)) {
      throw new Error(who.name + ' is already guiding ' + r.visitor +
        '. To make it one guide, choose "nobody" on this place instead.');
    }
  });
  const moved = elsewhere.map(function (r) {
    return who.name + ' is also down as ' + r.job +
      (r.visitor ? ' for ' + r.visitor : '') + ', and stays on it.';
  });

  sheet_(N).getRange(at, col_(N, 'Ambassador') + 1).setValue(who.name);
  clearReadCache_();
  refreshCounts_();
  refreshClassVisits_(dateVal);

  // What the swap did to the pair, said plainly rather than left to be found.
  const after = rosterRows_(dateVal);
  const now = after.filter(function (r) { return r.row === at; })[0];
  const names = [who.name].concat(alongside_(after, now).map(function (r) { return r.name; }));
  let visitor = null;
  prospectiveFor_(dateVal).forEach(function (v) {
    if (norm_(v.name) === norm_(entry.visitor)) visitor = v;
  });
  const problems = (entry.job === JOBS.GUIDE ? pairProblems_(visitor, names) : [])
    .concat(moved);

  return {
    from: entry.name, to: who.name, job: entry.job, visitor: entry.visitor,
    problems: problems
  };
}

/* =========================================================
 * Confirming a tour, afterwards
 *
 * Being given a job and turning up are not the same thing. She pulls
 * children on the day, tours get cancelled, and the count that matters
 * at the end of the year is the one she has ticked off herself.
 *
 * So the Tour Tracker carries a Showed Up column, and the Ambassadors
 * sheet carries both numbers: Signed Up, which is what to look at
 * before a tour, and Confirmed, which is what counts after it.
 * ========================================================= */

function confirmList_(dateVal) {
  const N = SHEETS.TRACKER;
  const out = [];
  rows_(N).forEach(function (r, i) {
    if (!sameDay_(toDate_(r[col_(N, 'Tour Date')]), dateVal)) return;
    const name = trim_(r[col_(N, 'Ambassador')]);
    if (!name) return;
    out.push({
      row: i + 2,
      name: name,
      job: trim_(r[col_(N, 'Job')]),
      visitor: trim_(r[col_(N, 'Prospective Student(s)')]),
      showed: trim_(cell_(r, N, 'Showed Up'))
    });
  });
  out.sort(function (a, b) {
    if (a.job !== b.job) return a.job < b.job ? -1 : 1;
    return a.name < b.name ? -1 : 1;
  });
  return out;
}

/**
 * Takes one guide off a family that is already staffed, so the one left
 * walks it alone. The row comes off the Tour Tracker, which every email,
 * route sheet and locker slip is built from, so they all follow.
 */
function api_dropAmbassador(dateStr, row) {
  clearReadCache_();
  const dateVal = toDate_(dateStr);
  if (!dateVal) throw new Error('Pick a tour date first.');
  const N = SHEETS.TRACKER;
  const at = Number(row);
  const roster = rosterRows_(dateVal);
  const entry = roster.filter(function (r) { return r.row === at; })[0];
  if (!entry) throw new Error('That row is not on this tour any more - reload the list.');
  /* A Pass Off row is the hand-off itself, so taking it off means
   * calling the hand-off off: the row goes, the instruction on
   * Prospective Students goes with it, and the family is back with their
   * own guide. */
  if (entry.job === JOBS.PASSOFF) {
    sheet_(N).deleteRow(at);
    const P = SHEETS.PROSPECTIVE;
    const toCol = optionalCol_(P, 'Class Visit To');
    const passCol = optionalCol_(P, 'Pass Off');
    let visitorRow = null;
    prospectiveFor_(dateVal).forEach(function (v) {
      if (norm_(v.name) === norm_(entry.visitor)) visitorRow = v.row;
    });
    if (visitorRow) {
      if (toCol !== -1) sheet_(P).getRange(visitorRow, toCol + 1).setValue('');
      if (passCol !== -1) sheet_(P).getRange(visitorRow, passCol + 1).setValue('');
    }
    clearReadCache_();
    refreshCounts_();
    refreshClassVisits_(dateVal);
    const back = handbackChoices_(dateVal).byVisitor[norm_(entry.visitor)];
    return {
      from: entry.name, to: '', job: entry.job, visitor: entry.visitor,
      solo: '', calledOff: true,
      backWith: back && back.takers ? back.takers.join(' and ') : '',
      problems: []
    };
  }
  if (entry.job !== JOBS.GUIDE) {
    throw new Error('Only a tour guide or a hand-off can be taken off this way. ' +
      'For anything else, clear the row on the Tour Tracker yourself.');
  }
  const beside = alongside_(roster, entry).map(function (r) { return r.name; });
  if (!beside.length) {
    throw new Error('Taking ' + entry.name + ' off would leave ' + entry.visitor +
      ' with nobody at all.');
  }

  sheet_(N).deleteRow(at);
  clearReadCache_();
  refreshCounts_();
  refreshClassVisits_(dateVal);

  let visitor = null;
  prospectiveFor_(dateVal).forEach(function (v) {
    if (norm_(v.name) === norm_(entry.visitor)) visitor = v;
  });
  if (visitor) {
    const P = SHEETS.PROSPECTIVE;
    sheet_(P).getRange(visitor.row, col_(P, 'Tour Guides') + 1).setValue(beside.join(', '));
  }
  const problems = pairProblems_(visitor, beside);
  const amb = {};
  ambassadors_().forEach(function (a) { amb[norm_(a.name)] = a; });
  beside.forEach(function (n) {
    const a = amb[norm_(n)];
    if (a && !a.canSolo) problems.push(n + ' is not marked Can Solo on the Ambassadors sheet');
  });

  return {
    from: entry.name, to: '', job: entry.job, visitor: entry.visitor,
    solo: beside.join(' and '), problems: problems
  };
}

function api_loadConfirm(dateStr) {
  clearReadCache_();
  const dateVal = toDate_(dateStr);
  if (!dateVal) throw new Error('Pick a tour date first.');
  const rows = confirmList_(dateVal);
  if (!rows.length) {
    throw new Error('Nothing was staffed for ' + longDate_(dateVal) + '.');
  }
  return {
    date: dateKey_(dateVal),
    dateLabel: longDate_(dateVal),
    rows: rows,
    // Nothing ticked off yet means this is the first time through, and
    // everybody starts ticked. After that her own answers come back.
    fresh: !rows.some(function (r) { return r.showed; })
  };
}

/**
 * Writes the answers back, in one pass over the column.
 *
 * Anyone she did not tick is a No rather than a blank, so "not yet
 * confirmed" and "did not turn up" stay different things.
 */
function api_saveConfirm(dateStr, showedRows, happened) {
  clearReadCache_();
  const dateVal = toDate_(dateStr);
  if (!dateVal) throw new Error('Pick a tour date first.');
  const N = SHEETS.TRACKER;
  const s = sheet_(N);
  const at = optionalCol_(N, 'Showed Up');
  if (at === -1) {
    throw new Error('The Tour Tracker has no "Showed Up" column. Run First-Time Setup once.');
  }
  const yes = {};
  (showedRows || []).forEach(function (r) { yes[Number(r)] = true; });

  const data = rows_(N);
  const column = data.map(function (r) { return [r[at]]; });
  let showed = 0;
  let missed = 0;
  confirmList_(dateVal).forEach(function (r) {
    const ok = happened !== false && yes[r.row] === true;
    column[r.row - 2] = [ok ? 'Yes' : 'No'];
    if (ok) showed++; else missed++;
  });
  s.getRange(2, at + 1, column.length, 1).setValues(column);
  clearReadCache_();
  refreshCounts_();
  return { showed: showed, missed: missed, date: longDate_(dateVal), happened: happened !== false };
}

/* =========================================================
 * Writing an email to whoever she chooses
 *
 * Not the automatic reminders: this is her, at her desk, wanting to
 * write to six teachers or to one family. She picks the people, types
 * what she wants to say, and gets a Gmail draft to open, read and send
 * herself. Nothing here ever sends on its own.
 * ========================================================= */

var AUDIENCES_ = {
  teachers: 'Teachers',
  students: 'Ambassadors',
  both: 'Ambassadors and their parents',
  parents: 'Parents only'
};

/**
 * Who she can pick from, for one audience.
 *
 * A parents-only list is still labelled by the child, because that is
 * who she knows them by - the addresses underneath are the parents'.
 */
function emailPeople_(kind) {
  const out = [];
  if (kind === 'teachers') {
    const N = SHEETS.TEACHERS;
    rows_(N).forEach(function (r, i) {
      const name = trim_(r[col_(N, 'Teacher Name')]);
      const email = trim_(r[col_(N, 'Teacher Email')]);
      if (!name) return;
      out.push({
        id: 't' + i, label: name, sub: email || 'no email on the Teachers sheet',
        emails: email ? [email] : []
      });
    });
    return out;
  }

  const N = SHEETS.AMBASSADORS;
  rows_(N).forEach(function (r, i) {
    const name = fullName_(r[col_(N, 'First Name')], r[col_(N, 'Last Name')]);
    if (!name) return;
    const student = trim_(r[col_(N, 'Student Email')]);
    const parents = [
      trim_(cell_(r, N, 'Parent 1 Email')),
      trim_(cell_(r, N, 'Parent 2 Email'))
    ].filter(Boolean);
    const parentNames = [
      trim_(cell_(r, N, 'Parent 1 Name')),
      trim_(cell_(r, N, 'Parent 2 Name'))
    ].filter(Boolean);

    let emails = [];
    let sub = '';
    if (kind === 'students') {
      emails = student ? [student] : [];
      sub = student || 'no student email';
    } else if (kind === 'parents') {
      emails = parents;
      sub = parents.length
        ? (parentNames.length ? parentNames.join(', ') + ' - ' : '') + parents.join(', ')
        : 'no parent email';
    } else {
      emails = (student ? [student] : []).concat(parents);
      sub = emails.length ? emails.join(', ') : 'no addresses';
    }
    out.push({
      id: 'a' + i, label: name, sub: sub, emails: emails,
      grade: trim_(r[col_(N, 'Grade')]),
      active: norm_(r[col_(N, 'Active')]) === 'yes'
    });
  });
  return out;
}

function api_emailPeople(kind) {
  clearReadCache_();
  if (!AUDIENCES_[kind]) throw new Error('Pick who the email is going to first.');
  const people = emailPeople_(kind);
  if (!people.length) throw new Error('Nobody is on that sheet yet.');
  return { kind: kind, label: AUDIENCES_[kind], people: people };
}

/**
 * Opens Gmail with the message already in it.
 *
 * This deliberately touches no mail-reading service. The moment one is
 * named anywhere in this file, Apps Script asks for access to her whole
 * mailbox and refuses to run anything at all until she grants it - and
 * a school account may not be allowed to. A compose link is only a URL:
 * it opens a compose window with the addresses, the subject and the
 * text already in it, and she sends it from there.
 *
 * Long address lists outgrow what a URL can carry, so the addresses
 * come back as text to copy as well, and the dialog says which to use.
 */
function api_composeEmail(kind, ids, subject, body, useBcc) {
  clearReadCache_();
  if (!AUDIENCES_[kind]) throw new Error('Pick who the email is going to first.');
  if (!trim_(subject)) throw new Error('Give the email a subject first.');
  const want = {};
  (ids || []).forEach(function (id) { want[id] = true; });

  const chosen = emailPeople_(kind).filter(function (p) { return want[p.id]; });
  if (!chosen.length) throw new Error('Tick at least one person.');

  const to = [];
  const noAddress = [];
  chosen.forEach(function (p) {
    if (!p.emails.length) { noAddress.push(p.label); return; }
    p.emails.forEach(function (e) { if (to.indexOf(e) === -1) to.push(e); });
  });
  if (!to.length) {
    throw new Error('None of the people you ticked have an email address on the sheet.');
  }

  const list = to.join(', ');
  const text = String(body == null ? '' : body);
  const url = 'https://mail.google.com/mail/?view=cm&fs=1' +
    (useBcc === false ? '&to=' : '&bcc=') + encodeURIComponent(to.join(',')) +
    '&su=' + encodeURIComponent(trim_(subject)) +
    '&body=' + encodeURIComponent(text);

  return {
    url: url,
    // A URL much over 2000 characters is refused by the browser, so a
    // long list is copied across by hand instead.
    tooLong: url.length > 1900,
    addresses: to.length, people: chosen.length, list: list,
    bcc: useBcc !== false, noAddress: noAddress
  };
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
 * The empty paragraph Docs puts after a table, made to cost nothing.
 *
 * It cannot be removed between two tables without the two running into
 * each other, so it is left there at one point with no space around it,
 * which is the difference between four rows fitting on a page and three.
 */
function squashBlankAfterTable_(body) {
  try {
    if (!body.getNumChildren) return false;
    const last = body.getChild(body.getNumChildren() - 1);
    if (!last.getType || last.getType() !== DocumentApp.ElementType.PARAGRAPH) {
      return false;
    }
    if (trim_(last.getText())) return false;
    const p = last.asParagraph();
    if (p.setSpacingBefore) p.setSpacingBefore(0);
    if (p.setSpacingAfter) p.setSpacingAfter(0);
    if (p.setLineSpacing) p.setLineSpacing(1);
    if (p.editAsText) p.editAsText().setFontSize(1);
    return true;
  } catch (err) {
    return false;
  }
}

/* =========================================================
 * Name tags
 *
 * The sheet she has always made by hand in Pages: eight tags to a page,
 * two across and four down, the name large and what they are underneath
 * it, centred, in Times. The measurements and the two sizes are taken
 * off that document, so a page out of this prints over the same label
 * stock as the ones already in the drawer.
 *
 * An ambassador's tag is their first name and their grade, as hers are.
 * A visiting parent's is their name, then their child and the grade the
 * child is applying for, and, where she ticks it, that they are already
 * an LREI parent.
 * ========================================================= */

var NAME_TAG_ = {
  font: 'Times New Roman',
  big: 28,                  // the name
  small: 20,                // the line or two under it
  across: 2,
  down: 4,
  width: 270,               // 3.75 inches, in points
  height: 180,              // 2.5 inches
  margin: 36,               // half an inch at the top and the sides
  foot: 18                  // and a quarter at the bottom, so four rows fit
};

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

/**
 * "6th", the short way a parent's tag names their child's grade.
 *
 * The tag says "Theo, 6th" rather than "Theo Denson, 6th Grade": it is
 * a line under a name on a badge, and the whole of it has to be read
 * across a lobby.
 */
function gradeShort_(grade) {
  const full = gradeLabel_(grade);
  if (!full) return '';
  const m = /^(\d+(?:st|nd|rd|th))\b/.exec(full);
  return m ? m[1] : full;
}

/**
 * One tag: the big line, and the small lines under it.
 *
 * Three kinds, and the only one with any rules is a parent's. Her words:
 * the name on top, the child and their grade under it, and "Current LREI
 * Parent" as well where she has ticked it. Untick it and that line is
 * simply not there.
 */
function nameTagLines_(p) {
  const kind = norm_(p && p.kind) || 'person';
  if (kind === 'parent') {
    const name = [trim_(p.first), trim_(p.last)].filter(Boolean).join(' ');
    /* Their children, one to a line: "Theo, 6th". By first name, because
     * the last name is the parent's own two lines above it, and the
     * grade short, because the whole of a badge has to be read across a
     * lobby. A line each rather than one long line, so a parent with
     * three of them still reads at arm's length.
     *
     * One child typed into the old single pair of boxes still works, so
     * a tag saved before there was a list of them is unchanged. */
    const kids = [].concat(p.children || []);
    if (!kids.length && (trim_(p.child) || trim_(p.grade))) {
      kids.push({ name: p.child, grade: p.grade });
    }
    const lines = [];
    kids.forEach(function (k) {
      const first = trim_(String((k && k.name) || '').split(/\s+/)[0]);
      const said = [first, gradeShort_(k && k.grade)].filter(Boolean).join(', ');
      if (said) lines.push(said);
    });
    if (isYes_(p.current) || p.current === true) {
      lines.push(setting_('Current Parent Line', 'Current LREI Parent'));
    }
    return { top: name, lines: lines };
  }
  if (kind === 'ambassador' || kind === 'student') {
    /* A student's tag is their first name and nothing else, the way her
     * own sheet reads, whether the script found them on the tour or she
     * typed them in. A whole name typed into the box still prints as
     * the first name alone. */
    const first = trim_(String(p.name || '').split(/\s+/)[0]);
    return { top: first, lines: [gradeLabel_(p.grade)].filter(Boolean) };
  }
  return {
    top: trim_(p.name),
    lines: [trim_(p.note)].filter(Boolean)
  };
}

/** Everybody on duty that day, as tags: first name, their grade. */
function nameTagsOnDuty_(dateVal) {
  const amb = {};
  ambassadors_().forEach(function (a) { amb[norm_(a.name)] = a; });
  const seen = {};
  const out = [];
  assignmentsOn_(dateVal).forEach(function (a) {
    if (a.job === JOBS.BUDDY) return;          // told in person, as everywhere
    if (seen[norm_(a.name)]) return;
    seen[norm_(a.name)] = true;
    const who = amb[norm_(a.name)];
    out.push({ kind: 'ambassador', name: a.name, grade: who ? who.grade : '' });
  });
  out.sort(function (x, y) { return x.name < y.name ? -1 : 1; });
  return out;
}

/**
 * The tags, eight to a page, in a Google Doc to print.
 *
 * The grid is a table with no border: two columns of 3.75 inches and
 * rows of 2.5, which is 7.5 by 10 inches inside half-inch margins, and
 * that is the sheet she has been printing all along. Every tag is
 * centred in its own box, so a short name and a long one sit on the
 * same line as each other.
 */
function buildNameTags(dateStr, people) {
  clearReadCache_();
  const list = [].concat(people || []).map(nameTagLines_)
    .filter(function (t) { return trim_(t.top) || (t.lines || []).length; });
  if (!list.length) throw new Error('Nobody to make a tag for yet.');

  const dateVal = dateStr ? toDate_(dateStr) : null;
  const title = 'Name Tags' + (dateVal ? ' - ' + longDate_(dateVal) : '');
  const doc = DocumentApp.create(title);
  const body = doc.getBody();
  body.clear();
  /* Half an inch at the top and the sides, which is where the grid is
   * measured from, and a quarter at the foot. Four rows of 2.5 inches
   * is exactly ten, and ten plus two half-inch margins is the whole
   * sheet with nothing to spare: the quarter inch at the bottom is the
   * room the page needs to hold all four rows rather than carrying the
   * last one over. */
  body.setMarginTop(NAME_TAG_.margin).setMarginBottom(NAME_TAG_.foot)
    .setMarginLeft(NAME_TAG_.margin).setMarginRight(NAME_TAG_.margin);

  const perPage = NAME_TAG_.across * NAME_TAG_.down;
  const pages = [];
  list.forEach(function (tag, i) {
    if (i % perPage === 0) pages.push([]);
    pages[pages.length - 1].push(tag);
  });

  pages.forEach(function (page, at) {
    if (at > 0) {
      body.appendPageBreak();
      /* The break itself sits in a paragraph, at the foot of the page it
       * ends. Left at its own size that paragraph is a line of the page
       * the grid needs, so it is made to cost nothing too. */
      squashBlankAfterTable_(body);
    }
    const rows = [];
    for (let r = 0; r < NAME_TAG_.down; r++) {
      const row = [];
      for (let c = 0; c < NAME_TAG_.across; c++) row.push('');
      rows.push(row);
    }
    const grid = body.appendTable(rows);
    if (at === 0) dropBlankTop_(body);
    squashBlankAfterTable_(body);
    if (grid.setBorderWidth) grid.setBorderWidth(0);
    for (let c = 0; c < NAME_TAG_.across; c++) {
      if (grid.setColumnWidth) grid.setColumnWidth(c, NAME_TAG_.width);
    }
    for (let r = 0; r < NAME_TAG_.down; r++) {
      if (grid.getRow) grid.getRow(r).setMinimumHeight(NAME_TAG_.height);
      for (let c = 0; c < NAME_TAG_.across; c++) {
        const tag = page[r * NAME_TAG_.across + c];
        const cell = grid.getCell(r, c);
        if (cell.setPaddingTop) {
          cell.setPaddingTop(0).setPaddingBottom(0).setPaddingLeft(6).setPaddingRight(6);
        }
        if (cell.setVerticalAlignment) {
          cell.setVerticalAlignment(DocumentApp.VerticalAlignment.CENTER);
        }
        // An empty box at the end of the last page: the sheet still has
        // its eight places, so what prints lines up with the labels.
        if (!tag) continue;
        const head = cell.getChild(0).asParagraph();
        head.setText(tag.top);
        nameTagLook_(head, NAME_TAG_.big);
        (tag.lines || []).forEach(function (line) {
          nameTagLook_(cell.appendParagraph(line), NAME_TAG_.small);
        });
      }
    }
  });

  doc.saveAndClose();
  return { url: doc.getUrl(), name: title, tags: list.length, pages: pages.length };
}

/* Times, centred, and plain: not bold and not italic, whatever the
 * document a tag was copied out of happens to have on it. */
function nameTagLook_(paragraph, size) {
  if (paragraph.setAlignment) {
    paragraph.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  }
  // No air around a line but its own: the box is 2.5 inches and every
  // point of that is wanted for the name.
  if (paragraph.setSpacingBefore) paragraph.setSpacingBefore(0);
  if (paragraph.setSpacingAfter) paragraph.setSpacingAfter(0);
  if (paragraph.setLineSpacing) paragraph.setLineSpacing(1);
  const text = paragraph.editAsText();
  if (text.setFontFamily) text.setFontFamily(NAME_TAG_.font);
  text.setFontSize(size);
  text.setBold(false);
  if (text.setItalic) text.setItalic(false);
  return paragraph;
}

/** The tags the dialog is about to make, as it would print them. */
function api_nameTagPreview(dateStr, people, onDuty) {
  clearReadCache_();
  const dateVal = dateStr ? toDate_(dateStr) : null;
  const all = (onDuty && dateVal ? nameTagsOnDuty_(dateVal) : [])
    .concat([].concat(people || []));
  return {
    tags: all.map(nameTagLines_),
    onDuty: dateVal ? nameTagsOnDuty_(dateVal).length : 0,
    perPage: NAME_TAG_.across * NAME_TAG_.down
  };
}

function api_buildNameTags(dateStr, people, onDuty) {
  clearReadCache_();
  const dateVal = dateStr ? toDate_(dateStr) : null;
  const all = (onDuty && dateVal ? nameTagsOnDuty_(dateVal) : [])
    .concat([].concat(people || []));
  return buildNameTags(dateStr, all);
}

/* =========================================================
 * The roster
 *
 * One line per ambassador on duty: their name, what they are doing,
 * whose class they walk out of and who their advisor is. It goes out
 * with the emails, so the office has on paper what the emails only say
 * one person at a time.
 * ========================================================= */

/* Where somebody who is not guiding sits on the roster. The panel and
 * the crews go under the tours, in the order she reads them out. */
var ROSTER_JOB_ORDER_ = [JOBS.PANELIST, JOBS.LOBBY, JOBS.TABLE, JOBS.PASSOFF];

function tourRoster_(dateVal) {
  const amb = {};
  ambassadors_().forEach(function (a) { amb[norm_(a.name)] = a; });
  const fallbackFrom = toMinutes_(setting_('Tour Start Time', '8:30'));
  const fallbackTo = toMinutes_(setting_('Tour End Time', '9:25'));

  const grouped = {};
  assignmentsOn_(dateVal).forEach(function (a) {
    // The 5th grade buddies are told in person, so they are not on here.
    if (a.job === JOBS.BUDDY) return;
    (grouped[a.name] = grouped[a.name] || []).push(a);
  });

  /* The tours, a family at a time.
   *
   * The roster is what she ticks off on the morning, so it is read in
   * the order the morning happens in rather than alphabetically: each
   * pair of guides together under the family they are walking, then the
   * panel and the crews. Somebody who is guiding and greeting is in the
   * tours, once, with both jobs beside their name, because that is where
   * she looks for them.
   *
   * Two children she has put on one pair of guides are one family here:
   * one route, one pair, both names on the heading. */
  const family = {};                      // key -> {label, route, names, at}
  const mine = {};                        // guide -> the key they are under
  let seen = 0;
  assignmentsOn_(dateVal).forEach(function (a) {
    if (a.job !== JOBS.GUIDE || !trim_(a.name)) return;
    const route = trim_(a.route);
    const key = route ? 'r' + norm_(route) : 'v' + norm_(a.visitor);
    if (!family[key]) {
      family[key] = { route: route, visitors: [], names: [], at: seen++ };
    }
    const f = family[key];
    if (trim_(a.visitor) && f.visitors.indexOf(trim_(a.visitor)) === -1) {
      f.visitors.push(trim_(a.visitor));
    }
    if (f.names.indexOf(a.name) === -1) f.names.push(a.name);
    // A name is read under the first family it appears on, and only once.
    if (mine[a.name] === undefined) mine[a.name] = key;
  });
  const order = Object.keys(family).sort(function (x, y) {
    const rx = Number(family[x].route) || 0;
    const ry = Number(family[y].route) || 0;
    if (rx !== ry) return (rx || 999) - (ry || 999);
    return family[x].at - family[y].at;
  });
  const label = function (f) {
    const who = f.visitors.length ? f.visitors.join(' and ') : 'nobody yet';
    return (f.route ? 'Route ' + f.route + ' - ' : '') + who;
  };

  /* The order every name comes out in: the guides, family by family and
   * alphabetically inside each one, then everybody else by what they are
   * doing and then by name. */
  const place = {};
  const heading = {};
  let at = 0;
  order.forEach(function (key) {
    const f = family[key];
    f.names.slice().sort().forEach(function (name) {
      if (mine[name] !== key || place[name] !== undefined) return;
      place[name] = at++;
      heading[name] = label(f);
    });
  });
  const rank = function (name) {
    const jobs = (grouped[name] || []).map(function (j) { return j.job; });
    let best = ROSTER_JOB_ORDER_.length;
    jobs.forEach(function (j) {
      const i = ROSTER_JOB_ORDER_.indexOf(j);
      if (i !== -1 && i < best) best = i;
    });
    return best;
  };
  const names = Object.keys(grouped).sort(function (x, y) {
    const px = place[x] === undefined ? null : place[x];
    const py = place[y] === undefined ? null : place[y];
    if (px !== null && py !== null) return px - py;
    if (px !== null) return -1;           // the tours come first
    if (py !== null) return 1;
    const rx = rank(x), ry = rank(y);
    if (rx !== ry) return rx - ry;
    return x < y ? -1 : 1;
  });

  return names.map(function (name) {
    const jobs = grouped[name];
    const who = amb[norm_(name)];
    /* Somebody who is only being handed a family at the end needs no name
     * tag of their own: the guide hands them theirs at the door along
     * with the route and the clock. So they get a line on the roster like
     * everybody else, and no box to tick. */
    const needsTag = jobs.some(function (j) { return j.job !== JOBS.PASSOFF; });
    /* A route sheet is a tour guide's. Nobody else is given one, so
     * nobody else gets a box for it. */
    const needsRoute = jobs.some(function (j) { return j.job === JOBS.GUIDE; });
    const role = jobs.map(function (j) {
      return j.job + (j.visitor ? ' for ' + j.visitor : '') +
        (j.route ? ' (route ' + j.route + ')' : '');
    }).join('; ');

    let teacher = '';
    if (who && (who.pod || who.split)) {
      const win = awayMinutes_(jobs.map(function (j) { return j.job; })) ||
        { from: fallbackFrom, to: fallbackTo };
      const seen = {};
      const names = [];
      classesMissed_(who.pod, who.split, who.grade, dateVal, win.from, win.to)
        .forEach(function (b) {
          if (b.needsYou) { names.push(b.what + ' (needs you)'); return; }
          b.teachers.forEach(function (t) {
            if (seen[norm_(t.name)]) return;
            seen[norm_(t.name)] = true;
            names.push(t.name);
          });
          b.unresolved.forEach(function (i) { names.push(i + ' (no email on file)'); });
        });
      teacher = names.join(', ');
    }

    return {
      name: name,
      role: role,
      teacher: teacher,
      needsTag: needsTag,
      needsRoute: needsRoute,
      advisor: who ? who.advisor : '',
      // Which family they are walking, for the heading above their line,
      // and blank for everybody who is not guiding.
      touring: place[name] !== undefined,
      group: heading[name] || ''
    };
  });
}

/** An empty box on a printout, to be ticked with a pen. */
var TICK_BOX_ = '[    ]';

/**
 * Where every visiting family goes at 9:06, one line each.
 *
 * The roster is per ambassador, so the class visits are only on it a
 * student at a time, scattered down the Role column. This is the other
 * way round: by family, which is how she reads the morning out to
 * somebody, and which classes to expect visitors in.
 *
 * Three shapes, and they are all in the one list: a family walking in
 * with their own guide, a family handed to somebody else at the door,
 * and a family joining a 5th grade language class with the buddy who is
 * hosting them. A family nobody has been picked for yet is on it too,
 * saying so, because that is the one she needs to see.
 */
function classVisitRows_(dateVal) {
  const landed = handbackChoices_(dateVal).byVisitor;
  const buddyIndex = {};
  buddies_().forEach(function (b) { buddyIndex[norm_(b.name)] = b; });
  const hosted = {};
  const guidesOf = {};
  assignmentsOn_(dateVal).forEach(function (a) {
    const v = norm_(a.visitor);
    if (!v) return;
    if (a.job === JOBS.BUDDY) hosted[v] = a.name;
    if (a.job === JOBS.GUIDE) (guidesOf[v] = guidesOf[v] || []).push(a.name);
  });

  return prospectiveFor_(dateVal).map(function (v) {
    const key = norm_(v.name);
    const host = hosted[key];
    if (host) {
      const b = buddyIndex[norm_(host)] || {};
      return {
        visitor: v.name, takers: host,
        where: (b.language || 'a 5th grade class') + (b.room ? ' in ' + b.room : ''),
        teacher: b.teacher || '', fifth: true, passOff: false
      };
    }
    const c = landed[key];
    if (c && c.where) {
      const mine = guidesOf[key] || [];
      // Handed to somebody who was not walking them round, which is the
      // thing she wants to see at a glance.
      const passed = c.takers.some(function (n) {
        return !mine.some(function (g) { return norm_(g) === norm_(n); });
      });
      return {
        visitor: v.name, takers: c.takers.join(' and '),
        where: c.where.label, teacher: c.where.teacher || '',
        fifth: false, passOff: passed
      };
    }
    return { visitor: v.name, takers: '', where: '', teacher: '',
      fifth: false, passOff: false };
  });
}

function buildTourRoster(dateStr) {
  clearReadCache_();
  refreshJobHours_();
  const dateVal = dateStr instanceof Date ? dateStr : toDate_(dateStr);
  if (!dateVal) throw new Error('Pick a tour date first.');
  const rows = tourRoster_(dateVal);
  if (!rows.length) throw new Error('Nothing is staffed for ' + longDate_(dateVal) + ' yet.');

  const title = 'Tour Roster - ' + longDate_(dateVal);
  const doc = DocumentApp.create(title);
  const body = doc.getBody();
  body.clear();
  body.appendParagraph(title).setHeading(DocumentApp.ParagraphHeading.HEADING1);
  dropBlankTop_(body);
  const tags = rows.filter(function (r) { return r.needsTag; }).length;
  const sheets = rows.filter(function (r) { return r.needsRoute; }).length;
  body.appendParagraph(rows.length + ' ambassadors on duty. ' + tags +
    ' name tag' + (tags === 1 ? '' : 's') + ' to count out, ' + sheets +
    ' route sheet' + (sheets === 1 ? '' : 's') + ' to hand out.');

  /* A box against each name for the two things that are handed out by
   * hand on the morning: their name tag and, for a guide, their route
   * sheet. Both are counted out the afternoon before, and this is the
   * one sheet that already lists everybody on duty, in one line each.
   * They print empty, to be ticked with a pen.
   *
   * Two tables, in the order the morning happens in rather than
   * alphabetically: the tours first, each pair of guides under the
   * family they are walking, then the panel and the crews. Somebody who
   * is guiding and greeting is in the tours, once, with both jobs beside
   * their name, because that is where she looks for them while she is
   * counting tags out. */
  const HEAD_ = ['Student', 'Name tag', 'Route', 'Role', 'Class teacher', 'Advisor'];
  const lineFor = function (r) {
    return [r.name, r.needsTag ? TICK_BOX_ : '',
      r.needsRoute ? TICK_BOX_ : '', r.role, r.teacher, r.advisor];
  };
  const narrow = function (grid) {
    // Narrow, since each holds a tick and nothing else.
    if (!grid || !grid.setColumnWidth) return;
    grid.setColumnWidth(1, 54);
    grid.setColumnWidth(2, 54);
  };
  const touring = rows.filter(function (r) { return r.touring; });
  const rest = rows.filter(function (r) { return !r.touring; });

  if (touring.length) {
    body.appendParagraph('');
    body.appendParagraph('Touring').setHeading(DocumentApp.ParagraphHeading.HEADING3);
    const table = [HEAD_];
    const marks = [];
    let group = null;
    touring.forEach(function (r) {
      if (r.group && r.group !== group) {
        group = r.group;
        // The family's own line across the table, so a pair is read as a
        // pair rather than as two names that happen to be next to
        // each other.
        marks.push(table.length);
        table.push([r.group, '', '', '', '', '']);
      }
      table.push(lineFor(r));
    });
    const grid = body.appendTable(table);
    narrow(grid);
    /* Each of those family lines made to look like one: shaded, and the
     * name in bold, so the eye goes down the page a tour at a time. */
    marks.forEach(function (at) {
      if (!grid.getCell) return;
      const cell = grid.getCell(at, 0);
      if (!cell) return;
      if (cell.setBackgroundColor) cell.setBackgroundColor('#eeeeee');
      if (cell.getChild && cell.getNumChildren && cell.getNumChildren() > 0) {
        const first = cell.getChild(0);
        if (first && first.asParagraph) first.asParagraph().editAsText().setBold(true);
      }
      for (let c = 1; c < HEAD_.length; c++) {
        const other = grid.getCell(at, c);
        if (other && other.setBackgroundColor) other.setBackgroundColor('#eeeeee');
      }
    });
  }

  if (rest.length) {
    body.appendParagraph('');
    body.appendParagraph('Panel and greeters')
      .setHeading(DocumentApp.ParagraphHeading.HEADING3);
    const table = [HEAD_];
    rest.forEach(function (r) { table.push(lineFor(r)); });
    narrow(body.appendTable(table));
  }

  /* And the same morning the other way round: every visiting family and
   * the class they are walked into at the end. The roster above has it a
   * student at a time, down the Role column; this is by family, which is
   * how the 9:06 handover is read out. */
  const visits = classVisitRows_(dateVal);
  if (visits.length) {
    const handoffAt = timeLabelOrRaw_(setting_('Class Visit Handoff Time', '9:06'));
    body.appendParagraph('');
    body.appendParagraph('Class visits at ' + handoffAt)
      .setHeading(DocumentApp.ParagraphHeading.HEADING3);
    const settled = visits.filter(function (r) { return !!r.where; }).length;
    body.appendParagraph(settled + ' of ' + visits.length + ' visiting ' +
      (visits.length === 1 ? 'family is' : 'families are') + ' settled.');
    const rows2 = [['Visiting student', 'Goes with', 'Class', 'Teacher']];
    visits.forEach(function (r) {
      rows2.push([
        r.visitor,
        r.takers
          ? r.takers + (r.fifth ? ' (5th grade)' : (r.passOff ? ' (pass off)' : ''))
          : 'nobody yet',
        r.where || '-',
        r.teacher || ''
      ]);
    });
    body.appendTable(rows2);
  }

  doc.saveAndClose();
  return { url: doc.getUrl(), name: title, rows: rows.length,
    tags: tags, sheets: sheets, visits: visits.length };
}

/**
 * The roster, mailed to whoever is running this.
 *
 * It goes with every send - the manual button, test or real, and both
 * automatic teacher sends - so there is always a copy of who was doing
 * what that day.
 */
function mailTourRoster_(dateVal) {
  let r = null;
  try {
    r = buildTourRoster(dateVal);
  } catch (err) {
    return null;
  }
  const to = previewAddress_();
  if (!to) return r;
  const html = '<div style="' + MAIL_STYLE_ + '">' +
    '<p>Who is on duty ' + escapeHtml_(longDate_(dateVal)) + ', with the teacher whose ' +
    'class they leave and their advisor:</p>' +
    '<p><a href="' + r.url + '">' + escapeHtml_(r.name) + '</a></p></div>';
  MailApp.sendEmail({
    to: to,
    subject: r.name,
    htmlBody: html,
    name: setting_('Sender Display Name', 'LREI Middle School Tours')
  });
  return r;
}

/* =========================================================
 * Emails
 *
 * Teachers and advisors hear twice: the day before the tour at 8:30am
 * and the morning of it at 7:45am. Students hear twice: the day before
 * at noon and the morning of at 7:45am. The same wording serves all of
 * them, so it never says a flat "today" - it works that out from the day
 * it is actually sent, which is why a tour on any day of the week reads
 * correctly.
 * ========================================================= */

/**
 * The day a test run is pretending it is, so she can read the wording
 * of both sends, the day before and the morning of, without waiting for
 * either.
 */
var PRETEND_TODAY_ = null;

/**
 * Today, or the day a test run is pretending it is.
 *
 * Every piece that decides what a send says, and which tour it is for,
 * reads the day from here, so a test can stand on the Monday before a
 * Tuesday tour and see exactly what would go out.
 */
function today_() {
  const d = PRETEND_TODAY_ ? new Date(PRETEND_TODAY_.getTime()) : new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function whenLabel_(tourDate) {
  const today = today_();
  const d = new Date(tourDate.getTime()); d.setHours(0, 0, 0, 0);
  const days = Math.round((d - today) / 86400000);
  const label = WEEKDAYS_[d.getDay()] + ', ' + MONTHS_[d.getMonth()] + ' ' + d.getDate();
  if (days === 0) return { body: 'today (' + label + ')', subject: 'Today' };
  if (days === 1) return { body: 'tomorrow (' + label + ')', subject: 'Tomorrow' };
  return { body: label, subject: label };
}

/** The soonest tour date on the Tour Tracker from today onwards. */
function nextTourDate_() {
  const N = SHEETS.TRACKER;
  const today = today_();
  let best = null;
  rows_(N).forEach(function (r) {
    const d = toDate_(r[col_(N, 'Tour Date')]);
    if (!d) return;
    const x = new Date(d.getTime()); x.setHours(0, 0, 0, 0);
    if (x >= today && (!best || x < best)) best = x;
  });
  return best;
}

function assignmentsOn_(dateVal) {
  const N = SHEETS.TRACKER;
  return rows_(N).filter(function (r) {
    return trim_(r[col_(N, 'Ambassador')]) && sameDay_(toDate_(r[col_(N, 'Tour Date')]), dateVal);
  }).map(function (r) {
    return {
      name: trim_(r[col_(N, 'Ambassador')]),
      job: trim_(r[col_(N, 'Job')]),
      visitor: trim_(r[col_(N, 'Prospective Student(s)')]),
      route: trim_(r[col_(N, 'Route')])
    };
  });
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

/**
 * While testing, one copy per kind rather than one per person.
 *
 * She is reading these to check the wording, and thirty of the same
 * message buries the one thing that differs. Everything else about the
 * run is unchanged - who would be skipped for want of an address is
 * still worked out for all of them, and still reported.
 */
var SAMPLE_SEEN_ = null;

function sampleAllows_(kind) {
  if (!SAMPLE_SEEN_) return true;
  if (SAMPLE_SEEN_[kind]) return false;
  SAMPLE_SEEN_[kind] = true;
  return true;
}

/**
 * The same, but for an email whose wording depends on the job.
 *
 * One example of each job rather than one email in total, so a test
 * shows what the Lobby Greeter's teacher gets as well as the Tour
 * Guide's. An email carrying a job not shown yet goes; one carrying
 * only jobs already shown does not.
 */
function sampleAllowsJobs_(kind, jobNames) {
  if (!SAMPLE_SEEN_) return true;
  const jobs = [].concat(jobNames || []).map(norm_).filter(Boolean);
  if (!jobs.length) return sampleAllows_(kind);
  let fresh = false;
  jobs.forEach(function (j) {
    const key = kind + ':' + j;
    if (!SAMPLE_SEEN_[key]) { SAMPLE_SEEN_[key] = true; fresh = true; }
  });
  return fresh;
}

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
    name: setting_('Sender Display Name', 'LREI Middle School Tours')
  };
  const reply = setting_('Reply-To Email', '');
  if (reply) opts.replyTo = reply;
  return opts;
}

var MAIL_STYLE_ = 'font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#222;';
var TABLE_STYLE_ = 'border-collapse:collapse;font-family:Arial,Helvetica,sans-serif;font-size:13px;';
var TH_ = 'padding:6px 10px;background:#a8322a;color:#fff;text-align:left;';
var TD_ = 'padding:6px 10px;border:1px solid #ddd;';

/* =========================================================
 * The scheduling email
 *
 * Her own letter to a family whose application has come through: call
 * me and we will book the parent interview and the student assessment.
 * One per family, addressed to the parents by name and naming the child.
 *
 * The wording below is hers, word for word. It is the default, not the
 * rule: a "Scheduling Email Body" row on Settings replaces it, and
 * {parent} and {student} are filled in wherever they appear, so she can
 * rewrite the letter without anybody touching this file.
 * ========================================================= */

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

function schedulingSubjectFor_(event) {
  return 'LREI Scheduling: Parent Interview and ' +
    event.replace(/^student /, 'Student ').replace('student ', 'Student ');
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

/**
 * Every family on Prospective Students, with what the letter would need.
 *
 * Nobody is left out of the list: a family with no address still appears,
 * with the reason, because a name missing from a list is a name she
 * cannot act on.
 */
/* ---------- Where the applicants are read from ----------
 *
 * Her own Applicants tab to begin with, and from now on the
 * spreadsheet the application data formatter fills, which has a tab per
 * division. Paste its link into Settings (or into the scheduling
 * dialog) and the letters are written off that instead.
 *
 * Nothing here knows what the formatter's columns are called. The
 * headers are read and matched by what they say, so a sheet that calls
 * it "Applicant Name" and one that calls it "Student Name" both work,
 * and the dialog shows which column it decided was which so a wrong
 * guess is visible rather than silent.
 */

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

/* ---------- students ---------- */

function sendStudentEmails(dateStr) {
  clearReadCache_();
  refreshJobHours_();
  const dateVal = dateStr ? toDate_(dateStr) : nextTourDate_();
  if (!dateVal) return { sent: 0, skipped: [], note: 'No tour on the Tour Tracker yet.' };

  const assignments = assignmentsOn_(dateVal);
  if (!assignments.length) return { sent: 0, skipped: [], note: 'Nothing staffed for that date yet.' };
  // Who each guide is walking with, which is half the fun of the job.
  const partnerOf = guidePartners_(assignments);

  const when = whenLabel_(dateVal);
  const byName = {};
  ambassadors_().forEach(function (a) { byName[norm_(a.name)] = a; });

  const reportTo = setting_('Ambassadors Report To', 'the cafeteria');
  const reportAt = setting_('Ambassadors Report At', '8:25 AM');
  const endTime = setting_('Tour End Time', '9:25');
  const hours = jobHours_();

  const grouped = {};
  assignments.forEach(function (a) {
    // The 5th grade buddies hear about it in person, not by email.
    if (a.job === JOBS.BUDDY) return;
    (grouped[a.name] = grouped[a.name] || []).push(a);
  });

  // Anybody handed a family at the end hears too, whether or not they
  // had a job on the tour.
  const receiving = passOffReceivers_(dateVal);
  Object.keys(receiving).forEach(function (name) {
    if (!grouped[name]) grouped[name] = [];
  });
  const handoffAt = timeLabelOrRaw_(setting_('Class Visit Handoff Time', '9:06'));
  const waitFor = setting_('Wait For', 'Maren');

  let sent = 0;
  const skipped = [];
  Object.keys(grouped).forEach(function (name) {
    const who = byName[norm_(name)];
    if (!who || !who.email) { skipped.push(name); return; }
    const jobs = grouped[name];
    const handed = receiving[name] || [];
    /* A hand-off is not a job that takes them out of class. They are
     * sitting in the room already, the visitor is brought to them, and
     * they never report to the cafeteria at 8:25 or come back to a class
     * they never left. So the two lines about that are only for somebody
     * with a real job on the tour. */
    const working = jobs.filter(function (j) { return j.job !== JOBS.PASSOFF; });
    // Back in class when their own last job ends, not when the tour does.
    let backAt = null;
    jobs.forEach(function (j) {
      const h = hours[norm_(j.job)];
      const m = h ? toMinutes_(h.to) : null;
      if (m != null && (backAt === null || m > backAt)) backAt = m;
    });
    const backBy = backAt === null ? timeLabelOrRaw_(endTime) : timeLabel_(backAt);
    /* And down when their own first job starts, for the same reason. The
     * greeting crews are at the door before the ambassadors meet, so a
     * greeter told to come at the meeting time arrives after the first
     * family does. Everybody else starts when the tour starts, and their
     * email is unchanged. */
    const startWindow = awayMinutes_(working.map(function (j) { return j.job; }));
    const comeAt = startWindow ? timeLabel_(startWindow.from) : timeLabelOrRaw_(reportAt);

    // No route number here. They are given their route on paper on the
    // morning, and a number in an email the day before only confuses them.
    const items = jobs.map(function (j) {
      return '<li>' + escapeHtml_(jobLine_(j, partnerOf)) + '</li>';
    }).join('');

    const passOff = handed.map(function (r) {
      return '<p><b>' + (r.from ? escapeHtml_(r.from) + ' will bring ' : 'You are being given ') +
        escapeHtml_(r.visitor) + ', a visiting student, to you in ' + escapeHtml_(r.where) +
        ' at ' + escapeHtml_(handoffAt) + '.</b> Look after them for the rest of the ' +
        'period, and at ' + escapeHtml_(timeLabelOrRaw_(endTime)) + ' take them to ' +
        escapeHtml_(endPlace_()) + ' and wait with them until ' +
        escapeHtml_(waitFor) + ' gets back.</p>';
    }).join('');

    const html = '<div style="' + MAIL_STYLE_ + '">' +
      '<p>Hi ' + escapeHtml_(name.split(' ')[0]) + ',</p>' +
      (jobs.length
        ? '<p>You are on the tour schedule for ' + escapeHtml_(when.body) + ':</p>' +
          '<ul>' + items + '</ul>' +
          (working.length
            ? '<p><b>Please come to ' + escapeHtml_(reportTo) + ' at ' +
              escapeHtml_(comeAt) + '.</b></p>' +
              '<p>You do not need to bring anything downstairs. You can go to ' +
              'your locker after the tour.</p>' +
              '<p>You will be back in class by ' + escapeHtml_(backBy) + '. ' +
              'Your teachers already know you are out.</p>'
            : '')
        : '<p>You are not on the tour ' + escapeHtml_(when.body) +
          ', but you are being asked to do one thing at the end of it. ' +
          'Stay in your class as normal until then.</p>') +
      passOff +
      '<p>Thank you for doing this.<br>' +
      escapeHtml_(setting_('Sender Display Name', 'LREI Middle School Tours')) + '</p></div>';

    if (!sampleAllowsJobs_('student',
      jobs.map(function (j) { return j.job; }).concat(handed.length ? ['pass off'] : []))) return;
    sendMail_(who.email, 'Your Tour Job - ' + when.subject, html);
    sent++;
  });
  return { sent: sent, skipped: skipped, date: longDate_(dateVal) };
}

function timeLabelOrRaw_(v) {
  const m = toMinutes_(v);
  return m == null ? String(v) : timeLabel_(m);
}

/* ---------- advisors and class teachers ---------- */

function sendTeacherEmails(dateStr) {
  clearReadCache_();
  refreshJobHours_();
  const dateVal = dateStr ? toDate_(dateStr) : nextTourDate_();
  if (!dateVal) return { advisorsSent: 0, teachersSent: 0, needsYou: [], note: 'No tour on the Tour Tracker yet.' };

  const assignments = assignmentsOn_(dateVal);
  if (!assignments.length) {
    return { advisorsSent: 0, teachersSent: 0, needsYou: [], note: 'Nothing staffed for that date yet.' };
  }

  const when = whenLabel_(dateVal);
  const byName = {};
  ambassadors_().forEach(function (a) { byName[norm_(a.name)] = a; });
  const teacherByName = teachersByName_();
  const startMin = toMinutes_(setting_('Tour Start Time', '8:30'));
  const endMin = toMinutes_(setting_('Tour End Time', '9:25'));
  const senderName = setting_('Sender Display Name', 'LREI Middle School Tours');

  const byAdvisor = {};       // email -> {name, rows:[]}
  const byTeacher = {};       // email -> {name, rows:[]}
  const byOnDuty = {};        // email -> {name, rows:[]}, nothing missed
  const needsYou = [];
  const seen = {};

  assignments.forEach(function (a) {
    if (seen[norm_(a.name)]) { seen[norm_(a.name)].jobs.push(a); return; }
    seen[norm_(a.name)] = { jobs: [a] };
  });

  /* The language teacher whose class a visitor is joining. The 5th grader
   * hosting them is spoken to in person, so only the teacher hears. */
  /* Where each family is walked at the end, and the teacher whose room
   * that is. A family going to a 5th grade language class is handled by
   * byHost below instead, and is left out of this. */
  const byLanding = {};
  const landed = handbackChoices_(dateVal);
  const goneToBuddy = {};
  assignmentsOn_(dateVal).forEach(function (a) {
    if (a.job === JOBS.BUDDY && trim_(a.visitor)) goneToBuddy[norm_(a.visitor)] = true;
  });
  Object.keys(landed.byVisitor).forEach(function (key) {
    const c = landed.byVisitor[key];
    if (!c.where || goneToBuddy[key]) return;
    const guides = c.takers.concat(c.others);
    const passed = c.others.length > 0;
    const teachers = trim_(c.where.teacher)
      ? c.where.teacher.split(/ and |\//).map(trim_).filter(Boolean) : [];
    if (!teachers.length) {
      needsYou.push(c.visitor + ' is going to ' + c.where.label +
        ' at the end, and no teacher could be identified for it, so nobody was told.');
      return;
    }
    teachers.forEach(function (one) {
      const t = teacherByName[norm_(one)];
      if (!t || !t.email) {
        needsYou.push(one + ' is taking ' + c.visitor + ' in ' + c.where.label +
          ' at the end but has no email on the Teachers sheet.');
        return;
      }
      if (!byLanding[t.email]) byLanding[t.email] = { name: t.name, rows: [] };
      byLanding[t.email].rows.push({
        visitor: c.visitor,
        from: passed ? guides.filter(function (n) {
          return c.takers.indexOf(n) === -1;
        }).join(' and ') : c.takers.join(' and '),
        to: c.takers.join(' and '),
        passed: passed
      });
    });
  });

  const byHost = {};
  const buddyIndex = {};
  buddies_().forEach(function (b) { buddyIndex[norm_(b.name)] = b; });
  assignments.forEach(function (a) {
    if (a.job !== JOBS.BUDDY) return;
    const b = buddyIndex[norm_(a.name)];
    if (!b || !b.teacher) {
      needsYou.push(a.name + ' is hosting ' + a.visitor +
        ' but has no Teacher on the 5th Grade Buddies sheet, so nobody could be told.');
      return;
    }
    const t = teacherByName[norm_(b.teacher)];
    if (!t || !t.email) {
      needsYou.push(b.teacher + ' is hosting ' + a.visitor + ' in ' + b.room +
        ' but has no email on the Teachers sheet.');
      return;
    }
    if (!byHost[t.email]) byHost[t.email] = { name: t.name, rows: [] };
    byHost[t.email].rows.push({ visitor: a.visitor, student: a.name, room: b.room, language: b.language });
  });

  Object.keys(seen).forEach(function (key) {
    // A pass off is not an absence: they stay where they are and the
    // family comes to them. Their own teacher hears about the visitor
    // through the arriving section below, not as a student walking out.
    const jobs = seen[key].jobs.filter(function (j) {
      return j.job !== JOBS.BUDDY && j.job !== JOBS.PASSOFF;
    });
    if (!jobs.length) return;
    const name = jobs[0].name;
    const who = byName[key];
    if (!who) { needsYou.push(name + ' is on the tracker but not on the Ambassadors sheet.'); return; }
    const jobText = jobs.map(function (j) { return j.job; }).join(', ');
    const guiding = jobs.some(function (j) { return j.job === JOBS.GUIDE; });
    // The visiting student this one is walking round, so the teacher is
    // told by name who is about to arrive in their room.
    const visiting = [];
    jobs.forEach(function (j) {
      const v = trim_(j.visitor);
      if (j.job === JOBS.GUIDE && v && visiting.indexOf(v) === -1) visiting.push(v);
    });

    /* When this one is finished and back in their own class, which is
     * their own job's hours and not the end of the tour: a greeter is
     * back at 8:45. The advisor is told it as well as the class teacher,
     * because the question an advisor asks is when they have their
     * advisee back. */
    const mine = awayMinutes_(jobs.map(function (j) { return j.job; }));
    const backBy = timeLabel_(mine ? mine.to : endMin);

    /* advisor */
    if (who.advisor) {
      // An advisory shared by two people is written "Eliza/Lila". Both hear.
      who.advisor.split(/[\/,&]| and /).forEach(function (part) {
        const one = trim_(part);
        if (!one) return;
        const t = teacherByName[norm_(one)];
        if (t && t.email) {
          if (!byAdvisor[t.email]) byAdvisor[t.email] = { name: t.name, rows: [] };
          byAdvisor[t.email].rows.push({ student: name, job: jobText, back: backBy });
        } else {
          needsYou.push(name + "'s advisor (" + one + ') has no email on the Teachers sheet.');
        }
      });
    } else {
      needsYou.push(name + ' has no Advisor filled in.');
    }

    /* the class they walk out of */
    if (!who.pod && !who.split) {
      needsYou.push(name + ' has no Homeroom or Split, so their class cannot be worked out.');
      return;
    }
    // Which class they miss depends on how long their own job keeps them
    // out. A panelist is back at 9:05 and should not be reported absent
    // from a period that starts after that.
    const win = mine || { from: startMin, to: endMin };
    const blocks = classesMissed_(who.pod, who.split, who.grade, dateVal, win.from, win.to);

    /* Nothing missed, which is what a greeter finishing before the first
     * block of the day looks like. The teacher still wants to know their
     * student is working the tour, so the class they walk into at the end
     * of the job hears instead: they are not losing them, but somebody is
     * arriving off the lobby, possibly right on the bell. */
    if (!blocks.length) {
      const next = classesMissed_(who.pod, who.split, who.grade, dateVal,
        win.to, win.to + 1).filter(function (b) { return !b.needsYou; })[0];
      const window = awayWindow_(jobs.map(function (j) { return j.job; })) || '';
      if (!next) {
        needsYou.push(name + ' is on ' + jobText + ' and misses no class. The class ' +
          'they go to afterwards cannot be worked out from the schedule, so only their ' +
          'advisor was told.');
        return;
      }
      if (!next.teachers.length) {
        needsYou.push(name + ' is on ' + jobText + ' and misses no class, but "' +
          next.what + '", which they go to afterwards, has no teacher with an email ' +
          'on the Teachers sheet, so only their advisor was told.');
        return;
      }
      next.teachers.forEach(function (t) {
        if (!byOnDuty[t.email]) byOnDuty[t.email] = { name: t.name, rows: [] };
        byOnDuty[t.email].rows.push({
          student: name, job: jobText, what: next.what, away: window,
          guiding: guiding, visiting: visiting
        });
      });
      return;
    }
    blocks.forEach(function (b) {
      if (b.needsYou) {
        needsYou.push(name + ' misses "' + b.what + '" (' + b.start + '-' + b.end +
          '), which the schedule does not pin to one class. Nobody was emailed - forward it yourself.');
        return;
      }
      if (!b.teachers.length) {
        needsYou.push(name + ' misses "' + b.what + '" (' + b.start + '-' + b.end + ')' +
          (b.unresolved.length
            ? ', taught by ' + b.unresolved.join('/') + ' - add those initials and an email on the Teachers sheet.'
            : ' - no teacher could be identified.'));
        return;
      }
      b.teachers.forEach(function (t) {
        if (!byTeacher[t.email]) byTeacher[t.email] = { name: t.name, rows: [] };
        byTeacher[t.email].rows.push({
          student: name, job: jobText, what: b.what,
          // What the teacher is owed is when their student is gone, which
          // is the job's own window - a greeter is back before the bell.
          away: awayWindow_(jobs.map(function (j) { return j.job; })) ||
            (b.start + ' - ' + b.end),
          guiding: guiding,
          visiting: visiting
        });
      });
    });
  });

  let advisorsSent = 0;
  let adviseeSent = 0;
  let teachersSent = 0;
  let landingSent = 0;
  let hostsSent = 0;
  const handoff = timeLabelOrRaw_(setting_('Class Visit Handoff Time', '9:06'));
  const endsAt = timeLabelOrRaw_(setting_('Tour End Time', '9:25'));

  /* One email per teacher, however many ways the tour touches their
   * class. A double period is the ordinary case: the same teacher loses
   * a student at 8:25 and gains a visiting family at 9:06, and hearing
   * about it twice, from two different subject lines, is how a teacher
   * stops reading these.
   *
   * Their own advisees are in it too. An advisor who teaches the student
   * they advise was getting a second email with the same name in it, off
   * a second subject line, which is the same way a teacher stops reading
   * these. An advisor who teaches none of them still gets an email of
   * their own, because for them there is nothing to join it to.
   *
   * So four things can be in it: students walking out, their advisees, a
   * visiting family walking in with an ambassador, and a visiting family
   * joining a 5th grade language class. A teacher gets whichever apply. */
  const every = {};
  const bucket = function (holder, key) {
    Object.keys(holder).forEach(function (email) {
      if (!every[email]) every[email] = { name: holder[email].name };
      every[email][key] = holder[email].rows;
    });
  };
  bucket(byTeacher, 'out');
  bucket(byOnDuty, 'onduty');
  bucket(byAdvisor, 'advisees');
  bucket(byLanding, 'arriving');
  bucket(byHost, 'hosting');

  Object.keys(every).forEach(function (email) {
    const e = every[email];
    const out = e.out || [];
    const onDuty = e.onduty || [];
    const advisees = e.advisees || [];
    const arriving = e.arriving || [];
    const hosting = e.hosting || [];
    const parts = [];

    if (out.length) {
      parts.push('<p>The student(s) below will be out of your class ' +
        escapeHtml_(when.body) + ' for a Middle School tour:</p>' +
        '<table style="' + TABLE_STYLE_ + '">' +
        '<tr><th style="' + TH_ + '">Student</th><th style="' + TH_ + '">Out of class</th>' +
        '<th style="' + TH_ + '">Class</th><th style="' + TH_ + '">Tour job</th></tr>' +
        out.map(function (r) {
          return '<tr><td style="' + TD_ + '">' + escapeHtml_(r.student) + '</td>' +
            '<td style="' + TD_ + '">' + escapeHtml_(r.away) + '</td>' +
            '<td style="' + TD_ + '">' + escapeHtml_(r.what) + '</td>' +
            '<td style="' + TD_ + '">' + escapeHtml_(r.job) + '</td></tr>';
        }).join('') + '</table>');
    }

    if (onDuty.length) {
      const many = onDuty.length > 1;
      parts.push('<p><b>' + (many ? 'Students of yours are' : 'A student of yours is') +
        ' working a Middle School tour ' + escapeHtml_(when.body) + '.</b> ' +
        'They are not missing your class. They come to you straight from the tour, ' +
        'so they may walk in right on the bell.</p>' +
        '<table style="' + TABLE_STYLE_ + '">' +
        '<tr><th style="' + TH_ + '">Student</th><th style="' + TH_ + '">On duty</th>' +
        '<th style="' + TH_ + '">Coming to</th><th style="' + TH_ + '">Tour job</th></tr>' +
        onDuty.map(function (r) {
          return '<tr><td style="' + TD_ + '">' + escapeHtml_(r.student) + '</td>' +
            '<td style="' + TD_ + '">' + escapeHtml_(r.away) + '</td>' +
            '<td style="' + TD_ + '">' + escapeHtml_(r.what) + '</td>' +
            '<td style="' + TD_ + '">' + escapeHtml_(r.job) + '</td></tr>';
        }).join('') + '</table>');
    }

    /* Their advisees. One a section above has already named, because
     * the same teacher is losing them from a class, is not listed twice:
     * a line says they are an advisee as well, which is the thing the
     * second email used to say. */
    if (advisees.length) {
      const named = {};
      out.concat(onDuty).forEach(function (r) { named[norm_(r.student)] = true; });
      const fresh = advisees.filter(function (r) { return !named[norm_(r.student)]; });
      const already = advisees.filter(function (r) { return named[norm_(r.student)]; })
        .map(function (r) { return r.student; });
      if (fresh.length) {
        parts.push('<p>Your advisee(s) will be out on a Middle School tour ' +
          escapeHtml_(when.body) + ':</p>' +
          '<table style="' + TABLE_STYLE_ + '"><tr><th style="' + TH_ + '">Advisee</th>' +
          '<th style="' + TH_ + '">Job</th>' +
          '<th style="' + TH_ + '">Back in class by</th></tr>' +
          fresh.map(function (r) {
            return '<tr><td style="' + TD_ + '">' + escapeHtml_(r.student) + '</td>' +
              '<td style="' + TD_ + '">' + escapeHtml_(r.job) + '</td>' +
              '<td style="' + TD_ + '">' + escapeHtml_(r.back || '') + '</td></tr>';
          }).join('') + '</table>');
      }
      if (already.length) {
        parts.push('<p>' + escapeHtml_(already.join(' and ')) +
          (already.length > 1 ? ' are your advisees as well.' : ' is your advisee as well.') +
          '</p>');
      }
    }

    if (arriving.length) {
      const many = arriving.length > 1;
      const handedOn = arriving.filter(function (r) { return r.passed; });
      parts.push('<p><b>' + (many ? 'Prospective students are' : 'A prospective student is') +
        ' coming into your class ' + escapeHtml_(when.body) + '.</b> They are at the ' +
        'end of a Middle School tour. They arrive at about ' + escapeHtml_(handoff) +
        ', and are taken to ' + escapeHtml_(endPlace_()) + ' at ' + escapeHtml_(endsAt) + '.</p>' +
        (handedOn.length
          ? '<p>The tour guide hands them over at your door and goes back to their own ' +
            'class, so the student in the third column is the one looking after them.</p>'
          : '') +
        '<table style="' + TABLE_STYLE_ + '">' +
        '<tr><th style="' + TH_ + '">Visiting student</th>' +
        '<th style="' + TH_ + '">Brought up by</th>' +
        '<th style="' + TH_ + '">Sitting with</th></tr>' +
        arriving.map(function (r) {
          // Where nobody was handed anything, the guides who walk them up
          // are the ones who stay with them, so the second column would
          // only repeat the first.
          return '<tr><td style="' + TD_ + '">' + escapeHtml_(r.visitor) + '</td>' +
            '<td style="' + TD_ + '">' + escapeHtml_(r.from) + '</td>' +
            '<td style="' + TD_ + '">' +
            (r.passed ? escapeHtml_(r.to) : 'the same') + '</td></tr>';
        }).join('') + '</table>');
    }

    if (hosting.length) {
      const many = hosting.length > 1;
      parts.push('<p><b>' + (many ? 'Prospective students are' : 'A prospective student is') +
        ' joining your class ' + escapeHtml_(when.body) + '</b>, at the end of a Middle ' +
        'School tour. Their tour guides bring them up at about ' + escapeHtml_(handoff) +
        ', and the 5th grader below walks them to ' + escapeHtml_(endPlace_()) + ' at ' +
        escapeHtml_(endsAt) + '.</p>' +
        '<table style="' + TABLE_STYLE_ + '">' +
        '<tr><th style="' + TH_ + '">Visiting student</th>' +
        '<th style="' + TH_ + '">Sitting with</th><th style="' + TH_ + '">Room</th></tr>' +
        hosting.map(function (r) {
          return '<tr><td style="' + TD_ + '">' + escapeHtml_(r.visitor) + '</td>' +
            '<td style="' + TD_ + '">' + escapeHtml_(r.student) + '</td>' +
            '<td style="' + TD_ + '">' + escapeHtml_(r.room) + '</td></tr>';
        }).join('') + '</table>');
    }
    if (!parts.length) return;

    const visitorsToo = arriving.length || hosting.length;
    const html = '<div style="' + MAIL_STYLE_ + '">' +
      '<p>Hi ' + escapeHtml_(e.name) + ',</p>' + parts.join('') +
      (visitorsToo && !out.length && !onDuty.length && !advisees.length
        ? '<p>Nothing is needed from you beyond a seat.<br>'
        : '<p>Thank you!<br>') +
      escapeHtml_(senderName) + '</p></div>';

    /* One subject line for whichever of these this is. A class that
     * only has a student on duty is not losing anybody, so saying so
     * would be wrong: it says they are working the tour. An advisor with
     * nothing else in the email keeps the subject that email always had.
     * Advisees never change a subject line, because what the teacher has
     * to plan around is their own class. */
    const subject = ((out.length || onDuty.length) && visitorsToo)
      ? 'Your Class and the Middle School Tour - ' + when.subject
      : (out.length
          ? 'Student Out of Your Class - ' + when.subject
          : (onDuty.length
              ? 'Your Student Is on Tour Duty - ' + when.subject
              : (visitorsToo
                  ? 'Student Visitor in Your Class - ' + when.subject
                  : 'Advisee on Tour Duty - ' + when.subject)));

    // A test shows one of each shape rather than one in total: a class
    // losing a student, one whose student is on duty without missing it,
    // a class gaining a visitor, and one doing both.
    const shape = (out.length ? 'out' : '') + (onDuty.length ? '+duty' : '') +
      (advisees.length ? '+adv' : '') +
      (arriving.length ? '+in' : '') + (hosting.length ? '+host' : '');
    if (!sampleAllowsJobs_('class teacher',
      out.map(function (r) { return r.job; })
        .concat(onDuty.map(function (r) { return r.job; }))
        .concat(advisees.map(function (r) { return r.job; }))
        .concat([shape]))) return;
    sendMail_(email, subject, html);
    /* Counted by what the email is. One that only tells somebody about
     * their advisees is the advisor email, as it always was. One that
     * also has their own class in it is the class teacher's email, and
     * the advisee part of it is counted as a part rather than as a
     * second message, the same way an arriving visitor is. */
    if (out.length || onDuty.length || visitorsToo) {
      teachersSent++;
      if (advisees.length) adviseeSent++;
    } else {
      advisorsSent++;
    }
    if (arriving.length) landingSent++;
    if (hosting.length) hostsSent++;
  });

  return {
    advisorsSent: advisorsSent, teachersSent: teachersSent, hostsSent: hostsSent,
    landingSent: landingSent, adviseeSent: adviseeSent,
    needsYou: needsYou, date: longDate_(dateVal)
  };
}

/* ---------- what the triggers call ---------- */

function sendStudentEmailsForNextTour() { return sendStudentEmails(null); }
function sendTeacherEmailsForNextTour() {
  const r = sendTeacherEmails(null);
  const on = nextTourDate_();
  // Once a send day, with the round that knows about teachers and advisors.
  if (on) r.roster = mailTourRoster_(on);
  return r;
}

/* =========================================================
 * The check in sheet
 *
 * She copies the registered families straight out of Ravenna and pastes
 * them in. What comes over is a whole table row per family, tabs and
 * newlines and all:
 *
 *     Helmacy, Maren
 *     M      2: Helmacy, Sarah, Helmacy, Lou   272 Sixth Avenue   Sep 13, 11:04 PM
 *
 * Out of that she wants two columns to stand at the door with: the
 * student, and the parent or parents, both written the way you say them
 * out loud. Everything else goes.
 *
 * Nothing here guesses at what a name means. A piece of the paste is
 * used only when it is unmistakably a name, so an address, a date, a
 * gender or an empty column is passed over rather than turned into a
 * person.
 * ========================================================= */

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

/**
 * The parents in a group, which Ravenna writes as one run of
 * "Last, First" pairs: "Helmacy, Sarah, Helmacy, Lou".
 *
 * Taken two at a time, so parents with different surnames come out
 * right. An odd piece left at the end is kept as it is rather than
 * dropped, because a name half-printed is still a name she needs.
 */
function parentNames_(text) {
  const bits = String(text == null ? '' : text).split(',').map(trim_).filter(Boolean);
  const out = [];
  let i = 0;
  for (; i + 1 < bits.length; i += 2) out.push(trim_(bits[i + 1] + ' ' + bits[i]));
  if (i < bits.length) out.push(bits[i]);
  return out;
}

/** True where a piece is a run of names rather than one name. */
function looksLikeNameList_(text) {
  const bits = String(text == null ? '' : text).split(',').map(trim_).filter(Boolean);
  if (bits.length < 4 || bits.length % 2) return false;
  return bits.every(function (b) {
    return !/[0-9@]/.test(b) && /^[A-Za-z][A-Za-z '.\-]*$/.test(b);
  });
}

/**
 * The pasted rows, read into {student, parents}.
 *
 * Tabs and line breaks are both just edges between pieces, because a
 * paste out of a browser table uses each of them somewhere. The parent
 * group announces itself with a count ("2: ..."), and where it does not,
 * a run of four or more names next to a student is taken as theirs.
 */
function parseCheckIn_(text) {
  const pieces = String(text == null ? '' : text).split(/[\t\r\n]+/).map(trim_);
  const rows = [];
  let student = '';
  const flush = function (parents, note) {
    if (!student) return;
    rows.push({ student: flipName_(student), parents: parents || [], note: note || '' });
    student = '';
  };
  pieces.forEach(function (piece) {
    if (!piece) return;
    const marker = piece.match(/^(\d+)\s*:\s*(.*)$/);
    if (marker) {
      if (!student) return;            // parents with nobody to belong to
      const names = parentNames_(marker[2]);
      const want = Number(marker[1]);
      flush(names, names.length === want ? ''
        : 'Ravenna says ' + want + ', and ' + names.length + ' name(s) came over. Check it.');
      return;
    }
    if (student && looksLikeNameList_(piece)) {
      flush(parentNames_(piece), '');
      return;
    }
    if (looksLikeName_(piece)) {
      // A second name with no parent group between them means the one
      // before it has no parents listed.
      if (student) flush([], 'No parents came over for them.');
      student = piece;
    }
  });
  flush([], 'No parents came over for them.');
  return rows;
}

/**
 * The sheet itself: a Google Doc, two columns, meant to be held.
 *
 * She reads this standing at the door with families arriving, so it is
 * built to be read at arm's length rather than to fit: the table runs the
 * full width of the page, the names are set large, and the rows are given
 * whatever height is left over so a short list fills the page instead of
 * sitting in the top corner. A long list simply runs on.
 */
function buildCheckInDoc(dateStr, text, sideways) {
  const rows = parseCheckIn_(text);
  if (!rows.length) {
    throw new Error('Nothing in that looked like a name. Copy the whole row out of ' +
      'Ravenna, from the student\'s name across to the end, and paste it again.');
  }
  const dateVal = toDate_(dateStr) || new Date();
  const title = 'Check In - ' + longDate_(dateVal);
  const doc = DocumentApp.create(title);
  const body = doc.getBody();
  body.clear();

  /* Letter paper, in points, turned on its side when she asks for it.
   * There is no orientation to set on a Document: the page is as wide as
   * you say it is, so landscape is the two numbers the other way round. */
  const wide = !!sideways;
  const pageW = wide ? 792 : 612;
  const pageH = wide ? 612 : 792;
  const margin = 40;
  body.setPageWidth(pageW).setPageHeight(pageH);
  body.setMarginTop(margin).setMarginBottom(margin)
    .setMarginLeft(margin).setMarginRight(margin);

  const head = body.appendParagraph(title);
  head.setHeading(DocumentApp.ParagraphHeading.HEADING1);

  const grid = [['Student', 'Parent(s)']].concat(rows.map(function (r) {
    return [r.student, r.parents.join(' and ')];
  }));
  const table = body.appendTable(grid);
  table.setBorderWidth(1);

  // The student is the column her eye goes to, so it is given the width
  // it needs and the parents take the rest.
  const usableW = pageW - margin * 2;
  table.setColumnWidth(0, Math.round(usableW * 0.42));
  table.setColumnWidth(1, usableW - Math.round(usableW * 0.42));

  /* What is left of the page, shared out between the rows. Bounded at
   * both ends: never so short that it is cramped, never so tall that
   * three families turn into three enormous bands. */
  const usableH = pageH - margin * 2 - 60;          // 60 for the heading
  const each = Math.floor(usableH / grid.length);
  const rowHeight = Math.max(30, Math.min(64, each));

  grid.forEach(function (line, i) {
    table.getRow(i).setMinimumHeight(rowHeight);
    line.forEach(function (value, k) {
      const cell = table.getCell(i, k);
      cell.setPaddingTop(6).setPaddingBottom(6).setPaddingLeft(10).setPaddingRight(10);
      const p = cell.getChild(0).asParagraph();
      p.setText(value);
      p.editAsText().setBold(i === 0).setFontSize(i === 0 ? 12 : 16);
    });
  });

  doc.saveAndClose();
  return {
    url: doc.getUrl(), name: title, rows: rows.length, sideways: wide,
    notes: rows.filter(function (r) { return r.note; })
      .map(function (r) { return r.student + ': ' + r.note; })
  };
}

function api_previewCheckIn(text) {
  return { rows: parseCheckIn_(text) };
}

function api_buildCheckIn(dateStr, text, sideways) {
  clearReadCache_();
  return buildCheckInDoc(dateStr, text, sideways);
}

function showCheckInDialog() {
  const html =
    '<style>' + DIALOG_CSS_ + '</style>' +
    '<h2>Make a check in sheet</h2>' +
    '<p class="sub">Copy the registered families out of Ravenna and paste them in. ' +
    'You get a Google Doc to print or hold: two columns, the student and their ' +
    'parents, in large type, with everything else taken out. Paste as many rows ' +
    'as you like.</p>' +
    '<label for="d">Tour date</label>' +
    '<input type="date" id="d" value="' + nextToStaff_() + '">' +
    '<label for="paste" style="margin-top:10px;display:block;">What you copied</label>' +
    '<textarea id="paste" rows="8" style="width:100%;font:inherit;padding:6px;' +
    'border:1px solid #bbb;border-radius:4px;" oninput="look()"></textarea>' +
    '<label class="opt" style="margin-top:8px;"><input type="checkbox" id="wide">' +
    '<span>Sideways, for long names. Portrait otherwise.</span></label>' +
    '<div style="margin-top:10px;">' +
    '<button onclick="build()" id="go" disabled>Make the sheet</button>' +
    '</div><div id="out"></div>' +
    '<script>' + DIALOG_JS_ +
    'function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;");}' +
    'function fail(e){document.getElementById("out").innerHTML=' +
    '"<div class=\'warn\'><b>"+failText(e.message)+"</b></div>";}' +
    'function look(){var t=document.getElementById("paste").value;' +
    'if(!t.trim()){document.getElementById("out").innerHTML="";' +
    'document.getElementById("go").disabled=true;return;}' +
    'google.script.run.withSuccessHandler(show).withFailureHandler(fail)' +
    '.api_previewCheckIn(t);}' +
    'function show(p){var r=p.rows||[];' +
    'document.getElementById("go").disabled=!r.length;' +
    'if(!r.length){document.getElementById("out").innerHTML="<div class=\'warn\'>' +
    '<b>Nothing in that looked like a name yet.</b></div>";return;}' +
    'var h="<div class=\'free\'><b>"+r.length+" famil"+(r.length===1?"y":"ies")+"</b>";' +
    'h+="<table style=\'border-collapse:collapse;margin-top:6px;\'>";' +
    'h+="<tr><th style=\'text-align:left;padding:2px 12px 2px 0;\'>Student</th>' +
    '<th style=\'text-align:left;padding:2px 0;\'>Parent(s)</th></tr>";' +
    'r.forEach(function(x){h+="<tr><td style=\'padding:2px 12px 2px 0;\'>"+esc(x.student)+' +
    '"</td><td style=\'padding:2px 0;\'>"+esc((x.parents||[]).join(" and "))+"</td></tr>";});' +
    'h+="</table></div>";' +
    'var notes=r.filter(function(x){return x.note;});' +
    'if(notes.length){h+="<div class=\'warn\'><b>Worth a look</b><ul>"+' +
    'notes.map(function(x){return "<li>"+esc(x.student)+": "+esc(x.note)+"</li>";})' +
    '.join("")+"</ul></div>";}' +
    'document.getElementById("out").innerHTML=h;}' +
    'function build(){document.getElementById("go").disabled=true;' +
    'google.script.run.withSuccessHandler(function(r){' +
    'document.getElementById("out").innerHTML="<div class=\'free\'><b>Done.</b> "+' +
    'r.rows+" famil"+(r.rows===1?"y":"ies")+".<br><a href=\'"+r.url+"\' ' +
    'target=\'_blank\'>"+esc(r.name)+"</a>"+' +
    '((r.notes&&r.notes.length)?"<br>Worth a look: "+esc(r.notes.join(" ")):"")+' +
    '"</div>";}).withFailureHandler(function(e){' +
    'document.getElementById("go").disabled=false;fail(e);})' +
    '.api_buildCheckIn(document.getElementById("d").value,' +
    'document.getElementById("paste").value,document.getElementById("wide").checked);}' +
    '<\/script>';
  dialog_(html, 'Check In Sheet', 620, 620);
}

/* =========================================================
 * Automatic sends
 *
 * Four sends, at the hours they have always gone out, but counted from
 * the tour rather than from a Wednesday: the day before, and the morning
 * of. A Wednesday tour writes to teachers on Tuesday at 8:30 and to
 * students at noon, then to both at 7:45 on the Wednesday, exactly as
 * before. A Tuesday tour does the same thing one day earlier: Monday
 * 8:30 and noon, Tuesday 7:45.
 *
 * Each one runs every day and looks for the tour it belongs to, so there
 * is nothing to switch over when the day of a tour changes. On a day
 * with no tour to write about, nothing is sent and nothing is said.
 * ========================================================= */

var REMINDER_SLOTS_ = [
  { who: 'teachers', when: 'before', handler: 'remindTeachersDayBefore',
    hour: 8, minute: 30, label: 'Teachers, the day before at 8:30 AM' },
  { who: 'teachers', when: 'of', handler: 'remindTeachersMorningOf',
    hour: 7, minute: 45, label: 'Teachers, the morning of at 7:45 AM' },
  { who: 'students', when: 'before', handler: 'remindStudentsDayBefore',
    hour: 12, minute: 0, label: 'Students, the day before at 12:00 PM' },
  { who: 'students', when: 'of', handler: 'remindStudentsMorningOf',
    hour: 7, minute: 45, label: 'Students, the morning of at 7:45 AM' }
];

/**
 * The day the first email goes out for a tour: the school day before it.
 *
 * Which is the day before, bar a Monday tour, where the day before is a
 * Sunday and nobody reads it. That one goes out on the Friday, and the
 * wording follows the date it is actually sent, so it says "Monday,
 * November 9" rather than "tomorrow".
 */
function sendDayBefore_(tourDate) {
  const d = new Date(tourDate.getTime());
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - 1);
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() - 1);
  return d;
}

/** Every tour date on the tracker from today onwards, soonest first. */
function tourDatesAhead_() {
  const N = SHEETS.TRACKER;
  const today = today_();
  const seen = {};
  const out = [];
  rows_(N).forEach(function (r) {
    const d = toDate_(r[col_(N, 'Tour Date')]);
    if (!d) return;
    const x = new Date(d.getTime()); x.setHours(0, 0, 0, 0);
    if (x < today || seen[dateKey_(x)]) return;
    seen[dateKey_(x)] = true;
    out.push(x);
  });
  out.sort(function (a, b) { return a - b; });
  return out;
}

/**
 * The tour a send is for today, or nothing.
 *
 * Asked by every run, every day. The morning-of send wants a tour today;
 * the first send wants one whose day before is today. Every tour on the
 * tracker is looked at rather than only the next one, so a week with a
 * Tuesday tour and a Wednesday tour writes about both: Tuesday morning
 * is the Tuesday tour's 7:45 and the Wednesday tour's 8:30 at once.
 */
function tourToRemind_(when) {
  const today = today_();
  const hits = tourDatesAhead_().filter(function (d) {
    return sameDay_(when === 'of' ? d : sendDayBefore_(d), today);
  });
  return hits.length ? hits[0] : null;
}

/**
 * One automatic send: the teachers or the students, the day before the
 * tour or the morning of it.
 *
 * Nothing is sent on a day with no tour to write about, and nothing is
 * sent for a tour with nothing staffed yet. Each slot has a function of
 * its own so that what it is for does not depend on the minute Google
 * happens to run it at.
 */
function reminderRun_(who, when) {
  clearReadCache_();
  const on = tourToRemind_(when);
  if (!on) {
    return { sent: 0, note: 'No tour to write about today.' };
  }
  const key = dateKey_(on);
  if (who === 'students') return sendStudentEmails(key);
  const r = sendTeacherEmails(key);
  // Once a send, with the round that knows about teachers and advisors.
  r.roster = mailTourRoster_(on);
  return r;
}

function remindTeachersDayBefore() { return reminderRun_('teachers', 'before'); }
function remindTeachersMorningOf() { return reminderRun_('teachers', 'of'); }
function remindStudentsDayBefore() { return reminderRun_('students', 'before'); }
function remindStudentsMorningOf() { return reminderRun_('students', 'of'); }

/** The signed-in address, if the script is allowed to see it. */
function whoAmI_() {
  try {
    return Session.getEffectiveUser().getEmail() || 'whoever set this up';
  } catch (err) {
    return 'whoever set this up';
  }
}

function deleteTriggersFor_(handler) {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === handler) ScriptApp.deleteTrigger(t);
  });
}

/* Every function a reminder has ever been installed against, so that
 * turning them on or off clears the lot. The first two are the old
 * Tuesday and Wednesday triggers, which a sheet set up before the sends
 * followed the tour date still has. */
function reminderHandlers_() {
  const out = [HANDLER_TEACHER_EMAILS, HANDLER_STUDENT_EMAILS];
  REMINDER_SLOTS_.forEach(function (s) {
    if (out.indexOf(s.handler) === -1) out.push(s.handler);
  });
  return out;
}

function clearReminders_() {
  reminderHandlers_().forEach(function (h) { deleteTriggersFor_(h); });
}

function enableReminders() {
  clearReminders_();
  /* Every day, rather than a weekday each: the send works out which tour
   * it is for when it runs, so a tour on any day of the week is written
   * about at the right hours without anything being switched over. A day
   * with no tour to write about sends nothing. */
  REMINDER_SLOTS_.forEach(function (slot) {
    const b = ScriptApp.newTrigger(slot.handler).timeBased()
      .everyDays(1).atHour(slot.hour);
    if (slot.minute) b.nearMinute(slot.minute);
    b.create();
  });
  alert_('Reminder emails are on.\n\n' +
    REMINDER_SLOTS_.map(function (s) { return '  ' + s.label; }).join('\n') + '\n\n' +
    'They follow the tour, whatever day of the week it is on. A Wednesday ' +
    'tour writes to teachers on Tuesday at 8:30 and to students at noon, then ' +
    'to both at 7:45 on the Wednesday. A Tuesday tour does the same one day ' +
    'earlier. A Monday tour has its first send on the Friday, since nobody ' +
    'reads a Sunday email.\n\n' +
    'Google runs these within about fifteen minutes either side of the time, ' +
    'so treat them as "around" rather than on the dot.\n\n' +
    'They send as ' + whoAmI_() + ', because that is the account that just ' +
    'switched them on.\n\n' +
    'A tour with nothing staffed is skipped, so staff it the day before at ' +
    'the latest.');
}

function disableReminders() {
  clearReminders_();
  alert_('Reminder emails are off. Nothing will send on its own.');
}

/* =========================================================
 * BASIC INFO SHEETS
 *
 * Nothing to do with a tour. When she processes applications she
 * downloads the basic info sheets out of Ravenna, one page per
 * applicant, and before printing them she puts the same few lines in
 * the empty space under the siblings: Marital Status, Tour, PI,
 * Assessment, FA, SIB, Notes. She used to do that a page at a time in
 * Adobe.
 *
 * This does it for her, and it does it without touching her page: the
 * download keeps its photograph, its headings and its layout, and the
 * lines are drawn into the white space below them.
 *
 * The work happens in the dialog, in her own browser, because Apps
 * Script cannot write on a PDF and the browser can. Two libraries come
 * down from the internet to do it: pdf.js reads where the printing on
 * each page runs out, and pdf-lib draws the lines underneath. The file
 * itself never goes anywhere until she saves it, and then it goes to
 * her own Drive.
 * ========================================================= */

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

/* =========================================================
 * Putting a pile of PDFs together
 *
 * A child's transcripts come down out of Ravenna a file at a time, a
 * year or a term in each, and what she wants on her desk is one
 * document with the earliest first. This takes the pile, works out when
 * each file is from, puts them in that order and hands back one file.
 *
 * What it will not do is guess quietly. Every file is listed with what
 * was found on it, anything it cannot place is said so and left at the
 * end rather than dropped somewhere misleading in the middle, and the
 * order is hers to change before a file is made.
 * ========================================================= */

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

/* =========================================================
 * Menu and dialogs
 * ========================================================= */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Middle School Tours')
    .addItem('First-Time Setup', 'setupSpreadsheet')
    .addSeparator()
    .addItem('Staff a Tour...', 'showStaffDialog')
    /* A button each for the five days. The item above opens on the next
     * tour she has students listed for, whatever day that is; these are
     * for staffing a day before anybody is on the sheet for it. */
    .addSubMenu(SpreadsheetApp.getUi().createMenu('Staff a Tour On')
      .addItem('Monday', 'staffMonday')
      .addItem('Tuesday', 'staffTuesday')
      .addItem('Wednesday', 'staffWednesday')
      .addItem('Thursday', 'staffThursday')
      .addItem('Friday', 'staffFriday'))
    .addItem('Print Tour Routes...', 'showRouteSheetDialog')
    .addItem('Print Locker Slips...', 'showLockerSlipDialog')
    .addItem('Print the Tour Roster...', 'showRosterDialog')
    .addItem('Print Name Tags...', 'showNameTagDialog')
    .addItem('Basic Info Sheets...', 'showBasicInfoDialog')
    .addItem('Paste Applicants In...', 'showPasteDialog')
    .addItem('Change Who Is Working...', 'showSwapDialog')
    .addItem('Confirm a Tour Afterwards...', 'showConfirmDialog')
    .addItem('Make a Check In Sheet...', 'showCheckInDialog')
    .addSeparator()
    .addItem('Write an Email...', 'showWriteDialog')
    .addItem('Scheduling Emails...', 'showSchedulingDialog')
    .addItem('Test Emails...', 'showTestEmailDialog')
    .addItem('Send Emails Now...', 'showEmailDialog')
    .addSeparator()
    .addSeparator()
    .addItem('Find a Time to See Somebody...', 'showMeetingDialog')
    .addSeparator()
    .addItem('Check This Script...', 'showCheckDialog')
    .addSubMenu(SpreadsheetApp.getUi().createMenu('Automation')
      .addItem('Turn ON reminder emails', 'enableReminders')
      .addItem('Turn OFF reminder emails', 'disableReminders'))
    .addToUi();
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

/** The Wednesday coming up, as yyyy-mm-dd, for pre-filling a date box. */
function nextWednesday() {
  return nextWeekday_('Wednesday');
}

/**
 * The next day of the week with that name, as yyyy-mm-dd.
 *
 * Today counts: asked for a Tuesday on a Tuesday morning it says today,
 * which is the tour she would be staffing.
 */
function nextWeekday_(day) {
  const want = WEEKDAYS_.indexOf(trim_(day));
  const d = new Date(); d.setHours(0, 0, 0, 0);
  if (want === -1) return dateKey_(d);
  for (let i = 0; i < 7 && d.getDay() !== want; i++) d.setDate(d.getDate() + 1);
  return dateKey_(d);
}

/**
 * The date a staffing dialog opens on.
 *
 * The soonest tour she has visiting students listed for, whatever day of
 * the week it falls on, so a Tuesday tour comes up on its own. Nothing
 * listed and nothing on the tracker: the Wednesday coming up, as before.
 */
function nextToStaff_() {
  const P = SHEETS.PROSPECTIVE;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  let best = null;
  rows_(P).forEach(function (r) {
    const d = toDate_(r[col_(P, 'Tour Date')]);
    if (!d) return;
    const x = new Date(d.getTime()); x.setHours(0, 0, 0, 0);
    if (x >= today && (!best || x < best)) best = x;
  });
  if (!best) best = nextTourDate_();
  return best ? dateKey_(best) : nextWednesday();
}

/* A button each for the five days, because a tour is not always on a
 * Wednesday any more. Each one opens the staffing dialog on that day
 * coming up; everything inside it is the same whatever the day. */
function staffMonday() { showStaffDialog(nextWeekday_('Monday')); }
function staffTuesday() { showStaffDialog(nextWeekday_('Tuesday')); }
function staffWednesday() { showStaffDialog(nextWeekday_('Wednesday')); }
function staffThursday() { showStaffDialog(nextWeekday_('Thursday')); }
function staffFriday() { showStaffDialog(nextWeekday_('Friday')); }

/**
 * The one piece of script every dialog gets, beside the styles.
 *
 * Some failures are not this script's at all. Google answers a dialog's
 * question with "a server error occurred while reading from storage,
 * PERMISSION_DENIED" when the browser is signed in to several Google
 * accounts and the dialog is running as the wrong one, or when the
 * script's permission has lapsed. Printed on its own that reads like the
 * script is broken and there is nothing to do about it, so where the
 * message is one of those it is printed with what to try.
 */
var DIALOG_JS_ =
  'function failText(m){m=String(m==null?"":m);' +
  'var esc=function(x){return String(x==null?"":x).replace(/&/g,"&amp;")' +
  '.replace(/</g,"&lt;");};' +
  'if(!/PERMISSION_DENIED|reading from storage|Authorization is required|' +
  'ScriptError/i.test(m)){return esc(m);}' +
  'return esc(m)+"</b><br><br>That one comes from Google rather than from this ' +
  'script, so there is nothing in the script to fix.<br><br>It almost always ' +
  'means the browser is signed in to more than one Google account and this ' +
  'dialog is running as the wrong one. Reload the spreadsheet and try again. ' +
  'If it happens again, open the spreadsheet in a private window, signed in ' +
  'only as the account that owns it.<br><br>If it still happens, the script\'s ' +
  'permission has lapsed: Extensions, then Apps Script, press Run on any ' +
  'function, and allow it again.<b>";}';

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

/**
 * The staffing dialog, on a date or on the next tour she has listed.
 *
 * The menu item passes no date at all, and each day button passes that
 * day coming up. Anything that is not a date is ignored rather than
 * trusted, because Apps Script hands a menu item's function an event
 * object of its own.
 */
function showStaffDialog(dateKey) {
  const want = /^\d{4}-\d{2}-\d{2}$/.test(String(dateKey || '')) ?
    String(dateKey) : nextToStaff_();
  const on = toDate_(want);
  const html =
    '<style>' + DIALOG_CSS_ + '</style>' +
    '<h2>Staff a tour</h2>' +
    '<p class="sub">Your panel first. Two of them greet downstairs, and the rest ' +
    'is worked out around them. The tour guides are yours: every place comes up ' +
    'empty for you to choose from the list. The routes are the ones for that day ' +
    'of the week.</p>' +
    '<label for="d">Tour date' + (on ? ' - ' + escapeHtml_(longDate_(on)) : '') + '</label>' +
    '<input type="date" id="d" value="' + want + '" onchange="restart()">' +
    '<div class="byhand">' +
    '<label><span class="step">1</span> Your panel</label>' +
    '<div id="hand"><button id="startpanel" onclick="handLoad()">Show the ambassadors</button>' +
    '<span class="muted"> - pick your panelists, then move on.</span></div>' +
    '</div>' +
    '<div class="byhand" id="step2" hidden>' +
    '<label><span class="step">2</span> Everything else</label>' +
    '<p class="sub" style="margin:0 0 8px;">The routes are worked out for you. ' +
    'The guide places and the greeting crews are empty: pick each one from its ' +
    'dropdown. Your panel covers two of the places downstairs already. ' +
    'Somebody already down for a job can take another one, and keeps both: ' +
    'a greeter can guide, and can be handed a family at the end. ' +
    'Nothing is written until you save.</p>' +
    '<label class="opt"><input type="checkbox" id="keep" checked>' +
    '<span><b>Keep what is already assigned.</b> Only students with no guides yet are ' +
    'staffed, for someone who signed up late. Untick to start this date over.' +
    '</span></label>' +
    '<div style="margin-top:10px;">' +
    '<button id="save" onclick="doSave()" disabled>Save to Tour Tracker</button>' +
    '</div></div><div id="out"></div>' +
    '<script>' + DIALOG_JS_ +
    'function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;");}' +
    'function saveOff(){document.getElementById("save").disabled=true;}' +
    'function restart(){document.getElementById("step2").hidden=true;' +
    'document.getElementById("out").innerHTML="";' +
    'document.getElementById("hand").innerHTML="<button id=\'startpanel\' ' +
    'onclick=\'handLoad()\'>Show the ambassadors</button><span class=\'muted\'> - pick ' +
    'your panelists, then move on.</span>";}' +
    'var PANEL="' + JOBS.PANELIST + '";var GUIDE="' + JOBS.GUIDE + '";' +
    'function handLoad(){' +
    'document.getElementById("hand").innerHTML="<p class=\'muted\'>Loading...</p>";' +
    'google.script.run.withSuccessHandler(handShow).withFailureHandler(fail)' +
    '.api_handChoices(document.getElementById("d").value,PANEL);}' +
    'function handShow(p){window.__hand=p.rows;' +
    'var h="<div class=\'panel\' style=\'max-height:170px;overflow:auto;\'>";' +
    'p.rows.forEach(function(r,i){' +
    'h+="<label><input type=\'checkbox\' class=\'hnd\' value=\'"+i+"\'"+' +
    '(r.onJob?" checked":"")+"> "+esc(r.name)+" <span class=\'muted\'>"+' +
    '(r.grade?"gr "+esc(r.grade)+", ":"")+r.tours+"</span>"+' +
    '(r.busy?" <span class=\'muted\'>- already "+esc(r.busy)+"</span>":"")+' +
    '"</label>";});' +
    'h+="</div><button onclick=\'handSave()\'>Submit the panel</button>' +
    '<button class=\'ghost\' onclick=\'skipPanel()\'>No panel this week</button>' +
    '<div id=\'handout\' class=\'muted\'></div>";' +
    'document.getElementById("hand").innerHTML=h;}' +
    'function openStep2(){document.getElementById("step2").hidden=false;doPreview();}' +
    'function skipPanel(){document.getElementById("handout").innerHTML=' +
    '"No panel saved. Everyone stays available for the other jobs.";openStep2();}' +
    'function handSave(){var out=[],b=document.querySelectorAll("input.hnd");' +
    'for(var i=0;i<b.length;i++){if(b[i].checked){out.push(window.__hand[Number(b[i].value)].name);}}' +
    'document.getElementById("handout").innerHTML="Saving...";' +
    'google.script.run.withSuccessHandler(function(r){' +
    'document.getElementById("handout").innerHTML="<b>"+r.total+" on the panel.</b>"+' +
    '(r.added?" "+r.added+" added.":"")+(r.removed?" "+r.removed+" taken off.":"")+' +
    '" They are out of the running for everything else."+' +
    '((r.clashes&&r.clashes.length)?"<div class=\'warn\'><b>"+' +
    'r.clashes.map(esc).join("<br>")+"</b><br>Nothing has been taken off the Tour ' +
    'Tracker. Change it below, or take the row off by hand.</div>":"");' +
    'openStep2();}).withFailureHandler(fail)' +
    '.api_saveByHand(document.getElementById("d").value,PANEL,out);}' +
    'function doPreview(){saveOff();document.getElementById("out").innerHTML="<p class=\'muted\'>Working...</p>";' +
    'google.script.run.withSuccessHandler(render).withFailureHandler(fail)' +
    '.api_planTour(document.getElementById("d").value,' +
    'document.getElementById("keep").checked);}' +
    'function fail(e){saveOff();document.getElementById("out").innerHTML=' +
    '"<div class=\'warn\'><b>"+failText(e.message)+"</b></div>";}' +
    /* The guide places for one family.
     *
     * One dropdown per guide on the pair, and one empty dropdown for
     * every place still to fill. With nothing suggested that is all of
     * them, which is the point: she picks each one. */
    /* Who this family goes round with, which is hers to set here rather
     * than by typing a name into Tour With on the sheet. Picking the same
     * guide on two families is the natural way to ask for it and cannot
     * work on its own, since one body cannot walk two routes, so the
     * question is asked plainly instead.
     *
     * Both rows of a pair show it, and changing it on either row changes
     * the one pairing. Saving writes it to Tour With, which stays the
     * record. */
    'function groupPicker(x){var pr=window.__pairs||[];' +
    'if(pr.length<2){return "";}' +
    'var with_=x.follows||((x.withVisitors||[])[0]||"");' +
    'var h="<select class=\'tsel\' data-pair=\'"+x.order+"\'>";' +
    'h+="<option value=\'\'>"+(with_?"with "+esc(with_):"on their own")+"</option>";' +
    'if(with_){h+="<option value=\'-\'>on their own</option>";}' +
    'pr.forEach(function(o){' +
    'if(o.visitor.name===x.visitor.name){return;}' +
    'if(with_&&o.visitor.name===with_){return;}' +
    'h+="<option value=\'"+esc(o.visitor.name)+"\'>with "+esc(o.visitor.name)+' +
    '"</option>";});' +
    'return "<br><span class=\'muted\'>goes round </span>"+h+"</select>";}' +
    /* The guide places for one family, or, where she has put two
     * students on one pair of guides, a line saying whose row to change
     * them on. The places are on the row that leads, once, because the
     * two children share them: a dropdown on each row would be two ways
     * of changing one thing. */
    'function guidePicker(x){var sp=window.__spare||[],h="";' +
    'if(x.follows){' +
    'return "<span class=\'muted\'>going round with <b>"+esc(x.follows)+"</b>, on the ' +
    'same guides and the same route</span>"+(x.guideNames.length?"<br>"+' +
    'esc(x.guideNames.join(" and ")):"<br><span class=\'muted\'>pick their guides on ' +
    '"+esc(x.follows)+"\'s row above</span>");}' +
    'if(!sp.length){return "<b>nobody on the Ambassadors sheet can guide</b>";}' +
    'x.guideNames.forEach(function(g,j){' +
    'h+="<select class=\'gsel\' data-pair=\'"+x.order+"\' data-slot=\'"+j+"\' ' +
    'onchange=\'relabel("+x.order+")\'>";' +
    'h+="<option value=\'\'>"+esc(g)+"</option>";' +
    'if(x.guideNames.length>1){' +
    'var oth=x.guideNames.filter(function(o,k){return k!==j;});' +
    'var cs=(x.guideSolo||[]).filter(function(v,k){return k!==j;});' +
    'var all=cs.length===oth.length&&cs.every(function(v){return v;});' +
    'h+="<option value=\'-\'>nobody: "+esc(oth.join(" and "))+" takes this family alone"+' +
    '(all?"":" (not marked Can Solo)")+"</option>";}' +
    'sp.forEach(function(c,k){if(c.jobs&&!c.jobs[GUIDE]){return;}' +
    'h+="<option value=\'"+k+"\'>"+esc(c.name)+" ("+esc(c.note)+")"+' +
    '(c.busy?" - already "+esc(c.busy):"")+' +
    '"</option>";});' +
    'h+="</select> ";});' +
    /* A family walking with one guide gets an empty place beside them, so
     * one can be put back without starting the date over. */
    'var per=window.__guidesPer||2;' +
    'for(var e=x.guideNames.length;e<per;e++){' +
    'h+="<select class=\'gsel\' data-pair=\'"+x.order+"\' data-slot=\'add\' ' +
    'onchange=\'relabel("+x.order+")\'>";' +
    'h+="<option value=\'\'>"+(x.guideNames.length?"nobody: "+' +
    'esc(x.guideNames.join(" and "))+" alone (as it is)":"choose a guide")+"</option>";' +
    'sp.forEach(function(c,k){if(c.jobs&&!c.jobs[GUIDE]){return;}' +
    'h+="<option value=\'"+k+"\'>"+(x.guideNames.length?"add ":"")+esc(c.name)+' +
    '" ("+esc(c.note)+")"+' +
    '(c.busy?" - already "+esc(c.busy):"")+' +
    '"</option>";});' +
    'h+="</select> ";}' +
    'return h;}' +
    /* The class visit, and the list of who else could take them.
     *
     * The list is drawn even where the class itself cannot be worked out,
     * which is what happens the moment she swaps in somebody whose
     * Homeroom or Split is blank: there is nothing to say about where
     * they are going, and that is exactly when she needs to send the
     * family somewhere else. It used to disappear instead. */
    'function classVisitLine(x){' +
    'var v=x.classVisit,o=x.classOptions||[];' +
    /* Hosted by a 5th grader: where they are going is already said on the
     * line above, so this is only the list, to change it by. */
    'if(x.buddy){if(!o.length){return "";}' +
    'var hb="<br><select class=\'hsel\' data-pair=\'"+x.order+"\'>";' +
    'hb+="<option value=\'\'>"+esc(x.buddy.name)+" hosts them (as it is)</option>";' +
    'o.forEach(function(c,k){hb+="<option value=\'"+k+"\'>"+esc(c.name)+" - "+' +
    'esc(c.where)+(c.teacher?" ("+esc(c.teacher)+")":"")+", "+c.count+" there"+' +
    '(c.own?" - their own guide":"")+' +
    '(c.fifth?" - 5th grade class visit":' +
    '(c.job||c.own?"":" - not on this tour"))+"</option>";});' +
    'return hb+"</select>";}' +
    'if(!v&&!o.length){return "";}' +
    'var pass=!!v&&v.takers.some(function(n){' +
    'return (x.guideNames||[]).indexOf(n)===-1;});' +
    /* What happens to the family at 9:06. On a morning when the whole
      * school is together there is no class visit at all: they go to
      * that with their own guides, and the line says so in those words
      * rather than calling the meeting a class. */
    'var h=v?("<br>"+(pass?"<b>PASS OFF</b> ":"")+"<span class=\'muted\'>"+' +
    '(v.meeting?"no class visit: ":"class visit: ")+' +
    'esc(v.takers.join(" and "))+(v.takers.length>1?" take them to ":" takes them to ")+' +
    'esc(v.where)+(v.teacher?" ("+esc(v.teacher)+")":"")+' +
    '(v.meeting?", in lieu of a class visit":"")+"</span>")' +
    ':(!(x.guideNames||[]).length' +
    '?"<br><span class=\'muted\'>class visit: with their guide, once you have ' +
    'picked one. Or send them to somebody here.</span>"' +
    ':"<br><b>where this family goes at 9:06 cannot be worked out. Their guide ' +
    'needs Homeroom, Split and Grade on the Ambassadors sheet, or send the family ' +
    'to somebody below.</b>");' +
    'if(v&&v.over){h+="<br><b class=\'yel\'>that class is getting "+v.count+' +
    '" visitors.</b> <span class=\'muted\'>Which is fine if you want it. To ' +
    'spread them out, hand this family to somebody in another class below.</span>";}' +
    'if(!o.length){return h;}' +
    'h+="<br><select class=\'hsel\' data-pair=\'"+x.order+"\'>";' +
    'h+="<option value=\'\'>"+(v?esc(v.takers.join(" and "))+" takes them (as it is)"' +
    ':"nobody yet: choose who takes them")+"</option>";' +
    'if(pass){h+="<option value=\'none\'>No hand-off: back to their own guide</option>";}' +
    /* Both of them walk the family down, which is what happens of itself
     * when the two share a class. It is on the list so she can ask for
     * it back after picking one of them. */
    'if(x.classBoth&&(x.guideNames||[]).length>1&&' +
    '(!v||v.takers.length<2)){' +
    'h+="<option value=\'both\'>Both of them: "+' +
    'esc((x.guideNames||[]).join(" and "))+" take them together</option>";}' +
    'o.forEach(function(c,k){h+="<option value=\'"+k+"\'>"+esc(c.name)+" - "+' +
    'esc(c.where)+(c.teacher?" ("+esc(c.teacher)+")":"")+", "+c.count+" there"+' +
    '(c.same?" - same room":"")+' +
    '(c.own?" - their own guide":"")+' +
    '(c.fifth?" - 5th grade class visit":(c.job||c.own?"":" - not on this tour"))+' +
    '"</option>";});' +
    'h+="</select>";return h;}' +
    'function handoffsPicked(){var out=[],pr=window.__pairs||[];' +
    'var sels=document.querySelectorAll("select.hsel");' +
    'for(var i=0;i<sels.length;i++){var v=sels[i].value;if(!v){continue;}' +
    'var key=Number(sels[i].getAttribute("data-pair")),x=null;' +
    'for(var j=0;j<pr.length;j++){if(pr[j].order===key){x=pr[j];}}' +
    'if(!x){continue;}' +
    'if(v==="none"){out.push({visitor:x.visitor.name,to:"",clear:true});continue;}' +
    'if(v==="both"){out.push({visitor:x.visitor.name,' +
    'to:(x.guideNames||[]).join(" and ")});continue;}' +
    'var c=(x.classOptions||[])[Number(v)];if(!c){continue;}' +
    'out.push({visitor:x.visitor.name,to:c.name});}' +
    'return out;}' +
    /* The crew, one dropdown per place.
     *
     * The places she has not filled come up empty, which with the crews
     * hers to pick is most of them: whoever is already on it, then an
     * empty dropdown for every place still open. */
    'function crewPicker(c,ci){var sp=window.__spare||[],h="";' +
    'var able=0;' +
    'sp.forEach(function(x){if(!x.jobs||x.jobs[c.job]){able++;}});' +
    'if(!able&&!c.chosen.length){' +
    'return "<b>nobody on the Ambassadors sheet can do this job</b>";}' +
    'var one=function(n,slot){' +
    'var h2="<select class=\'csel\' data-crew=\'"+ci+"\' data-slot=\'"+slot+"\'>";' +
    'h2+="<option value=\'\'>"+(n?esc(n):"choose a greeter")+"</option>";' +
    'if(n){h2+="<option value=\'-\'>nobody: leave this place empty</option>";}' +
    'sp.forEach(function(x,k){if(x.jobs&&!x.jobs[c.job]){return;}' +
    'h2+="<option value=\'"+k+"\'>"+esc(x.name)+" ("+esc(x.note)+")"+' +
    '(x.busy?" - already "+esc(x.busy):"")+' +
    '"</option>";});' +
    'return h2+"</select> ";};' +
    'c.chosen.forEach(function(n,j){h+=one(n,j);});' +
    'for(var g=c.chosen.length;g<c.needed;g++){h+=one("","add");}' +
    'return h;}' +
    'function pairOf(key){var pr=window.__pairs||[];' +
    'for(var i=0;i<pr.length;i++){if(pr[i].order===key){return pr[i];}}return null;}' +
    'function selsFor(key){var all=document.querySelectorAll("select.gsel"),mine=[];' +
    'for(var i=0;i<all.length;i++){' +
    'if(Number(all[i].getAttribute("data-pair"))===key){' +
    'mine[Number(all[i].getAttribute("data-slot"))]=all[i];}}return mine;}' +
    /* What a family's places say right now, which is not what the plan
     * said: she has been changing them. */
    'function namesNow(x){var sp=window.__spare||[],out=[];' +
    'var mine=selsFor(x.order);' +
    'for(var j=0;j<mine.length;j++){var v=mine[j]?mine[j].value:"";' +
    'var raw=mine[j]?mine[j].getAttribute("data-slot"):"";' +
    'if(v==="-"){continue;}' +
    'if(v===""){if(raw!=="add"&&x.guideNames[Number(raw)]){out.push(x.guideNames[Number(raw)]);}' +
    'continue;}' +
    'var c=sp[Number(v)];if(c){out.push(c.name);}}' +
    'return out;}' +
    /* Every family's class visit, worked out again from what the
     * dropdowns say now, so the line underneath and the hand-off list
     * follow her as she switches people about. */
    /* Whose dropdowns say who is walking this family: their own, or,
     * for a student going round with somebody else, the row that leads.
     * Without this their class visit went blank the moment she touched a
     * guide, because their own row has no dropdowns to read. */
    'function leadOf(x){var pr=window.__pairs||[];if(!x.follows){return x;}' +
    'for(var i=0;i<pr.length;i++){' +
    'if(pr[i].visitor.name===x.follows){return pr[i];}}return x;}' +
    'function cvRefresh(){var pr=window.__pairs||[],fams=[];' +
    'pr.forEach(function(x){if(x.buddy){' +
    'fams.push({visitor:x.visitor.name,guides:[]});return;}' +
    'fams.push({visitor:x.visitor.name,guides:namesNow(leadOf(x))});});' +
    'if(!fams.length){return;}' +
    'google.script.run.withSuccessHandler(cvShow).withFailureHandler(function(){})' +
    '.api_classVisitPreview(document.getElementById("d").value,fams);}' +
    /* Drawn from what the dropdowns say, and nothing else is touched.
     *
     * x.guideNames is what the command planned, and saving works out what
     * changed by reading the dropdowns against it. Writing the new names
     * into it made every place look unchanged, so the save sent no
     * changes at all and the tour went back to the plan. The names she
     * has chosen go into a copy, for drawing the line only. */
    'function cvShow(r){var pr=window.__pairs||[];window.__cap=r.cap;' +
    'pr.forEach(function(x){var one=(r.byVisitor||{})[x.visitor.name];' +
    'var box=document.getElementById("cv"+x.order);if(!box){return;}' +
    'if(!one){return;}' +
    'x.classVisit=one.classVisit;x.classOptions=one.classOptions||[];' +
    'x.classBoth=!!one.classBoth;' +
    'var view={};for(var k in x){if(Object.prototype.hasOwnProperty.call(x,k)){' +
    'view[k]=x[k];}}' +
    'var now=namesNow(leadOf(x));if(now.length){view.guideNames=now;}' +
    'box.innerHTML=classVisitLine(view);});}' +
    'function relabel(key){var x=pairOf(key),sp=window.__spare||[];if(!x){return;}' +
    'cvRefresh();' +
    'var mine=selsFor(key),now=[],solo=[];' +
    'for(var j=0;j<mine.length;j++){var v=mine[j]?mine[j].value:"";' +
    'if(v==="-"){now[j]=null;solo[j]=false;}' +
    'else if(v===""){now[j]=x.guideNames[j];solo[j]=!!(x.guideSolo||[])[j];}' +
    'else{var c=sp[Number(v)];now[j]=c?c.name:x.guideNames[j];solo[j]=c?!!c.canSolo:false;}}' +
    'for(var j=0;j<mine.length;j++){var s=mine[j];if(!s){continue;}var opt=null;' +
    'for(var k=0;k<s.options.length;k++){if(s.options[k].value==="-"){opt=s.options[k];}}' +
    'if(!opt){continue;}var oth=[],all=true;' +
    'for(var k=0;k<now.length;k++){if(k!==j&&now[k]){oth.push(now[k]);if(!solo[k]){all=false;}}}' +
    'opt.disabled=!oth.length;' +
    'opt.text=oth.length?("nobody: "+oth.join(" and ")+" takes this family alone"+' +
    '(all?"":" (not marked Can Solo)")):"nobody (somebody has to walk with them)";}}' +
    'function swapsPicked(){var out=[],sp=window.__spare||[],pr=window.__pairs||[];' +
    'var sels=document.querySelectorAll("select.gsel");' +
    'for(var i=0;i<sels.length;i++){var v=sels[i].value;if(!v){continue;}' +
    'var raw=sels[i].getAttribute("data-slot");' +
    'var slot=Number(raw);' +
    'var key=Number(sels[i].getAttribute("data-pair")),x=null;' +
    'for(var j=0;j<pr.length;j++){if(pr[j].order===key){x=pr[j];}}' +
    'if(!x){continue;}' +
    /* An empty place. There is one of these per place still to fill, so
     * two of them send two names, and the save puts them both on. */
    'if(raw==="add"){var ac=sp[Number(v)];' +
    'if(ac){out.push({visitor:x.visitor.name,to:ac.name,add:true});}continue;}' +
    'if(!x.guideNames[slot]){continue;}' +
    'if(v==="-"){out.push({visitor:x.visitor.name,from:x.guideNames[slot],' +
    'slot:slot,drop:true});continue;}' +
    'var c=sp[Number(v)];if(!c){continue;}' +
    'out.push({visitor:x.visitor.name,from:x.guideNames[slot],slot:slot,to:c.name});}' +
    'var crews=window.__greeters||[];' +
    'var cs=document.querySelectorAll("select.csel");' +
    'for(var i=0;i<cs.length;i++){var v=cs[i].value;if(!v){continue;}' +
    'var cr=crews[Number(cs[i].getAttribute("data-crew"))];' +
    'if(!cr){continue;}' +
    'var craw=cs[i].getAttribute("data-slot");' +
    /* An empty place on the crew. One of these per place still open, so
     * three of them send three names and the save puts all three on. */
    'if(craw==="add"){var cadd=sp[Number(v)];' +
    'if(cadd){out.push({job:cr.job,to:cadd.name,add:true});}continue;}' +
    'var slot=Number(craw);' +
    'if(!cr.chosen[slot]){continue;}' +
    'if(v==="-"){out.push({job:cr.job,from:cr.chosen[slot],drop:true});continue;}' +
    'var c2=sp[Number(v)];if(!c2){continue;}' +
    'out.push({job:cr.job,from:cr.chosen[slot],to:c2.name});}' +
    'return out;}' +
    'function render(p){window.__pairs=p.pairs;window.__spare=p.spare||[];' +
    'window.__guidesPer=p.guidesPer||2;' +
    'window.__greeters=p.greeters;window.__cap=p.classCap;' +
    'var h="<div class=\'out\'><h3>"+esc(p.dateLabel)+"</h3><table><tr><th>Visiting student</th>' +
    '<th>Guides</th><th>Route</th></tr>";' +
    'if(p.keptAnything){h+="<p class=\'muted\'>"+(p.newPairs?p.newPairs+" student(s) staffed now; ":' +
    '"nothing new to staff; ")+"everything else is left exactly as it was.</p>";}' +
    'p.pairs.forEach(function(x){h+="<tr><td>"+esc(x.visitor.name)+' +
    /* Said on both rows, so a pair she put together is plain from either
     * end of it rather than only from the one she typed. */
    '((x.withVisitors&&x.withVisitors.length)?" <span class=\'muted\'>+ "+' +
    'esc(x.withVisitors.join(" and "))+"</span>":"")+' +
    '(x.follows?" <span class=\'muted\'>with "+esc(x.follows)+"</span>":"")+' +
    '(x.visitor.grade?" <span class=\'muted\'>grade "+esc(x.visitor.grade)+"</span>":"")+' +
    '(x.visitor.race?" <span class=\'muted\'>"+esc(x.visitor.race)+"</span>":"")+' +
    '(x.priority?" <b class=\'yel\'>"+esc(x.priority)+"</b>":"")+' +
    '(x.visitor.school?" <span class=\'muted\'><br>("+esc(x.visitor.school)+")</span>":"")+' +
    'groupPicker(x)+"</td><td>"+' +
    'guidePicker(x)+' +
    '(x.anyGrade?"<br><span class=\'muted\'>no grade on this visitor, so any grade was ' +
    'used</span>":(x.wantGrades&&x.wantGrades.length?"<br><span class=\'muted\'>looking for ' +
    'grade "+esc(x.wantGrades.map(function(g){return [].concat(g).join(" or ");}).join(" + "))+' +
    '"</span>":""))+' +
    '(x.guideRead?"<br><span class=\'muted\'>"+esc(x.guideRead)+"</span>":"")+' +
    '(x.priority&&x.strengths?"<br><span class=\'muted\'>"+esc(x.strengths)+"</span>":"")+' +
    '(x.weakGuide?"<br><b>a Low ambassador was the only one who fit</b>":"")+' +
    '(x.stretched?"<br><b>no rule could be met for this place, so "+esc(x.stretched)+' +
    '" was used - check this pair</b>":"")+' +
    '(x.solo?"<br><b>"+esc(x.solo)+" is taking this family alone. Nobody was left ' +
    'to pair with, and they are marked Can Solo.</b>":"")+' +
    '"<span id=\'cv"+x.order+"\'>"+classVisitLine(x)+"</span>"+' +
    '(x.buddy?"<br><span class=\'muted\'>class visit: "+esc(x.buddy.name)+' +
    '(x.buddy.gender?" ("+esc(x.buddy.gender)+")":"")+" - "+esc(x.buddy.language)+' +
    '", "+esc(x.buddy.teacher)+", "+esc(x.buddy.room)+"</span>":"")+' +
    '(x.buddyGenderMiss?"<br><span class=\'muted\'>no "+esc(x.visitor.gender)+' +
    '" was free in that class, so this is the closest fit</span>":"")+' +
    '(x.buddyGenderUnknown?"<br><span class=\'muted\'>no Gender on file for that 5th grader</span>":"")+' +
    '(x.buddyProblem?"<br><b>class visit not assigned - "+esc(x.buddyProblem)+"</b>":"")+' +
    '(x.socMet?"<br><span class=\'muted\'>student of color on the pair: "+esc(x.socMet)+' +
    '"</span>":"")+' +
    '(x.socShortfall?"<br><b>needs a student of color, and none was free</b>":"")+' +
    '(x.genderMet?"<br><span class=\'muted\'>same gender as the visitor: "+esc(x.genderMet)+' +
    '"</span>":"")+' +
    '(x.genderShortfall?"<br><b>nobody of the visitor\'s own gender was free</b>":"")+' +
    '(x.short?" <span class=\'muted\'>short "+x.short+(x.why?" - "+esc(x.why):"")+"</span>":"")+' +
    '(x.kept?"<br><span class=\'muted\'>already assigned - left alone</span>":"")+' +
    '"</td><td>"+esc(x.route||"-")+' +
    '(x.routeShared?"<br><span class=\'muted\'>shared - every route was already ' +
    'taken</span>":"")+"</td></tr>";});' +
    'h+="</table>";' +
    'h+="<p class=\'muted\'>Each guide is a dropdown: swap in anyone still free, or pick ' +
    '<i>nobody</i> to drop that place and send the family out with one guide. The ' +
    'greeting crews below work the same way, and their places are yours to pick ' +
    'too. Nothing is written until you press Save.</p>";' +
    'p.greeters.forEach(function(c,ci){h+="<h3>"+esc(c.job)+" ("+c.chosen.length+" of "+c.needed+")"+' +
    '(c.fromPanel?" <span class=\'muted\'>- "+c.fromPanel+" of them from your ' +
    'panel</span>":"")+' +
    '(c.keptCount?" <span class=\'muted\'>"+c.keptCount+" already assigned</span>":"")+"</h3><div>"+' +
    'crewPicker(c,ci)+' +
    '(c.mix?" <span class=\'muted\'>("+esc(c.mix)+")</span>":"")+' +
    '(c.raceMix?"<br><span class=\'muted\'>"+esc(c.raceMix)+"</span>":"")+' +
    '(c.why?" <span class=\'muted\'>- "+esc(c.why)+"</span>":"")+"</div>";});' +
    'if(p.classLoad&&p.classLoad.length){h+="<h3>Class visits at the end</h3>' +
    '<div class=\'panel\'>";' +
    'p.classLoad.forEach(function(c){h+="<div>"+(c.over?"<b class=\'yel\'>":"")+' +
    'esc(c.label)+(c.teacher?" ("+esc(c.teacher)+")":"")+": "+c.count+" visitor"+' +
    '(c.count===1?"":"s")+(c.over?" - more than the "+p.classCap+" you asked to ' +
    'be told about</b>":"")+' +
    '" <span class=\'muted\'>"+esc(c.visitors.join(", "))+"</span></div>";});' +
    'h+="</div><span class=\'muted\'>Nothing here is stopped and nothing is moved ' +
    'for you: a class can take as many as you send it. To spread them out, use the ' +
    'dropdown on that family above. The number you are told about is Warn Above ' +
    'Visitors Per Class on Settings.</span>";}' +
    'if(p.overallMix){h+="<h3>Everyone assigned ("+p.assignedCount+")</h3><div class=\'muted\'>"+' +
    'esc(p.overallMix)+(p.overallRaceMix?"<br>"+esc(p.overallRaceMix):"")+"</div>";}' +
    'h+="</div>";' +
    'if(p.free.length){window.__free=p.free;' +
    'h+="<div class=\'free\'><b>Your panel - tick who you want</b>' +
    '<div class=\'panel\'>"+p.free.map(function(f,i){' +
    'return "<label><input type=\'checkbox\' class=\'pan\' value=\'"+i+"\'"+' +
    '(f.onPanel?" checked":"")+"> "+esc(f.name)+" <span class=\'muted\'>"+(f.grade?"gr "+' +
    'esc(f.grade)+", ":"")+(f.tours||0)+"</span>"+' +
    '(f.busy?" <span class=\'muted\'>- already "+esc(f.busy)+"</span>":"")+' +
    '"</label>";}).join("")+"</div>"+' +
    '"<span class=\'muted\'>The number is how many jobs they have done, fewest first. ' +
    'Whoever is ticked when you save is put on the Tour Tracker, so they get the same ' +
    'emails as everybody else.</span></div>";}' +
    'if(p.warnings.length){h+="<div class=\'warn\'><b>Worth fixing first</b><ul>"+' +
    'p.warnings.map(function(w){return "<li>"+esc(w)+"</li>";}).join("")+"</ul></div>";}' +
    'document.getElementById("out").innerHTML=h;' +
    'document.getElementById("save").disabled=false;}' +
    'function doSave(){document.getElementById("save").disabled=true;' +
    'google.script.run.withSuccessHandler(function(r){' +
    'document.getElementById("out").innerHTML="<div class=\'free\'><b>Saved.</b> "+r.written+' +
    '" row(s) written to the Tour Tracker, and the routes and guides filled in on ' +
    'Prospective Students."+(r.panel?"<br>Panel: "+r.panel.total+" ambassador(s)"+' +
    '(r.panel.added?", "+r.panel.added+" added":"")+(r.panel.removed?", "+r.panel.removed+' +
    '" taken off":"")+".":"")+' +
    /* What putting two children together did, which is a change to
     * Prospective Students rather than to the tracker and so is not in
     * any of the counts above. Silence here is how a pairing that did
     * not happen looked exactly like one that did. */
    '((r.grouped&&r.grouped.length)?"<br>"+r.grouped.map(esc).join("<br>"):"")+' +
    '((r.swapped&&r.swapped.length)?"<br>"+r.swapped.map(function(w){' +
    'return (w.added?esc(w.to)+" added":' +
    '(w.to?esc(w.to)+" in place of "+esc(w.from):esc(w.from)+" taken off"+' +
    '(w.solo?", "+esc(w.solo)+" alone":"")))+' +
    '(w.visitor?" for "+esc(w.visitor):(w.job?" on "+esc(w.job):""))+' +
    '(w.problems&&w.problems.length?" (worth a look: "+esc(w.problems.join("; "))+")":"");' +
    '}).join("<br>"):"")' +
    /* What the dropdowns actually sent, and anything that could not be
     * done. A save that quietly changed nothing is the one thing this
     * dialog must never look like again. */
    '+((r.asked&&r.asked.length)?"<br><span class=\'muted\'>You changed "+' +
    'r.asked.length+" place(s) in the dialog: "+esc(r.asked.join("; "))+"</span>":' +
    '"<br><b>No changes came from the dropdowns.</b> If you did change one, the ' +
    'editor is running an older copy of this script: run Check This Script.")' +
    '+((r.ignored&&r.ignored.length)?"<div class=\'warn\'><b>Not done:</b> "+' +
    'esc(r.ignored.join(" / "))+"</div>":"")' +
    '+"</div>";})' +
    '.withFailureHandler(fail).api_commitTour(document.getElementById("d").value,' +
    'document.getElementById("keep").checked,panelPicked(),swapsPicked(),' +
    'handoffsPicked(),groupsPicked());}' +
    /* Who she has said goes round with whom. "on their own" sends the
     * pairing off rather than nothing, or there would be no way to undo
     * one. */
    'function groupsPicked(){var out=[];' +
    'var sels=document.querySelectorAll("select.tsel");' +
    'for(var i=0;i<sels.length;i++){var v=sels[i].value;if(!v){continue;}' +
    'var x=pairOf(Number(sels[i].getAttribute("data-pair")));if(!x){continue;}' +
    'if(v==="-"){out.push({visitor:x.visitor.name,alone:true});continue;}' +
    'out.push({visitor:x.visitor.name,with:v});}' +
    'return out;}' +
    'function panelPicked(){var out=[];var f=window.__free||[];' +
    'var boxes=document.querySelectorAll("input.pan");' +
    'for(var i=0;i<boxes.length;i++){if(boxes[i].checked){' +
    'var k=Number(boxes[i].value);if(f[k]){out.push(f[k].name);}}}' +
    'return out;}' +
    '<\/script>';
  dialog_(html, 'Staff a Tour', 640, 620);
}

/**
 * Exactly who a real send would write to, without writing to any of them.
 *
 * The same code that sends, run with nothing allowed out, so the list
 * cannot drift from what would really happen.
 */
function api_whoWouldGet(dateStr) {
  clearReadCache_();
  const dateVal = dateStr ? toDate_(dateStr) : nextTourDate_();
  if (!dateVal) return { students: [], teachers: [], note: 'No tour on the Tour Tracker yet.' };

  const grab = function (fn) {
    const before = DRY_RUN_;
    DRY_RUN_ = [];
    try {
      fn();
      return DRY_RUN_.slice();
    } finally {
      DRY_RUN_ = before;
    }
  };
  const students = grab(function () { sendStudentEmails(dateKey_(dateVal)); });
  const teachers = grab(function () { sendTeacherEmails(dateKey_(dateVal)); });
  const tidy = function (list) {
    const seen = {};
    return list.filter(function (x) {
      const k = norm_(x.to) + '|' + norm_(x.subject);
      if (seen[k]) return false;
      seen[k] = true;
      return true;
    }).sort(function (a, b) { return a.to < b.to ? -1 : 1; });
  };
  return {
    date: dateKey_(dateVal),
    dateLabel: longDate_(dateVal),
    students: tidy(students),
    teachers: tidy(teachers)
  };
}

/**
 * The name tag dialog.
 *
 * Everybody on duty is in it already, because the script knows who they
 * are; the typing is for the people it does not know, which is the
 * parents coming round and anybody else she wants a tag for.
 */
function showNameTagDialog() {
  const next = nextTourDate_();
  const html =
    '<style>' + DIALOG_CSS_ +
    '.tags{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;}' +
    '.tag{border:1px solid #ccc;border-radius:4px;padding:8px 10px;text-align:center;' +
    'min-width:150px;font-family:"Times New Roman",Times,serif;}' +
    '.tag b{display:block;font-size:17px;font-weight:normal;}' +
    '.tag span{display:block;font-size:12px;color:#444;}' +
    '.tag a{font-family:inherit;font-size:11px;color:#a8322a;cursor:pointer;' +
    'text-decoration:underline;}' +
    '.two{display:flex;gap:8px;}.two>div{flex:1;}' +
    'input[type=text]{width:100%;box-sizing:border-box;}' +
    '</style>' +
    '<h2>Print name tags</h2>' +
    '<p class="sub">Eight to a page, two across and four down, centred, in Times, ' +
    'the same size as the sheet you make by hand. Everybody on duty is on it ' +
    'already: first name and grade. Add the parents coming round underneath.</p>' +
    '<label for="d">Tour date</label>' +
    '<input type="date" id="d" value="' +
    (next ? dateKey_(next) : nextToStaff_()) + '" onchange="look()">' +
    '<label class="opt"><input type="checkbox" id="duty" checked onchange="look()">' +
    '<span><b>A tag for everybody on duty that day.</b> Their first name and ' +
    'their grade, the way yours read.</span></label>' +

    '<div class="byhand">' +
    '<label><span class="step">1</span> Add a parent</label>' +
    '<div class="two"><div><label for="pf">First name</label>' +
    '<input type="text" id="pf"></div>' +
    '<div><label for="pl">Last name</label><input type="text" id="pl"></div></div>' +
    '<div class="two" style="margin-top:8px;"><div><label for="pc">Child\'s name</label>' +
    '<input type="text" id="pc" placeholder="Theo"></div>' +
    '<div><label for="pg">Grade</label><input type="text" id="pg" placeholder="6"></div>' +
    '</div>' +
    '<p class="sub" style="margin:6px 0 0;">The child goes on by their first name ' +
    'and the grade short, as "Theo, 6th": their last name is the parent\'s own, ' +
    'two lines above it. A year that is not a number, the 4s or K, prints just ' +
    'as you type it.</p>' +
    '<div style="margin-top:8px;">' +
    '<button class="ghost" onclick="addKid()">Another child for this parent</button>' +
    '<span class="muted" id="kids"></span></div>' +
    '<label class="opt"><input type="checkbox" id="pcur">' +
    '<span><b>Current LREI parent.</b> Ticked, the tag says so under their ' +
    'child\'s name. Unticked, it is just their name and their child.</span></label>' +
    '<div style="margin-top:10px;"><button onclick="addParent()">Add this parent</button>' +
    '</div></div>' +

    '<div class="byhand">' +
    '<label><span class="step">2</span> Add a student</label>' +
    '<p class="sub" style="margin:0 0 8px;">A visiting child, or anybody the tour ' +
    'date does not know about. <b>First names only on a student tag</b>, so a whole ' +
    'name typed here prints as the first name alone.</p>' +
    '<div class="two"><div><label for="sn">Name</label><input type="text" id="sn"></div>' +
    '<div><label for="sg">Grade</label><input type="text" id="sg" placeholder="6"></div>' +
    '</div>' +
    '<div style="margin-top:10px;"><button onclick="addStudent()">Add this student</button>' +
    '</div></div>' +

    '<div class="byhand">' +
    '<label><span class="step">3</span> Anybody else</label>' +
    '<p class="sub" style="margin:0 0 8px;">A teacher, a visitor, anyone. This one ' +
    'prints exactly what you type, both lines.</p>' +
    '<div class="two"><div><label for="xn">Name</label><input type="text" id="xn"></div>' +
    '<div><label for="xs">Underneath</label>' +
    '<input type="text" id="xs" placeholder="6th Grade"></div></div>' +
    '<div style="margin-top:10px;"><button class="ghost" onclick="addOther()">Add</button>' +
    '</div></div>' +

    '<div id="out"></div>' +
    '<div style="margin-top:12px;"><button id="go" onclick="make()">Make the tags</button>' +
    '</div><div id="done"></div>' +
    '<script>' + DIALOG_JS_ +
    'function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;");}' +
    'function val(id){var e=document.getElementById(id);return e?e.value:"";}' +
    'function fail(e){document.getElementById("done").innerHTML=' +
    '"<div class=\'warn\'><b>"+failText(e.message)+"</b></div>";}' +
    'window.__people=[];window.__kids=[];' +
    /* The children of the parent being typed, each put by before the
     * boxes are cleared for the next one. */
    'function kidsNow(){var out=[];' +
    'for(var i=0;i<window.__kids.length;i++){out.push(window.__kids[i]);}' +
    'if(val("pc")||val("pg")){out.push({name:val("pc"),grade:val("pg")});}' +
    'return out;}' +
    'function sayKids(){var k=window.__kids;' +
    'document.getElementById("kids").innerHTML=k.length?" so far: "+' +
    'k.map(function(x){return esc(x.name)+(x.grade?", "+esc(x.grade):"");})' +
    '.join("; "):"";}' +
    'function addKid(){var n=val("pc");' +
    'if(!n){alert("Type the child\'s name first, then add another.");return;}' +
    'window.__kids.push({name:n,grade:val("pg")});' +
    'document.getElementById("pc").value="";document.getElementById("pg").value="";' +
    'document.getElementById("pc").focus();sayKids();}' +
    'function addParent(){var f=val("pf"),l=val("pl");' +
    'if(!f&&!l){alert("Type the parent\'s name first.");return;}' +
    'window.__people.push({kind:"parent",first:f,last:l,children:kidsNow(),' +
    'current:document.getElementById("pcur").checked});' +
    'window.__kids=[];sayKids();' +
    'document.getElementById("pf").value="";document.getElementById("pl").value="";' +
    'document.getElementById("pc").value="";document.getElementById("pg").value="";' +
    'document.getElementById("pcur").checked=false;look();}' +
    'function addStudent(){var n=val("sn");' +
    'if(!n){alert("Type the student\'s name first.");return;}' +
    'window.__people.push({kind:"student",name:n,grade:val("sg")});' +
    'document.getElementById("sn").value="";document.getElementById("sg").value="";' +
    'look();}' +
    'function addOther(){var n=val("xn");' +
    'if(!n){alert("Type a name first.");return;}' +
    'window.__people.push({kind:"person",name:n,note:val("xs")});' +
    'document.getElementById("xn").value="";document.getElementById("xs").value="";' +
    'look();}' +
    'function drop(i){window.__people.splice(i,1);look();}' +
    'function look(){' +
    'google.script.run.withSuccessHandler(show).withFailureHandler(fail)' +
    '.api_nameTagPreview(val("d"),window.__people,' +
    'document.getElementById("duty").checked);}' +
    'function show(p){var t=p.tags||[];var h="";' +
    'if(!t.length){h="<p class=\'muted\'>Nobody yet. Tick the people on duty, or ' +
    'add a parent above.</p>";}else{' +
    'h="<div class=\'free\'><b>"+t.length+" tag"+(t.length===1?"":"s")+"</b>, "+' +
    'Math.ceil(t.length/p.perPage)+" page(s) of "+p.perPage+".' +
    ' The ones on duty come first.</div><div class=\'tags\'>";' +
    'var mine=t.length-(window.__people||[]).length;' +
    't.forEach(function(x,i){h+="<div class=\'tag\'><b>"+esc(x.top)+"</b>"+' +
    '(x.lines||[]).map(function(l){return "<span>"+esc(l)+"</span>";}).join("")+' +
    '(i>=mine?"<a onclick=\'drop("+(i-mine)+")\'>take off</a>":"")+"</div>";});' +
    'h+="</div>";}' +
    'document.getElementById("out").innerHTML=h;}' +
    'function make(){document.getElementById("go").disabled=true;' +
    'document.getElementById("done").innerHTML="<p class=\'muted\'>Making them...</p>";' +
    'google.script.run.withSuccessHandler(function(r){' +
    'document.getElementById("go").disabled=false;' +
    'document.getElementById("done").innerHTML="<div class=\'free\'><b>"+r.tags+' +
    '" tag(s) on "+r.pages+" page(s).</b><br><a href=\'"+r.url+"\' target=\'_blank\'>' +
    'Open "+esc(r.name)+"</a><br><span class=\'muted\'>Print it at 100%, no scaling, ' +
    'so the boxes land on the labels.</span></div>";})' +
    '.withFailureHandler(function(e){document.getElementById("go").disabled=false;' +
    'fail(e);})' +
    '.api_buildNameTags(val("d"),window.__people,' +
    'document.getElementById("duty").checked);}' +
    'look();' +
    '<\/script>';
  dialog_(html, 'Name Tags', 640, 640);
}

/**
 * Everything to do with testing, on its own, where nothing can reach a
 * child by accident. Send Emails Now is the real thing and only the real
 * thing; this is where she reads what it would say.
 */
function showTestEmailDialog() {
  const next = nextTourDate_();
  const html =
    '<style>' + DIALOG_CSS_ + '</style>' +
    '<h2>Test emails</h2>' +
    '<p class="sub"><b>Nothing here can reach a student or a teacher.</b> Every ' +
    'message goes to you and nowhere else, whichever button you press.</p>' +
    '<label for="d">Tour date</label>' +
    '<input type="date" id="d" value="' + (next ? dateKey_(next) : nextWednesday()) + '">' +
    '<div class="panel" style="margin-top:14px;">' +
    '<b>The whole postbag</b>' +
    '<p class="sub" style="margin:4px 0 8px;">Every email that day would send, ' +
    'students and teachers together, one per person.</p>' +
    /* The two sends, named for where they sit against the tour rather
      * than for a weekday: a Tuesday tour's first send is on the Monday. */
    '<button onclick="wholeDay(\'before\')">Every email the day before</button>' +
    '<button onclick="wholeDay(\'of\')">Every email on the morning</button>' +
    '</div>' +
    '<div class="panel" style="margin-top:10px;">' +
    '<b>One of each kind</b>' +
    '<p class="sub" style="margin:4px 0 8px;">An example of every job rather than ' +
    'one per person, for both days at once. Fewer to read.</p>' +
    '<button class="ghost" onclick="sample(\'students\')">Students</button>' +
    '<button class="ghost" onclick="sample(\'teachers\')">Teachers and advisors</button>' +
    '</div><div id="out"></div>' +
    '<script>' + DIALOG_JS_ +
    'function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;");}' +
    'function busy(m){document.getElementById("out").innerHTML="<p class=\'muted\'>"+m+"</p>";}' +
    'function fail(e){document.getElementById("out").innerHTML=' +
    '"<div class=\'warn\'><b>"+failText(e.message)+"</b></div>";}' +
    'function wholeDay(day){busy("Sending them all to you...");' +
    'google.script.run.withSuccessHandler(done).withFailureHandler(fail)' +
    '.api_sendEveryEmail(document.getElementById("d").value,day);}' +
    'function sample(which){busy("Sending you one of each...");' +
    'google.script.run.withSuccessHandler(done).withFailureHandler(fail)' +
    '.api_sendEmails(which,document.getElementById("d").value,true);}' +
    'function done(r){var h="<div class=\'free\'>";' +
    'if(r.combined){h+="<b>The whole postbag"+(r.day?" for "+esc(r.day):"")+".</b> "+' +
    'r.total+" email(s) came to you and nowhere else"+' +
    '(r.testDays&&r.testDays.length?", covering "+esc(r.testDays.join(" and ")):"")+".";' +
    'if(r.lines&&r.lines.length){h+="<ul><li>"+r.lines.map(esc).join("</li><li>")+"</li></ul>";}' +
    'if(!r.total){h+="<br>Nothing was staffed for that date.";}}' +
    'else{h+="<b>One of each kind</b>, to you"+(r.testDays&&r.testDays.length?' +
    '", for "+esc(r.testDays.join(" and ")):"")+".";' +
    'if(r.note){h+="<br>"+esc(r.note);}' +
    'else if(r.sent!=null){h+="<br>"+r.sent+" student email(s).";}' +
    'else{h+="<br>"+r.advisorsSent+" advisor, "+r.teachersSent+" class teacher"+' +
    '(r.adviseeSent?", "+r.adviseeSent+" of those with an advisee in it":"")+' +
    '(r.landingSent?", "+r.landingSent+" receiving class":"")+' +
    '(r.hostsSent?", "+r.hostsSent+" host teacher":"")+".";}}' +
    'h+="</div>";' +
    'if(r.skipped&&r.skipped.length){h+="<div class=\'warn\'><b>No Student Email on ' +
    'file, so nothing was written for:</b><br>"+esc(r.skipped.join(", "))+"</div>";}' +
    'if(r.needsYou&&r.needsYou.length){h+="<div class=\'warn\'><b>Needs you</b><ul>"+' +
    'r.needsYou.map(function(w){return "<li>"+esc(w)+"</li>";}).join("")+"</ul></div>";}' +
    'if(r.roster){h+="<div class=\'free\'><b>Who is on duty</b><br><a href=\'"+' +
    'r.roster.url+"\' target=\'_blank\'>"+esc(r.roster.name)+"</a></div>";}' +
    'document.getElementById("out").innerHTML=h;}' +
    '<\/script>';
  dialog_(html, 'Test Emails', 620, 620);
}

/**
 * The real send, and nothing else.
 *
 * She sent a tour's emails to thirty children by accident, off a tick
 * box that was ticked by default and easy to miss. So this one does not
 * send anything until it has shown her, by name and address, exactly who
 * is about to hear from it and she has said yes to that list. Testing
 * lives in its own command where nothing can escape.
 */
function showEmailDialog() {
  const next = nextTourDate_();
  const html =
    '<style>' + DIALOG_CSS_ + '</style>' +
    '<h2>Send emails now</h2>' +
    '<div class="warn" style="margin-bottom:10px;"><b>These go to real students and ' +
    'real teachers.</b> They also go out on their own on the schedule, so this is ' +
    'only for sending early. To read what they say, use <b>Test Emails</b> instead.</div>' +
    '<label for="d">Tour date</label>' +
    '<input type="date" id="d" value="' + (next ? dateKey_(next) : nextWednesday()) + '">' +
    '<div style="margin-top:12px;"><button id="look" onclick="look()">' +
    'Show me who would get these</button></div>' +
    '<div id="who"></div><div id="out"></div>' +
    '<script>' + DIALOG_JS_ +
    'function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;");}' +
    'function fail(e){document.getElementById("look").disabled=false;' +
    'document.getElementById("out").innerHTML=' +
    '"<div class=\'warn\'><b>"+failText(e.message)+"</b></div>";}' +
    'function look(){document.getElementById("look").disabled=true;' +
    'document.getElementById("out").innerHTML="";' +
    'document.getElementById("who").innerHTML="<p class=\'muted\'>Working it out. ' +
    'Nothing is being sent.</p>";' +
    'google.script.run.withSuccessHandler(show).withFailureHandler(fail)' +
    '.api_whoWouldGet(document.getElementById("d").value);}' +
    'function listOf(rows){return "<div class=\'panel\' style=\'max-height:150px;' +
    'overflow:auto;\'>"+rows.map(function(r){return "<div>"+esc(r.to)+' +
    '" <span class=\'muted\'>"+esc(r.subject)+"</span></div>";}).join("")+"</div>";}' +
    'function show(p){document.getElementById("look").disabled=false;' +
    'window.__p=p;' +
    'if(p.note){document.getElementById("who").innerHTML=' +
    '"<div class=\'warn\'><b>"+esc(p.note)+"</b></div>";return;}' +
    'var h="<div class=\'out\'><h3>"+esc(p.dateLabel)+"</h3>";' +
    'h+="<h4>"+p.students.length+" to students</h4>"+listOf(p.students);' +
    'h+="<h4>"+p.teachers.length+" to teachers and advisors</h4>"+listOf(p.teachers);' +
    'h+="</div>";' +
    'h+="<label class=\'opt\'><input type=\'checkbox\' id=\'sure\' onchange=\'gate()\'>' +
    '<span><b>Yes. Send these now, to the people listed above.</b></span></label>";' +
    'h+="<div style=\'margin-top:10px;\'>' +
    '<button id=\'bs\' onclick=\'go(&quot;students&quot;)\' disabled>Send the ' +
    '"+p.students.length+" student email(s)</button>' +
    '<button id=\'bt\' onclick=\'go(&quot;teachers&quot;)\' disabled>Send the ' +
    '"+p.teachers.length+" teacher email(s)</button></div>";' +
    'document.getElementById("who").innerHTML=h;}' +
    'function gate(){var on=document.getElementById("sure").checked;' +
    'document.getElementById("bs").disabled=!on;' +
    'document.getElementById("bt").disabled=!on;}' +
    'function go(which){var b=document.getElementById("sure");' +
    'if(!b||!b.checked){return;}' +
    'document.getElementById("bs").disabled=true;' +
    'document.getElementById("bt").disabled=true;' +
    'document.getElementById("out").innerHTML="<p class=\'muted\'>Sending for real...</p>";' +
    'google.script.run.withSuccessHandler(done).withFailureHandler(fail)' +
    '.api_sendEmails(which,document.getElementById("d").value,false);}' +
    'function done(r){var h="<div class=\'free\'><b>Sent.</b> ";' +
    'if(r.note){h+=esc(r.note);}' +
    'else if(r.sent!=null){h+=r.sent+" student email(s) went out for "+esc(r.date)+".";}' +
    'else{h+=r.advisorsSent+" advisor, "+r.teachersSent+" class teacher"+' +
    '(r.adviseeSent?", "+r.adviseeSent+" of those with an advisee in it":"")+' +
    '(r.landingSent?", "+r.landingSent+" receiving class":"")+' +
    '(r.hostsSent?", "+r.hostsSent+" host teacher":"")+" for "+esc(r.date)+".";}' +
    'h+="</div>";' +
    'if(r.skipped&&r.skipped.length){h+="<div class=\'warn\'><b>No Student Email on ' +
    'file, so not sent:</b><br>"+esc(r.skipped.join(", "))+"</div>";}' +
    'if(r.needsYou&&r.needsYou.length){h+="<div class=\'warn\'><b>Needs you - nobody ' +
    'was emailed for these</b><ul>"+r.needsYou.map(function(w){' +
    'return "<li>"+esc(w)+"</li>";}).join("")+"</ul></div>";}' +
    'if(r.roster){h+="<div class=\'free\'><b>Who is on duty</b><br><a href=\'"+' +
    'r.roster.url+"\' target=\'_blank\'>"+esc(r.roster.name)+"</a></div>";}' +
    'document.getElementById("out").innerHTML=h;}' +
    '<\/script>';
  dialog_(html, 'Send Emails Now', 620, 640);
}

/* ---------- what the dialogs call ---------- */

function showRouteSheetDialog() {
  const next = nextTourDate_();
  const html =
    '<style>' + DIALOG_CSS_ + '</style>' +
    '<h2>Print tour routes</h2>' +
    '<p class="sub">One page per tour guide, in route order - route 1, route 1, route 2, ' +
    'route 2 - so the stack comes off the printer ready to hand out. Opens as a Google ' +
    'Doc you can edit before printing.</p>' +
    '<label for="d">Tour date</label>' +
    '<input type="date" id="d" value="' + (next ? dateKey_(next) : nextWednesday()) + '">' +
    '<div style="margin-top:14px;"><button id="go" onclick="make()">Build the document</button></div>' +
    '<div id="out"></div>' +
    '<script>' + DIALOG_JS_ +
    'function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;");}' +
    'function make(){document.getElementById("go").disabled=true;' +
    'document.getElementById("out").innerHTML="<p class=\'muted\'>Building...</p>";' +
    'google.script.run.withSuccessHandler(function(r){' +
    'document.getElementById("go").disabled=false;' +
    'document.getElementById("out").innerHTML="<div class=\'free\'><b>"+r.pages+' +
    '" sheet(s) ready, one per guide.</b><br><a href=\'"+r.url+"\' target=\'_blank\'>Open "+esc(r.name)+' +
    '"</a><br><span class=\'muted\'>It is in your Drive. File &rsaquo; Print when you are happy with it.</span></div>"' +
    '+((r.problems&&r.problems.length)?"<div class=\'warn\'><b>A hand-off did not ' +
    'take</b><ul><li>"+r.problems.map(esc).join("</li><li>")+"</li></ul></div>":"");})' +
    '.withFailureHandler(function(e){document.getElementById("go").disabled=false;' +
    'document.getElementById("out").innerHTML="<div class=\'warn\'><b>"+failText(e.message)+"</b></div>";})' +
    '.api_buildRouteSheets(document.getElementById("d").value);}' +
    '<\/script>';
  dialog_(html, 'Print Tour Routes', 600, 460);
}

/* =========================================================
 * WHEN TO SEND THEM
 *
 * The letter asks the family to telephone her. A letter that lands
 * while she is in three meetings back to back is a telephone call she
 * cannot take, so the send can wait for a gap in her own calendar.
 *
 * Nothing here decides anything on its own: it reads her calendar,
 * suggests a few times with the reason for each, and sends when she
 * picks one. Her calendar is read, never written to.
 * ========================================================= */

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

/* =========================================================
 * PASTING APPLICANTS IN
 *
 * A block copied out of Ravenna, dropped in a box, and sorted: each
 * child onto the processed tab for their division, their parents into
 * the parent columns, and the familiar names used rather than the ones
 * on the birth certificate.
 *
 * The sorting itself is parseApplicants_, which the scheduling dialog
 * uses too. What is here is the rest of it: working out which tab each
 * child belongs on, showing her the whole lot before any of it lands,
 * and writing them where they go.
 * ========================================================= */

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

function showWriteDialog() {
  const html =
    '<style>' + DIALOG_CSS_ + '</style>' +
    '<h2>Write an email</h2>' +
    '<p class="sub">Pick who it goes to, type it, and it opens in Gmail with everything ' +
    'filled in for you to read over and send. Nothing is sent from here.</p>' +
    '<label for="kind">Who it goes to</label>' +
    '<select id="kind" onchange="load()">' +
    '<option value="">Choose...</option>' +
    '<option value="teachers">Teachers</option>' +
    '<option value="students">Ambassadors</option>' +
    '<option value="both">Ambassadors and their parents</option>' +
    '<option value="parents">Parents only</option>' +
    '</select>' +
    '<div id="who"></div>' +
    '<div id="out"></div>' +
    '<script>' + DIALOG_JS_ +
    'function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;");}' +
    'function fail(e){document.getElementById("out").innerHTML=' +
    '"<div class=\'warn\'><b>"+failText(e.message)+"</b></div>";}' +
    'function load(){var k=document.getElementById("kind").value;' +
    'document.getElementById("out").innerHTML="";' +
    'if(!k){document.getElementById("who").innerHTML="";return;}' +
    'document.getElementById("who").innerHTML="<p class=\'muted\'>Loading...</p>";' +
    'google.script.run.withSuccessHandler(show).withFailureHandler(fail).api_emailPeople(k);}' +
    'function show(p){window.__kind=p.kind;' +
    'var h="<label>"+esc(p.label)+" <span class=\'muted\'>("+p.people.length+")</span></label>";' +
    'h+="<div style=\'margin-bottom:6px;\'><button class=\'ghost\' onclick=\'tickAll(true)\'>Tick all</button>' +
    '<button class=\'ghost\' onclick=\'tickAll(false)\'>Untick all</button>' +
    '<button class=\'ghost\' onclick=\'onlyActive()\'>Active only</button></div>";' +
    'h+="<div class=\'panel\' style=\'max-height:220px;overflow:auto;\'>";' +
    'p.people.forEach(function(x){' +
    'h+="<label><input type=\'checkbox\' class=\'who\' value=\'"+esc(x.id)+"\'"+' +
    '(x.active===false?" data-idle=\'1\'":"")+"> "+esc(x.label)+' +
    '"<span class=\'muted\'> "+esc(x.sub)+"</span></label>";});' +
    'h+="</div>";' +
    'h+="<label for=\'subj\'>Subject</label><input id=\'subj\' type=\'text\' ' +
    'style=\'width:100%;font:inherit;padding:6px;border:1px solid #bbb;border-radius:4px;\'>";' +
    'h+="<label for=\'body\'>Message</label><textarea id=\'body\' rows=\'8\' ' +
    'style=\'width:100%;font:inherit;padding:6px;border:1px solid #bbb;border-radius:4px;\'></textarea>";' +
    'h+="<label class=\'opt\'><input type=\'checkbox\' id=\'bcc\' checked><span>' +
    '<b>Everyone in Bcc.</b> They cannot see each other\'s addresses. Untick to put them ' +
    'all in the To line.</span></label>";' +
    'h+="<div style=\'margin-top:12px;\'><button onclick=\'make()\'>Open it in Gmail</button></div>";' +
    'document.getElementById("who").innerHTML=h;}' +
    'function howNow(){var r=document.querySelectorAll("input[name=how]");' +
    'for(var i=0;i<r.length;i++){if(r[i].checked){return r[i].value;}}return "draft";}' +
    'function howChanged(){var d=howNow()==="draft";armed=0;' +
    'document.getElementById("testWrap").style.display=d?"none":"flex";' +
    'document.getElementById("go").innerHTML=d?"Put them in my Drafts":"Send them";' +
    'document.getElementById("out").innerHTML="";}' +
    'function tickAll(on){var b=document.querySelectorAll("input.who");' +
    'for(var i=0;i<b.length;i++){b[i].checked=on;}}' +
    'function onlyActive(){var b=document.querySelectorAll("input.who");' +
    'for(var i=0;i<b.length;i++){b[i].checked=!b[i].getAttribute("data-idle");}}' +
    'function make(){var ids=[],b=document.querySelectorAll("input.who");' +
    'for(var i=0;i<b.length;i++){if(b[i].checked){ids.push(b[i].value);}}' +
    'document.getElementById("out").innerHTML="<p class=\'muted\'>Getting it ready...</p>";' +
    'google.script.run.withSuccessHandler(function(r){' +
    'var h="<div class=\'free\'><b>Ready.</b> "+r.people+" person/people, "+' +
    'r.addresses+" address(es), in "+(r.bcc?"Bcc":"To")+".";' +
    'if(!r.tooLong){h+="<br><a href=\'"+r.url+"\' target=\'_blank\'>Open it in Gmail</a>' +
    '<br><span class=\'muted\'>It opens with everything filled in. Read it over and ' +
    'send it yourself.</span>";}' +
    'else{h+="<br><span class=\'muted\'>Too many addresses to carry in a link, so copy ' +
    'them across:</span>";}' +
    'h+="<br><br><b>The addresses</b><br><textarea rows=\'3\' readonly ' +
    'style=\'width:100%;font:inherit;padding:6px;\' onclick=\'this.select()\'>"+' +
    'esc(r.list)+"</textarea></div>";' +
    'if(r.noAddress&&r.noAddress.length){h+="<div class=\'warn\'><b>No address on file, ' +
    'so left out:</b><br>"+esc(r.noAddress.join(", "))+"</div>";}' +
    'document.getElementById("out").innerHTML=h;}).withFailureHandler(fail)' +
    '.api_composeEmail(window.__kind,ids,document.getElementById("subj").value,' +
    'document.getElementById("body").value,document.getElementById("bcc").checked);}' +
    '<\/script>';
  dialog_(html, 'Write an Email', 640, 680);
}

function showConfirmDialog() {
  const next = nextTourDate_();
  const html =
    '<style>' + DIALOG_CSS_ + '</style>' +
    '<h2>Confirm a tour afterwards</h2>' +
    '<p class="sub">Tick whoever turned up and did their job. Anyone left unticked is ' +
    'recorded as not having worked, so their count stays where it was.</p>' +
    '<label for="d">Tour date</label>' +
    '<input type="date" id="d" value="' + (next ? dateKey_(next) : nextWednesday()) + '">' +
    '<div style="margin-top:12px;"><button id="load" onclick="load()">Load that tour</button></div>' +
    '<div id="out"></div>' +
    '<script>' + DIALOG_JS_ +
    'function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;");}' +
    'function load(){document.getElementById("load").disabled=true;' +
    'document.getElementById("out").innerHTML="<p class=\'muted\'>Loading...</p>";' +
    'google.script.run.withSuccessHandler(show).withFailureHandler(fail)' +
    '.api_loadConfirm(document.getElementById("d").value);}' +
    'function fail(e){document.getElementById("load").disabled=false;' +
    'document.getElementById("out").innerHTML="<div class=\'warn\'><b>"+failText(e.message)+"</b></div>";}' +
    'function show(p){document.getElementById("load").disabled=false;window.__rows=p.rows;' +
    'var h="<div class=\'out\'><h3>"+esc(p.dateLabel)+"</h3><div class=\'panel\'>";' +
    'p.rows.forEach(function(r,i){' +
    'var on=p.fresh?true:r.showed!=="No";' +
    'h+="<label><input type=\'checkbox\' class=\'did\' value=\'"+i+"\'"+(on?" checked":"")+"> "+' +
    'esc(r.name)+" <span class=\'muted\'>"+esc(r.job)+(r.visitor?" - "+esc(r.visitor):"")+' +
    '"</span></label>";});' +
    'h+="</div></div>";' +
    'h+="<label class=\'opt\'><input type=\'checkbox\' id=\'cancelled\'>' +
    '<span><b>The tour did not happen.</b> Everyone is recorded as not having worked, ' +
    'whatever is ticked above.</span></label>";' +
    'h+="<div style=\'margin-top:12px;\'><button onclick=\'save()\'>Save</button>' +
    '<button class=\'ghost\' onclick=\'tickAll(true)\'>Tick all</button>' +
    '<button class=\'ghost\' onclick=\'tickAll(false)\'>Untick all</button></div>";' +
    'document.getElementById("out").innerHTML=h;}' +
    'function howNow(){var r=document.querySelectorAll("input[name=how]");' +
    'for(var i=0;i<r.length;i++){if(r[i].checked){return r[i].value;}}return "draft";}' +
    'function howChanged(){var d=howNow()==="draft";armed=0;' +
    'document.getElementById("testWrap").style.display=d?"none":"flex";' +
    'document.getElementById("go").innerHTML=d?"Put them in my Drafts":"Send them";' +
    'document.getElementById("out").innerHTML="";}' +
    'function tickAll(on){var b=document.querySelectorAll("input.did");' +
    'for(var i=0;i<b.length;i++){b[i].checked=on;}}' +
    'function save(){var out=[],b=document.querySelectorAll("input.did");' +
    'for(var i=0;i<b.length;i++){if(b[i].checked){out.push(window.__rows[Number(b[i].value)].row);}}' +
    'document.getElementById("out").innerHTML="<p class=\'muted\'>Saving...</p>";' +
    'google.script.run.withSuccessHandler(function(r){' +
    'document.getElementById("out").innerHTML="<div class=\'free\'><b>Saved.</b> "+' +
    '(r.happened?r.showed+" worked, "+r.missed+" did not.":"Tour recorded as not having ' +
    'happened - "+r.missed+" row(s) marked.")+"<br>The counts on the Ambassadors sheet ' +
    'are up to date.</div>";}).withFailureHandler(fail)' +
    '.api_saveConfirm(document.getElementById("d").value,out,' +
    '!document.getElementById("cancelled").checked);}' +
    '<\/script>';
  dialog_(html, 'Confirm a Tour', 620, 620);
}

function showLockerSlipDialog() {
  const next = nextTourDate_();
  const html =
    '<style>' + DIALOG_CSS_ + '</style>' +
    '<h2>Print locker slips</h2>' +
    '<p class="sub">One slip per ambassador, saying what their email says. Opens as a ' +
    'Google Doc - print it, then cut along the boxes. The 5th grade class-visit buddies ' +
    'are not included; you tell them in person.</p>' +
    '<label for="d">Tour date</label>' +
    '<input type="date" id="d" value="' + (next ? dateKey_(next) : nextWednesday()) + '">' +
    '<div style="margin-top:14px;"><button id="go" onclick="make()">Build the document</button></div>' +
    '<div id="out"></div>' +
    '<script>' + DIALOG_JS_ +
    'function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;");}' +
    'function make(){document.getElementById("go").disabled=true;' +
    'document.getElementById("out").innerHTML="<p class=\'muted\'>Building...</p>";' +
    'google.script.run.withSuccessHandler(function(r){' +
    'document.getElementById("go").disabled=false;' +
    'document.getElementById("out").innerHTML="<div class=\'free\'><b>"+r.slips+' +
    '" slip(s) ready.</b><br><a href=\'"+r.url+"\' target=\'_blank\'>Open "+esc(r.name)+' +
    '"</a><br><span class=\'muted\'>It is in your Drive. File &rsaquo; Print, then cut.</span></div>";})' +
    '.withFailureHandler(function(e){document.getElementById("go").disabled=false;' +
    'document.getElementById("out").innerHTML="<div class=\'warn\'><b>"+failText(e.message)+"</b></div>";})' +
    '.api_buildLockerSlips(document.getElementById("d").value);}' +
    '<\/script>';
  dialog_(html, 'Print Locker Slips', 600, 460);
}

/**
 * The roster, on demand.
 *
 * It goes out with every send already, but that is an email and the
 * morning wants it on paper: one line per ambassador, with a box for
 * their name tag and a box for a guide's route sheet, to tick off as she
 * hands them out, and every family's class visit underneath.
 */
function showRosterDialog() {
  const next = nextTourDate_();
  const html =
    '<style>' + DIALOG_CSS_ + '</style>' +
    '<h2>Print the tour roster</h2>' +
    '<p class="sub">Everybody on duty, one line each, with a box to tick as you ' +
    'hand out their name tag and, for a guide, their route sheet. The class ' +
    'visits are underneath it, one line per visiting family. Opens as a Google ' +
    'Doc.</p>' +
    '<label for="d">Tour date</label>' +
    '<input type="date" id="d" value="' + (next ? dateKey_(next) : nextWednesday()) + '">' +
    '<div style="margin-top:14px;"><button id="go" onclick="make()">Build the document</button></div>' +
    '<div id="out"></div>' +
    '<script>' + DIALOG_JS_ +
    'function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;");}' +
    'function make(){document.getElementById("go").disabled=true;' +
    'document.getElementById("out").innerHTML="<p class=\'muted\'>Building...</p>";' +
    'google.script.run.withSuccessHandler(function(r){' +
    'document.getElementById("go").disabled=false;' +
    'document.getElementById("out").innerHTML="<div class=\'free\'><b>"+r.rows+' +
    '" ambassador(s) on it.</b> "+r.tags+" name tag(s) and "+r.sheets+' +
    '" route sheet(s) to hand out"+(r.visits?", and "+r.visits+" class visit(s)":"")+' +
    '".<br><a href=\'"+r.url+"\' target=\'_blank\'>Open "+esc(r.name)+' +
    '"</a><br><span class=\'muted\'>It is in your Drive. File &rsaquo; Print.</span></div>";})' +
    '.withFailureHandler(function(e){document.getElementById("go").disabled=false;' +
    'document.getElementById("out").innerHTML="<div class=\'warn\'><b>"+failText(e.message)+"</b></div>";})' +
    '.api_buildTourRoster(document.getElementById("d").value);}' +
    '<\/script>';
  dialog_(html, 'Print the Tour Roster', 600, 470);
}

/**
 * Change who is working a tour that is already staffed.
 *
 * The whole roster for the day, each person shown with everybody who is
 * free to take their place. The swap is written to the Tour Tracker, and
 * every email is built from the tracker, so the emails follow it.
 */
function showSwapDialog() {
  const next = nextTourDate_();
  const html =
    '<style>' + DIALOG_CSS_ + '</style>' +
    '<h2>Change who is working</h2>' +
    '<p class="sub">Everyone on the tour, and next to each of them everybody who is ' +
    'free to take their place. Pick a name, or pick <i>nobody</i> to take a guide off ' +
    'and let the other one walk the family alone, then press Save. It goes straight ' +
    'onto the Tour Tracker, and every email, route sheet and locker slip is built ' +
    'from the tracker, so they all follow it.</p>' +
    '<label for="d">Tour date</label>' +
    '<input type="date" id="d" value="' + (next ? dateKey_(next) : nextWednesday()) + '">' +
    '<div style="margin-top:12px;"><button id="load" onclick="load()">Load that tour</button></div>' +
    '<div id="msg"></div>' +
    '<div id="out"></div>' +
    '<script>' + DIALOG_JS_ +
    'var PASSOFF="' + JOBS.PASSOFF + '";' +
    'function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;");}' +
    'function load(){document.getElementById("load").disabled=true;' +
    'document.getElementById("out").innerHTML="<p class=\'muted\'>Loading...</p>";' +
    'google.script.run.withSuccessHandler(show).withFailureHandler(fail)' +
    '.api_swapList(document.getElementById("d").value);}' +
    'function fail(e){document.getElementById("load").disabled=false;' +
    'document.getElementById("msg").innerHTML="<div class=\'warn\'><b>"+failText(e.message)+"</b></div>";' +
    'document.getElementById("out").innerHTML="";}' +
    'function show(p){document.getElementById("load").disabled=false;window.__rows=p.rows;' +
    'var h="<div class=\'out\'><h3>"+esc(p.dateLabel)+"</h3>";' +
    'p.rows.forEach(function(r,i){' +
    'h+="<div class=\'panel\'><b>"+esc(r.name)+"</b> <span class=\'muted\'>"+esc(r.job)+' +
    '(r.visitor?" for "+esc(r.visitor):"")+(r.route?", route "+esc(r.route):"")+' +
    '(r.alongside?"<br>working with "+esc(r.alongside):"")+"</span><br>";' +
    'if(!r.candidates.length&&!r.canDrop){h+="<span class=\'muted\'>nobody else is ' +
    'free that day</span>";}' +
    'else{h+="<select id=\'s"+i+"\'><option value=\'\'>leave as is</option>";' +
    'if(r.canDrop){h+="<option value=\'-\'>"+(r.job===PASSOFF?' +
    '"no hand-off: back to their own guide":' +
    '"nobody: "+esc(r.soloIf)+" takes this family alone"+' +
    '(r.soloOk?"":" (not marked Can Solo)"))+"</option>";}' +
    'r.candidates.forEach(function(c,j){h+="<option value=\'"+j+"\'>"+esc(c.name)+' +
    '" ("+esc(c.note)+")"+(c.busy?" - already "+esc(c.busy):"")+' +
    '"</option>";});' +
    'h+="</select> <button onclick=\'swap("+i+")\'>Save</button>";}' +
    'h+="</div>";});' +
    /* The other direction: a family walking with one guide, and a place
     * to put a second one back. */
    'window.__short=p.short||[];' +
    '(p.short||[]).forEach(function(s,i){' +
    'h+="<div class=\'panel\'><b>"+esc(s.visitor)+"</b> <span class=\'muted\'>is ' +
    'walking with "+esc(s.have)+" alone</span><br>";' +
    'if(!s.candidates.length){h+="<span class=\'muted\'>nobody else could walk ' +
    'with them</span>";}' +
    'else{h+="<select id=\'a"+i+"\'><option value=\'\'>leave them alone</option>";' +
    's.candidates.forEach(function(c,j){h+="<option value=\'"+j+"\'>add "+esc(c.name)+' +
    '" ("+esc(c.note)+")"+(c.busy?" - already "+esc(c.busy):"")+' +
    '"</option>";});' +
    'h+="</select> <button onclick=\'addOne("+i+")\'>Save</button>";}' +
    'h+="</div>";});' +
    'h+="</div>";document.getElementById("out").innerHTML=h;}' +
    'function addOne(i){var s=window.__short[i];' +
    'var sel=document.getElementById("a"+i);if(!sel||!sel.value){return;}' +
    'document.getElementById("msg").innerHTML="<p class=\'muted\'>Saving...</p>";' +
    'google.script.run.withSuccessHandler(done).withFailureHandler(fail)' +
    '.api_addGuide(document.getElementById("d").value,s.visitor,' +
    's.candidates[Number(sel.value)].name);}' +
    'function swap(i){var r=window.__rows[i];' +
    'var sel=document.getElementById("s"+i);if(!sel||!sel.value){return;}' +
    'document.getElementById("msg").innerHTML="<p class=\'muted\'>Saving...</p>";' +
    'if(sel.value==="-"){google.script.run.withSuccessHandler(done).withFailureHandler(fail)' +
    '.api_dropAmbassador(document.getElementById("d").value,r.row);return;}' +
    'var name=r.candidates[Number(sel.value)].name;' +
    'google.script.run.withSuccessHandler(done).withFailureHandler(fail)' +
    '.api_swapAmbassador(document.getElementById("d").value,r.row,name);}' +
    'function done(res){if(res.calledOff){' +
    'document.getElementById("msg").innerHTML="<div class=\'free\'><b>Hand-off ' +
    'called off.</b> "+esc(res.visitor)+" goes with "+' +
    '(res.backWith?esc(res.backWith):"their own guide")+" again, and "+esc(res.from)+' +
    '" is off the tour.</div>";load();return;}' +
    'var h="<div class=\'free\'>"+(res.added?"<b>"+esc(res.to)+"</b> is walking "+' +
    'esc(res.visitor)+" with "+esc(res.from)+" now":' +
    '(res.to?"<b>"+esc(res.to)+' +
    '"</b> is now "+esc(res.job)+(res.visitor?" for "+esc(res.visitor):"")+' +
    '", in place of "+esc(res.from):"<b>"+esc(res.from)+"</b> is off"+' +
    '(res.visitor?" "+esc(res.visitor)+"\'s tour":"")+", and "+esc(res.solo)+' +
    '" is walking them alone"))+". The counts are up to date.";' +
    'if(res.problems&&res.problems.length){h+="<br><b>Worth a look:</b> "+' +
    'esc(res.problems.join("; "));}' +
    'h+="</div>";document.getElementById("msg").innerHTML=h;load();}' +
    '<\/script>';
  dialog_(html, 'Change Who Is Working', 640, 640);
}

/* =========================================================
 * Finding a time to see somebody
 *
 * Nothing to do with tours. She picks a day and an hour, ticks whoever
 * she wants to see, and is told what each of them would be walking out
 * of and who teaches it.
 * ========================================================= */

/** Everyone she could ask to a meeting, least busy first is no use here: by name. */
function api_meetingPeople() {
  clearReadCache_();
  return {
    rows: ambassadors_().filter(function (a) { return a.active; })
      .sort(function (a, b) { return a.name < b.name ? -1 : 1; })
      .map(function (a) {
        return {
          name: a.name,
          note: [a.grade ? 'grade ' + a.grade : '', a.pod, a.split ? 'split ' + a.split : '',
            a.advisor ? 'advisor ' + a.advisor : ''].filter(Boolean).join(', '),
          ready: !!((a.pod || a.split) && a.grade)
        };
      })
  };
}

/**
 * What each of them is in between two times on a day, and who teaches it.
 *
 * The same reading of the schedule the tour emails use, so a split group
 * is followed properly rather than the homeroom being assumed.
 */
function meetingCheck_(dateVal, fromMin, toMin, names) {
  const want = {};
  (names || []).forEach(function (n) { if (trim_(n)) want[norm_(n)] = true; });
  const all = ambassadors_().filter(function (a) {
    if (!a.active) return false;
    return Object.keys(want).length ? !!want[norm_(a.name)] : true;
  });

  return all.map(function (a) {
    if (!a.pod && !a.split) {
      return { name: a.name, grade: a.grade, advisor: a.advisor,
        problem: 'no Homeroom or Split on the Ambassadors sheet, so their day cannot be read',
        blocks: [] };
    }
    const blocks = classesMissed_(a.pod, a.split, a.grade, dateVal, fromMin, toMin, true);
    return {
      name: a.name,
      grade: a.grade,
      advisor: a.advisor,
      problem: blocks.length ? '' : 'nothing on the schedule at that time',
      blocks: blocks.map(function (b) {
        const named = b.teachers.map(function (t) { return t.name; });
        return {
          what: classLabel_(b.what) || b.what,
          raw: b.what,
          start: b.start,
          end: b.end,
          free: !!b.free,
          teacher: named.length ? named.join(' and ')
            : (b.unresolved.length ? b.unresolved.join('/') + ' (not on the Teachers sheet)' : ''),
          needsYou: !!b.needsYou
        };
      })
    };
  });
}

function api_meetingCheck(dateStr, fromTime, toTime, names) {
  clearReadCache_();
  const dateVal = toDate_(dateStr);
  if (!dateVal) throw new Error('Pick a day first.');
  const fromMin = toMinutes_(fromTime);
  const toMin = toMinutes_(toTime);
  if (fromMin == null || toMin == null) throw new Error('Fill in both times.');
  if (toMin <= fromMin) throw new Error('The finish time has to be after the start time.');
  const day = WEEKDAYS_[dateVal.getDay()];
  if (SCHEDULE_DAYS_.indexOf(day) === -1) {
    throw new Error(longDate_(dateVal) + ' is a ' + day + ', and the schedule only covers ' +
      SCHEDULE_DAYS_.join(', ') + '.');
  }
  return {
    date: dateKey_(dateVal),
    dateLabel: longDate_(dateVal),
    window: timeLabel_(fromMin) + ' - ' + timeLabel_(toMin),
    rows: meetingCheck_(dateVal, fromMin, toMin, names)
  };
}

/** The same answer as a Google Doc, for printing or forwarding. */
function buildMeetingDoc(dateStr, fromTime, toTime, names) {
  const p = api_meetingCheck(dateStr, fromTime, toTime, names);
  const title = 'Who is where - ' + p.dateLabel + ', ' + p.window;
  const doc = DocumentApp.create(title);
  const body = doc.getBody();
  body.clear();
  body.appendParagraph(title).setHeading(DocumentApp.ParagraphHeading.HEADING1);
  dropBlankTop_(body);
  body.appendParagraph(p.rows.length + ' student(s).');

  const table = [['Student', 'In', 'Teacher', 'When']];
  p.rows.forEach(function (r) {
    if (!r.blocks.length) {
      table.push([r.name, r.problem || 'nothing on the schedule', '', '']);
      return;
    }
    r.blocks.forEach(function (b, i) {
      table.push([i ? '' : r.name, b.what + (b.needsYou ? ' (needs you)' : ''),
        b.teacher, b.start + ' - ' + b.end]);
    });
  });
  body.appendTable(table);
  doc.saveAndClose();
  return { url: doc.getUrl(), name: title, rows: p.rows.length };
}

function api_buildMeetingDoc(dateStr, fromTime, toTime, names) {
  return buildMeetingDoc(dateStr, fromTime, toTime, names);
}

function showMeetingDialog() {
  const html =
    '<style>' + DIALOG_CSS_ + '</style>' +
    '<h2>Find a time to see somebody</h2>' +
    '<p class="sub">Pick a day and an hour and tick whoever you want to see. Nothing is ' +
    'written anywhere and no email goes out: this only reads the schedule and tells you ' +
    'what each of them would be walking out of, and who teaches it.</p>' +
    '<label for="d">Day</label>' +
    '<input type="date" id="d" value="' + nextToStaff_() + '">' +
    '<div style="display:flex;gap:12px;">' +
    '<div style="flex:1;"><label for="t1">From</label>' +
    '<input type="time" id="t1" value="08:30"></div>' +
    '<div style="flex:1;"><label for="t2">To</label>' +
    '<input type="time" id="t2" value="09:30"></div></div>' +
    '<div id="who"><p class="muted">Loading the names...</p></div>' +
    '<div style="margin-top:12px;">' +
    '<button id="go" onclick="look()">Show me</button>' +
    '<button class="ghost" onclick="tickAll(true)">Tick all</button>' +
    '<button class="ghost" onclick="tickAll(false)">Untick all</button>' +
    '</div><div id="out"></div>' +
    '<script>' + DIALOG_JS_ +
    'function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;");}' +
    'function fail(e){document.getElementById("go").disabled=false;' +
    'document.getElementById("out").innerHTML="<div class=\'warn\'><b>"+failText(e.message)+"</b></div>";}' +
    'function people(p){window.__who=p.rows;' +
    'var h="<label class=\'opt\' style=\'margin-top:10px;\'><b>Who</b></label>' +
    '<div class=\'panel\' style=\'max-height:150px;overflow:auto;\'>";' +
    'p.rows.forEach(function(r,i){' +
    'h+="<label><input type=\'checkbox\' class=\'mp\' value=\'"+i+"\'> "+esc(r.name)+' +
    '" <span class=\'muted\'>"+esc(r.note)+"</span>"+' +
    '(r.ready?"":" <b class=\'yel\'>needs Homeroom, Split and Grade</b>")+"</label>";});' +
    'h+="</div><span class=\'muted\'>Tick nobody and it shows everyone.</span>";' +
    'document.getElementById("who").innerHTML=h;}' +
    'function howNow(){var r=document.querySelectorAll("input[name=how]");' +
    'for(var i=0;i<r.length;i++){if(r[i].checked){return r[i].value;}}return "draft";}' +
    'function howChanged(){var d=howNow()==="draft";armed=0;' +
    'document.getElementById("testWrap").style.display=d?"none":"flex";' +
    'document.getElementById("go").innerHTML=d?"Put them in my Drafts":"Send them";' +
    'document.getElementById("out").innerHTML="";}' +
    'function tickAll(on){var b=document.querySelectorAll("input.mp");' +
    'for(var i=0;i<b.length;i++){b[i].checked=on;}}' +
    'function picked(){var out=[],w=window.__who||[];' +
    'var b=document.querySelectorAll("input.mp");' +
    'for(var i=0;i<b.length;i++){if(b[i].checked){var k=Number(b[i].value);' +
    'if(w[k]){out.push(w[k].name);}}}return out;}' +
    'function look(){document.getElementById("go").disabled=true;' +
    'document.getElementById("out").innerHTML="<p class=\'muted\'>Reading the schedule...</p>";' +
    'google.script.run.withSuccessHandler(show).withFailureHandler(fail)' +
    '.api_meetingCheck(document.getElementById("d").value,' +
    'document.getElementById("t1").value,document.getElementById("t2").value,picked());}' +
    'function show(p){document.getElementById("go").disabled=false;' +
    'var h="<div class=\'out\'><h3>"+esc(p.dateLabel)+", "+esc(p.window)+"</h3>";' +
    'h+="<table><tr><th>Student</th><th>Would be in</th><th>Teacher</th></tr>";' +
    'p.rows.forEach(function(r){' +
    'h+="<tr><td>"+esc(r.name)+(r.grade?" <span class=\'muted\'>gr "+esc(r.grade)+"</span>":"")+' +
    '(r.advisor?"<br><span class=\'muted\'>advisor "+esc(r.advisor)+"</span>":"")+"</td>";' +
    'if(!r.blocks.length){h+="<td colspan=\'2\'><span class=\'muted\'>"+' +
    'esc(r.problem||"nothing on the schedule")+"</span></td></tr>";return;}' +
    'h+="<td>"+r.blocks.map(function(b){return (b.free?"<b class=\'yel\'>"+esc(b.what)+' +
    '"</b>":esc(b.what))+" <span class=\'muted\'>"+esc(b.start)+" - "+esc(b.end)+"</span>"+' +
    '(b.needsYou?"<br><b>the schedule does not pin this to one class</b>":"");})' +
    '.join("<br>")+"</td>";' +
    'h+="<td>"+r.blocks.map(function(b){return b.teacher?esc(b.teacher):' +
    '"<span class=\'muted\'>-</span>";}).join("<br>")+"</td></tr>";});' +
    'h+="</table><p class=\'muted\'>Anything in yellow is lunch, recess or homeroom, ' +
    'which is nothing to pull them out of.</p></div>";' +
    'h+="<div style=\'margin-top:10px;\'><button class=\'ghost\' onclick=\'asDoc()\'>' +
    'Make a Google Doc</button><span id=\'docout\' class=\'muted\'></span></div>";' +
    'document.getElementById("out").innerHTML=h;}' +
    'function asDoc(){document.getElementById("docout").innerHTML=" Building...";' +
    'google.script.run.withSuccessHandler(function(r){' +
    'document.getElementById("docout").innerHTML=" <a href=\'"+r.url+"\' target=\'_blank\'>Open "+' +
    'esc(r.name)+"</a>";}).withFailureHandler(function(e){' +
    'document.getElementById("docout").innerHTML=" "+failText(e.message);})' +
    '.api_buildMeetingDoc(document.getElementById("d").value,' +
    'document.getElementById("t1").value,document.getElementById("t2").value,picked());}' +
    'google.script.run.withSuccessHandler(people).withFailureHandler(fail).api_meetingPeople();' +
    '<\/script>';
  dialog_(html, 'Find a Time to See Somebody', 640, 640);
}

/**
 * What this copy of the script is and what it can see.
 *
 * Pasting two files by hand goes wrong quietly: a paste into the wrong
 * file, a page left open from before, a save that did not happen. This
 * says which build is in the editor and which tabs it found, so there is
 * nothing to guess at.
 */
/**
 * Whether the code in the editor is the code it says it is.
 *
 * A build stamp only says what the last line of the paste said. If an
 * older copy of App.gs is still in the project, in another file or
 * pasted below this one, Apps Script keeps whichever definition it reads
 * last, so the stamp can be new while the thing that runs is old. That
 * is invisible from the outside and it has cost her a morning's work.
 *
 * So each piece of the script is asked to show its own source, and
 * checked for something only the current version of it contains. A line
 * reading "old copy" means the paste did not take, whatever the stamp
 * says.
 */
var LIVE_MARKERS_ = [
  { what: 'Saving your changes from the staffing dialog',
    fn: 'showStaffDialog', has: 'view[k]=x[k]' },
  { what: 'The class visit list, when the class cannot be worked out',
    fn: 'showStaffDialog', has: 'cannot be worked out' },
  { what: 'A second job for somebody already working the tour',
    fn: 'applySwaps_', has: 'alsoDoing' },
  { what: 'Adding a second guide back to a family',
    fn: 'applySwaps_', has: 'x.add' },
  { what: 'The 5th graders on the class visit list',
    fn: 'handbackAllocate_', has: 'canHost' },
  { what: 'Where visitors finish', fn: 'endPlace_', has: 'Visitors End In' },
  { what: 'Tour routes for a day that is not a Wednesday',
    fn: 'generateDayRoutes_', has: 'Bottom-Up' },
  { what: 'A button for each day of the week', fn: 'showStaffDialog', has: 'nextToStaff_' },
  { what: 'Reminder emails counted from the tour date',
    fn: 'enableReminders', has: 'everyDays' },
  /* The last function in the file. If this one is missing, the paste
   * stopped before the end of App.gs. */
  { what: 'The end of App.gs, so the whole file is there',
    fn: 'endOfApp_', has: 'BUILD_' },
  { what: 'The check in sheet', fn: 'buildCheckInDoc', has: 'setPageWidth' },
  { what: 'Marking up basic info sheets', fn: 'showBasicInfoDialog',
    has: 'api_basicInfoSave' }
];

function liveCheck_() {
  return LIVE_MARKERS_.map(function (m) {
    let src = '';
    try {
      const fn = this[m.fn] || eval(m.fn);
      src = typeof fn === 'function' ? String(fn) : '';
    } catch (err) {
      src = '';
    }
    return {
      what: m.what,
      there: !!src,
      current: !!src && src.indexOf(m.has) !== -1
    };
  });
}

function api_checkScript() {
  clearReadCache_();
  const want = Object.keys(SHEETS).map(function (k) { return SHEETS[k]; })
    .filter(function (n) { return n !== SHEETS.BELL; })
    .concat(BELL_GRADES_.map(bellSheet_));
  const tabs = ss_().getSheets().map(function (s) { return s.getName(); });
  const rowsIn = function (name) {
    const s = ss_().getSheetByName(name);
    return s ? Math.max(0, s.getLastRow() - 1) : -1;
  };
  const sched = bellSchedule_();
  const days = Object.keys(sched.byDay || {});
  return {
    build: BUILD_,
    dataBuild: typeof DATA_BUILD_ === 'string' ? DATA_BUILD_ : 'not found',
    // Who the script thinks is running it, and which file it is bound to.
    // A dialog that answers "PERMISSION_DENIED" is usually running as the
    // wrong Google account, and this is where that shows.
    runningAs: whoAmI_(),
    live: liveCheck_(),
    file: (function () {
      try { return ss_().getName(); } catch (err) { return 'cannot be read'; }
    })(),
    tabs: tabs,
    expected: want.map(function (n) {
      return { name: n, rows: rowsIn(n), there: tabs.indexOf(n) !== -1 };
    }),
    /* What the Jobs sheet says each job's hours are, which is what a
      * slip and an email are built from. Hers beats the script's, so
      * when a printout says an hour she did not expect, this is where
      * the answer is. */
    hours: (function () {
      const h = jobHours_();
      return Object.keys(JOB_HOURS_).map(function (job) {
        const now = h[norm_(job)] || { from: '', to: '' };
        return {
          job: job, from: now.from, to: now.to,
          script: JOB_HOURS_[job][0] + ' - ' + JOB_HOURS_[job][1],
          hers: norm_(now.from) !== norm_(JOB_HOURS_[job][0]) ||
            norm_(now.to) !== norm_(JOB_HOURS_[job][1])
        };
      });
    })(),
    /* The routes she has for each day of the week. A Tuesday tour walks
     * Tuesday's routes, so when a day comes up with no route on a sheet,
     * or with the wrong day's, this is where it shows. */
    routes: SCHEDULE_DAYS_.map(function (d) {
      const mine = routesForDay_(d);
      const first = mine.numbers.length ?
        String(mine.byNumber[mine.numbers[0]].itinerary).split('\n')
          .filter(function (x) { return trim_(x); }).length : 0;
      return { day: d, count: mine.numbers.length, lines: first };
    }),
    /* Whether the automatic sends are on, and whether any of the old
     * Tuesday and Wednesday triggers are still installed. Those still
     * fire on their weekday whatever this script now says, so they are
     * worth seeing: turning the reminders on again replaces them. */
    reminders: (function () {
      try {
        const want = {};
        REMINDER_SLOTS_.forEach(function (s) { want[s.handler] = s.label; });
        const on = [];
        let old = 0;
        ScriptApp.getProjectTriggers().forEach(function (t) {
          const h = t.getHandlerFunction();
          if (want[h]) {
            if (on.indexOf(want[h]) === -1) on.push(want[h]);
          } else if (h === HANDLER_TEACHER_EMAILS || h === HANDLER_STUDENT_EMAILS) {
            old++;
          }
        });
        return { on: on, old: old, read: true };
      } catch (err) {
        return { on: [], old: 0, read: false };
      }
    })(),
    oldBell: rowsIn(SHEETS.BELL),
    reading: sched.expanded ? 'the per-grade sheets' :
      (rowsIn(SHEETS.BELL) > 0 ? 'the old single Bell Schedule sheet' :
        'the copy inside Data.gs'),
    days: days.length
  };
}

function showCheckDialog() {
  const html =
    '<style>' + DIALOG_CSS_ + '</style>' +
    '<h2>Check this script</h2>' +
    '<p class="sub">What is actually in the editor, and which tabs it can see. ' +
    'Read the build against the one you were told to paste.</p>' +
    '<div id="out"><p class="muted">Looking...</p></div>' +
    '<script>' + DIALOG_JS_ +
    'function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;");}' +
    'function show(p){var h="<div class=\'free\'><b>App.gs build "+esc(p.build)+"</b>' +
    '<br>Data.gs build "+esc(p.dataBuild)+"<br>Reading the schedule from "+esc(p.reading)+' +
    '" ("+p.days+" day(s) found).<br>Running as "+esc(p.runningAs)+", on "+esc(p.file)+' +
    '".</div>";' +
    /* The part that matters most when a paste has gone wrong: not what
     * the stamp says, but what the code actually does. */
    /* The hours, because a slip saying the wrong time is read off the
     * Jobs sheet and not off this script. Anything she has changed is
     * marked, since that is the whole reason the two can differ. */
    'var hrs=p.hours||[];' +
    'if(hrs.length){h+="<h3>Out of class</h3><table><tr><th>Job</th>' +
    '<th>On the Jobs sheet</th><th>In the script</th></tr>";' +
    'hrs.forEach(function(x){h+="<tr><td>"+esc(x.job)+"</td><td>"+' +
    '(x.hers?"<b>":"")+esc(x.from)+" - "+esc(x.to)+(x.hers?"</b>":"")+' +
    '"</td><td>"+esc(x.script)+"</td></tr>";});' +
    'h+="</table><span class=\'muted\'>The Jobs sheet is what the slips and ' +
    'the emails are built from. Where the two differ, the sheet wins, which is ' +
    'what lets you set an hour yourself.</span>";}' +
    /* The automatic sends, which follow the tour date now rather than
     * a weekday, and need turning on again once to do so. */
    'var rm=p.reminders||{};' +
    'if(rm.read){h+="<h3>Reminder emails</h3>";' +
    'if(rm.on&&rm.on.length){h+="<div class=\'free\'><b>On</b><ul><li>"+' +
    'rm.on.map(esc).join("</li><li>")+"</li></ul>These follow the tour, ' +
    'whatever day of the week it is on.</div>";}' +
    'else{h+="<div class=\'warn\'><b>Off.</b> Nothing sends on its own. ' +
    'Turn them on under Automation.</div>";}' +
    'if(rm.old){h+="<div class=\'warn\'><b>"+rm.old+" old Tuesday or Wednesday ' +
    'reminder(s) are still installed.</b><br>Those send on their weekday whatever ' +
    'the tour date is. Run <b>Automation &rsaquo; Turn ON reminder emails</b> once ' +
    'to replace them.</div>";}}' +
    /* And the routes, per day, because a tour is not always on a
     * Wednesday and each day walks its own. */
    'var rts=p.routes||[];' +
    'if(rts.length){h+="<h3>Tour routes</h3><table><tr><th>Day</th>' +
    '<th>Routes</th><th>Lines on the first one</th></tr>";' +
    'rts.forEach(function(x){h+="<tr><td>"+esc(x.day)+"</td><td>"+' +
    '(x.count?x.count:"<b>none yet</b>")+"</td><td>"+(x.lines||"-")+' +
    '"</td></tr>";});' +
    'h+="</table><span class=\'muted\'>A day with none gets its seven worked ' +
    'out from the bell schedule the first time you staff a tour on it. After ' +
    'that they are yours: edit them on the Tour Routes sheet and nothing ' +
    'writes over them.</span>";}' +
    'var live=p.live||[];var old=live.filter(function(x){return !x.current;});' +
    'if(old.length){h+="<div class=\'warn\'><b>The editor is running an older copy ' +
    'of this script.</b><br>These parts are not the ones in the build above:<ul>"+' +
    'old.map(function(x){return "<li>"+esc(x.what)+(x.there?"":" (missing altogether)")+' +
    '"</li>";}).join("")+"</ul>Apps Script keeps whichever copy it reads last, so an ' +
    'old copy still in the project wins even after you paste a new one.<br><br>In the ' +
    'Apps Script editor: if there is any file other than App.gs and Data.gs, delete it. ' +
    'Then click inside App.gs, press Ctrl+A to select everything in it, paste over it, ' +
    'and save. Reload the spreadsheet and check here again.</div>";}' +
    'else{h+="<div class=\'free\'>Every part of this script is the version in the ' +
    'build above.</div>";}' +
    'var miss=p.expected.filter(function(x){return !x.there;});' +
    'if(miss.length){h+="<div class=\'warn\'><b>Tab(s) not there:</b> "+' +
    'esc(miss.map(function(x){return x.name;}).join(", "))+"<br>Run First-Time Setup. If they ' +
    'still do not appear, the build above is not the one you meant to paste.</div>";}' +
    'else{h+="<div class=\'free\'>Every tab this script expects is there.</div>";}' +
    'h+="<div class=\'panel\'>";' +
    'p.expected.forEach(function(x){h+="<div>"+esc(x.name)+" <span class=\'muted\'>"+' +
    '(x.there?x.rows+" row(s)":"<b>missing</b>")+"</span></div>";});' +
    'if(p.oldBell>0){h+="<div class=\'muted\' style=\'margin-top:6px;\'>Bell Schedule ' +
    '(the old single sheet): "+p.oldBell+" row(s), no longer read</div>";}' +
    'h+="</div>";' +
    'document.getElementById("out").innerHTML=h;}' +
    'google.script.run.withSuccessHandler(show).withFailureHandler(function(e){' +
    'document.getElementById("out").innerHTML="<div class=\'warn\'><b>"+failText(e.message)+' +
    '"</b><br>That is the error itself. Send it to me and I will trace it.</div>";})' +
    '.api_checkScript();' +
    '<\/script>';
  dialog_(html, 'Check This Script', 600, 560);
}

function api_buildLockerSlips(dateStr) { return buildLockerSlips(dateStr); }
function api_buildTourRoster(dateStr) { return buildTourRoster(dateStr); }
function api_buildRouteSheets(dateStr) { return buildRouteSheets(dateStr); }
/**
 * Who is free for a job on a date, so she can fill it herself before
 * the command fills anything else.
 *
 * Anyone already on that job comes back ticked. Anyone already doing
 * something else that day is offered too, with what they have beside
 * their name: one student can hold more than one job.
 */
function api_handChoices(dateStr, job) {
  clearReadCache_();
  const dateVal = toDate_(dateStr);
  if (!dateVal) throw new Error('Pick a tour date first.');
  if (!job) throw new Error('Pick a job first.');

  /* Everybody active and allowed the job, whether or not they already
   * have another one on this tour.
   *
   * One student can do more than one job: a greeter can guide, and can
   * be handed a family at the end of it. Leaving the busy ones off made
   * the list a record of what was left rather than a list of the people,
   * and it is exactly where she wants somebody who is already down for
   * something. They are shown with what they have already, and sorted
   * below everybody who is free, and picking one adds this job rather
   * than taking the other away. */
  const busy = {};
  const onThis = {};
  assignmentsOn_(dateVal).forEach(function (a) {
    if (a.job === job) { onThis[norm_(a.name)] = true; return; }
    const said = a.job + (a.visitor ? ' for ' + a.visitor : '');
    busy[norm_(a.name)] = busy[norm_(a.name)]
      ? busy[norm_(a.name)] + ' and ' + said
      : said;
  });

  const elig = eligibility_();
  const hist = jobHistory_();
  const rows = ambassadors_().filter(function (a) {
    if (!a.active) return false;
    const e = elig[norm_(a.name)];
    return !e || e[job] !== false;
  }).map(function (a) {
    const h = hist[norm_(a.name)] || { total: 0 };
    return {
      name: a.name, grade: a.grade, tours: h.total,
      onJob: !!onThis[norm_(a.name)],
      busy: busy[norm_(a.name)] || ''
    };
  }).sort(function (a, b) {
    // Whoever is free comes first, so the list still reads as the people
    // she can pick without moving anything else around.
    const ba = a.busy ? 1 : 0;
    const bb = b.busy ? 1 : 0;
    if (ba !== bb) return ba - bb;
    if (a.tours !== b.tours) return a.tours - b.tours;
    return a.name < b.name ? -1 : 1;
  });

  return { date: dateKey_(dateVal), job: job, rows: rows };
}

function api_saveByHand(dateStr, job, names) {
  clearReadCache_();
  const dateVal = toDate_(dateStr);
  if (!dateVal) throw new Error('Pick a tour date first.');
  if (!job) throw new Error('Pick a job first.');
  const rows = api_handChoices(dateStr, job).rows;
  const offered = rows.map(function (r) { return r.name; });
  const out = saveByHand_(dateVal, job, names || [], offered);
  clearReadCache_();
  refreshCounts_();
  refreshClassVisits_(dateVal);
  out.job = job;
  /* Anybody she has just picked who is already down for something else
   * that morning. They keep both: nothing is taken off the tracker for
   * her, which would quietly leave a family a guide short. She is told
   * by name, so a clash she did not mean is in front of her. */
  const want = {};
  (names || []).forEach(function (n) { if (trim_(n)) want[norm_(n)] = true; });
  out.clashes = rows.filter(function (r) {
    return r.busy && want[norm_(r.name)];
  }).map(function (r) {
    return r.name + ' is also down as ' + r.busy + ', and stays on it.';
  });
  return out;
}

function api_planTour(dateStr, keep) { return planTour(dateStr, keep); }

/**
 * Where each family would end up at 9:06 if these were their guides.
 *
 * The dialog asks as she changes a place, so the class visit line and the
 * hand-off list underneath follow her rather than showing what the
 * command worked out before she touched it. Every family goes in the one
 * question, because the limit per class is counted across the tour and a
 * family on its own would not know about the others.
 */
function api_classVisitPreview(dateStr, families) {
  clearReadCache_();
  const dateVal = toDate_(dateStr);
  if (!dateVal) throw new Error('Pick a tour date first.');
  const landed = handbackAllocate_(dateVal, [].concat(families || [])
    .filter(function (f) { return f && trim_(f.visitor); })
    .map(function (f) {
      return { visitor: trim_(f.visitor), guides: [].concat(f.guides || []) };
    }));
  const out = {};
  Object.keys(landed.byVisitor).forEach(function (key) {
    const c = landed.byVisitor[key];
    out[c.visitor] = {
      classVisit: c.where ? {
        takers: c.takers, where: c.where.label, teacher: c.where.teacher,
        count: c.count, over: c.over, meeting: !!c.where.meeting
      } : null,
      classOptions: c.options || [],
      classBoth: !!c.canBoth
    };
  });
  return { cap: landed.cap, byVisitor: out, problems: landed.problems || [] };
}
function api_commitTour(dateStr, keep, panelists, swaps, handoffs, groups) {
  return commitTour(dateStr, keep, panelists, swaps, handoffs, groups);
}
/**
 * One test click gives her every version that will really go out.
 *
 * The same message is sent on two days and reads differently on each -
 * "tomorrow" the day before, "today" on the morning - so a test that
 * only showed one of them would not be a test of what happens.
 */
/**
 * Which day each send goes out, as a date against the tour's own date:
 * the school day before it, and the day itself.
 */
function sendDaysFor_(who, dateVal) {
  const days = [];
  REMINDER_SLOTS_.forEach(function (slot) {
    if (slot.who !== who) return;
    const d = slot.when === 'of' ? new Date(dateVal.getTime()) : sendDayBefore_(dateVal);
    d.setHours(0, 0, 0, 0);
    days.push({ when: d, slot: slot.when, label: slot.label });
  });
  days.sort(function (a, b) { return a.when - b.when; });
  return days;
}

function api_sendEmails(which, dateStr, test, everyone, skipRoster, onlyDay) {
  const students = which === 'students';
  const run = function () {
    return students ? sendStudentEmails(dateStr) : sendTeacherEmails(dateStr);
  };
  if (!test) {
    const r = run();
    const on = dateStr ? toDate_(dateStr) : nextTourDate_();
    if (on) r.roster = mailTourRoster_(on);
    return r;
  }

  const to = previewAddress_();
  if (!to) throw new Error('Could not work out your email address to send the test to.');
  const dateVal = dateStr ? toDate_(dateStr) : nextTourDate_();
  const days = dateVal
    ? sendDaysFor_(students ? 'students' : 'teachers', dateVal)
    : [];
  /* One of the two sends only, where that is what was asked for: either
   * the day before the tour or the morning of it. Named that way rather
   * than by a weekday, because the weekday is whatever the tour's is. */
  const wanted = days.filter(function (d) {
    return !onlyDay || d.slot === onlyDay;
  });
  if (onlyDay && !wanted.length) {
    throw new Error('Nothing goes out ' +
      (onlyDay === 'of' ? 'on the morning of the tour' : 'the day before') +
      ' for ' + (dateVal ? longDate_(dateVal) : 'that date') + '.');
  }
  days.length = 0;
  wanted.forEach(function (d) { days.push(d); });
  if (!days.length) days.push({ when: null, label: '' });

  let out = null;
  days.forEach(function (day) {
    PRETEND_TODAY_ = day.when;
    TEST_LABEL_ = day.label;
    // One of each job per day by default. Asked for the lot, nothing is
    // sampled: every email that would really go out comes to her instead,
    // which is the only way to read what one particular person gets.
    SAMPLE_SEEN_ = everyone ? null : {};
    try {
      const r = asTest_(to, run);
      if (!out) {
        out = r;
      } else {
        ['sent', 'advisorsSent', 'teachersSent', 'hostsSent', 'landingSent',
          'adviseeSent']
          .forEach(function (k) {
          if (typeof r[k] === 'number') out[k] = (out[k] || 0) + r[k];
        });
      }
    } finally {
      PRETEND_TODAY_ = null;
      TEST_LABEL_ = '';
      SAMPLE_SEEN_ = null;
    }
  });
  out.testTo = to;
  out.testDays = days.map(function (d) { return d.label; }).filter(Boolean);
  out.sampled = !everyone;
  out.everyone = !!everyone;
  if (dateVal && !skipRoster) out.roster = mailTourRoster_(dateVal);
  return out;
}

/**
 * Every email a tour would send, to her and nowhere else.
 *
 * Students and teachers, both sends, one per person rather
 * than one per job: the whole postbag for that date in one go, so she
 * can read the lot before a single message reaches a child. Nothing is
 * sampled and nothing is skipped.
 */
function api_sendEveryEmail(dateStr, onlyDay) {
  const stu = api_sendEmails('students', dateStr, true, true, true, onlyDay);
  const tea = api_sendEmails('teachers', dateStr, true, true, true, onlyDay);
  const dateVal = dateStr ? toDate_(dateStr) : nextTourDate_();

  const days = [];
  (stu.testDays || []).concat(tea.testDays || []).forEach(function (d) {
    if (d && days.indexOf(d) === -1) days.push(d);
  });
  const lines = [];
  const say = function (n, what) {
    if (typeof n === 'number' && n > 0) lines.push(n + ' ' + what);
  };
  say(stu.sent, 'to ambassadors');
  say(tea.advisorsSent, 'to advisors');
  say(tea.teachersSent, 'to class teachers');
  // These two are not messages of their own: a teacher hears once, and
  // these say how many of those emails also covered a visitor arriving.
  if (tea.adviseeSent) {
    lines.push('(' + tea.adviseeSent + ' of those also cover an advisee)');
  }
  if (tea.landingSent) {
    lines.push('(' + tea.landingSent + ' of those also cover a visitor coming in)');
  }
  if (tea.hostsSent) {
    lines.push('(' + tea.hostsSent + ' of those are a 5th grade class visit)');
  }

  // Only the three that are one email each, or the count double-counts a
  // merged email and stops matching what really went.
  const total = ['sent', 'advisorsSent', 'teachersSent'].reduce(function (n, k) {
    return n + (typeof stu[k] === 'number' ? stu[k] : 0) +
      (typeof tea[k] === 'number' ? tea[k] : 0);
  }, 0);

  return {
    combined: true,
    everyone: true,
    day: onlyDay === 'of' ? 'the morning of the tour' :
      (onlyDay === 'before' ? 'the day before' : ''),
    testTo: stu.testTo || tea.testTo,
    testDays: days,
    total: total,
    lines: lines,
    note: stu.note || tea.note || '',
    skipped: (stu.skipped || []).concat(tea.skipped || []),
    needsYou: (stu.needsYou || []).concat(tea.needsYou || []),
    roster: dateVal ? mailTourRoster_(dateVal) : null
  };
}

/* =========================================================
 * THE LAST LINE OF App.gs
 *
 * A paste that stops half way through is the one failure with nothing
 * to read: Apps Script cannot compile the file, so no menu is drawn, no
 * dialog opens, and nothing says why. The file always ends here, so:
 *
 *   If this is not the last line in the editor, the paste did not land
 *   whole. Click into the file, select all (Ctrl+A or Cmd+A), paste
 *   again over the lot, and save.
 *
 * Running onOpen by hand from the editor is the other half of the same
 * check: it draws the menu and says out loud what is wrong when it
 * cannot.
 * ========================================================= */
function endOfApp_() { return BUILD_; }

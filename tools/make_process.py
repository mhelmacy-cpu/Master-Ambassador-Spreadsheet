#!/usr/bin/env python3
"""Builds build/Process.gs: the small script for her applications sheet.

She pastes two files into the Master Ambassador Spreadsheet. The
spreadsheet the application data formatter fills wants only two of the
things in them, basic info sheets and scheduling emails, and should not
carry the tours, the ambassadors, the routes or the reminders.

Rather than keep a second copy of that code by hand, this pulls what
those two features need out of build/Data.gs and build/App.gs, follows
what each piece calls until nothing is left over, and writes the lot to
build/Process.gs with a menu of its own. One source, two pastes.

    python3 tools/make_process.py
"""
import io, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCES = ['build/Data.gs', 'build/App.gs']
OUT = 'build/Process.gs'

# What the small script has to be able to do. Everything these call, and
# everything those call, comes with them.
WANTED = [
    'showBasicInfoDialog', 'showCombineDialog', 'showSchedulingDialog',
    'showPasteDialog', 'onOpen', 'setUpProcessAndSchedule',
]

# Lines that read differently in this build, each one checked: if the
# source stops saying this, the build stops rather than going quiet.
REPLACE = [
    ("""  ['Applicants Spreadsheet Link',
    'https://docs.google.com/spreadsheets/d/' +
    '1L-HLs6A_EgMC7GJqd5aQQlkk6BXgzG6AePrsBYD0mpY/edit'],""",
     """  /* Nothing to link to: this script runs inside the applications
   * spreadsheet, so the processed tabs are the ones beside it. */
  ['Applicants Spreadsheet Link', ''],"""),
    ("""    name: setting_('Sender Display Name', 'LREI Middle School Tours')""",
     """    name: setting_('Sender Display Name', 'LREI Admissions')"""),
    ("""  ['Sender Display Name', 'LREI Middle School Tours'],""",
     """  /* The letters this script sends are admissions letters, not
   * anything to do with a tour. */
  ['Sender Display Name', 'LREI Admissions'],"""),
]

# Its own menu and its own setup, which have nothing to do with tours.
EXTRA = r'''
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
'''


def strip_trailing_comment(line):
    """A // comment at the end of a line, taken off so the line can be
    read for how it ends. A // inside a string (a URL) is left alone."""
    out = line
    at = 0
    while True:
        at = out.find('//', at)
        if at == -1:
            return out
        before = out[:at]
        if before.count("'") % 2 == 0 and before.count('"') % 2 == 0:
            return before
        at += 2


def chunks(text):
    """Top level pieces of a .gs file, each with the comment above it."""
    lines = text.split('\n')
    out = []
    i = 0
    start_re = re.compile(r'^(?:function\s+(\w+)\s*\(|'
                          r'(?:var|let|const)\s+(\w+)\s*=|'
                          r'(\w+)\s*\[)')
    while i < len(lines):
        line = lines[i]
        if not line or line[0].isspace() or line.startswith('*'):
            i += 1
            continue
        if line.startswith('/*') or line.startswith('//'):
            # A comment: it belongs to whatever follows it.
            j = i
            while j < len(lines):
                if lines[j].startswith('/*'):
                    while j < len(lines) and '*/' not in lines[j]:
                        j += 1
                    j += 1
                elif lines[j].startswith('//'):
                    j += 1
                else:
                    break
            if j < len(lines) and start_re.match(lines[j]):
                i_start = i
                i = j
                line = lines[i]
            else:
                i = j
                continue
        else:
            i_start = i
        m = start_re.match(line)
        if not m:
            i += 1
            continue
        name = m.group(1) or m.group(2) or m.group(3)
        # Where it ends, read off the way this file is laid out: bodies
        # are indented and only the closing line sits at column 0. The
        # dialogs are full of braces inside strings, so counting them
        # would be worse than useless.
        body = strip_trailing_comment(line).rstrip()
        if body.endswith('{'):
            j = i + 1
            while j < len(lines) and lines[j].rstrip() not in ('}', '};'):
                j += 1
        elif body.endswith('['):
            j = i + 1
            while j < len(lines) and lines[j].rstrip() not in (']', '];'):
                j += 1
        elif (body.endswith(';') or body.endswith('}')) and \
                body.count('{') == body.count('}'):
            # All on one line: "function ss_() { ... }", "var X = 'y';"
            j = i
        else:
            j = i + 1
            while j < len(lines):
                after = lines[j + 1] if j + 1 < len(lines) else ''
                if lines[j].rstrip().endswith(';') and (
                        after == '' or not after[:1].isspace()):
                    break
                j += 1
        out.append({'name': name, 'text': '\n'.join(lines[i_start:j + 1]),
                    'from': i_start, 'to': j})
        i = j + 1
    return out


def code_only(text):
    """The chunk with its comments taken out, for working out what it
    actually calls. The text that gets written out is untouched."""
    out = []
    in_block = False
    for line in text.split('\n'):
        bare = line.strip()
        if in_block:
            if '*/' in bare:
                in_block = False
                out.append(bare.split('*/', 1)[1])
            continue
        if bare.startswith('/*'):
            if '*/' not in bare:
                in_block = True
                continue
            bare = re.sub(r'/\*.*?\*/', ' ', bare)
        if bare.startswith('//'):
            continue
        out.append(re.sub(r'/\*.*?\*/', ' ', bare))
    return '\n'.join(out)


def main():
    pieces = []
    for path in SOURCES:
        text = io.open(os.path.join(ROOT, path), encoding='utf-8').read()
        for c in chunks(text):
            c['file'] = path
            pieces.append(c)
    # The extra source is parsed the same way, so it can be depended on.
    for c in chunks(EXTRA):
        c['file'] = 'extra'
        pieces.append(c)

    # A name written out here stands in for the one in App.gs: this
    # script's onOpen is its own two-item menu, not the tours one.
    mine = set(c['name'] for c in pieces if c['file'] == 'extra')
    pieces = [c for c in pieces if c['file'] == 'extra' or c['name'] not in mine]

    by_name = {}
    for c in pieces:
        by_name.setdefault(c['name'], []).append(c)

    names = set(by_name)
    word = re.compile(r'[A-Za-z_$][\w$]*')
    want = [w for w in WANTED]
    keep = set()
    while want:
        name = want.pop()
        if name in keep or name not in by_name:
            continue
        keep.add(name)
        for c in by_name[name]:
            # What it calls, not what the comments talk about: a comment
            # naming a tour function would otherwise drag the tours in.
            for w in set(word.findall(code_only(c['text']))):
                if w in names and w not in keep:
                    want.append(w)

    kept = [c for c in pieces if c['name'] in keep]
    # The order they are written in, with the extra menu and setup last.
    kept.sort(key=lambda c: (SOURCES.index(c['file']) if c['file'] in SOURCES else 9,
                             c['from']))

    head = ('/* Process and Schedule\n'
            ' *\n'
            ' * The applications spreadsheet, not the ambassador one. Two things\n'
            ' * only: putting her lines on the basic info sheets, and the\n'
            ' * scheduling letters to the families, read off the processed tabs\n'
            ' * in this spreadsheet.\n'
            ' *\n'
            ' * Built from build/Data.gs and build/App.gs by\n'
            ' * tools/make_process.py. Nothing here is written by hand: change\n'
            ' * those two and build this again.\n'
            ' */\n')
    body = head + '\n' + '\n\n'.join(c['text'].rstrip() for c in kept) + '\n'
    for was, now in REPLACE:
        if body.count(was) != 1:
            sys.exit('this build changes a line that is no longer there:\n' + was)
        body = body.replace(was, now)
    if any(ord(ch) > 126 for ch in body):
        sys.exit('non-ascii in the built file')
    io.open(os.path.join(ROOT, OUT), 'w', encoding='utf-8').write(body)
    print('%-16s %3d KB, %d pieces' % (OUT, round(len(body.encode()) / 1024),
                                       len(kept)))
    missing = [w for w in WANTED if w not in keep]
    if missing:
        sys.exit('could not find: ' + ', '.join(missing))


if __name__ == '__main__':
    main()

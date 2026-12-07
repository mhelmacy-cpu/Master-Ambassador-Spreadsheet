/* The Apps Script services, in Node, so the whole script can be driven
 * from a terminal with no browser, no Google account and nothing to
 * click. Everything a test wants to look at afterwards is left on a
 * global: __sent for mail, __doc for a Google Doc's paragraphs, __dialogs
 * for a dialog's HTML, __reads for how many times a sheet was read.
 *
 * It is a mock, not an emulator: it does what this script actually calls
 * and nothing else. A method the script does not use is missing on
 * purpose, so a test fails loudly rather than passing against something
 * Google does not do. */

function makeMock() {
  const sheets = {};
  const order = [];

  global.__reads = 0;
  global.__sent = [];
  global.__drafts = [];
  global.__dialogs = [];
  global.__doc = [];
  global.__docTable = null;
  global.__docTables = [];
  global.__page = {};
  global.__docName = '';
  global.__triggers = [];
  global.__menus = [];
  global.__alerts = [];

  /* ---------- a sheet ---------- */

  let sheetIds = 0;
  const makeSheet = function (name) {
    const myId = ++sheetIds;
    const grid = [];                 // grid[row][col], 0 based
    const notes = {};
    const widths = {};
    const state = { frozen: 0 };

    const at = function (r, c) {
      while (grid.length < r) grid.push([]);
      const row = grid[r - 1];
      while (row.length < c) row.push('');
      return row;
    };
    const lastRow = function () {
      let n = 0;
      grid.forEach(function (row, i) {
        if (row.some(function (v) { return v !== '' && v != null; })) n = i + 1;
      });
      return n;
    };
    const lastCol = function () {
      let n = 0;
      grid.forEach(function (row) {
        row.forEach(function (v, k) { if (v !== '' && v != null) n = Math.max(n, k + 1); });
      });
      return n;
    };

    const range = function (r, c, nr, nc) {
      const rows = nr === undefined ? 1 : nr;
      const cols = nc === undefined ? 1 : nc;
      const self = {
        // Where this range is, so moveColumns can be worked out from it.
        __r: r, __c: c, __rows: rows, __cols: cols,
        getRow: function () { return r; },
        getColumn: function () { return c; },
        getNumRows: function () { return rows; },
        getNumColumns: function () { return cols; },
        getValues: function () {
          global.__reads++;
          const out = [];
          for (let i = 0; i < rows; i++) {
            const row = [];
            for (let k = 0; k < cols; k++) {
              const line = grid[r - 1 + i] || [];
              const v = line[c - 1 + k];
              row.push(v === undefined ? '' : v);
            }
            out.push(row);
          }
          return out;
        },
        getValue: function () { return self.getValues()[0][0]; },
        setValues: function (vals) {
          vals.forEach(function (row, i) {
            row.forEach(function (v, k) {
              at(r + i, c + k)[c - 1 + k] = v;
            });
          });
          return self;
        },
        setValue: function (v) {
          at(r, c)[c - 1] = v;
          return self;
        },
        /* Formatting is recorded where a test looks at it and ignored
         * otherwise: none of it changes what the script decides. */
        setNumberFormat: function () { return self; },
        setNumberFormats: function () { return self; },
        setFontWeight: function () { return self; },
        setFontColor: function () { return self; },
        setBackground: function () { return self; },
        setFontSize: function () { return self; },
        setWrap: function () { return self; },
        setVerticalAlignment: function () { return self; },
        setHorizontalAlignment: function () { return self; },
        setDataValidation: function (rule) { self.rule = rule; return self; },
        setNote: function (text) { notes[r + ',' + c] = text; return self; },
        /* Real copyFormatToRange carries a column's look to a new one.
         * Nothing here reads formatting, so it is a no-op - but it has to
         * exist, because the script calls it in a try/catch and a missing
         * method would hide a real failure in there. */
        copyFormatToRange: function () { return self; },
        getNote: function () { return notes[r + ',' + c] || ''; },
        clearContent: function () {
          for (let i = 0; i < rows; i++) {
            for (let k = 0; k < cols; k++) at(r + i, c + k)[c - 1 + k] = '';
          }
          return self;
        }
      };
      return self;
    };

    const sheet = {
      getName: function () { return name; },
      getSheetId: function () { return myId; },
      getRange: range,
      getDataRange: function () {
        return range(1, 1, Math.max(lastRow(), 1), Math.max(lastCol(), 1));
      },
      getLastRow: lastRow,
      getLastColumn: lastCol,
      getMaxRows: function () { return Math.max(lastRow(), 1000); },
      getMaxColumns: function () { return Math.max(lastCol(), 26); },
      deleteRow: function (r) { grid.splice(r - 1, 1); return sheet; },
      /* Google's moveColumns carries the values, the formatting and the
       * validation across. Only the values live here, so only they move:
       * the column comes out and goes back in before the destination,
       * which shifts left by what was taken when it sits to the right. */
      moveColumns: function (rng, dest) {
        const from = rng.__c;
        const n = rng.__cols || 1;
        let to = dest - 1;
        if (to > from - 1) to -= n;
        grid.forEach(function (row) {
          while (row.length < from - 1 + n) row.push('');
          const cut = row.splice(from - 1, n);
          while (row.length < to) row.push('');
          row.splice.apply(row, [to, 0].concat(cut));
        });
        return sheet;
      },
      moveRows: function () { return sheet; },
      insertColumnAfter: function () { return sheet; },
      insertRowAfter: function (r) { grid.splice(r, 0, []); return sheet; },
      clear: function () { grid.length = 0; return sheet; },
      setFrozenRows: function (n) { state.frozen = n; return sheet; },
      getFrozenRows: function () { return state.frozen; },
      autoResizeColumns: function () { return sheet; },
      autoResizeColumn: function () { return sheet; },
      setColumnWidth: function (c, w) { widths[c] = w; return sheet; },
      getColumnWidth: function (c) { return widths[c] || 100; },
      setRowHeights: function () { return sheet; },
      setRowHeight: function () { return sheet; },
      hideColumns: function () { return sheet; },
      __grid: grid,
      __notes: notes,
      __widths: widths
    };
    return sheet;
  };

  /* ---------- the spreadsheet ---------- */

  const ss = {
    getName: function () { return 'Master Ambassador Spreadsheet'; },
    getId: function () { return 'mock-spreadsheet'; },
    getUrl: function () { return 'https://docs.google.com/spreadsheets/d/mock'; },
    getSheetByName: function (n) { return sheets[n] || null; },
    insertSheet: function (n) {
      sheets[n] = makeSheet(n);
      order.push(n);
      return sheets[n];
    },
    getSheets: function () { return order.map(function (n) { return sheets[n]; }); },
    setActiveSheet: function (s) { ss.__active = s; return ss; },
    moveActiveSheet: function () { return ss; },
    getActiveSheet: function () { return ss.__active || ss.getSheets()[0]; }
  };

  /* Other spreadsheets, for the applicants read off the one the
   * application data formatter fills. A test makes one with book(). */
  global.__books = {};
  global.SpreadsheetApp = {
    getActiveSpreadsheet: function () { return ss; },
    getActive: function () { return ss; },
    openById: function (id) {
      const other = global.__books[String(id)];
      if (other) return other;
      if (Object.keys(global.__books).length) {
        throw new Error('File not found: ' + id);
      }
      return ss;
    },
    flush: function () {},
    newDataValidation: function () {
      const rule = { values: [], allowInvalid: true };
      const api = {
        requireValueInList: function (vals, drop) {
          rule.values = vals; rule.showDropdown = drop; return api;
        },
        setAllowInvalid: function (v) { rule.allowInvalid = v; return api; },
        build: function () { return rule; }
      };
      return api;
    },
    getUi: function () {
      /* Every menu the script builds, in the order it builds them, with
       * each item's label and the function it runs. A menu that does not
       * appear, or an item wired to a function that is not there, is
       * invisible from the outside, so it is recorded here. */
      const makeMenu = function (title) {
        const me = { title: title, items: [], subs: [], added: false };
        global.__menus.push(me);
        me.addItem = function (label, fn) {
          me.items.push({ label: label, fn: fn });
          return me;
        };
        me.addSeparator = function () { return me; };
        me.addSubMenu = function (sub) { me.subs.push(sub); return me; };
        me.addToUi = function () { me.added = true; return me; };
        return me;
      };
      return {
        createMenu: function (title) { return makeMenu(title); },
        alert: function (msg) { global.__alerts.push(String(msg)); },
        showModelessDialog: function (out, title) {
          global.__dialogs.push({ html: out && out.__html, title: title, loose: true });
        },
        showModalDialog: function (out, title) {
          global.__dialogs.push({ html: out && out.__html, title: title });
        }
      };
    }
  };

  /* ---------- a Google Doc ---------- */

  /* Every paragraph the script appends, in order, with whichever of its
   * looks a test asks about: the heading, bold, the font size, the line
   * spacing, and whether it is inside a table cell. A page can hold more
   * than one table: the last one stays on __docTable, as it always has,
   * and every one of them is on __docTables in the order appended. */
  function para(t, inCell) {
    const o = {
      t: t, h: '', b: false, cell: !!inCell,
      setHeading: function (x) { this.h = x; return this; },
      setLineSpacing: function (x) { this.ls = x; return this; },
      setAlignment: function (x) { this.align = x; return this; },
      setSpacingBefore: function () { return this; },
      setSpacingAfter: function () { return this; },
      setText: function (x) { this.t = x; return this; },
      getText: function () { return String(this.t == null ? '' : this.t); },
      asParagraph: function () { return this; },
      editAsText: function () {
        const self = this;
        /* Every one of these takes the whole paragraph or a run inside
         * it, the way the real Text does: setFontSize(10) or
         * setFontSize(4, 6, 10). A run is recorded on .runs, so a test
         * can look at one star without the rest of the line. */
        const ranged = function (key, whole) {
          return function (a, b, c) {
            if (c === undefined && b === undefined) { whole(a); return text; }
            const run = { start: a, end: b };
            run[key] = c;
            (self.runs = self.runs || []).push(run);
            return text;
          };
        };
        const text = {
          setBold: ranged('bold', function (v) { self.b = (v !== false); }),
          setFontSize: ranged('size', function (n) { self.size = n; }),
          setFontFamily: ranged('font', function (f) { self.font = f; }),
          setForegroundColor: ranged('color', function (c) { self.color = c; }),
          setItalic: ranged('italic', function (v) { self.i = (v !== false); })
        };
        return text;
      }
    };
    global.__doc.push(o);
    return o;
  }

  function cellOf() {
    const first = para('', true);
    const cell = {
      __first: first,
      getChild: function () { return first; },
      getNumChildren: function () { return 1; },
      appendParagraph: function (t) { return para(t, true); },
      setPaddingTop: function () { return cell; },
      setPaddingBottom: function () { return cell; },
      setPaddingLeft: function () { return cell; },
      setPaddingRight: function () { return cell; },
      setBackgroundColor: function (c) { cell.bg = c; return cell; },
      setVerticalAlignment: function (v) { cell.va = v; return cell; },
      setWidth: function () { return cell; }
    };
    return cell;
  }

  global.DocumentApp = {
    ParagraphHeading: { HEADING1: 'H1', HEADING2: 'H2', HEADING3: 'H3', NORMAL: 'N' },
    VerticalAlignment: { TOP: 'top', CENTER: 'center' },
    HorizontalAlignment: { LEFT: 'left', CENTER: 'center', RIGHT: 'right' },
    ElementType: { PARAGRAPH: 'PARAGRAPH', TABLE: 'TABLE' },
    create: function (name) {
      global.__doc = [];
      global.__page = {};
      global.__docTable = null;
      global.__docTables = [];
      global.__docName = name;
      /* What is on the page, in order, the way a real Body holds it: a
       * real one keeps an empty paragraph after clear() and another
       * after every table, and a script that lays a page out by hand
       * has to deal with both, so the mock has them too. */
      const kids = [];
      global.__kids = kids;
      const wrap = function (o) {
        return {
          __o: o,
          getType: function () {
            return o.table ? DocumentApp.ElementType.TABLE
              : DocumentApp.ElementType.PARAGRAPH;
          },
          // A paragraph holding a page break reads as empty, as a real
          // one does, whatever the mock writes in it for the tests.
          getText: function () { return o.brk ? '' : String(o.t == null ? '' : o.t); },
          asParagraph: function () { return o; },
          editAsText: function () { return o.editAsText(); },
          removeFromParent: function () { body.removeChild(this); return this; }
        };
      };
      const body = {
        clear: function () {
          global.__doc.length = 0;
          kids.length = 0;
          // A cleared Body is not empty: one paragraph is always left.
          kids.push(para(''));
          return body;
        },
        getNumChildren: function () { return kids.length; },
        getChild: function (i) { return wrap(kids[i]); },
        removeChild: function (c) {
          const o = c && c.__o ? c.__o : c;
          const at = kids.indexOf(o);
          if (at === -1) return body;
          if (kids.length === 1) throw new Error('cannot remove the last child');
          kids.splice(at, 1);
          const d = global.__doc.indexOf(o);
          if (d !== -1) global.__doc.splice(d, 1);
          return body;
        },
        appendParagraph: function (t) { const o = para(t, false); kids.push(o); return o; },
        appendPageBreak: function () {
          const o = para('--- PAGE BREAK ---', false);
          o.brk = true;
          kids.push(o);
          return {};
        },
        appendTable: function (rows) {
          /* Real appendTable lays out whatever grid it is handed, so the
           * mock records every cell rather than pretending there is one. */
          const grid = (rows || [['']]).map(function (row) {
            return row.map(function (v) {
              const c = cellOf();
              if (v !== '' && v != null) c.__first.t = String(v);
              return c;
            });
          });
          const widths = [];
          const heights = [];
          const slot = { widths: widths, heights: heights, table: true, rows: grid.length,
            cols: (grid[0] || []).length, cells: grid };
          global.__docTables.push(slot);
          global.__docTable = slot;
          kids.push(slot);
          // Docs leaves an empty paragraph after a table, every time.
          kids.push(para(''));
          const t = {
            getCell: function (r, k) { return grid[r][k]; },
            getNumRows: function () { return grid.length; },
            getRow: function (i) {
              return {
                setMinimumHeight: function (h) {
                  heights[i] = h; global.__docTable = slot; return this;
                }
              };
            },
            setColumnWidth: function (i, w) {
              widths[i] = w; global.__docTable = slot; return t;
            },
            setBorderWidth: function (w) { slot.border = w; return t; },
            setBorderColor: function (c) { slot.edge = c; return t; },
            setRows: function () { return t; }
          };
          return t;
        },
        /* A picture on the page: what was put in, and how wide it was
         * made, which is all a test needs to look at. */
        appendImage: function (blob) {
          const img = { image: true, type: blob && blob.getContentType ?
            blob.getContentType() : '', bytes: blob && blob.getBytes ?
            blob.getBytes().length : 0, w: 0, h: 0 };
          global.__doc.push(img);
          global.__kids.push({ kind: 'image', img: img });
          return {
            setWidth: function (w) { img.w = w; return this; },
            setHeight: function (h) { img.h = h; return this; },
            getWidth: function () { return img.w; },
            getHeight: function () { return img.h; }
          };
        },
        setPageWidth: function (w) { global.__page.width = w; return body; },
        setPageHeight: function (h) { global.__page.height = h; return body; },
        setMarginTop: function (v) { global.__page.top = v; return body; },
        setMarginBottom: function (v) { global.__page.bottom = v; return body; },
        setMarginLeft: function (v) { global.__page.left = v; return body; },
        setMarginRight: function (v) { global.__page.right = v; return body; }
      };
      return {
        getBody: function () { return body; },
        getUrl: function () {
          return 'https://docs.google.com/document/d/mock-' +
            String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-');
        },
        getId: function () { return 'mock-doc-' +
          String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-'); },
        getName: function () { return name; },
        saveAndClose: function () {}
      };
    }
  };

  /* ---------- the rest ---------- */

  global.MailApp = {
    sendEmail: function (opts) { global.__sent.push(opts); },
    getRemainingDailyQuota: function () { return 1000; }
  };
  /* A draft is not a send, so it is recorded apart from one: a test that
   * expects a letter in her Drafts must not pass on a letter that went
   * out to a parent instead. */
  global.GmailApp = {
    sendEmail: MailApp.sendEmail,
    getRemainingDailyQuota: MailApp.getRemainingDailyQuota,
    createDraft: function (to, subject, body, opts) {
      const draft = { to: to, subject: subject, body: body };
      Object.keys(opts || {}).forEach(function (k) { draft[k] = opts[k]; });
      global.__drafts.push(draft);
      return { getId: function () { return 'draft' + global.__drafts.length; } };
    }
  };

  global.HtmlService = {
    createHtmlOutput: function (html) {
      const out = {
        __html: html,
        setWidth: function () { return out; },
        setHeight: function () { return out; },
        setTitle: function () { return out; },
        getContent: function () { return html; }
      };
      return out;
    }
  };

  global.Session = {
    getEffectiveUser: function () { return { getEmail: function () { return 'mhelmacy@lrei.org'; } }; },
    getActiveUser: function () { return { getEmail: function () { return 'mhelmacy@lrei.org'; } }; },
    getScriptTimeZone: function () { return 'America/New_York'; }
  };

  global.ScriptApp = {
    WeekDay: {
      SUNDAY: { day: 'SUNDAY' }, MONDAY: { day: 'MONDAY' }, TUESDAY: { day: 'TUESDAY' },
      WEDNESDAY: { day: 'WEDNESDAY' }, THURSDAY: { day: 'THURSDAY' },
      FRIDAY: { day: 'FRIDAY' }, SATURDAY: { day: 'SATURDAY' }
    },
    getProjectTriggers: function () { return global.__triggers.slice(); },
    deleteTrigger: function (t) {
      const i = global.__triggers.indexOf(t);
      if (i !== -1) global.__triggers.splice(i, 1);
    },
    newTrigger: function (handler) {
      const made = { handler: handler, getHandlerFunction: function () { return handler; } };
      const api = {
        timeBased: function () { return api; },
        everyWeeks: function () { return api; },
        onWeekDay: function (d) { made.day = d; return api; },
        atHour: function (h) { made.hour = h; return api; },
        nearMinute: function (m) { made.minute = m; return api; },
        everyDays: function (n) { made.days = n; return api; },
        at: function (when) { made.at = when; return api; },
        create: function () {
          made.uid = 'trig' + (global.__triggers.length + 1);
          made.getUniqueId = function () { return made.uid; };
          global.__triggers.push(made);
          return made;
        }
      };
      return api;
    }
  };

  global.Utilities = {
    formatDate: function (d, tz, fmt) {
      const pad = function (n) { return (n < 10 ? '0' : '') + n; };
      return String(fmt)
        .replace(/yyyy/g, d.getFullYear())
        .replace(/MM/g, pad(d.getMonth() + 1))
        .replace(/mm/g, pad(d.getMonth() + 1))
        .replace(/dd/g, pad(d.getDate()));
    },
    sleep: function () {},
    /* Enough of these for the basic info sheets: the dialog hands the
     * marked up file back as base64 and the script turns it into a file
     * on her Drive. */
    base64Decode: function (b64) {
      return Array.prototype.slice.call(Buffer.from(String(b64), 'base64'));
    },
    base64Encode: function (bytes) {
      return Buffer.from(bytes).toString('base64');
    },
    newBlob: function (bytes, type, name) {
      return {
        bytes: bytes, type: type, name: name,
        getName: function () { return this.name; },
        getBytes: function () { return this.bytes; },
        getContentType: function () { return this.type; }
      };
    }
  };

  global.__drive = [];
  global.__folders = {};
  const makeFile = function (blob, folder) {
    const file = {
      blob: blob, folder: folder || '',
      id: 'file' + (global.__drive.length + 1),
      getName: function () { return blob.getName(); },
      getUrl: function () { return 'https://drive.example/' + this.id; },
      getBlob: function () { return blob; },
      setTrashed: function () { file.trashed = true; return file; }
    };
    global.__drive.push(file);
    return file;
  };
  const iterate = function (list) {
    let at = 0;
    return {
      hasNext: function () { return at < list.length; },
      next: function () { return list[at++]; }
    };
  };
  const makeFolder = function (name, inside) {
    const folder = {
      getName: function () { return name; },
      getFoldersByName: function (want) {
        const key = name + '/' + want;
        return iterate(global.__folders[key] ? [global.__folders[key]] : []);
      },
      createFolder: function (want) { return makeFolder(name + '/' + want, name); },
      getParentName: function () { return inside || ''; },
      getUrl: function () { return 'https://drive.example/folder/' + name; },
      getId: function () {
        return 'folder-' + name.replace(/[^A-Za-z0-9]+/g, '') + 'xxxxxxxxxx';
      },
      createFile: function (blob) { return makeFile(blob, name); },
      getFilesByName: function (want) {
        return iterate(global.__drive.filter(function (f) {
          return f.folder === name && !f.trashed && f.getName() === want;
        }));
      },
      getFiles: function () {
        return iterate(global.__drive.filter(function (f) {
          return f.folder === name && !f.trashed;
        }));
      }
    };
    global.__folders[name] = folder;
    return folder;
  };
  global.DriveApp = {
    createFile: function (blob) { return makeFile(blob, ''); },
    getFileById: function (id) {
      const file = {
        id: id, folder: '',
        getName: function () { return global.__docName || id; },
        getUrl: function () { return 'https://drive.example/' + id; },
        moveTo: function (folder) {
          file.folder = folder.getName();
          global.__drive.push(file);
          return file;
        }
      };
      return file;
    },
    createFolder: function (name) { return makeFolder(name); },
    getFoldersByName: function (name) {
      return iterate(global.__folders[name] ? [global.__folders[name]] : []);
    },
    getFolderById: function (id) {
      const found = Object.keys(global.__folders).filter(function (name) {
        return global.__folders[name].getId() === id;
      })[0];
      if (!found) throw new Error('No item with the given ID could be found: ' + id);
      return global.__folders[found];
    }
  };

  global.__fetched = [];
  global.UrlFetchApp = {
    fetch: function (url) {
      global.__fetched.push(url);
      return {
        getResponseCode: function () { return 200; },
        getContentText: function () { return '/* ' + url + ' */'; }
      };
    }
  };

  /* Her calendar, as much of it as the send-time suggestions need. A
   * test sets global.__events to the busy things in her day. */
  global.__events = [];
  const makeEvent = function (e) {
    return {
      getTitle: function () { return e.title || 'Busy'; },
      getStartTime: function () { return e.start; },
      getEndTime: function () { return e.end; },
      isAllDayEvent: function () { return !!e.allDay; },
      getMyStatus: function () { return e.status === undefined ? null : e.status; }
    };
  };
  /* Her other calendars, the MS interviews one among them. A test sets
   * global.__calendars = { 'MS Interviews': [events...] }; __events is
   * her own. */
  global.__calendars = {};
  const makeCalendar = function (name, events) {
    return {
      getName: function () { return name; },
      getId: function () { return name.toLowerCase().replace(/\s+/g, '-'); },
      getEvents: function (from, to) {
        return events().filter(function (e) {
          return e.start < to && e.end > from;
        }).map(makeEvent);
      }
    };
  };
  global.CalendarApp = {
    GuestStatus: { NO: 'NO', YES: 'YES', MAYBE: 'MAYBE', INVITED: 'INVITED',
      OWNER: 'OWNER' },
    getDefaultCalendar: function () {
      return makeCalendar('Maren', function () { return global.__events; });
    },
    getAllCalendars: function () {
      const out = [CalendarApp.getDefaultCalendar()];
      Object.keys(global.__calendars).forEach(function (name) {
        out.push(makeCalendar(name, function () {
          return global.__calendars[name] || [];
        }));
      });
      return out;
    },
    getCalendarsByName: function (name) {
      return CalendarApp.getAllCalendars().filter(function (c) {
        return c.getName().toLowerCase() === String(name).toLowerCase();
      });
    }
  };

  /* One store, kept between calls the way the real one is: a test can
   * read it as global.__props. */
  global.__props = {};
  const propStore = function () {
    return {
      getProperty: function (k) {
        return global.__props[k] === undefined ? null : global.__props[k];
      },
      setProperty: function (k, v) { global.__props[k] = String(v); return this; },
      deleteProperty: function (k) { delete global.__props[k]; return this; },
      getProperties: function () { return JSON.parse(JSON.stringify(global.__props)); }
    };
  };
  global.PropertiesService = {
    getScriptProperties: propStore,
    getDocumentProperties: propStore,
    getUserProperties: propStore
  };

  /**
   * Another spreadsheet, the way hers opens one by id.
   *
   * book('abc', 'Application Data', {'5th-8th': [[headers...], [row...]]})
   * and SpreadsheetApp.openById('abc') finds it.
   */
  const book = function (id, name, tabs) {
    const made = {};
    const order = [];
    Object.keys(tabs || {}).forEach(function (tab) {
      const s = makeSheet(tab);
      const rows = tabs[tab] || [];
      if (rows.length) {
        const wide = Math.max.apply(null, rows.map(function (r) { return r.length; }));
        s.getRange(1, 1, rows.length, wide).setValues(rows.map(function (r) {
          const out = r.slice();
          while (out.length < wide) out.push('');
          return out;
        }));
      }
      made[tab] = s;
      order.push(tab);
    });
    const other = {
      getName: function () { return name; },
      getId: function () { return id; },
      getUrl: function () { return 'https://docs.google.com/spreadsheets/d/' + id; },
      getSheetByName: function (n) { return made[n] || null; },
      getSheets: function () { return order.map(function (n) { return made[n]; }); },
      tabs: made
    };
    global.__books[String(id)] = other;
    return other;
  };

  return { sheets: sheets, ss: ss, book: book };
}

module.exports = { makeMock: makeMock };

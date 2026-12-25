/* TERMINAL: SHATTERED — playtest survey collector (Google Apps Script).
   Bound to a Google Sheet: Extensions → Apps Script, paste, set ADMIN_READ_KEY,
   Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone).
   doPost: the game sends a survey (text/plain JSON) → one row per survey.
   The last column, report, is the same thing in words: open the cell and read.
   doGet ?key=ADMIN_READ_KEY: analytics.html reads every row back as JSON. */

const ADMIN_READ_KEY = "change-me-to-a-long-random-string";
const COLUMNS = ["receivedAt", "sessionId", "submittedAt", "build", "lang", "entryMode", "furthestStageReached",
  "difficultyMode", "durationSec", "compileAttempts", "hintsUsed", "tasksSolved", "ending", "trailerWatched",
  "sandboxVisited", "secretsOpened", "screen", "userAgentSummary", "callsign", "status", "r_atmosphere",
  "r_clarity", "r_hook", "liked", "steam", "issues", "memorable", "raw", "report"];
const CELL = 45000;      // a cell of a sheet holds 50000 characters

function sheet_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  if (sh.getLastRow() === 0) sh.appendRow(COLUMNS);
  else if (sh.getLastColumn() < COLUMNS.length) sh.getRange(1, 1, 1, COLUMNS.length).setValues([COLUMNS]);   // a sheet from before a column was added
  return sh;
}
function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* the raw survey, whole if it fits; without the timeline if it does not:
   half a JSON is no JSON, and the timeline is in the report anyway */
function raw_(p) {
  const report = p.report, tr = p.telemetry && p.telemetry.trace;
  delete p.report;
  let text = JSON.stringify(p);
  if (text.length > CELL && tr) { const ev = tr.events; tr.events = []; text = JSON.stringify(p); tr.events = ev; }
  if (text.length > CELL && tr) { p.telemetry.trace = null; text = JSON.stringify(p); p.telemetry.trace = tr; }
  p.report = report;
  return text.slice(0, CELL);
}

function doPost(e) {
  try {
    const p = JSON.parse(e.postData.contents);
    const t = p.telemetry || {}, a = p.answers || {}, r = a.ratings || {};
    const v = { receivedAt: new Date().toISOString(), sessionId: p.sessionId, submittedAt: p.submittedAt, build: p.build,
      callsign: a.callsign, status: a.status, r_atmosphere: r.atmosphere, r_clarity: r.clarity, r_hook: r.hook,
      liked: (a.liked || []).join(", "), steam: a.steam, issues: a.issues, memorable: a.memorable,
      raw: raw_(p), report: String(p.report || "").slice(0, CELL) };
    Object.keys(t).forEach(function (k) { if (!(k in v)) v[k] = t[k]; });
    sheet_().appendRow(COLUMNS.map(function (c) { return v[c] == null ? "" : v[c]; }));
    return out_({ ok: true });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  }
}

function doGet(e) {
  if (!e || !e.parameter || e.parameter.key !== ADMIN_READ_KEY) return out_({ ok: false, error: "forbidden" });
  const rows = sheet_().getDataRange().getValues();
  const head = rows.shift() || [];
  const items = rows.map(function (row) {
    const raw = row[head.indexOf("raw")];
    try { return JSON.parse(raw); } catch (x) {
      const o = {}; head.forEach(function (h, i) { o[h] = row[i]; }); return o;
    }
  });
  return out_({ ok: true, items: items });
}

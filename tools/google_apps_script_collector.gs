/* TERMINAL: SHATTERED — playtest survey collector (Google Apps Script).
   Bound to a Google Sheet: Extensions → Apps Script, paste, set ADMIN_READ_KEY,
   Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone).
   doPost: the game sends a survey (text/plain JSON) → one row per survey.
   doGet ?key=ADMIN_READ_KEY: analytics.html reads every row back as JSON. */

const ADMIN_READ_KEY = "change-me-to-a-long-random-string";
const COLUMNS = ["receivedAt", "sessionId", "submittedAt", "build", "lang", "entryMode", "furthestStageReached",
  "difficultyMode", "durationSec", "compileAttempts", "hintsUsed", "tasksSolved", "ending", "trailerWatched",
  "sandboxVisited", "secretsOpened", "screen", "userAgentSummary", "callsign", "status", "r_atmosphere",
  "r_clarity", "r_hook", "liked", "steam", "issues", "memorable", "raw"];

function sheet_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  if (sh.getLastRow() === 0) sh.appendRow(COLUMNS);
  return sh;
}
function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    const p = JSON.parse(e.postData.contents);
    const t = p.telemetry || {}, a = p.answers || {}, r = a.ratings || {};
    const v = { receivedAt: new Date().toISOString(), sessionId: p.sessionId, submittedAt: p.submittedAt, build: p.build,
      callsign: a.callsign, status: a.status, r_atmosphere: r.atmosphere, r_clarity: r.clarity, r_hook: r.hook,
      liked: (a.liked || []).join(", "), steam: a.steam, issues: a.issues, memorable: a.memorable,
      raw: JSON.stringify(p).slice(0, 45000) };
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

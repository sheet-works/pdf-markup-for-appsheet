// PDF markup - the sheet's own script (Sheet Works, MIT). Google calls live here; the rules live in Core.gs (tested).
// The app names each new marked copy and opens this page; the page sends the marks back; this script saves them
// into that same copy and lists any typed notes on the Notes tab. Nothing leaves the owner's Google account.

var MARKUP = {
  table: 'Orders',                       // tab the app's orders live on
  cols: { id: 'ID', name: 'Name', pdf: 'PDF', marked: 'Marked', key: 'Key' },
  notes: 'Notes'                         // tab for typed notes (Note ID, Order, Page, X %, Y %, Text, When)
};

function markupSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID'));
  return ss;
}

// The order's row, only if the secret key matches. Returns null for anything else.
function markupRow_(id, k) {
  var sh = markupSheet_().getSheetByName(MARKUP.table);
  if (!sh) return null;
  var data = sh.getDataRange().getValues(), head = data[0], c = {};
  for (var name in MARKUP.cols) { c[name] = head.indexOf(MARKUP.cols[name]); if (c[name] < 0) return null; }
  for (var r = 1; r < data.length; r++) {
    if (String(data[r][c.id]) !== String(id)) continue;
    if (!keyOk(data[r][c.key], k)) return null;
    return { sh: sh, row: r + 1, col: c, values: data[r] };
  }
  return null;
}

// A folder path relative to the sheet's own folder ("Orders_Files") -> the Drive folder, or null.
function markupFolder_(folders) {
  var parents = DriveApp.getFileById(markupSheet_().getId()).getParents();
  if (!parents.hasNext()) return null;
  var f = parents.next();
  for (var i = 0; i < folders.length; i++) {
    var it = f.getFoldersByName(folders[i]);
    if (!it.hasNext()) return null;
    f = it.next();
  }
  return f;
}

function markupFileIn_(folder, name) {
  var it = folder.getFilesByName(name);
  return it.hasNext() ? it.next() : null;
}

// The copy this mark-up starts from: the newest earlier marked copy, else the order's own PDF.
function markupBase_(hit, folder, target) {
  var id = String(hit.values[hit.col.id]), names = [], files = {};
  var q = "title contains '" + (id + '.Marked.').replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "' and trashed = false";
  var it = folder.searchFiles(q);
  while (it.hasNext()) { var f = it.next(); names.push(f.getName()); files[f.getName()] = f; }
  var pick = pickBase(id, names, target);
  if (pick) return files[pick];
  var p = splitPath(hit.values[hit.col.pdf]);
  if (!p) return null;
  var pf = markupFolder_(p.folders);
  return pf ? markupFileIn_(pf, p.name) : null;
}

// Make sure the named copy exists (a copy of its base), so the order never points at a missing file.
function markupEnsure_(hit, f) {
  var m = markedName(hit.values[hit.col.id], f);
  if (!m) return null;
  var folder = markupFolder_([m.folder]);
  if (!folder) return null;
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var target = markupFileIn_(folder, m.name);
    var base = markupBase_(hit, folder, m.name);
    if (!base) return null;
    if (!target) target = base.makeCopy(m.name, folder);
    return { target: target, base: base, name: m.name };
  } finally { lock.releaseLock(); }
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  var hit = markupRow_(p.id, p.k);
  var got = hit && markupEnsure_(hit, p.f);
  if (!got) return HtmlService.createHtmlOutput('<p style="font:18px sans-serif;padding:24px">This link has expired or is not for this order. Close it and tap Mark up again.</p>')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  var tpl = HtmlService.createTemplateFromFile('Page');
  tpl.order = {
    id: String(p.id), k: String(p.k), f: String(p.f),
    title: String(hit.values[hit.col.name] || hit.values[hit.col.id]),
    pdf: Utilities.base64Encode(got.base.getBlob().getBytes())
  };
  return tpl.evaluate().setTitle('Mark up').addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover');
}

// Called by the page's Save. Puts the marked PDF into the app-named copy, points the order at it, lists the notes.
function markupSave(id, k, f, b64, notes) {
  var hit = markupRow_(id, k);
  var got = hit && markupEnsure_(hit, f);
  if (!got) throw new Error('This link has expired');
  var bytes = Utilities.base64Decode(b64);
  if (bytes.length < 5 || String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3], bytes[4]) !== '%PDF-') throw new Error('That was not a PDF');
  var res = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files/' + got.target.getId() + '?uploadType=media', {
    method: 'patch', contentType: 'application/pdf', payload: bytes, muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } });
  if (res.getResponseCode() !== 200) throw new Error('Drive would not save it (' + res.getResponseCode() + ')');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    hit.sh.getRange(hit.row, hit.col.marked + 1).setValue(String(f));
    var rows = noteRows(id, notes, Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss'));
    var nt = markupSheet_().getSheetByName(MARKUP.notes);
    if (nt && rows.length) {
      var out = rows.map(function (r) { return [Utilities.getUuid().slice(0, 8)].concat(r); });
      nt.getRange(nt.getLastRow() + 1, 1, out.length, out[0].length).setValues(out);
    }
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  return { name: got.name, bytes: bytes.length, notes: rows.length };
}

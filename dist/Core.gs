// GENERATED from markup-core.js by build.js - edit that file, not this one.
// PDF markup - the pure parts (no Google services). ES5 so the same file runs in Apps Script (Rhino) and the page.
// Each function has tests in test-markup.js.

// The app writes "<folder>/<ID>.Marked.<YYYYMMDD_HHMMSS>.pdf". Accept only that exact shape for THIS order.
function markedName(id, path) {
  id = String(id == null ? '' : id); path = String(path == null ? '' : path);
  if (!id) return null;
  var slash = path.lastIndexOf('/');
  if (slash < 1) return null;
  var folder = path.slice(0, slash), name = path.slice(slash + 1);
  if (folder.indexOf('/') !== -1 || folder === '.' || folder === '..') return null;
  var prefix = id + '.Marked.';
  if (name.indexOf(prefix) !== 0) return null;
  if (!/^\d{8}_\d{6}\.pdf$/.test(name.slice(prefix.length))) return null;
  return { folder: folder, name: name };
}

// Secret link check: long enough, same length, compared without stopping early.
function keyOk(rowKey, given) {
  var a = String(rowKey == null ? '' : rowKey), b = String(given == null ? '' : given);
  if (a.length < 20 || a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// An AppSheet file cell is a path relative to the sheet's folder, e.g. "Orders_Files/x.pdf".
function splitPath(cell) {
  var s = String(cell == null ? '' : cell).trim();
  if (s === '' || s.indexOf(':') !== -1 || s.charAt(0) === '/') return null;
  var parts = s.split('/');
  for (var i = 0; i < parts.length; i++) if (parts[i] === '' || parts[i] === '.' || parts[i] === '..') return null;
  return { folders: parts.slice(0, -1), name: parts[parts.length - 1] };
}

// Fewer points for the same line (Ramer-Douglas-Peucker); keeps the ends and real corners.
function simplify(pts, tol) {
  if (!pts || pts.length < 3) return (pts || []).slice();
  var keep = [];
  for (var k = 0; k < pts.length; k++) keep.push(false);
  keep[0] = keep[pts.length - 1] = true;
  var stack = [[0, pts.length - 1]];
  while (stack.length) {
    var seg = stack.pop(), a = seg[0], b = seg[1], maxD = -1, idx = -1;
    var ax = pts[a][0], ay = pts[a][1], bx = pts[b][0], by = pts[b][1];
    var dx = bx - ax, dy = by - ay, len = Math.sqrt(dx * dx + dy * dy);
    for (var i = a + 1; i < b; i++) {
      var d = len === 0 ? Math.sqrt(Math.pow(pts[i][0] - ax, 2) + Math.pow(pts[i][1] - ay, 2))
                        : Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / len;
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > tol) { keep[idx] = true; stack.push([a, idx], [idx, b]); }
  }
  var out = [];
  for (var j = 0; j < pts.length; j++) if (keep[j]) out.push(pts[j]);
  return out;
}

function num_(n) { var r = Math.round(n * 100) / 100; return String(r === 0 ? 0 : r); }

// PDF-point stroke -> SVG path for pdf-lib's drawSvgPath(path, {x: ox, y: oy}) (SVG y runs down).
function svgPath(pts, ox, oy) {
  if (!pts || !pts.length) return '';
  var out = [];
  for (var i = 0; i < pts.length; i++) out.push((i ? 'L ' : 'M ') + num_(pts[i][0] - ox) + ' ' + num_(oy - pts[i][1]));
  if (pts.length === 1) out.push('L ' + num_(pts[0][0] - ox + 0.01) + ' ' + num_(oy - pts[0][1]));
  return out.join(' ');
}

// The built-in PDF font covers WinAnsi only (plain letters, Western accents, curly quotes, dashes...).
var WIN_EXTRA_ = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
function needsFullFont(text) {
  var s = String(text == null ? '' : text);
  for (var i = 0; i < s.length; i++) {
    var c = s.charCodeAt(i);
    if (c === 10 || (c >= 32 && c <= 126) || (c >= 160 && c <= 255)) continue;
    if (WIN_EXTRA_.indexOf(s.charAt(i)) !== -1) continue;
    return true;
  }
  return false;
}

// Typed text: one kind of new line, no hidden control characters, no more than 500 characters.
function cleanText(text) {
  var s = String(text == null ? '' : text).replace(/\r\n?/g, '\n').replace(/\t/g, ' ');
  s = s.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '');
  s = s.replace(/^\s+|\s+$/g, '');
  return s.length > 500 ? s.slice(0, 500) : s;
}

// A typed note's lines, wrapped to the room left on the page. widthOf(s) gives a line's width in the same
// units as room. Enter always starts a new line; a word too long for the room is broken by letters.
function wrapLines(text, room, widthOf) {
  var paras = String(text == null ? '' : text).split('\n'), out = [];
  for (var p = 0; p < paras.length; p++) {
    if (!(room > 0)) { out.push(paras[p]); continue; }
    var words = paras[p].split(' '), line = '';
    for (var w = 0; w < words.length; w++) {
      var word = words[w], tryLine = line === '' ? word : line + ' ' + word;
      if (widthOf(tryLine) <= room) { line = tryLine; continue; }
      if (line !== '') { out.push(line); line = ''; }
      while (word.length > 1 && widthOf(word) > room) {
        var n = 1;
        while (n < word.length && widthOf(word.slice(0, n + 1)) <= room) n++;
        out.push(word.slice(0, n)); word = word.slice(n);
      }
      line = word;
    }
    out.push(line);
  }
  return out;
}

// Text boxes -> rows for the Notes tab: [Order, Page, X %, Y %, Text, When]. Up to 200 per save.
function noteRows(id, notes, when) {
  if (Object.prototype.toString.call(notes) !== '[object Array]') return [];
  var out = [];
  for (var i = 0; i < notes.length && out.length < 200; i++) {
    var n = notes[i] || {}, page = Number(n.page);
    if (!(page >= 1) || Math.floor(page) !== page) continue;
    var t = cleanText(n.text);
    if (!t) continue;
    if (/^[=+\-@]/.test(t)) t = "'" + t;
    var x = Math.min(1, Math.max(0, Number(n.x) || 0)), y = Math.min(1, Math.max(0, Number(n.y) || 0));
    out.push([String(id), page, Math.round(x * 1000) / 10, Math.round(y * 1000) / 10, t, when]);
  }
  return out;
}

// Which copy the page starts from: the newest marked copy of this order that is OLDER than the one being made.
function pickBase(id, names, target) {
  var prefix = String(id) + '.Marked.', best = null;
  for (var i = 0; i < (names || []).length; i++) {
    var n = String(names[i]);
    if (n.indexOf(prefix) !== 0 || !/^\d{8}_\d{6}\.pdf$/.test(n.slice(prefix.length))) continue;
    if (n >= target) continue;
    if (best === null || n > best) best = n;
  }
  return best;
}

// Our own two-finger zoom: new zoom from the finger spread at the start (d0) and now (d), kept between min and max.
function pinchZoom(z0, d0, d, min, max) {
  if (!(d0 > 0) || !(d > 0)) return z0;
  return Math.min(max, Math.max(min, z0 * d / d0));
}

// Sharpness when zoomed: canvas pixels per page unit = zoom x screen density,
// capped so one page canvas stays under 'cap' pixels (phones run out of memory past ~16 million).
function pageRes(w, h, dpr, z, cap) {
  var want = dpr * z, most = Math.sqrt(cap / (w * h));
  return Math.round(Math.min(want, most) * 100) / 100;
}

// Set up: the web page address the owner gives (or Google reports). Only a live Apps Script page counts.
function pageAddressOk(u) {
  var s = String(u == null ? '' : u).replace(/^\s+|\s+$/g, '');
  return /^https:\/\/script\.google\.com\/(a\/macros\/[A-Za-z0-9.\-]+|macros)\/s\/[A-Za-z0-9_\-]+\/exec$/.test(s);
}

// Set up: a fresh 32-character secret key for an order, from random bytes (signed or not).
function newKey(bytes) {
  var abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', out = '';
  for (var i = 0; i < 32; i++) out += abc.charAt((bytes[i % bytes.length] & 63));
  return out;
}

if (typeof module !== 'undefined') module.exports = {
  markedName: markedName, keyOk: keyOk, splitPath: splitPath, simplify: simplify,
  svgPath: svgPath, needsFullFont: needsFullFont, cleanText: cleanText, wrapLines: wrapLines, noteRows: noteRows, pickBase: pickBase, pinchZoom: pinchZoom, pageRes: pageRes,
  pageAddressOk: pageAddressOk, newKey: newKey };

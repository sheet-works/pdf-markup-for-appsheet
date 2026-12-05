// Break markup-core.js one way at a time; every break must make a test fail.
var fs = require('fs'), cp = require('child_process');
var src = fs.readFileSync('markup-core.js', 'utf8');
var M = [
  ['name: drop own-id check', "if (name.indexOf(prefix) !== 0) return null;", ''],
  ['name: allow nested folder', "if (folder.indexOf('/') !== -1 || folder === '.' || folder === '..') return null;", ''],
  ['name: loose stamp', "/^\\d{8}_\\d{6}\\.pdf$/", "/^\\d+_\\d+\\.pdf$/"],
  ['key: short keys ok', "a.length < 20 ||", ''],
  ['key: ignore last char', "i < a.length; i++) diff", "i < a.length - 1; i++) diff"],
  ['path: allow ..', "parts[i] === '..'", "false"],
  ['path: allow urls', "s.indexOf(':') !== -1 ||", ''],
  ['simplify: drop corners', "if (maxD > tol)", "if (maxD > tol * 1000)"],
  ['svg: y not flipped', "num_(oy - pts[i][1])", "num_(pts[i][1] - oy)"],
  ['svg: no dot tail', "if (pts.length === 1) out.push", "if (false) out.push"],
  ['font: tick allowed', "return true;\n  }\n  return false;", "return false;\n  }\n  return false;"],
  ['font: extras missing', "if (WIN_EXTRA_.indexOf(s.charAt(i)) !== -1) continue;", ''],
  ['clean: keep controls', "s = s.replace(/[\\u0000-\\u0009\\u000B-\\u001F\\u007F]/g, '');", ''],
  ['clean: no cap', "s.length > 500 ? s.slice(0, 500) : s", "s"],
  ['notes: no formula guard', "if (/^[=+\\-@]/.test(t)) t = \"'\" + t;", ''],
  ['notes: no clamp', "Math.min(1, Math.max(0, Number(n.x) || 0))", "(Number(n.x) || 0)"],
  ['notes: page 0 ok', "if (!(page >= 1) || Math.floor(page) !== page) continue;", "if (isNaN(page)) continue;"],
  ['notes: no cap', "out.length < 200", "true"],
  ['base: allow itself', "if (n >= target) continue;", "if (n > target) continue;"],
  ['base: oldest not newest', "if (best === null || n > best) best = n;", "if (best === null || n < best) best = n;"],
  ['base: any order', "if (n.indexOf(prefix) !== 0 || ", "if ("],
  ['zoom: no max', "return Math.min(max, Math.max(min, z0 * d / d0));", "return Math.max(min, z0 * d / d0);"],
  ['zoom: no min', "return Math.min(max, Math.max(min, z0 * d / d0));", "return Math.min(max, z0 * d / d0);"],
  ['zoom: ignores start zoom', "z0 * d / d0", "d / d0"],
  ['zoom: zero start ok', "if (!(d0 > 0) || !(d > 0)) return z0;", ""],
  ['res: no cap', "Math.min(want, most)", "want"],
  ['res: ignores density', "var want = dpr * z,", "var want = z,"]
  ,['addr: dev ok', "\\/exec$/", "\\/(exec|dev)$/"],
  ['addr: any host', "script\\.google\\.com", "[a-z.]+"],
  ['addr: no trim', ".replace(/^\\s+|\\s+$/g, '')", ""],
  ['addr: query ok', "\\/exec$/", "\\/exec/"],
  ['key: short', "for (var i = 0; i < 32; i++)", "for (var i = 0; i < 31; i++)"],
  ['key: no mask', "(bytes[i % bytes.length] & 63)", "(bytes[i % bytes.length])"]

  ,['wrap: never wraps', "if (widthOf(tryLine) <= room) { line = tryLine; continue; }", "{ line = tryLine; continue; }"],
  ['wrap: loses line', "if (line !== '') { out.push(line); line = ''; }", "if (line !== '') { line = ''; }"],
  ['wrap: no long-word break', "while (word.length > 1 && widthOf(word) > room) {", "while (false) {"],
  ['wrap: drops enter', "var paras = String(text == null ? '' : text).split('\\n')", "var paras = [String(text == null ? '' : text).replace(/\\n/g, ' ')]"],
  ['wrap: no-room wraps anyway', "if (!(room > 0)) { out.push(paras[p]); continue; }", ""],
  ['wrap: off by one letter', "widthOf(word.slice(0, n + 1)) <= room", "widthOf(word.slice(0, n + 1)) < room + 1000"]

];
var killed = 0;
M.forEach(function (m) {
  if (src.indexOf(m[1]) === -1) { console.log('MISSING ' + m[0]); return; }
  fs.writeFileSync('markup-core.js', src.replace(m[1], m[2]));
  var r = cp.spawnSync('node', ['test-markup.js']);
  if (r.status !== 0) killed++; else console.log('SURVIVED ' + m[0]);
});
fs.writeFileSync('markup-core.js', src);
console.log(killed + '/' + M.length + ' mutants killed');

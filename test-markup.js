// Tests for markup-core.js (born red: written before the code). Run: node test-markup.js
var C = require('./markup-core.js');
var pass = 0, fail = 0;
function eq(name, got, want) {
  var g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) pass++; else { fail++; console.log('FAIL ' + name + '\n  got  ' + g + '\n  want ' + w); }
}

// 1. File name the app writes and the script accepts
eq('name ok', C.markedName('o1', 'Orders_Files/o1.Marked.20261204_192857.pdf'), { folder: 'Orders_Files', name: 'o1.Marked.20261204_192857.pdf' });
eq('name other id', C.markedName('o1', 'Orders_Files/o2.Marked.20261204_192857.pdf'), null);
eq('name id prefix trick', C.markedName('o1', 'Orders_Files/o12.Marked.20261204_192857.pdf'), null);
eq('name dots up', C.markedName('o1', '../o1.Marked.20261204_192857.pdf'), null);
eq('name nested folder', C.markedName('o1', 'A/B/o1.Marked.20261204_192857.pdf'), null);
eq('name bad stamp', C.markedName('o1', 'Orders_Files/o1.Marked.2026_19.pdf'), null);
eq('name not pdf', C.markedName('o1', 'Orders_Files/o1.Marked.20261204_192857.png'), null);
eq('name empty', C.markedName('o1', ''), null);
eq('name id with space', C.markedName('Job 7', 'Orders_Files/Job 7.Marked.20261204_192857.pdf'), { folder: 'Orders_Files', name: 'Job 7.Marked.20261204_192857.pdf' });
eq('name id regex chars', C.markedName('a.b', 'F/aXb.Marked.20261204_192857.pdf'), null);
eq('name folder with space', C.markedName('o1', 'My Files/o1.Marked.20261204_192857.pdf'), { folder: 'My Files', name: 'o1.Marked.20261204_192857.pdf' });

// 2. Key check
eq('key same', C.keyOk('TYVc-dl34Hj57FqPjg833L6HBJBhe88S', 'TYVc-dl34Hj57FqPjg833L6HBJBhe88S'), true);
eq('key one off', C.keyOk('TYVc-dl34Hj57FqPjg833L6HBJBhe88S', 'TYVc-dl34Hj57FqPjg833L6HBJBhe88X'), false);
eq('key short', C.keyOk('abc', 'abc'), false);
eq('key blank row', C.keyOk('', ''), false);
eq('key length differs', C.keyOk('TYVc-dl34Hj57FqPjg833L6HBJBhe88S', 'TYVc-dl34Hj57FqPjg833L6HBJBhe88'), false);

// 3. Cell path -> folder + file (the sheet's File column)
eq('path ok', C.splitPath('Orders_Files/test-order-2page.pdf'), { folders: ['Orders_Files'], name: 'test-order-2page.pdf' });
eq('path deep', C.splitPath('A/B/c.pdf'), { folders: ['A', 'B'], name: 'c.pdf' });
eq('path url', C.splitPath('https://x.com/a.pdf'), null);
eq('path dots', C.splitPath('A/../c.pdf'), null);
eq('path scheme', C.splitPath('drive:x/a.pdf'), null);
eq('path blank', C.splitPath(''), null);

// 5. Stroke simplify keeps ends and corners, drops near-straight points
eq('simplify line', C.simplify([[0,0],[1,0.01],[2,0],[3,0.01],[4,0]], 0.5), [[0,0],[4,0]]);
eq('simplify corner', C.simplify([[0,0],[5,0],[5,5]], 0.5), [[0,0],[5,0],[5,5]]);
eq('simplify one', C.simplify([[1,2]], 0.5), [[1,2]]);
eq('simplify empty', C.simplify([], 0.5), []);

// 6. Stroke -> SVG path for pdf-lib drawSvgPath (y down from the given origin)
eq('svg path', C.svgPath([[10,20],[30,40]], 10, 50), 'M 0 30 L 20 10');
eq('svg dot', C.svgPath([[10,20]], 10, 50), 'M 0 30 L 0.01 30');

// 7. Which font: built-in (WinAnsi) or the full font
eq('font plain', C.needsFullFont('Buff out 50°C café ½ “ok” — $120'), false);
eq('font tick', C.needsFullFont('done ✓'), true);
eq('font arrow', C.needsFullFont('move → left'), true);
eq('font emoji', C.needsFullFont('ok 🙂'), true);
eq('font empty', C.needsFullFont(''), false);

// 8. Typed text clean-up
eq('clean trims', C.cleanText('  hello  '), 'hello');
eq('clean controls', C.cleanText('a\u0000b\u0007c'), 'abc');
eq('clean keeps newline', C.cleanText('line 1\nline 2'), 'line 1\nline 2');
eq('clean crlf', C.cleanText('a\r\nb'), 'a\nb');
eq('clean long', C.cleanText(new Array(600).join('x')).length, 500);

// 9. Notes rows for the Notes tab (one per text box)
eq('notes ok', C.noteRows('o1', [{ page: 2, x: 0.25, y: 0.5, text: ' Scratch ' }], '2026-12-04 19:40:00'),
  [['o1', 2, 25, 50, 'Scratch', '2026-12-04 19:40:00']]);
eq('notes drop empty', C.noteRows('o1', [{ page: 1, x: 0.1, y: 0.1, text: '   ' }], 't'), []);
eq('notes clamp', C.noteRows('o1', [{ page: 1, x: 1.4, y: -0.2, text: 'a' }], 't'), [['o1', 1, 100, 0, 'a', 't']]);
eq('notes bad page', C.noteRows('o1', [{ page: 0, x: 0.1, y: 0.1, text: 'a' }, { page: 'x', x: 0, y: 0, text: 'b' }], 't'), []);
eq('notes not list', C.noteRows('o1', 'nope', 't'), []);
eq('notes cap 200', C.noteRows('o1', new Array(250).fill({ page: 1, x: 0, y: 0, text: 'a' }), 't').length, 200);
eq('notes formula guard', C.noteRows('o1', [{ page: 1, x: 0, y: 0, text: '=IMPORTXML(1)' }], 't')[0][4], "'=IMPORTXML(1)");

// 10. Which copy the page starts from: the newest earlier marked copy of THIS order, else the original
eq('base newest earlier', C.pickBase('o1', ['o1.Marked.20261204_180000.pdf', 'o1.Marked.20261204_190000.pdf', 'o1.Marked.20261204_200000.pdf', 'x.pdf'], 'o1.Marked.20261204_195000.pdf'), 'o1.Marked.20261204_190000.pdf');
eq('base none', C.pickBase('o1', ['test.pdf'], 'o1.Marked.20261204_195000.pdf'), null);
eq('base not same-length order', C.pickBase('o1', ['a1.Marked.20261204_190000.pdf'], 'o1.Marked.20261204_195000.pdf'), null);
eq('base not other order', C.pickBase('o1', ['o12.Marked.20261204_190000.pdf'], 'o1.Marked.20261204_195000.pdf'), null);
eq('base not itself', C.pickBase('o1', ['o1.Marked.20261204_195000.pdf'], 'o1.Marked.20261204_195000.pdf'), null);
eq('base ignores junk names', C.pickBase('o1', ['o1.Marked.2026.pdf', 'o1.Marked.20261204_190000.pdf.bak'], 'o1.Marked.20261204_195000.pdf'), null);

// 11. Our own two-finger zoom (the browser's page zoom is off, so the bar can't be lost)
eq('zoom spread doubles', C.pinchZoom(1, 100, 200, 1, 4), 2);
eq('zoom pinch in stops at 1', C.pinchZoom(1.5, 200, 50, 1, 4), 1);
eq('zoom stops at max', C.pinchZoom(3, 100, 300, 1, 4), 4);
eq('zoom no start distance', C.pinchZoom(2, 0, 150, 1, 4), 2);
eq('zoom from zoomed', C.pinchZoom(2, 120, 90, 1, 4), 1.5);
// Sharpness when zoomed: pixels per page point, capped so phones don't run out of memory
eq('res plain', C.pageRes(390, 552, 3, 1, 5e6), 3);
eq('res zoomed under cap', C.pageRes(390, 552, 2, 2, 5e6), 4);
eq('res capped', C.pageRes(390, 552, 3, 4, 5e6), 4.82);
eq('res never above zoom x dpr', C.pageRes(100, 100, 2, 1.5, 5e6), 3);

// 12. Set up (copier's sheet): the page address they paste or Google gives, and fresh keys
eq('addr ok', C.pageAddressOk('https://script.google.com/macros/s/AKfycbz8hcnTSjW_eRMALuyFz920wpuWbJqzCx3PS6GGS6tMz09dKseZ-qZW2eS1JvWKlkQH/exec'), true);
eq('addr workspace ok', C.pageAddressOk('https://script.google.com/a/macros/acme.com/s/AKfycbzXYZ_12-3/exec'), true);
eq('addr dev no', C.pageAddressOk('https://script.google.com/macros/s/AKfycbzXYZ/dev'), false);
eq('addr other site no', C.pageAddressOk('https://evil.example/macros/s/AKfycbzXYZ/exec'), false);
eq('addr http no', C.pageAddressOk('http://script.google.com/macros/s/AKfycbzXYZ/exec'), false);
eq('addr with query no', C.pageAddressOk('https://script.google.com/macros/s/AKfycbzXYZ/exec?x=1'), false);
eq('addr trims spaces', C.pageAddressOk('  https://script.google.com/macros/s/AKfycbzXYZ/exec  '), true);
eq('addr blank no', C.pageAddressOk(''), false);
eq('key from bytes', C.newKey([0, 1, 2, 63, 64, 255, -1, -128].concat(new Array(24).fill(5))).slice(0, 8), 'ABC_A__A');
eq('key length 32', C.newKey(new Array(40).fill(7)).length, 32);
eq('key passes check', C.keyOk(C.newKey(new Array(32).fill(9)), C.newKey(new Array(32).fill(9))), true);

// 13. Walk 4 Dec 2026: on a fresh copy Google's getUrl() gave a dead address (Page Not Found).
//     Set up must never take Google's answer; it always asks for the Web app URL the owner copies.
var SETUP = require('fs').readFileSync(__dirname + '/Setup.gs', 'utf8');
eq('setup ignores getUrl', /getService\(\)\.getUrl/.test(SETUP), false);
eq('setup always asks', /ui\.prompt\(/.test(SETUP), true);

// 14. Long typed notes wrap to the room left on the page (walk 4 Dec: a long note ran off the page edge).
var W10 = function (x) { return x.length * 10; };
eq('wrap fits', C.wrapLines('aa bb', 100, W10), ['aa bb']);
eq('wrap at words', C.wrapLines('aa bb cc', 50, W10), ['aa bb', 'cc']);
eq('wrap keeps enter', C.wrapLines('aa\n\nbb', 50, W10), ['aa', '', 'bb']);
eq('wrap long word', C.wrapLines('abcdefgh', 30, W10), ['abc', 'def', 'gh']);
eq('wrap word after long', C.wrapLines('abcdefgh ij', 30, W10), ['abc', 'def', 'gh', 'ij']);
eq('wrap no room = no wrap', C.wrapLines('aa bb cc', 0, W10), ['aa bb cc']);
eq('wrap never wider', C.wrapLines('the quick brown fox jumps over the lazy dog again', 70, W10).every(function (l) { return W10(l) <= 70; }), true);
eq('wrap keeps all words', C.wrapLines('one two three four five', 60, W10).join(' '), 'one two three four five');

// 15. Licence holder is Sheet Works, same as push-from-sheet (Poe 5 Dec: "match them").
var BUILD = require('fs').readFileSync(__dirname + '/build.js', 'utf8');
eq('licence head Sheet Works', /Sheet Works \(MIT licence\)\. Paste/.test(BUILD), true);
eq('licence no old holder', /eskimo joe/.test(BUILD), false);

console.log(pass + ' pass, ' + fail + ' fail');
process.exitCode = fail ? 1 : 0;

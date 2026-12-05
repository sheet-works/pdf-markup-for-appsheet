// PDF markup - Set up for a copied app (Sheet Works, MIT).
// Run once after Deploy: saves the page address, gives every order a fresh secret key, clears marked copies that
// belong to someone else, puts the two sample PDFs in place if they are missing, and clears old typed notes.

function onOpen() {
  SpreadsheetApp.getUi().createMenu('PDF markup').addItem('Set up', 'markupSetup').addToUi();
}

function markupSetup() {
  var ui = SpreadsheetApp.getUi(), ss = markupSheet_(), done = [];
  // 1. The page address: always pasted by the owner. Google's own getUrl() can hand back a dead address
  //    on a copied project (seen 4 Dec 2026), so it is never used.
  var r = ui.prompt('PDF markup - Set up',
    'Paste your Web app URL.\n\nIn Apps Script: Deploy > Manage deployments > under Web app, press Copy (it ends in /exec).',
    ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var url = r.getResponseText().replace(/^\s+|\s+$/g, '');
  if (!pageAddressOk(url)) {
    ui.alert('That is not a Web app URL ending in /exec.\n\nDeploy first: Deploy > New deployment > Web app, Who has access: Anyone > Deploy. Then run Set up again.');
    return;
  }
  var st = ss.getSheetByName('Settings');
  if (!st) { ui.alert('The Settings tab is missing. Copy the app again.'); return; }
  st.getRange('B2').setValue(url);
  done.push('Page address saved');

  // 2. Orders: fresh keys, no marked copies from the old owner, sample PDFs in place.
  var sh = ss.getSheetByName(MARKUP.table), data = sh.getDataRange().getValues(), head = data[0], c = {};
  for (var name in MARKUP.cols) { c[name] = head.indexOf(MARKUP.cols[name]); if (c[name] < 0) { ui.alert('Column "' + MARKUP.cols[name] + '" is missing on ' + MARKUP.table + '.'); return; } }
  var made = 0, keys = 0;
  for (var row = 1; row < data.length; row++) {
    if (!data[row][c.id]) continue;
    sh.getRange(row + 1, c.key + 1).setValue(newKey(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid())));
    sh.getRange(row + 1, c.marked + 1).setValue('');
    keys++;
    var p = splitPath(data[row][c.pdf]);
    if (p && MARKUP_SAMPLES[p.name] && p.folders.length === 1) {
      var folder = markupFolder_(p.folders);
      if (!folder) folder = DriveApp.getFileById(ss.getId()).getParents().next().createFolder(p.folders[0]);
      if (!markupFileIn_(folder, p.name)) {
        folder.createFile(Utilities.newBlob(Utilities.base64Decode(MARKUP_SAMPLES[p.name]), 'application/pdf', p.name));
        made++;
      }
    }
  }
  done.push(keys + ' orders given a fresh key');
  if (made) done.push(made + ' sample PDFs put in place');

  // 3. Typed notes from the old owner go.
  var nt = ss.getSheetByName(MARKUP.notes);
  if (nt && nt.getLastRow() > 1) { nt.getRange(2, 1, nt.getLastRow() - 1, nt.getLastColumn()).clearContent(); done.push('Old notes cleared'); }

  SpreadsheetApp.flush();
  ui.alert('PDF markup - Set up done',
    done.join('\n') + '\n\nOpen the app, tap the sync button once, then open an order and tap Mark up order.',
    ui.ButtonSet.OK);
}

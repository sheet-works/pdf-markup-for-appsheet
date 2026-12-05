# PDF markup for AppSheet

Draw on and type notes on a PDF from inside an AppSheet app, and get the marked-up PDF back in the row with no re-upload and no sync.

Built for a question on the AppSheet community forum ("PDF editing in-app", thread 417111): inspectors needed to open a customer's order PDF on site, mark it up, and have the app point at the marked copy by itself.

![Mark up order, draw, type a note, Save, back in the app](screenshots/0%20how%20it%20works.gif)

![Mark-up page](screenshots/1%20mark-up%20page.png)

## What it does

- Tap **Mark up order** on a row. The order's PDF opens on a mark-up page, all pages.
- **Pen**: draw with a finger or a mouse. Two fingers zoom on a phone.
- **Text**: type a note with the keyboard and place it on the page. Long notes wrap to fit the page.
- **Save**: the marked-up PDF is saved as a new dated copy next to the original (`<ID>.Marked.<date>_<time>.pdf`). The row's **Marked** column points at it straight away.
- The original PDF is never changed. The next mark-up starts from the latest marked copy, so marks build up and every round is kept.
- Each typed note is also written as its own row on a **Notes** tab (order, page, position, text, time), so notes can be filtered and counted later.

![The order after saving](screenshots/2%20order%20after%20save.png)

## Try it (about 10 minutes)

It takes two copies, because AppSheet's copy brings the app but not the sheet's script to another Google account.

1. Copy the sheet (this brings the script): https://docs.google.com/spreadsheets/d/13NU9mZs8p0yeHJV8yDY7mLN7tS6PYPHuOwyF5Bl288Y/copy
2. Copy the app and press **Copy and Customize**: https://www.appsheet.com/templates?appGuidString=d632a9e1-955c-4542-a45f-0066336173d4
3. In the app copy, point both tables at the sheet from step 1: **Data > Notes > Table settings > Storage > Source Path > browse for more data > Google Sheets**, pick your copy, set the worksheet to **Notes**, **Done**. Same for **Orders** (worksheet **Orders**). Then **Save** before leaving the editor.
4. In your copied sheet: **Extensions > Apps Script > Deploy > New deployment > Deploy**. The settings are already filled in (Web app, Execute as: Me, Who has access: Anyone).
   Google then shows "Google hasn't verified this app". That's normal for a script you own and haven't published: **Advanced > Go to PDF markup (unsafe) > Allow**.
5. **Deploy > Manage deployments**, and under Web app press **Copy**. Back in the sheet: **PDF markup > Set up**, paste, **OK**. This saves the page address, gives every order its own secret key and puts the sample PDFs in place.
6. Open the app, sync once, open an order, tap **Mark up order**.

## How it works

- The sheet's own Apps Script serves the mark-up page as a web app that runs as the sheet's owner. The PDF is read from and saved to the app's own Drive folder by that script. Nobody else's server handles your data, and there's no API plan. It works on a free AppSheet account.
- The page draws the PDF with PDF.js and writes the marks into the PDF with pdf-lib, inside the browser. Those libraries are loaded from jsDelivr, and each file is checked against a fixed SHA-384 hash before it runs. The customer's document only travels between the device and the owner's Google account.
- The app's grouped action first sets **Marked** to the new file name, then opens the page with that name. The page fills that file on Save. That's why the app shows the new copy without a sync.
- Every order has its own 32-character key in its link. The page only opens the order the key belongs to, and only writes a file named for that order.

## Using it in your own app

Copy these from the sample into your app: the **Key**, **Marked** and **Mark up** columns, the **Settings** tab, the **Notes** tab, and the two actions (set Marked, open the page) grouped as **Mark up order**. Then change the `MARKUP` names at the top of `Markup.gs` to your table and column names, and run **PDF markup > Set up**. (This part hasn't been walked step by step in someone else's app yet. Ask in the thread if you get stuck.)

If you'd rather not copy the app, `share/Code.gs` and `share/Page.html` are the whole engine as two files to paste into a sheet's Apps Script.

## Limits

- On free Google accounts, Google puts a bar at the top of the page: "This application was created by a Google Apps Script user". You can close it. It can't be removed.
- The marked PDF shows in the app straight away. Typed notes show in the Notes list after a sync.
- Deploying and the "unverified" screen happen once per copy.
- If the browser is signed in to more than one Google account, Google can show "Page not found" instead of the mark-up page. That's a known Google Apps Script issue, not AppSheet. Seen on an Android phone whose Chrome had two accounts; it opened fine with no second account. A desktop browser with two accounts may do the same.
- The app's Open mark up page action ends its link with `&go=1` so the link doesn't end in `.pdf`. Without that, the AppSheet Android app downloads the link as a PDF instead of opening the page. Keep it if you copy the action into your own app.
- Anyone who has an order's Mark up link can open and mark up that one order. Treat the link like the order itself.

## Tested

- iPhone, AppSheet app: draw, zoom, typed note, save.
- Mac, Chrome, AppSheet in the browser: opens in a new tab, save, Marked updates with no sync.
- Mac, Brave with Shields on: opens, save, Marked updates with no sync.
- Windows 11 laptop, Chrome, AppSheet in the browser: opens in a new tab, save, file in Drive.
- Android (Samsung): the mark-up page opens and saves. From the AppSheet app it hit the two-accounts limit above, because that phone's Chrome had two Google accounts, so the full app-to-save run on Android hasn't been seen yet.
- A cold copy from a second Google account using the steps above: deploy, Set up, mark up and save all worked, and Marked updated with no sync.

Not yet tested: Brave on Windows, and the AppSheet Android app on a phone with one Google account in Chrome.

## Developing

`markup-core.js` holds the rules (file names, keys, paths, wrapping, notes rows and so on). It runs both in Apps Script and on the page. `build.js` makes `dist/` (the project's files) and `share/` (the two paste files) from it.

```
node test-markup.js   # 81 tests
node mutants.js       # breaks the core 39 ways; every break must fail a test
node build.js
```

## Credits

- [PDF.js](https://github.com/mozilla/pdf.js) (Mozilla, Apache-2.0) draws the pages.
- [pdf-lib](https://github.com/Hopding/pdf-lib) (MIT) writes the marks into the PDF.
- [@pdf-lib/fontkit](https://github.com/Hopding/fontkit) (MIT) and [DejaVu Sans](https://dejavu-fonts.github.io/) (free licence) handle notes in other alphabets.
- Thanks to Sirotti for the question, and to Suvrutt Gurjar, Gregg Balderrama and Aurelien in thread 417111, whose questions and tips set what this needed to do.

These libraries load at run time from jsDelivr. They aren't copied into this repo.

## Licence

MIT, Sheet Works. See `LICENSE`.

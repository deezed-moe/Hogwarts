# Operasi Pengawas — Rekod Rumah SMSTJ

The deployed dashboard reads and saves shared data through Google Sheets. It includes house merit totals, records, demerit checkboxes, chart settings and presentation mode. Opening `index.html` directly uses a separate local preview.

## Source spreadsheets

The script already contains the four spreadsheet IDs and tab IDs supplied for LEWAT, KAMAR, DEMERIT and PARCEL. It reads those tabs when the dashboard loads. Keep a separate dashboard spreadsheet for settings, house merit totals, dashboard checkboxes and archives.

The account deploying Apps Script needs viewing access to all four source spreadsheets and editing access to the dashboard spreadsheet. The source tabs are read only. Ticking DEMERIT in this dashboard saves the tick in the dashboard spreadsheet and does not update the original source sheet.

The reader recognizes the usual column headings from the earlier projects. If a source has different headings, run `inspectRumahSources` in Apps Script and check the execution log. For each source it reports the tab name and recognized header row. If the headings are not in the configured tab, it names any other tab in that spreadsheet that has them. Share the column headings if the mapping needs adjusting. Source contents and permissions have not been verified against the live spreadsheets.

PAPAR shows today's LEWAT and KAMAR entries and unclaimed parcels from all dates. The dashboard uses submission time when available for today's entries. House merit totals are entered using the button at the top. Source records are not automatically converted to merit points.

After replacing `Code.gs`, use **Deploy → Manage deployments → Edit → New version → Deploy**. Keep the existing web app URL if editing the same deployment. Run `authorizeRumahSheets` to check access. Then deploy the updated website files to Netlify.

## Google Sheets and Apps Script

1. Create a Google spreadsheet for the dashboard and copy the ID between `/d/` and `/edit` in its URL.
2. Create a standalone project at https://script.google.com. Paste the contents of `Code.gs` into its editor.
3. In **Project Settings → Script Properties**, add `RUMAH_SPREADSHEET_ID` with the spreadsheet ID.
4. Run `generateRumahToken` from the function selector. Copy the execution log token into a new Script Property named `RUMAH_SHARED_TOKEN`.
5. Run `authorizeRumahSheets` and approve Sheets access. The script creates `Data Operasi Pengawas`, `Rekod Rumah`, and `Arkib Operasi Pengawas` tabs.
6. Select **Deploy → New deployment → Web app**. Execute as your account and select **Anyone** if your school account permits it. Copy the URL ending in `/exec`.

## GitHub and Netlify

1. Extract the ZIP and copy its contents to the GitHub repository root. Keep `netlify/functions/dashboard.js` and `Code.gs` in their folders. GitHub Desktop preserves these folders when you copy the extracted contents into the local repository.
2. Import the repository into Netlify. Leave the base directory blank and use the included `netlify.toml`. The Functions directory is `netlify/functions` and the publish directory is `public`.
3. Add `RUMAH_APPS_SCRIPT_URL` with the `/exec` URL and `RUMAH_SHARED_TOKEN` with the same token as Apps Script in Netlify environment variables. Make them available to Functions.
4. Deploy or redeploy. Open the live site and look for **Disambungkan ke Google Sheets**. Save house totals or a checkbox and check the `Rekod Rumah` tab. Reload the site on another device to see the saved changes.

The dashboard loads records from the configured source tabs. Use **TETAPKAN SEMULA DATA → MUAT TURUN SALINAN DATA** to download a backup. Resetting archives and hides the source records currently shown in this dashboard. It leaves the original spreadsheets unchanged.

```json
{"records":[{"id":"example-1","type":"lewat","name":"Murid Contoh","date":"2027-01-05","submittedAt":"2027-01-05","house":"RAJA MELEWAR","form":2,"points":0}]}
```

Types are `lewat`, `kamar`, `demerit`, `merit` and `parcel`. Use `claimed:true` or `claimedAt` to exclude collected parcels from PAPAR MODE. `deliveredAt` supplies the parcel delivery date. House names are RAJA MELEWAR, TUNKU KURSIAH, RAJA HITAM and TUNKU BURHANUDDIN. Forms are numbered 1–5. Imports merge by ID.

The dashboard has no login. Anyone who can reach the deployed site can view and change its records. Arrange staff access restrictions before using official student data. If two devices edit simultaneously, a stale save is rejected and the page must be reloaded to obtain the latest data.

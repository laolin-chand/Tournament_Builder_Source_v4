# Tournament Builder — Source v4

Complete static PWA, including the full-time score-card summary and latest-ten dashboard display.

## Deploy
1. Extract the ZIP.
2. Upload the entire contents of the `dist/` directory to an HTTPS static hosting provider. Keep all files and subdirectories intact. Alternatively connect your Git repository with `dist` as the output directory.
3. Open the deployment URL online, wait for **Offline ready**, and use **Install app** in the sidebar where supported.
4. If moving from another site or browser, export **Data backup** from the original app and use **Import backup** on the new one.

## Modify and test
Install Node.js 20+ (no third-party dependencies), open a terminal in this directory, then run:
```
npm run build
npm test
```
Deploy the rebuilt `dist/` folder. See README.md for installation, hosting, offline storage and feature instructions.

## New results page
Choose **Full-time results** in the sidebar. The cards appear only after full-time confirmation. Choose **Open latest 10 display** for a read-only live view on this device, or **Export latest 10 JSON** for a structured snapshot.

The dashboard and the updated PWA work offline after caching. The live display uses the same browser's local tournament storage; sharing live results across devices would require a shared backend or sync service. See README.md for the future integration pathway.

All tournament data remains stored locally on the device. Export backups regularly. This ZIP contains source code and demo content, not your personal tournament records.

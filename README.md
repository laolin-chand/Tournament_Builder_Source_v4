# Tournament Builder PWA

Tournament Builder is a dependency-free, static HTML, CSS and JavaScript application. It works offline after one successful online load and service-worker activation.

## Use and install

1. Open the application over HTTPS in a current browser. Wait for **Offline ready** in the side navigation.
2. Select **Install app** in the sidebar (on phones and tablets, first open **Menu**). Follow the browser prompt or the platform-specific help.
3. On Windows or macOS with Chrome/Edge, install using the address-bar install icon or the browser menu. On macOS Sonoma or later, Safari also offers File → Add to Dock.
4. Android: open Chrome, use its menu and Install / Add to Home screen.
5. iPhone and iPad: open in Safari, Share → Add to Home Screen; enable Open as Web App if offered, then Add. Launch the installed icon and verify Offline ready while still connected.

The installed app includes a TB icon and launch artwork. Operating-system splash-screen handling varies; the app itself also has a launch screen.

## Build and test the source

Prerequisite: Node.js 20+ with npm. No third-party dependencies.
From the repository root:

```sh
npm run build
npm test
```

Build refreshes the service-worker cache release hash from the actual static assets. Use the complete `dist/` directory as the deployment output. Never edit a deployment's files individually without rebuilding.

For local development, run a static web server, for example:
```sh
python3 -m http.server 8080 --directory dist
```
Open http://localhost:8080/ on the same machine. A filesystem URL (file://) or ordinary HTTP on another device is not appropriate for PWA installation because service workers require a secure context.

## Deploy online

1. Keep a copy of tournament data using **Data backup** in the existing app.
2. Put the source in your own Git repository if you wish to host it independently. Do not include an exported tournament backup in the source or public output.
3. Run npm run build and npm test (or set these in your hosting provider's build configuration).
4. Use a static website host such as Cloudflare Pages, Netlify or another HTTPS-capable static hosting service. If the host has a dashboard, connect your Git repository and select the static output directory `dist`; alternatively upload the contents of `dist/` intact using the host's static upload workflow.
5. Enable HTTPS. Preserve relative paths (manifest, sw.js, scripts, CSS and icons) under the same published URL; serve sw.js as JavaScript, the manifest as application/manifest+json or application/json, and PNGs as image/png. Do not redirect app resources to a login page; the private host must serve authenticated requests to all app resources.
6. Set a revalidation/no-cache policy for sw.js where supported, and avoid excessively long caching of unversioned static assets. The service worker precaches an internally versioned release and only activates after successful installation. Close old app windows and reopen after deployment to activate a waiting release.
7. Open the HTTPS site once in a supported browser. Wait for Offline ready, install it, disconnect the network, reopen and test score entry and standings. Reconnect when ready.
8. If the site origin changes, your local data will not automatically move. Use Import backup in the new app instance.

## Data & limitations

- All tournament data stays in the browser's localStorage at the existing key `sevens.manager.v1`. No data migration, central server, cloud sync or multi-user login has been added.
- The application itself is cached locally, including its JavaScript, styles, app manifest and icons. No tournament data is placed in the service-worker cache.
- Export backups regularly. Clearing browser/site data, private browsing, browser storage eviction, a device failure, or switching browser/profile may remove or separate the data and offline cache. Installed app storage behavior may differ across OS/browser combinations.
- For offline access the app shell stays available on the device after its first successful load, even when the original host cannot be reached. Do not use a shared device for confidential tournament data; signing out of the host does not erase local records.
- Installation menus and OS splash screens vary by browser and platform. Native iOS launch artwork is included for common phone/tablet sizes; the HTML launch screen covers other layouts.

## Regression checks

`npm test` runs the previous fixture, standings, fair-play card bonus, knockout layout, score validation and appearance tests, together with manifest, asset-version, offline cache, failure isolation, same-origin cache and data-preservation tests.

## Schedule across multiple grounds

In a draft tournament, open **Settings → Fixture scheduling**. Set Playing grounds (1–12), and under **Ground allocation** choose either the fastest schedule using available grounds or main-ground priority. Choose the main ground and its match weight (2–10 times that of each secondary ground). With 24 fixtures, 3 grounds, and 2× weighting, the main ground receives 12 matches and each other ground 6. For small fixture counts, rounding prioritises the main ground and a secondary ground may have no fixtures. The projected distribution is shown before saving, and actual counts and the ground filter appear under Fixtures & results. Ground priority may extend the competition; recovery and ground-clash checks still apply. Manual scheduling may change the actual distribution. Changes affecting existing draft fixtures require confirmation; published schedules stay intact unless duplicated into a draft.

## Player scoring events

Open **Fixtures & results → Score / Edit score**, or the equivalent knockout result editor. Use **Add scoring event** to log each successful try, conversion, penalty kick or penalty try. Select the team and enter the scorer's name and/or jersey number. The period is optional. A penalty try is credited to the team, so player fields are disabled. In manual mode the event totals are a reference. Turn on **Automatically calculate scores from scoring events** to fill the half-time score from first-half events and the cumulative full-time score from all events, including extra time. Assign every event a period before confirming an automatic result. Turning the option off restores the manual score draft. The preference is saved per match when saving the result; existing matches default to manual. Official standings and knockout progression change only when you confirm a result. In manual mode, save scorer details independently or with the result. Scorer details are retained in the full tournament backup and included in the dedicated **Export scorers CSV** file. Clearing a match result or duplicating a completed tournament as a draft clears the associated events.

## Full-time results and dashboard integration

Use **Full-time results** in the sidebar to view individual score cards for all confirmed pool and knockout matches in the selected tournament. Scheduled and half-time-only matches are not shown. A confirmed 0–0 is a valid result; missing half-time scores are labelled as not recorded. Correcting or clearing a result updates or removes its card. The latest results are ordered by the first full-time confirmation timestamp. Corrections keep that original position; older records without confirmation timestamps appear by reverse scheduled fixture order (knockout rounds follow pool matches).

**Open latest 10 display** opens a read-only page in a separate tab, pinned to the selected tournament. It displays up to ten confirmed match cards and updates automatically when results are saved, corrected, or removed in another tab using the same browser profile and site origin. It also works offline after the updated PWA is cached. No new data service, cloud synchronisation or multi-device functionality is introduced. To display results on an external screen with another computer or browser profile, a shared backend or a separate authorised sync integration is required. A dashboard on the same computer can be shown on an extended display.

**Export latest 10 JSON** downloads a versioned feed (`schemaVersion: 1`) with the tournament ID/name/division, stable match IDs, match labels, stage, team IDs/names, full-time and optional half-time scores, original confirmation timestamp (null for legacy results), and optional date/time/ground metadata. It excludes player names and card details. The shared `dist/results.js` module's `latestResultsFeed(tournament)` function is the integration point for future dashboard software. The export is a snapshot, not a remotely accessible API. The existing backup format remains compatible.

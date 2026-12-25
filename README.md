# Tanits Toon · Wall of Wishes

A shared New Year’s wall for hosq. Guests draw or type on a phone, the projector shows the result, and a moderator can hide it or restore it. Everything visual, including the QR encoder and fonts, is here. There is no external drawing service.

**This folder is a local project.** Nothing in the local steps below creates a Cloudflare resource, uploads to GitHub or publishes the wall. The two database IDs in `wrangler.jsonc` are placeholders.

## 1. Open the local preview

If the preview is already running, start with [the rehearsal](http://127.0.0.1:8788/demo). If the browser says it cannot connect, follow the steps below.

1. Install a recent Node.js LTS **with npm** (Node 24 or newer is recommended). Use Terminal, type `cd ` including the space, drag this project folder from Finder into Terminal and press Return. You should be in the folder containing `package.json`. Use `node -v` and `npm -v` to check.
2. On first setup, run these lines in order. Internet is needed to install the development tools, not to fetch fonts or artwork while viewing the wall.

   ```sh
   npm ci
   npm run setup
   npx wrangler d1 migrations apply DB --local
   npm run dev
   ```

3. Keep that Terminal window open. `npm run dev` is `wrangler pages dev public --ip 127.0.0.1 --port 8788`; `npx wrangler pages dev` also reads the output folder from the config. Use the address printed by Wrangler if the port differs. Stop with **Control+C**. On later visits just run `npm run dev`. Do not double-click `index.html`.
4. Open [the wall](http://127.0.0.1:8788/wall) in one window, [the guest editor](http://127.0.0.1:8788/wish) in a second and [moderation](http://127.0.0.1:8788/admin) in a third. For local admin use current Chrome or Chromium. Open `.dev.vars` in the editor (Finder: Command+Shift+period to show hidden files); use the value after `ADMIN_PASSWORD=`. The setup script generates private local values once, never overwriting an existing file. Do not share this file. Local work is stored under `.wrangler/state/`, including across restarts. Keep that folder if the local entries matter.

**Local is not a public QR test.** A local QR contains `127.0.0.1` or `localhost`, which points to the scanning phone itself. Use the HTTPS Pages preview below for a real phone or Pencil test across Wi-Fi/mobile networks. The app uses same-origin requests; no server on the phone, shared Wi-Fi, browser extension or extra backend is required. Do not expose the development server publicly.

### How to operate

| Address | What to do |
| --- | --- |
| `/wish` | Draw with a finger, pen or mouse. Choose a weight and colour, erase, undo, redo or clear the drawing. Text and its palette are independent. Check the combined preview and notice before sending. A failed send keeps the draft in the same tab. Retry unchanged, even after a refresh; it reuses the submission ID. Success is only shown after D1 confirms. “Make another wish” or 20 seconds of inactivity resets the shared station after success. |
| `/wall` | Click/tap the projection or press **F** to toggle fullscreen. The cursor hides when idle. Keep this window foregrounded. It requests screen wake lock where supported; test the device sleep policy separately. The native canvas is **4480 × 1760 (28:11)**, fitted without stretching or cutting off its corners. Unused display space is wall-coloured. The initial bilingual invitation gives way to real wishes. |
| `/admin` | Wishes appear automatically, newest first. Search ID or text, filter, hide or restore without deleting, or pause/resume submissions. Hidden items send only a removal marker to the public wall. Already viewed content cannot be taken back from a viewer’s device. A pause does not remove existing work. Sign out when finished. A session lasts 10 hours. |
| `/demo` | No login, writes, API reads or real wishes. Select 10, 50, 100, 300, 500 or 1,000 mixed examples, add one or 12, and collapse the controls. Press **H** to hide/show controls completely. First open online on HTTPS or localhost and wait for **Offline ready**, then test a reload without internet in the same browser. This caches only the demo. For a first launch with no internet, serve the installed project locally. Clearing site data removes the offline copy. The demo QR still points to `/wish`; never send real wishes from a rehearsal on a production domain. |

The wall keeps moving offline if already open. It retries with backoff and catches up on reconnect. A fresh live wall needs the server to load entries. The admin and wall poll every 2 seconds; guests do not poll. After the initial paginated load the server returns only newer revisions, including visibility changes and pause state. During a burst, arrivals share the centre; up to 48 feature together and any overflow pulses in place, without a long queue. Stored seeds and insertion order keep each composition stable; animation does not write to the database.

### Export from the admin screen

Wait until the latest entries arrive and “Reconnecting…” disappears. Pause submissions for a final consistent archive.

- **All wishes · JSON** includes hidden entries, Unicode text, ordered strokes, UTC dates, visibility and layout data. **Text · CSV** includes all rows, with a UTF-8 marker and spreadsheet formula protection. Search and filters do not truncate these files.
- **SVG** and **PNG** beside each entry download just that wish, including its text if present. PNG has a transparent background. SVG keeps editable paths and masks for erasing; text uses named fonts, so use the included fonts or PNG when exact lettering matters.
- **Wall · PNG** renders all current visible wishes at 4480 × 1760 in their settled positions, including art and branding. Select **Without logo, title and QR** to omit those elements. This is the stable composition, not a capture of an in-flight spotlight or of the admin screen.
- These files can contain unpublished/hidden content. Keep them private. For a restorable SQL backup including settings, see section 5.

## 2. Change the design

Open **`public/js/config.js`**. Change one value at a time; save and refresh. It is public and also imported by the server. **Never put passwords or keys there.**

| Setting | Use |
| --- | --- |
| `theme` | Wall and ink colours, palette, font families, logo path (`''` hides the mark). Local Lexend echoes the community mapping interface. Armenian uses Noto Sans Armenian, Cyrillic and headlines use Unbounded. Font files, matching licenses and the local hosq mark are in `public/assets/`. CSS font declarations are in `public/css/style.css`. |
| `editor` | Text length in Unicode code points (100), three brush widths, eraser width in 720 × 420 drawing units, point/stroke/body limits and inactivity timeout in milliseconds. `resetMs: 0` disables automatic reset. The server validates against the same limits. |
| `wall` | Minimum/maximum sizes, `motion` intensity, feature, replay, settle and idle timing in milliseconds (`idleMs: 0` disables refocus). Keep native dimensions unchanged. |
| `wall.qr` | Size and right/bottom margins in wall pixels. Blank `destination` uses the current origin plus `/wish`; a full HTTPS address overrides it. Keep ample quiet space and test from audience distance. Do not hardcode production while rehearsing. |
| `wall.decorations` | Replace `star.svg`, `ornament.svg`, `rainbow.svg` in `public/assets/decorations/`, or add transparent local PNG/SVG files and change `file`. Centres `x,y` run from 0 to 1. `size` is width, `spin` radians/second, `drift` movement speed, `amplitude` pixels, `opacity` 0–1, `animate` true/false. Prefer art near square and keep corners clear. These are replaceable designs, not final event artwork. |
| `copy`, `syncMs` | Interface copy, event name and wall invitation; polling interval. Keep 2,000 ms for the event unless you have checked your account budget. |

After changing cached demo files, increment `version` in `public/sw-demo.js`, update its `paths` for any renamed/added assets and reopen the demo while connected. Other routes do not use that cache. The QR encoder is bundled locally from `qrcode` 1.5.4 with `dijkstrajs`; see `public/js/qr-LICENSE.txt`.

## 3. Account setup — only when you choose to publish

These steps involve **your GitHub and Cloudflare accounts**. They are not needed for the local preview. Use **Cloudflare Pages connected to GitHub**, not GitHub Pages (which cannot run these Functions or D1).

### Create two empty D1 databases

In the same project Terminal:

```sh
npx wrangler login
npx wrangler whoami
npx wrangler d1 create wishes-preview
npx wrangler d1 create wishes-prod
```

Confirm the account first. If Wrangler offers to add bindings automatically, decline: they already exist. Copy the two different database UUIDs from the results (or your D1 dashboard). In `wrangler.jsonc` replace the first placeholder ending in `0001` with **wishes-preview** and the second ending in `0002` with **wishes-prod**. Keep `preview_database_id: "DB"` for local Pages development. Top-level `d1_databases` is the preview/default binding; `env.production.d1_databases` overrides it for live deployments. The binding is named **DB** in both environments. This file owns the bindings; do not add a second conflicting dashboard binding. Keep `pages_build_output_dir`, the tested compatibility date and no Worker `main`. Set `name` to the exact Pages project name if you choose another one.

Initialize both databases once. Check the printed account/database name and UUID before confirming; never point a preview at production.

```sh
npx wrangler d1 migrations apply wishes-preview --remote
npx wrangler d1 migrations apply wishes-prod --remote --env production
```

`--local` data is **not** copied. A Git push never applies D1 migrations automatically.

### Create a private GitHub repository and upload

On GitHub, click **New repository**, name it `tanits-toon-wall`, choose **Private**, and leave README, license and gitignore unchecked. With Git installed, run the following in the project folder. Stop after the first block to check what will be uploaded.

```sh
git init -b main
git add .gitignore .dev.vars.example README.md package.json package-lock.json wrangler.jsonc public functions migrations scripts tests
git status --short
```

The list must **not** include `.dev.vars`, `.env`, `.tools`, `node_modules`, `.wrangler`, database files or downloaded backups. `.dev.vars.example` is a blank template. Replace `YOUR-ACCOUNT` with your GitHub username. The push makes a remote copy.

```sh
git commit -m "Set up Tanits Toon Wall of Wishes"
git remote add origin https://github.com/YOUR-ACCOUNT/tanits-toon-wall.git
git push -u origin main
```

### Connect Pages and add secrets

1. Cloudflare dashboard → **Workers & Pages** → Create → **Pages** → connect/import an existing Git repository. Authorize access to this repository, choose it and select production branch `main`.
2. Project name `tanits-toon-wall` (must match `wrangler.jsonc`), framework **None**, root directory blank (repository root), build command **`exit 0`**, output directory **`public`**. Files are ready as-is. Pages builds `functions/` from the repository root; `public/_routes.json` limits Functions to `/api/*`. Do not use static drag-and-drop.
3. In the project’s **Settings → Variables and Secrets**, create encrypted **Secret** values `ADMIN_PASSWORD` (unique password, at least 12 characters; prefer 20+) and `SESSION_SECRET` (at least 32 random characters). Use a password manager. Create different pairs in **Production** and **Preview**. Do not reuse local values. If secrets are configured after first deployment, redeploy both environments so they take effect. Until configured, protected operations and submission without a session secret fail closed.
4. Deploy and check the production binding is **wishes-prod**. Push a separate rehearsal branch for the preview URL and check it uses **wishes-preview**:

   ```sh
   git switch -c rehearsal
   git push -u origin rehearsal
   ```

   If the branch has the same commit, use a real rehearsal change and push it to trigger a preview. Preview URLs are public by default; use sample content only. Consider Cloudflare Access on previews if appropriate. Access restrictions can also prevent audience phones from opening them. After rehearsal, return to `main` with `git switch main`.
5. Verify the deployed `/api/wishes` responds with JSON, not a fallback HTML page. Open `/wish`, `/wall`, `/admin`, `/demo` directly and refresh each. Check preview entries never appear on production. Use the final HTTPS address on the projector, then scan its QR on an unrelated cellular connection.

## 4. Rehearse before opening

- On the actual projection machine set **4480 × 1760**, 100% zoom and fullscreen. Check both corners, logo contrast, scan distance, sleep prevention, cables, heat and frame rate. Leave the **1,000** demo running for an extended rehearsal. Readability necessarily falls at that density; use the spotlight to see detail. Headless browser checks are not a venue or eight-hour endurance test.
- Use the preview URL with phones on different networks, an iPad and Pencil, plus a laptop. Check single dots, lines, erasing, long Armenian/English/Russian text, combined previews, rapid simultaneous sends, tap-twice protection and automatic success reset. Offline/reconnect the projector and retry an unconfirmed submission. Confirm no duplicate after refresh.
- Have a moderator present. Check hiding, restoration, pause/resume, sign-out, filters and every export. Restart a browser and verify positions. Keep one active wall and one admin. Confirm a working backup plan, reliable internet and a prepared demo fallback.
- Guest content is public by default. No identity, email or phone fields are collected. Short-lived server-side rate counters use a rotating keyed digest of the connecting address, not a raw IP on a wish. A minute bucket allows 90 submissions or eight sign-in attempts per address; shared venue networks may share the limit. Expired counters are pruned on later writes. These are basic safeguards, not automated content moderation. Sessions are signed, Secure, HttpOnly and SameSite Strict. JSON mutations require the exact same origin. Rotate the session secret and redeploy to invalidate outstanding sessions.
- Check current account quotas before the event. As a planning reference, the Free limits are 100,000 Workers requests/day (account shared), D1 5 million rows read/day, 100,000 rows written/day and 500 MB per database. Two 2-second pollers over eight hours use about **28,800** requests before initial pages, retries, submissions or extra tabs. The feed uses an indexed revision cursor, not full scans every two seconds. Monitor actual usage and avoid unnecessary open admin/wall tabs.

### Repeatable local checks

```sh
npm run build
npm run check
npx playwright install chromium webkit
npm test
```

`build` checks routes, JavaScript, decoration paths and stable centres. `check` compiles the Pages Functions locally. Tests use a disposable Wrangler project in `.wrangler/`, port 8917, a temporary local password and a fresh D1. They check Chromium and WebKit, 40 simultaneous writes, lost acknowledgement/retry, wall reconnect, moderation, restart, exports including QR decoding, offline demo reload, 1,000 wishes at native resolution and a 12-wish burst. They do **not** seed the event or preview database. `npm test` needs the Playwright browsers installed on the test machine.

## 5. Backups and later releases

First export the admin files. For a complete SQL backup, create it **outside** this folder, replace the filename with a fresh one for each backup, and schedule outside live use: a remote D1 export blocks database requests while it runs.

```sh
npx wrangler d1 export wishes-prod --remote --env production --output=../wishes-backup.sql
```

Keep the SQL private. Verify backups by importing to a **new, empty, non-event** database and comparing counts and sample drawings. Never import over the event database. Editing static files or redeploying does not erase D1. Keep the same account, UUIDs, binding, secrets and `migrations/` history. For schema changes add a new numbered, backward-compatible SQL file, back up first, test locally, migrate preview, test the preview deployment, migrate production and only then deploy the matching code. Never delete/recreate a live database to fix a configuration problem.

For normal artwork/copy changes: edit a branch, test, `git add` only the intended files, `git commit -m "Update event artwork"` and push the branch. Check the Pages preview, then merge to `main` in GitHub when ready. Pages deploys the new files automatically. Refresh the projector and moderator after a release; avoid unnecessary changes during the show.

**Troubleshooting:** an unavailable API usually means the wrong host, missing DB binding or unapplied migration. An endless reconnect or unavailable submission can also mean missing secrets; check both environment names, then redeploy. For local admin issues use the same loopback origin in Chromium, HTTPS on deployed sites, and a fresh session. To keep existing entries, never delete `.wrangler/state` or change the live UUID as a troubleshooting step.

Official references: [Static Pages builds](https://developers.cloudflare.com/pages/framework-guides/deploy-anything/) · [Wrangler configuration](https://developers.cloudflare.com/pages/functions/wrangler-configuration/) · [Secrets](https://developers.cloudflare.com/pages/functions/bindings/#secrets) · [Local D1 with Pages](https://developers.cloudflare.com/d1/best-practices/local-development/#develop-locally-with-pages) · [D1 CLI](https://developers.cloudflare.com/d1/cli-commands/) · [Backup/import](https://developers.cloudflare.com/d1/best-practices/import-export-data/) · [Functions pricing](https://developers.cloudflare.com/pages/functions/pricing/) · [D1 limits](https://developers.cloudflare.com/d1/platform/limits/).
